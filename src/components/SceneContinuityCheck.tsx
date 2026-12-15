import { useState } from 'react'
import type {
  SavedContinuityAnalysis,
  SceneContinuityStandard,
} from '../types'
import {
  analyzeSplitResult,
  splitByBlankLines,
  splitScenes,
  type AnalyzedScene,
  type ContinuityFieldKey as BulkFieldKey,
} from '../data/continuityAnalyzer'
import {
  AnalysisResults,
  ExternalAIPanel,
  PromptInputPanel,
  type BulkAnalysisState,
} from './ContinuityBulkAnalysis'
import { ConfirmDialog } from './ProjectDialogs'

type SceneContinuityCheckProps = {
  projectId: string
  standard?: SceneContinuityStandard
  onSave: (standard: SceneContinuityStandard) => void
  savedAnalysis?: SavedContinuityAnalysis
  onSaveAnalysis: (analysis: SavedContinuityAnalysis) => void
}

type ManualContinuityCheckProps = Pick<
  SceneContinuityCheckProps,
  'projectId' | 'standard' | 'onSave'
>

type ContinuityValues = Omit<SceneContinuityStandard, 'projectId'>
type ContinuityFieldKey = keyof ContinuityValues

type ContinuityFieldDefinition = {
  key: ContinuityFieldKey
  label: string
  multiline?: boolean
}

type ContinuityComparisonItem = {
  key: ContinuityFieldKey
  label: string
  standardValue: string
  sceneValue: string
}

const continuityFields: ContinuityFieldDefinition[] = [
  { key: 'characterName', label: '캐릭터명' },
  { key: 'faceAppearance', label: '얼굴 및 외형 설명', multiline: true },
  { key: 'hairstyle', label: '헤어스타일' },
  { key: 'outfit', label: '의상', multiline: true },
  { key: 'background', label: '배경', multiline: true },
  { key: 'lighting', label: '조명' },
  { key: 'colorTone', label: '색감' },
  { key: 'aspectRatio', label: '화면 비율' },
  { key: 'referenceName', label: '레퍼런스 식별명' },
]

const emptyValues: ContinuityValues = {
  characterName: '',
  faceAppearance: '',
  hairstyle: '',
  outfit: '',
  background: '',
  lighting: '',
  colorTone: '',
  aspectRatio: '',
  referenceName: '',
}

function getValues(
  standard: SceneContinuityStandard | undefined,
): ContinuityValues {
  if (!standard) {
    return { ...emptyValues }
  }
  return {
    characterName: standard.characterName,
    faceAppearance: standard.faceAppearance,
    hairstyle: standard.hairstyle,
    outfit: standard.outfit,
    background: standard.background,
    lighting: standard.lighting,
    colorTone: standard.colorTone,
    aspectRatio: standard.aspectRatio,
    referenceName: standard.referenceName,
  }
}

function compareValue(value: string): string {
  return value.trim().toLocaleLowerCase()
}

function compareContinuity(
  standard: ContinuityValues,
  scene: ContinuityValues,
): {
  identical: ContinuityComparisonItem[]
  changed: ContinuityComparisonItem[]
  missing: ContinuityComparisonItem[]
  withoutStandard: ContinuityComparisonItem[]
} {
  const result = {
    identical: [] as ContinuityComparisonItem[],
    changed: [] as ContinuityComparisonItem[],
    missing: [] as ContinuityComparisonItem[],
    withoutStandard: [] as ContinuityComparisonItem[],
  }

  for (const field of continuityFields) {
    const standardValue = standard[field.key].trim()
    const sceneValue = scene[field.key].trim()
    const item = {
      key: field.key,
      label: field.label,
      standardValue,
      sceneValue,
    }

    if (!sceneValue) {
      result.missing.push(item)
    } else if (!standardValue) {
      result.withoutStandard.push(item)
    } else if (
      compareValue(standardValue) === compareValue(sceneValue)
    ) {
      result.identical.push(item)
    } else {
      result.changed.push(item)
    }
  }

  return result
}

function renderField(
  prefix: string,
  field: ContinuityFieldDefinition,
  values: ContinuityValues,
  onChange: (key: ContinuityFieldKey, value: string) => void,
) {
  const id = `${prefix}-${field.key}`
  return (
    <label className="continuity-field" htmlFor={id} key={field.key}>
      <span>{field.label}</span>
      {field.multiline ? (
        <textarea
          id={id}
          value={values[field.key]}
          onChange={(event) => onChange(field.key, event.target.value)}
          rows={2}
        />
      ) : (
        <input
          id={id}
          type="text"
          value={values[field.key]}
          onChange={(event) => onChange(field.key, event.target.value)}
        />
      )}
    </label>
  )
}

// 기존 '직접 입력' 방식. 동작은 그대로 두고 상위 패널 제목만 바깥으로 옮겼다.
function ManualContinuityCheck({
  projectId,
  standard,
  onSave,
}: ManualContinuityCheckProps) {
  const [standardValues, setStandardValues] = useState(() =>
    getValues(standard),
  )
  const [sceneValues, setSceneValues] = useState<ContinuityValues>({
    ...emptyValues,
  })
  const [hasChecked, setHasChecked] = useState(false)
  const [confirmedChanges, setConfirmedChanges] = useState<
    ContinuityFieldKey[]
  >([])
  const [standardError, setStandardError] = useState<string | null>(null)
  const [saveMessage, setSaveMessage] = useState<string | null>(null)
  const hasSavedStandard = standard !== undefined
  const isStandardDirty =
    hasSavedStandard &&
    continuityFields.some(
      (field) =>
        standardValues[field.key].trim() !== standard[field.key].trim(),
    )
  const comparison = compareContinuity(standardValues, sceneValues)
  const needsConfirmation = [
    ...comparison.changed.filter(
      (item) => !confirmedChanges.includes(item.key),
    ),
    ...comparison.withoutStandard,
  ]

  function updateStandard(key: ContinuityFieldKey, value: string) {
    setStandardValues((current) => ({ ...current, [key]: value }))
    setStandardError(null)
    setSaveMessage(null)
    setHasChecked(false)
  }

  function updateScene(key: ContinuityFieldKey, value: string) {
    setSceneValues((current) => ({ ...current, [key]: value }))
    setConfirmedChanges((current) =>
      current.filter((confirmedKey) => confirmedKey !== key),
    )
  }

  function saveStandard() {
    if (!continuityFields.some((field) => standardValues[field.key].trim())) {
      setStandardError('프로젝트 기준을 저장하려면 한 항목 이상 입력해 주세요.')
      setSaveMessage(null)
      return
    }

    const normalizedValues: ContinuityValues = {
      characterName: standardValues.characterName.trim(),
      faceAppearance: standardValues.faceAppearance.trim(),
      hairstyle: standardValues.hairstyle.trim(),
      outfit: standardValues.outfit.trim(),
      background: standardValues.background.trim(),
      lighting: standardValues.lighting.trim(),
      colorTone: standardValues.colorTone.trim(),
      aspectRatio: standardValues.aspectRatio.trim(),
      referenceName: standardValues.referenceName.trim(),
    }
    onSave({ projectId, ...normalizedValues })
    setStandardValues(normalizedValues)
    setStandardError(null)
    setSaveMessage('프로젝트 기준을 저장했습니다.')
    setHasChecked(false)
    setConfirmedChanges([])
  }

  function toggleChangeConfirmation(key: ContinuityFieldKey) {
    setConfirmedChanges((current) =>
      current.includes(key)
        ? current.filter((confirmedKey) => confirmedKey !== key)
        : [...current, key],
    )
  }

  return (
    <div className="continuity-manual">
      <p className="continuity-mode-description">
        프로젝트 기준과 다음 장면의 입력 내용을 문자열로 비교합니다.
      </p>

      <div className="continuity-columns">
        <section className="continuity-column" aria-labelledby="continuity-standard-title">
          <div className="continuity-column-heading">
            <div>
              <h3 id="continuity-standard-title">프로젝트 기준 정보</h3>
              <p>다음 장면 비교에 사용할 기준을 저장합니다.</p>
            </div>
            {hasSavedStandard && (
              <span className="continuity-saved-badge">저장됨</span>
            )}
          </div>
          <div className="continuity-fields">
            {continuityFields.map((field) =>
              renderField('continuity-standard', field, standardValues, updateStandard),
            )}
          </div>
          {standardError && (
            <p className="continuity-form-error" role="alert">
              {standardError}
            </p>
          )}
          <div className="continuity-column-actions">
            <button
              className="button button-primary"
              type="button"
              onClick={saveStandard}
            >
              기준 정보 저장
            </button>
            {saveMessage && (
              <span className="continuity-save-message" role="status">
                {saveMessage}
              </span>
            )}
          </div>
        </section>

        <section className="continuity-column" aria-labelledby="continuity-scene-title">
          <div className="continuity-column-heading">
            <div>
              <h3 id="continuity-scene-title">다음 장면 설정</h3>
              <p>기준과 다르게 연출할 항목은 검사 후 의도적 변경으로 확인하세요.</p>
            </div>
          </div>
          <div className="continuity-fields">
            {continuityFields.map((field) =>
              renderField('continuity-scene', field, sceneValues, updateScene),
            )}
          </div>
          {isStandardDirty && (
            <p className="continuity-unsaved-note" role="status">
              변경한 기준 정보를 저장한 뒤 검사를 실행할 수 있습니다.
            </p>
          )}
          <button
            className="button button-secondary continuity-check-button"
            type="button"
            onClick={() => setHasChecked(true)}
            disabled={!hasSavedStandard || isStandardDirty}
          >
            장면 연속성 검사 실행 <span aria-hidden="true">→</span>
          </button>
        </section>
      </div>

      {hasChecked && (
        <section className="continuity-results" aria-live="polite">
          <div className="continuity-results-heading">
            <div>
              <h3>검사 결과</h3>
              <p>
                동일 {comparison.identical.length}개 · 변경 {comparison.changed.length}개 ·
                미입력 {comparison.missing.length}개 · 확인 필요 {needsConfirmation.length}개
              </p>
            </div>
          </div>
          <div className="continuity-result-grid">
            <section className="continuity-result-group is-identical">
              <h4>동일한 항목 <span>{comparison.identical.length}</span></h4>
              {comparison.identical.length > 0 ? (
                <ul>
                  {comparison.identical.map((item) => (
                    <li key={item.key}>
                      <strong>{item.label}</strong>
                      <span>{item.sceneValue}</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="continuity-empty-result">일치하는 입력 항목이 없습니다.</p>
              )}
            </section>

            <section className="continuity-result-group is-changed">
              <h4>변경된 항목 <span>{comparison.changed.length}</span></h4>
              {comparison.changed.length > 0 ? (
                <ul>
                  {comparison.changed.map((item) => {
                    const isConfirmed = confirmedChanges.includes(item.key)
                    return (
                      <li key={item.key}>
                        <strong>{item.label}</strong>
                        <span>
                          기준: {item.standardValue} <b aria-hidden="true">→</b>{' '}
                          다음 장면: {item.sceneValue}
                        </span>
                        <label className="continuity-confirm-control">
                          <input
                            type="checkbox"
                            checked={isConfirmed}
                            onChange={() => toggleChangeConfirmation(item.key)}
                          />
                          <span>
                            {isConfirmed
                              ? '의도적인 변경으로 확인됨'
                              : '의도적인 변경으로 확인'}
                          </span>
                        </label>
                      </li>
                    )
                  })}
                </ul>
              ) : (
                <p className="continuity-empty-result">변경된 입력 항목이 없습니다.</p>
              )}
            </section>

            <section className="continuity-result-group is-missing">
              <h4>입력되지 않은 항목 <span>{comparison.missing.length}</span></h4>
              {comparison.missing.length > 0 ? (
                <ul>
                  {comparison.missing.map((item) => (
                    <li key={item.key}>
                      <strong>{item.label}</strong>
                      <span>다음 장면 설정에 입력되지 않았습니다.</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="continuity-empty-result">모든 비교 항목이 입력되었습니다.</p>
              )}
            </section>

            <section className="continuity-result-group is-review">
              <h4>확인이 필요한 항목 <span>{needsConfirmation.length}</span></h4>
              {needsConfirmation.length > 0 ? (
                <ul>
                  {needsConfirmation.map((item) => (
                    <li key={item.key}>
                      <strong>{item.label}</strong>
                      <span>
                        {item.standardValue
                          ? `기준과 다른 값입니다: ${item.sceneValue}`
                          : `저장된 기준이 없습니다: ${item.sceneValue}`}
                      </span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="continuity-empty-result">
                  의도적인 변경 확인이 완료되었으며 추가 확인 항목이 없습니다.
                </p>
              )}
            </section>
          </div>
        </section>
      )}
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* 검사 방식 선택 + 전체 프롬프트 일괄 분석                                */
/* ------------------------------------------------------------------ */

type CheckMode = 'manual' | 'auto' | 'external'

const CHECK_MODES: Array<{ id: CheckMode; label: string; description: string }> = [
  { id: 'manual', label: '직접 입력', description: '기준 정보와 다음 장면을 항목별로 직접 입력해 비교' },
  { id: 'auto', label: '전체 프롬프트 자동 분석', description: '여러 장면 프롬프트를 한 번에 붙여 넣고 규칙 기반으로 분석' },
  { id: 'external', label: '외부 AI 분석', description: '분석용 프롬프트를 만들어 외부 AI 결과(JSON)를 가져오기' },
]

// 일괄 분석 항목 → 직접 입력 기준 정보 항목
const STANDARD_MAPPING: Array<{
  key: keyof Omit<SceneContinuityStandard, 'projectId'>
  label: string
  from: BulkFieldKey[]
}> = [
  { key: 'characterName', label: '캐릭터명', from: ['character'] },
  { key: 'faceAppearance', label: '얼굴 및 외형 설명', from: ['age', 'face'] },
  { key: 'hairstyle', label: '헤어스타일', from: ['hair'] },
  { key: 'outfit', label: '의상', from: ['outfit'] },
  { key: 'background', label: '배경', from: ['location', 'timeOfDay'] },
  { key: 'lighting', label: '조명', from: ['lighting'] },
  { key: 'colorTone', label: '색감', from: ['colorTone'] },
  { key: 'aspectRatio', label: '화면 비율', from: ['aspectRatio'] },
]

function toSaved(
  projectId: string,
  sourcePrompt: string,
  analysis: BulkAnalysisState,
): SavedContinuityAnalysis {
  return {
    projectId,
    savedAt: new Date().toISOString(),
    method: analysis.method,
    sourcePrompt,
    intendedRowIds: analysis.intendedRowIds,
    scenes: analysis.scenes.map((scene) => ({
      label: scene.label,
      text: scene.text,
      isFlashback: scene.isFlashback,
      fields: Object.fromEntries(
        Object.entries(scene.fields).filter(([, field]) => field && field.value.trim()),
      ) as SavedContinuityAnalysis['scenes'][number]['fields'],
    })),
  }
}

function fromSaved(saved: SavedContinuityAnalysis): BulkAnalysisState {
  return {
    method: saved.method,
    intendedRowIds: saved.intendedRowIds,
    externalIssues: [],
    warnings: [],
    markerFound: true,
    analyzedText: saved.sourcePrompt,
    scenes: saved.scenes.map<AnalyzedScene>((scene, index) => ({
      id: `scene-${index + 1}`,
      label: scene.label,
      text: scene.text,
      isFlashback: scene.isFlashback,
      fields: scene.fields as AnalyzedScene['fields'],
    })),
  }
}

function formatSavedAt(value: string): string {
  return new Date(value).toLocaleString('ko-KR', {
    dateStyle: 'medium',
    timeStyle: 'short',
  })
}

type PendingConfirm =
  | { kind: 'save' }
  | {
      kind: 'standard'
      next: SceneContinuityStandard
      changes: Array<{ label: string; before: string; after: string }>
    }

function SceneContinuityCheck({
  projectId,
  standard,
  onSave,
  savedAnalysis,
  onSaveAnalysis,
}: SceneContinuityCheckProps) {
  const [mode, setMode] = useState<CheckMode>('auto')
  const [promptText, setPromptText] = useState(savedAnalysis?.sourcePrompt ?? '')
  const [analysis, setAnalysis] = useState<BulkAnalysisState | null>(() =>
    savedAnalysis ? fromSaved(savedAnalysis) : null,
  )
  const [pendingConfirm, setPendingConfirm] = useState<PendingConfirm | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [manualKey, setManualKey] = useState(0)
  const [inputCollapsed, setInputCollapsed] = useState(savedAnalysis !== undefined)
  const [analysisRun, setAnalysisRun] = useState(0)
  const isInputCollapsed = inputCollapsed && analysis !== null && mode !== 'manual'
  const isStale = analysis !== null && analysis.method === 'rule' && analysis.analyzedText !== promptText

  function runAnalysis(byBlankLines = false) {
    const split = byBlankLines ? splitByBlankLines(promptText) : splitScenes(promptText)
    const result = analyzeSplitResult(split)
    setAnalysis({
      scenes: result.scenes,
      warnings: result.warnings,
      markerFound: result.markerFound,
      method: 'rule',
      intendedRowIds: [],
      externalIssues: [],
      analyzedText: promptText,
    })
    setNotice(null)
    setAnalysisRun((current) => current + 1)
    // 장면 구분이 불명확하면 안내와 '빈 줄 기준 나누기'가 보이도록 입력 영역을 펼쳐 둔다.
    setInputCollapsed(result.markerFound && result.scenes.length >= 2)
  }

  function requestSave() {
    if (!analysis) {
      return
    }
    if (savedAnalysis) {
      setPendingConfirm({ kind: 'save' })
      return
    }
    commitSave()
  }

  function commitSave() {
    if (!analysis) {
      return
    }
    onSaveAnalysis(toSaved(projectId, promptText || analysis.analyzedText, analysis))
    setPendingConfirm(null)
    setNotice('분석 결과를 이 프로젝트에 저장했습니다. 원본 프롬프트와 프롬프트 버전 기록은 바꾸지 않았습니다.')
  }

  function requestApplyToStandard(sceneId: string) {
    const scene = analysis?.scenes.find((item) => item.id === sceneId)
    if (!scene) {
      return
    }
    const next: SceneContinuityStandard = {
      projectId,
      characterName: standard?.characterName ?? '',
      faceAppearance: standard?.faceAppearance ?? '',
      hairstyle: standard?.hairstyle ?? '',
      outfit: standard?.outfit ?? '',
      background: standard?.background ?? '',
      lighting: standard?.lighting ?? '',
      colorTone: standard?.colorTone ?? '',
      aspectRatio: standard?.aspectRatio ?? '',
      referenceName: standard?.referenceName ?? '',
    }
    const changes: Array<{ label: string; before: string; after: string }> = []
    for (const mapping of STANDARD_MAPPING) {
      const value = mapping.from
        .map((key) => scene.fields[key]?.value.trim() ?? '')
        .filter(Boolean)
        .join(', ')
      // 추출되지 않은 항목은 기존 기준 값을 그대로 둔다.
      if (value && value !== next[mapping.key]) {
        changes.push({ label: mapping.label, before: next[mapping.key], after: value })
        next[mapping.key] = value
      }
    }
    if (changes.length === 0) {
      setNotice(`${scene.label}에서 기준 정보로 바꿀 새 내용이 없습니다.`)
      return
    }
    setPendingConfirm({ kind: 'standard', next, changes })
  }

  return (
    <section className="panel continuity-check-panel">
      <div className="panel-heading continuity-heading">
        <div>
          <div className="eyebrow">
            <span className="eyebrow-line" /> FR-09 · SCENE CONTINUITY
          </div>
          <h2>장면 연속성 검사</h2>
          <p>장면마다 인물·의상·배경·촬영 설정이 이어지는지 프롬프트 문장을 기준으로 확인합니다.</p>
        </div>
      </div>

      <div className="continuity-disclaimer" role="note">
        실제 이미지나 영상 파일을 분석하지 않습니다. 프롬프트 문장에서 키워드와 패턴을 찾는 규칙 기반 보조
        기능이며, 생성형 AI가 판단한 결과가 아닙니다.
      </div>

      <div className="continuity-mode-tabs" role="tablist" aria-label="검사 방식 선택">
        {CHECK_MODES.map((item) => (
          <button
            key={item.id}
            id={`continuity-mode-${item.id}`}
            className={`continuity-mode-tab${mode === item.id ? ' is-active' : ''}`}
            type="button"
            role="tab"
            aria-selected={mode === item.id}
            aria-controls={`continuity-mode-panel-${item.id}`}
            tabIndex={mode === item.id ? 0 : -1}
            onClick={() => {
              if (item.id !== mode) {
                setInputCollapsed(false)
              }
              setMode(item.id)
            }}
            onKeyDown={(event) => {
              if (event.key !== 'ArrowRight' && event.key !== 'ArrowLeft') {
                return
              }
              const index = CHECK_MODES.findIndex((candidate) => candidate.id === mode)
              const offset = event.key === 'ArrowRight' ? 1 : -1
              const next = CHECK_MODES[(index + offset + CHECK_MODES.length) % CHECK_MODES.length]
              setInputCollapsed(false)
              setMode(next.id)
              document.getElementById(`continuity-mode-${next.id}`)?.focus()
            }}
          >
            <strong>{item.label}</strong>
            <span>{item.description}</span>
          </button>
        ))}
      </div>

      {savedAnalysis && (
        <p className="continuity-saved-note">
          저장된 일괄 분석: {formatSavedAt(savedAnalysis.savedAt)} · 장면 {savedAnalysis.scenes.length}개 ·{' '}
          {savedAnalysis.method === 'rule' ? '규칙 기반 분석' : '외부 AI 결과 반영'}
        </p>
      )}

      <div
        id="continuity-mode-panel-manual"
        role="tabpanel"
        aria-labelledby="continuity-mode-manual"
        hidden={mode !== 'manual'}
      >
        <ManualContinuityCheck
          key={manualKey}
          projectId={projectId}
          standard={standard}
          onSave={onSave}
        />
      </div>

      {mode !== 'manual' && analysis && (
        <div className="continuity-input-toggle-row">
          {isInputCollapsed ? (
            <div className="continuity-input-collapsed-bar">
              <dl>
                <div>
                  <dt>분석 방식</dt>
                  <dd>{analysis.method === 'rule' ? '규칙 기반 분석' : '외부 AI 결과 반영'}</dd>
                </div>
                <div>
                  <dt>분석 장면</dt>
                  <dd>{analysis.scenes.length}개</dd>
                </div>
                <div>
                  <dt>전체 프롬프트</dt>
                  <dd>{promptText.length.toLocaleString('ko-KR')}자</dd>
                </div>
              </dl>
              <div className="continuity-input-collapsed-actions">
                <button
                  className="button button-secondary"
                  type="button"
                  aria-expanded={false}
                  onClick={() => setInputCollapsed(false)}
                >
                  입력 영역 펼치기
                </button>
                {mode === 'auto' && (
                  <button
                    className="button button-primary"
                    type="button"
                    onClick={() => runAnalysis(false)}
                    disabled={!promptText.trim()}
                  >
                    다시 분석하기
                  </button>
                )}
              </div>
            </div>
          ) : (
            <button
              className="button button-secondary continuity-collapse-button"
              type="button"
              aria-expanded
              onClick={() => setInputCollapsed(true)}
            >
              입력 영역 접기
            </button>
          )}
        </div>
      )}

      <div
        id="continuity-mode-panel-auto"
        role="tabpanel"
        aria-labelledby="continuity-mode-auto"
        hidden={mode !== 'auto' || isInputCollapsed}
      >
        <PromptInputPanel
          promptText={promptText}
          onPromptChange={setPromptText}
          onAnalyze={() => runAnalysis(false)}
          onSplitByBlankLines={() => runAnalysis(true)}
          showBlankLineOption={analysis !== null && !analysis.markerFound && analysis.method === 'rule'}
          isStale={isStale}
        />
      </div>

      <div
        id="continuity-mode-panel-external"
        role="tabpanel"
        aria-labelledby="continuity-mode-external"
        hidden={mode !== 'external' || isInputCollapsed}
      >
        <ExternalAIPanel
          promptText={promptText}
          currentScenes={analysis?.scenes ?? []}
          onGoToInput={() => setMode('auto')}
          onApply={(scenes, issues, warnings) => {
            setAnalysis({
              scenes,
              warnings,
              markerFound: true,
              method: 'external-ai',
              intendedRowIds: [],
              externalIssues: issues,
              analyzedText: promptText,
            })
            setNotice(null)
            setAnalysisRun((current) => current + 1)
            setInputCollapsed(true)
          }}
        />
      </div>

      {mode !== 'manual' && analysis && (
        <>
          {notice && (
            <p className="bulk-notice" role="status">
              {notice}
            </p>
          )}
          <AnalysisResults
            key={analysisRun}
            analysis={analysis}
            onChange={(next) => {
              setAnalysis(next)
              setNotice(null)
            }}
            onSaveToProject={requestSave}
            onApplyToStandard={requestApplyToStandard}
            hasSavedAnalysis={savedAnalysis !== undefined}
          />
        </>
      )}

      {pendingConfirm?.kind === 'save' && savedAnalysis && (
        <ConfirmDialog
          title="저장된 분석 결과를 바꿀까요?"
          message={`이 프로젝트에는 ${formatSavedAt(savedAnalysis.savedAt)}에 저장한 분석 결과가 있습니다. 현재 분석 결과로 바꿉니다.`}
          detail="장면·생성 기록·프롬프트 버전 등 다른 프로젝트 데이터는 바뀌지 않습니다."
          confirmLabel="현재 결과로 저장"
          onConfirm={commitSave}
          onCancel={() => setPendingConfirm(null)}
        />
      )}

      {pendingConfirm?.kind === 'standard' && (
        <ConfirmDialog
          title="프로젝트 기준 정보에 반영할까요?"
          message={pendingConfirm.changes
            .map((change) => `${change.label}: ${change.before || '(비어 있음)'} → ${change.after}`)
            .join('\n')}
          detail="'직접 입력' 방식의 기준 정보만 바뀝니다. 원본 프롬프트와 장면 정보는 바뀌지 않습니다."
          confirmLabel="기준 정보에 반영"
          onConfirm={() => {
            onSave(pendingConfirm.next)
            setManualKey((current) => current + 1)
            setPendingConfirm(null)
            setNotice(`기준 정보 ${pendingConfirm.changes.length}개 항목을 반영했습니다. '직접 입력' 탭에서 확인할 수 있습니다.`)
          }}
          onCancel={() => setPendingConfirm(null)}
        />
      )}
    </section>
  )
}

export default SceneContinuityCheck
