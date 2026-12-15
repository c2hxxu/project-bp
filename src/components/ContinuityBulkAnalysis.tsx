import { useState } from 'react'
import {
  buildExternalAIPrompt,
  compareScenes,
  CONTINUITY_FIELDS,
  getFieldLabel,
  normalizeCharacter,
  parseExternalAIResult,
  SAMPLE_PROMPT_EN,
  SAMPLE_PROMPT_KO,
  summarizeRows,
  type AnalyzedScene,
  type ComparisonRow,
  type ContinuityFieldKey,
  type ContinuityStatus,
  type ExternalIssue,
  type FieldSource,
} from '../data/continuityAnalyzer'

export const PROMPT_MAX_LENGTH = 20000

export interface BulkAnalysisState {
  scenes: AnalyzedScene[]
  warnings: string[]
  markerFound: boolean
  method: 'rule' | 'external-ai'
  intendedRowIds: string[]
  externalIssues: ExternalIssue[]
  analyzedText: string
}

const STATUS_META: Record<ContinuityStatus, { icon: string; className: string }> = {
  일치: { icon: '✓', className: 'is-match' },
  불일치: { icon: '✕', className: 'is-mismatch' },
  '정보 누락': { icon: '!', className: 'is-missing' },
  '의도된 연출 변화': { icon: '↺', className: 'is-intended' },
  '사용자 확인 필요': { icon: '?', className: 'is-review' },
}

const SOURCE_LABEL: Record<FieldSource, string> = {
  rule: '규칙 추출',
  common: '공통 설정',
  user: '직접 수정',
  external: '외부 AI',
}

export function StatusBadge({ status }: { status: ContinuityStatus }) {
  const meta = STATUS_META[status]
  return (
    <span className={`bulk-status-badge ${meta.className}`}>
      <span aria-hidden="true">{meta.icon}</span>
      {status}
    </span>
  )
}

/* ------------------------------------------------------------------ */
/* 전체 프롬프트 입력                                                     */
/* ------------------------------------------------------------------ */

type PromptInputPanelProps = {
  promptText: string
  onPromptChange: (value: string) => void
  onAnalyze: () => void
  onSplitByBlankLines: () => void
  showBlankLineOption: boolean
  isStale: boolean
}

export function PromptInputPanel({
  promptText,
  onPromptChange,
  onAnalyze,
  onSplitByBlankLines,
  showBlankLineOption,
  isStale,
}: PromptInputPanelProps) {
  const [confirmReset, setConfirmReset] = useState(false)

  return (
    <section className="bulk-input-panel" aria-labelledby="bulk-input-title">
      <div className="bulk-section-heading">
        <div>
          <h3 id="bulk-input-title">전체 영상 프롬프트 입력</h3>
          <p>
            여러 장면의 프롬프트를 한 번에 붙여 넣으세요. CUT 01, Scene 1, S#1, 장면 1, 컷 1 같은 구분
            표시를 줄 맨 앞에 두면 장면을 자동으로 나눕니다. 구분 표시 전의 내용은 공통 설정으로 보고
            화면 비율·FPS·해상도·금지 요소만 각 장면에 적용합니다.
          </p>
        </div>
      </div>
      <label className="bulk-textarea-label" htmlFor="bulk-prompt-input">
        전체 프롬프트 (한국어·영어)
      </label>
      <textarea
        id="bulk-prompt-input"
        className="bulk-prompt-textarea"
        value={promptText}
        maxLength={PROMPT_MAX_LENGTH}
        onChange={(event) => {
          onPromptChange(event.target.value)
          setConfirmReset(false)
        }}
        placeholder={'CUT 01\n캐릭터: 민준(28세), 의상: 네이비 정장 ...\n\nCUT 02\n...'}
        rows={12}
        spellCheck={false}
        aria-describedby="bulk-prompt-count"
      />
      <div className="bulk-input-meta">
        <span id="bulk-prompt-count" aria-live="polite">
          {promptText.length.toLocaleString('ko-KR')} / {PROMPT_MAX_LENGTH.toLocaleString('ko-KR')}자
        </span>
        {isStale && (
          <span className="bulk-stale-note" role="status">
            입력 내용이 분석 후 바뀌었습니다. 다시 분석해 주세요.
          </span>
        )}
      </div>
      <div className="bulk-input-actions">
        <button className="button button-secondary" type="button" onClick={() => onPromptChange(SAMPLE_PROMPT_KO)}>
          한국어 샘플 불러오기
        </button>
        <button className="button button-secondary" type="button" onClick={() => onPromptChange(SAMPLE_PROMPT_EN)}>
          영어 샘플 불러오기
        </button>
        {confirmReset ? (
          <span className="bulk-reset-confirm">
            입력 내용을 지울까요?
            <button
              className="button button-danger-outline"
              type="button"
              onClick={() => {
                onPromptChange('')
                setConfirmReset(false)
              }}
            >
              지우기
            </button>
            <button className="button button-secondary" type="button" onClick={() => setConfirmReset(false)}>
              취소
            </button>
          </span>
        ) : (
          <button
            className="button button-secondary"
            type="button"
            onClick={() => setConfirmReset(true)}
            disabled={!promptText}
          >
            입력 초기화
          </button>
        )}
        <button
          className="button button-primary bulk-analyze-button"
          type="button"
          onClick={onAnalyze}
          disabled={!promptText.trim()}
        >
          전체 프롬프트 분석하기 <span aria-hidden="true">→</span>
        </button>
      </div>
      {showBlankLineOption && (
        <div className="bulk-split-help" role="note">
          <span>
            장면 구분 표시가 없으면 단락(빈 줄) 기준으로 나눌 수 있습니다. 나눈 뒤 아래 &lsquo;장면별 추출
            정보 수정&rsquo;에서 장면 이름을 고치거나 필요 없는 장면을 삭제하세요.
          </span>
          <button className="button button-secondary" type="button" onClick={onSplitByBlankLines}>
            빈 줄 기준으로 장면 나누기
          </button>
        </div>
      )}
    </section>
  )
}

/* ------------------------------------------------------------------ */
/* 외부 AI 분석 보조                                                     */
/* ------------------------------------------------------------------ */

async function copyText(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text)
      return true
    }
  } catch {
    // 아래 대체 방식으로 시도한다.
  }
  try {
    const helper = document.createElement('textarea')
    helper.value = text
    helper.setAttribute('readonly', '')
    helper.style.position = 'fixed'
    helper.style.opacity = '0'
    document.body.appendChild(helper)
    helper.select()
    const copied = document.execCommand('copy')
    document.body.removeChild(helper)
    return copied
  } catch {
    return false
  }
}

type ExternalAIPanelProps = {
  promptText: string
  currentScenes: AnalyzedScene[]
  onApply: (scenes: AnalyzedScene[], issues: ExternalIssue[], warnings: string[]) => void
  onGoToInput: () => void
}

export function ExternalAIPanel({ promptText, currentScenes, onApply, onGoToInput }: ExternalAIPanelProps) {
  const [generatedPrompt, setGeneratedPrompt] = useState('')
  const [copyMessage, setCopyMessage] = useState<{ text: string; isError: boolean } | null>(null)
  const [jsonText, setJsonText] = useState('')
  const [errors, setErrors] = useState<string[]>([])
  const [appliedMessage, setAppliedMessage] = useState<string | null>(null)

  async function handleCopy() {
    const copied = await copyText(generatedPrompt)
    setCopyMessage(
      copied
        ? { text: '분석용 프롬프트를 복사했습니다. 사용 중인 생성형 AI 서비스에 직접 붙여 넣으세요.', isError: false }
        : { text: '자동 복사에 실패했습니다. 아래 상자를 눌러 전체 선택(Ctrl+A) 후 복사해 주세요.', isError: true },
    )
  }

  function handleValidate() {
    const result = parseExternalAIResult(jsonText, currentScenes)
    if (!result.ok) {
      setErrors(result.errors)
      setAppliedMessage(null)
      return
    }
    setErrors([])
    onApply(result.scenes, result.issues, result.warnings)
    setAppliedMessage(
      `검증을 통과했습니다. 장면 ${result.scenes.length}개와 확인 사항 ${result.issues.length}개를 아래 비교표에 반영했습니다.`,
    )
  }

  return (
    <section className="bulk-external-panel" aria-labelledby="bulk-external-title">
      <div className="bulk-section-heading">
        <div>
          <h3 id="bulk-external-title">외부 AI 분석 보조</h3>
          <p>외부 생성형 AI에게 분석을 맡기고, 그 결과(JSON)를 CreditGuard 비교표로 가져옵니다.</p>
        </div>
      </div>

      <div className="bulk-external-notice" role="note">
        <strong>AI API와 연결된 기능이 아닙니다.</strong>
        <span>
          CreditGuard는 프롬프트를 외부로 자동 전송하지 않으며 API 키를 사용하지 않습니다. 아래에서 만든
          분석용 프롬프트를 사용자가 직접 외부 서비스에 붙여 넣고, 받은 결과를 다시 붙여 넣는 방식입니다.
          외부 서비스에 입력한 내용은 해당 서비스의 정책에 따라 처리되므로 민감한 정보는 넣지 마세요.
        </span>
      </div>

      <ol className="bulk-external-steps">
        <li>
          <strong>분석용 프롬프트 만들기</strong>
          <span>전체 프롬프트 입력란의 내용으로 분석 지침과 JSON 출력 형식을 포함한 프롬프트를 만듭니다.</span>
        </li>
        <li>
          <strong>복사해서 외부 AI에 붙여 넣기</strong>
          <span>사용 중인 생성형 AI 채팅 서비스에 붙여 넣고 실행합니다.</span>
        </li>
        <li>
          <strong>결과 JSON 붙여 넣기</strong>
          <span>AI가 출력한 JSON 전체를 복사해 아래 입력란에 붙여 넣습니다. ```json 표시는 있어도 됩니다.</span>
        </li>
        <li>
          <strong>검증 후 반영</strong>
          <span>형식과 필수 항목을 확인한 뒤 비교표에 반영합니다. 결과는 직접 확인·수정할 수 있습니다.</span>
        </li>
      </ol>

      <div className="bulk-input-actions">
        <button
          className="button button-primary"
          type="button"
          onClick={() => {
            setGeneratedPrompt(buildExternalAIPrompt(promptText))
            setCopyMessage(null)
          }}
          disabled={!promptText.trim()}
        >
          분석용 프롬프트 만들기
        </button>
        {!promptText.trim() && (
          <button className="button button-secondary" type="button" onClick={onGoToInput}>
            전체 프롬프트 입력하러 가기
          </button>
        )}
      </div>

      {generatedPrompt && (
        <div className="bulk-generated-prompt">
          <label className="bulk-textarea-label" htmlFor="bulk-external-prompt">
            외부 AI에 붙여 넣을 분석용 프롬프트
          </label>
          <textarea
            id="bulk-external-prompt"
            className="bulk-prompt-textarea is-readonly"
            value={generatedPrompt}
            readOnly
            rows={10}
            onFocus={(event) => event.currentTarget.select()}
          />
          <div className="bulk-input-actions">
            <button className="button button-secondary" type="button" onClick={() => void handleCopy()}>
              분석용 프롬프트 복사
            </button>
            {copyMessage && (
              <span
                className={copyMessage.isError ? 'bulk-inline-error' : 'bulk-inline-success'}
                role={copyMessage.isError ? 'alert' : 'status'}
              >
                {copyMessage.text}
              </span>
            )}
          </div>
        </div>
      )}

      <label className="bulk-textarea-label" htmlFor="bulk-external-json">
        외부 AI 분석 결과 JSON
      </label>
      <textarea
        id="bulk-external-json"
        className="bulk-prompt-textarea"
        value={jsonText}
        onChange={(event) => {
          setJsonText(event.target.value)
          setErrors([])
          setAppliedMessage(null)
        }}
        rows={8}
        spellCheck={false}
        placeholder={'{\n  "scenes": [ { "label": "CUT 01", "character": "...", ... } ],\n  "issues": [ ... ]\n}'}
      />
      <div className="bulk-input-actions">
        <button className="button button-primary" type="button" onClick={handleValidate} disabled={!jsonText.trim()}>
          JSON 검증 후 비교표에 반영
        </button>
      </div>
      {errors.length > 0 && (
        <div className="bulk-error-box" role="alert">
          <strong>반영하지 못했습니다. 아래 내용을 확인해 주세요.</strong>
          <ul>
            {errors.slice(0, 8).map((error) => (
              <li key={error}>{error}</li>
            ))}
          </ul>
          {errors.length > 8 && <span>외 {errors.length - 8}건</span>}
        </div>
      )}
      {appliedMessage && (
        <p className="bulk-inline-success" role="status">
          {appliedMessage}
        </p>
      )}
    </section>
  )
}

/* ------------------------------------------------------------------ */
/* 분석 결과                                                            */
/* ------------------------------------------------------------------ */

function matchesIssue(row: ComparisonRow, issue: ExternalIssue): boolean {
  if (issue.field !== row.field) {
    return false
  }
  if (row.characterName && issue.character) {
    return normalizeCharacter(issue.character) === normalizeCharacter(row.characterName)
  }
  return true
}

type ResultTab = 'table' | 'scenes' | 'external' | 'project'

const ROW_ORDER: Record<ContinuityStatus, number> = {
  불일치: 0,
  '사용자 확인 필요': 1,
  '정보 누락': 2,
  '의도된 연출 변화': 3,
  일치: 4,
}

type AnalysisResultsProps = {
  analysis: BulkAnalysisState
  onChange: (analysis: BulkAnalysisState) => void
  onSaveToProject: () => void
  onApplyToStandard: (sceneId: string) => void
  hasSavedAnalysis: boolean
}

export function AnalysisResults({
  analysis,
  onChange,
  onSaveToProject,
  onApplyToStandard,
  hasSavedAnalysis,
}: AnalysisResultsProps) {
  const [problemsOnly, setProblemsOnly] = useState(false)
  const [problemsFirst, setProblemsFirst] = useState(true)
  const [activeTab, setActiveTab] = useState<ResultTab>('table')
  const [standardSceneId, setStandardSceneId] = useState(analysis.scenes[0]?.id ?? '')
  const rows = compareScenes(analysis.scenes, analysis.intendedRowIds)
  const summary = summarizeRows(rows)
  const sceneCount = analysis.scenes.length
  const filteredRows = problemsOnly ? rows.filter((row) => row.status !== '일치') : rows
  // 불일치·확인 필요·정보 누락 항목을 먼저 보여 준다. 같은 상태 안에서는 기존 항목 순서를 유지한다.
  const visibleRows = problemsFirst
    ? [...filteredRows].sort(
        (first, second) => ROW_ORDER[first.status] - ROW_ORDER[second.status],
      )
    : filteredRows
  const problemRowCount = rows.filter((row) => row.status !== '일치').length
  const resultTabs: Array<{ id: ResultTab; label: string; count: string }> = [
    { id: 'table', label: '연속성 비교표', count: `${rows.length}` },
    { id: 'scenes', label: '장면별 추출 정보', count: `${sceneCount}` },
    ...(analysis.method === 'external-ai'
      ? [{ id: 'external' as const, label: '외부 AI 의견', count: `${analysis.externalIssues.length}` }]
      : []),
    { id: 'project', label: '프로젝트 연동', count: hasSavedAnalysis ? '저장됨' : '미저장' },
  ]
  const currentTab = resultTabs.some((tab) => tab.id === activeTab) ? activeTab : 'table'

  function openTable(onlyProblems: boolean) {
    setProblemsOnly(onlyProblems)
    setActiveTab('table')
  }
  const unmatchedIssues = analysis.externalIssues.filter(
    (issue) => !rows.some((row) => matchesIssue(row, issue)),
  )
  const selectedStandardSceneId = analysis.scenes.some((scene) => scene.id === standardSceneId)
    ? standardSceneId
    : (analysis.scenes[0]?.id ?? '')

  function updateScene(sceneId: string, update: (scene: AnalyzedScene) => AnalyzedScene) {
    onChange({
      ...analysis,
      scenes: analysis.scenes.map((scene) => (scene.id === sceneId ? update(scene) : scene)),
    })
  }

  function updateField(sceneId: string, key: ContinuityFieldKey, value: string) {
    updateScene(sceneId, (scene) => {
      const fields = { ...scene.fields }
      if (value.trim()) {
        fields[key] = { value, evidence: scene.fields[key]?.evidence ?? [], source: 'user' }
      } else {
        delete fields[key]
      }
      return { ...scene, fields }
    })
  }

  function toggleIntended(rowId: string) {
    onChange({
      ...analysis,
      intendedRowIds: analysis.intendedRowIds.includes(rowId)
        ? analysis.intendedRowIds.filter((id) => id !== rowId)
        : [...analysis.intendedRowIds, rowId],
    })
  }

  function removeScene(sceneId: string) {
    onChange({ ...analysis, scenes: analysis.scenes.filter((scene) => scene.id !== sceneId) })
  }

  return (
    <section className="bulk-results" aria-labelledby="bulk-results-title" aria-live="polite">
      <div className="bulk-section-heading">
        <div>
          <h3 id="bulk-results-title">분석 결과</h3>
          <p>
            {analysis.method === 'rule'
              ? '규칙 기반 문자열 분석 결과입니다. 키워드 사전과 정규표현식으로 추출했으며 생성형 AI 분석이 아닙니다.'
              : '사용자가 붙여 넣은 외부 AI 결과(JSON)를 반영했습니다. 연속성 판정은 CreditGuard의 같은 규칙으로 다시 계산했습니다.'}{' '}
            추출이 틀린 항목은 &lsquo;장면별 추출 정보&rsquo; 탭에서 직접 수정할 수 있습니다.
          </p>
        </div>
        <span className={`bulk-method-tag ${analysis.method === 'rule' ? 'is-rule' : 'is-external'}`}>
          {analysis.method === 'rule' ? '규칙 기반 분석' : '외부 AI 결과 반영'}
        </span>
      </div>

      {analysis.warnings.length > 0 && (
        <ul className="bulk-warning-list" role="note">
          {analysis.warnings.map((warning) => (
            <li key={warning}>
              <span aria-hidden="true">!</span>
              {warning}
            </li>
          ))}
        </ul>
      )}

      <div className="bulk-summary-grid">
        <button type="button" onClick={() => setActiveTab('scenes')}>
          <span>전체 분석 장면</span>
          <strong>{sceneCount}개</strong>
          <small>장면별 추출 정보 보기 →</small>
        </button>
        <button className="is-match" type="button" onClick={() => openTable(false)}>
          <span>
            <span aria-hidden="true">✓ </span>일치 항목
          </span>
          <strong>{summary['일치']}개</strong>
        </button>
        <button className="is-mismatch" type="button" onClick={() => openTable(true)}>
          <span>
            <span aria-hidden="true">✕ </span>불일치 항목
          </span>
          <strong>{summary['불일치']}개</strong>
          {summary['불일치'] > 0 && <small>문제 항목만 보기 →</small>}
        </button>
        <button className="is-missing" type="button" onClick={() => openTable(true)}>
          <span>
            <span aria-hidden="true">! </span>정보 누락 항목
          </span>
          <strong>{summary['정보 누락']}개</strong>
          {summary['정보 누락'] > 0 && <small>문제 항목만 보기 →</small>}
        </button>
      </div>
      <p className="bulk-summary-extra">
        사용자 확인 필요 {summary['사용자 확인 필요']}개 · 의도된 연출 변화 {summary['의도된 연출 변화']}개
      </p>

      <div className="bulk-result-tabs" role="tablist" aria-label="장면 연속성 분석 결과">
        {resultTabs.map((tab) => (
          <button
            key={tab.id}
            id={`bulk-tab-${tab.id}`}
            className={`bulk-result-tab${currentTab === tab.id ? ' is-active' : ''}`}
            type="button"
            role="tab"
            aria-selected={currentTab === tab.id}
            aria-controls={`bulk-tabpanel-${tab.id}`}
            tabIndex={currentTab === tab.id ? 0 : -1}
            onClick={() => setActiveTab(tab.id)}
            onKeyDown={(event) => {
              if (event.key !== 'ArrowRight' && event.key !== 'ArrowLeft') {
                return
              }
              const index = resultTabs.findIndex((item) => item.id === currentTab)
              const offset = event.key === 'ArrowRight' ? 1 : -1
              const next = resultTabs[(index + offset + resultTabs.length) % resultTabs.length]
              setActiveTab(next.id)
              document.getElementById(`bulk-tab-${next.id}`)?.focus()
            }}
          >
            {tab.label}
            <span className="bulk-result-tab-count">{tab.count}</span>
          </button>
        ))}
      </div>

      <div
        className="bulk-tab-panel"
        role="tabpanel"
        id={`bulk-tabpanel-${currentTab}`}
        aria-labelledby={`bulk-tab-${currentTab}`}
      >
      {currentTab === 'table' && (sceneCount < 2 ? (
        <p className="bulk-empty-note">
          장면이 2개 이상이어야 연속성을 비교할 수 있습니다. 장면 구분 표시를 확인하거나 빈 줄 기준 나누기를 사용해 주세요.
        </p>
      ) : (
        <>
          <div className="bulk-table-toolbar">
            <div className="bulk-table-filters">
              <label className="bulk-filter-toggle">
                <input
                  type="checkbox"
                  checked={problemsOnly}
                  onChange={(event) => setProblemsOnly(event.target.checked)}
                />
                <span>일치하지 않는 항목만 보기 ({problemRowCount}개)</span>
              </label>
              <label className="bulk-filter-toggle">
                <input
                  type="checkbox"
                  checked={problemsFirst}
                  onChange={(event) => setProblemsFirst(event.target.checked)}
                />
                <span>문제 항목 먼저 정렬</span>
              </label>
            </div>
            <span className="bulk-table-hint">표가 넓으면 옆으로 밀어서 장면별 정보를 확인하세요.</span>
          </div>
          <div className="bulk-table-scroll" tabIndex={0} aria-label="장면별 연속성 비교표">
            <table className="bulk-compare-table">
              <thead>
                <tr>
                  <th scope="col" className="is-sticky">검사 항목</th>
                  {analysis.scenes.map((scene) => (
                    <th scope="col" key={scene.id}>
                      {scene.label}
                      {scene.isFlashback && <span className="bulk-flashback-tag">회상</span>}
                    </th>
                  ))}
                  <th scope="col">검사 결과</th>
                  <th scope="col">수정 권장 사항</th>
                </tr>
              </thead>
              <tbody>
                {visibleRows.map((row) => {
                  const issues = analysis.externalIssues.filter((issue) => matchesIssue(row, issue))
                  const isIntended = analysis.intendedRowIds.includes(row.id)
                  return (
                    <tr key={row.id} className={`bulk-row ${STATUS_META[row.status].className}`}>
                      <th scope="row" className="is-sticky">
                        {row.label}
                      </th>
                      {analysis.scenes.map((scene) => {
                        const cell = row.cells.find((item) => item.sceneId === scene.id)
                        if (!cell) {
                          return (
                            <td key={scene.id} className="bulk-cell is-not-applicable">
                              <span>다른 인물</span>
                            </td>
                          )
                        }
                        return (
                          <td key={scene.id} className={`bulk-cell${cell.flagged ? ' is-flagged' : ''}`}>
                            {cell.value ? (
                              <>
                                <span className="bulk-cell-value">{cell.value}</span>
                                {cell.source === 'common' && <span className="bulk-cell-source">공통 설정</span>}
                              </>
                            ) : (
                              <span className="bulk-cell-empty">미기재</span>
                            )}
                          </td>
                        )
                      })}
                      <td>
                        <StatusBadge status={row.status} />
                      </td>
                      <td className="bulk-recommendation">
                        <p>{row.recommendation}</p>
                        {row.conflictEvidence.length > 0 && (
                          <ul className="bulk-evidence-list">
                            {row.conflictEvidence.map((evidence) => (
                              <li key={evidence.sceneLabel}>
                                <strong>{evidence.sceneLabel} 근거</strong>
                                <q>{evidence.evidence}</q>
                              </li>
                            ))}
                          </ul>
                        )}
                        {issues.map((issue) => (
                          <p className="bulk-external-opinion" key={`${issue.field}-${issue.scenes.join()}-${issue.evidence}`}>
                            <strong>외부 AI 의견 ({issue.status})</strong> {issue.recommendation}
                            {issue.evidence && <q>{issue.evidence}</q>}
                          </p>
                        ))}
                        {row.canMarkIntended && (
                          <button
                            className="text-button bulk-intended-button"
                            type="button"
                            onClick={() => toggleIntended(row.id)}
                            aria-pressed={isIntended}
                          >
                            {isIntended ? '의도된 변화 지정 해제' : '의도된 변화로 지정'}
                          </button>
                        )}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
          {visibleRows.length === 0 && (
            <p className="bulk-empty-note">일치하지 않는 항목이 없습니다.</p>
          )}
        </>
      ))}

      {currentTab === 'external' && (
        <section className="bulk-unmatched-issues">
          <h4>외부 AI 의견</h4>
          <p className="bulk-tab-description">
            사용자가 붙여 넣은 JSON의 issues 내용입니다. 비교표의 판정은 CreditGuard 규칙으로 다시 계산하며,
            비교표 항목과 연결되는 의견은 표의 수정 권장 사항에도 함께 표시합니다.
          </p>
          {analysis.externalIssues.length === 0 && (
            <p className="bulk-empty-note">붙여 넣은 결과에 issues 항목이 없습니다.</p>
          )}
          {unmatchedIssues.length > 0 && <h5>비교표 항목과 연결되지 않은 의견</h5>}
          <ul>
            {unmatchedIssues.map((issue) => (
              <li key={`${issue.field}-${issue.scenes.join()}-${issue.evidence}`}>
                <StatusBadge status={issue.status} />
                <span>
                  <strong>
                    {getFieldLabel(issue.field)}
                    {issue.character ? ` · ${issue.character}` : ''} ({issue.scenes.join(', ')})
                  </strong>
                  {issue.recommendation}
                  {issue.evidence && <q>{issue.evidence}</q>}
                </span>
              </li>
            ))}
          </ul>
          {analysis.externalIssues.length > unmatchedIssues.length && (
            <>
              <h5>비교표에 함께 표시된 의견</h5>
              <ul>
                {analysis.externalIssues
                  .filter((issue) => !unmatchedIssues.includes(issue))
                  .map((issue) => (
                    <li key={`matched-${issue.field}-${issue.scenes.join()}-${issue.evidence}`}>
                      <StatusBadge status={issue.status} />
                      <span>
                        <strong>
                          {getFieldLabel(issue.field)}
                          {issue.character ? ` · ${issue.character}` : ''} ({issue.scenes.join(', ')})
                        </strong>
                        {issue.recommendation}
                        {issue.evidence && <q>{issue.evidence}</q>}
                      </span>
                    </li>
                  ))}
              </ul>
            </>
          )}
        </section>
      )}

      {currentTab === 'scenes' && (
      <section className="bulk-scene-editor" aria-labelledby="bulk-scene-editor-title">
        <h4 id="bulk-scene-editor-title">장면별 추출 정보 수정</h4>
        <p>
          자동 추출 결과가 틀렸거나 빠졌으면 직접 고치세요. 고친 내용은 비교표에 바로 반영됩니다. 비어 있는 항목은 원문에 없는 정보이며 임의로 채우지
          않았습니다. 원본 프롬프트는 바뀌지 않습니다.
        </p>
        {analysis.scenes.map((scene) => (
          <details className="bulk-scene-card" key={scene.id}>
            <summary>
              <strong>{scene.label}</strong>
              <span>
                {CONTINUITY_FIELDS.filter((field) => scene.fields[field.key]).length}/{CONTINUITY_FIELDS.length}개 항목
                추출{scene.isFlashback ? ' · 회상 장면' : ''}
              </span>
            </summary>
            <div className="bulk-scene-card-body">
              <div className="bulk-scene-card-top">
                <label className="continuity-field">
                  <span>장면 이름</span>
                  <input
                    type="text"
                    value={scene.label}
                    onChange={(event) =>
                      updateScene(scene.id, (current) => ({ ...current, label: event.target.value }))
                    }
                  />
                </label>
                <label className="bulk-checkbox">
                  <input
                    type="checkbox"
                    checked={scene.isFlashback}
                    onChange={(event) =>
                      updateScene(scene.id, (current) => ({ ...current, isFlashback: event.target.checked }))
                    }
                  />
                  <span>회상·과거 장면 (외형 변화를 오류로 판정하지 않음)</span>
                </label>
                <button
                  className="button button-danger-outline"
                  type="button"
                  onClick={() => removeScene(scene.id)}
                  disabled={analysis.scenes.length <= 1}
                >
                  이 장면 제외
                </button>
              </div>
              {scene.text && (
                <details className="bulk-scene-source">
                  <summary>원본 프롬프트 보기</summary>
                  <pre>{scene.text}</pre>
                </details>
              )}
              <div className="bulk-scene-fields">
                {CONTINUITY_FIELDS.map((field) => {
                  const value = scene.fields[field.key]
                  const inputId = `${scene.id}-${field.key}`
                  return (
                    <label className="continuity-field" htmlFor={inputId} key={field.key}>
                      <span>
                        {field.label}
                        {value && <em className="bulk-source-tag">{SOURCE_LABEL[value.source]}</em>}
                      </span>
                      <input
                        id={inputId}
                        type="text"
                        value={value?.value ?? ''}
                        placeholder="미기재"
                        onChange={(event) => updateField(scene.id, field.key, event.target.value)}
                      />
                    </label>
                  )
                })}
              </div>
            </div>
          </details>
        ))}
      </section>
      )}

      {currentTab === 'project' && (
      <section className="bulk-project-actions" aria-labelledby="bulk-project-actions-title">
        <h4 id="bulk-project-actions-title">프로젝트 연동</h4>
        <div className="bulk-project-action-grid">
          <div>
            <p>
              분석 결과(원본 프롬프트, 수정한 추출 정보, 의도된 변화 지정)를 이 프로젝트에 저장합니다.
              {hasSavedAnalysis ? ' 이미 저장된 분석이 있으면 확인 후 바꿉니다.' : ''}
            </p>
            <button className="button button-primary" type="button" onClick={onSaveToProject}>
              프로젝트에 분석 결과 저장
            </button>
          </div>
          <div>
            <p>선택한 장면의 정보를 &lsquo;직접 입력&rsquo; 방식의 프로젝트 기준 정보에 반영합니다. 반영 전에 바뀌는 내용을 확인합니다.</p>
            <div className="bulk-standard-apply">
              <label className="visually-hidden" htmlFor="bulk-standard-scene">
                기준으로 쓸 장면
              </label>
              <select
                id="bulk-standard-scene"
                value={selectedStandardSceneId}
                onChange={(event) => setStandardSceneId(event.target.value)}
              >
                {analysis.scenes.map((scene) => (
                  <option key={scene.id} value={scene.id}>
                    {scene.label}
                  </option>
                ))}
              </select>
              <button
                className="button button-secondary"
                type="button"
                onClick={() => onApplyToStandard(selectedStandardSceneId)}
                disabled={!selectedStandardSceneId}
              >
                기준 정보에 반영
              </button>
            </div>
          </div>
        </div>
      </section>
      )}
      </div>
    </section>
  )
}
