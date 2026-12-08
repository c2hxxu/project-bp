import { useState } from 'react'
import {
  inspectPrompt,
  type PromptCheckItem,
  type PromptCheckStatus,
  type PromptInspectionResult,
} from '../data/promptInspector'
import {
  getRelatedFailures,
  type RelatedFailure,
} from '../data/failureMemory'
import PromptVersionManager from './PromptVersionManager'
import { MODEL_PURPOSES } from '../data/modelComparison'
import type {
  CreditGuardData,
  CreditGuardDataUpdater,
  PlanTier,
} from '../types'
import type { ScreenId } from './screens'
import ProFeatureNotice from './ProFeatureNotice'

type PromptCheckPageProps = {
  data: CreditGuardData
  currentPlan: PlanTier
  onDataChange: (update: CreditGuardDataUpdater) => void
  onNavigate: (screen: ScreenId) => void
}

const STATUS_LABELS: Record<PromptCheckStatus, string> = {
  pass: '확인됨',
  review: '확인 필요',
  risk: '잠재 위험',
  skipped: '조건상 제외',
}

const FREE_PROMPT_CHECK_IDS = new Set([
  'consistency',
  'camera',
  'subject',
  'duration',
  'background',
])

function getPlanPromptInspection(
  inspection: PromptInspectionResult,
  currentPlan: PlanTier,
): PromptInspectionResult {
  if (currentPlan === 'Pro') {
    return inspection
  }

  const items = inspection.items.filter((item) =>
    FREE_PROMPT_CHECK_IDS.has(item.id),
  )
  const applicableItems = items.filter((item) => item.status !== 'skipped')
  const confirmedItems = applicableItems.filter((item) => item.status === 'pass')
  const reviewItems = applicableItems.filter((item) => item.status === 'review')
  const riskItems = applicableItems.filter((item) => item.status === 'risk')
  const suggestions = [
    ...new Set(
      applicableItems
        .filter((item) => item.status !== 'pass' && item.suggestion !== '')
        .map((item) => `- ${item.title}: ${item.suggestion}`),
    ),
  ]
  const suggestionSuffix = inspection.suggestions.length
    ? `\n\n[보완 제안]\n${inspection.suggestions.join('\n')}`
    : ''
  const originalPrompt = suggestionSuffix &&
    inspection.improvedPrompt.endsWith(suggestionSuffix)
    ? inspection.improvedPrompt.slice(0, -suggestionSuffix.length)
    : inspection.improvedPrompt

  return {
    ...inspection,
    items,
    confirmedItems,
    reviewItems,
    riskItems,
    applicableCount: applicableItems.length,
    completionRate:
      applicableItems.length > 0
        ? Math.round((confirmedItems.length / applicableItems.length) * 100)
        : 0,
    riskExpressions: [...new Set(riskItems.flatMap((item) => item.expressions))],
    suggestions,
    improvedPrompt: suggestions.length
      ? `${originalPrompt}\n\n[보완 제안]\n${suggestions.join('\n')}`
      : originalPrompt,
  }
}

function getItemStatusClass(status: PromptCheckStatus): string {
  return `prompt-item-status ${status}`
}

function getPromptItemClass(item: PromptCheckItem): string {
  return `prompt-check-item ${item.status}`
}

function formatKrw(amount: number): string {
  return new Intl.NumberFormat('ko-KR', {
    style: 'currency',
    currency: 'KRW',
    maximumFractionDigits: 0,
  }).format(amount)
}

function formatDate(value: string): string {
  const date = new Date(`${value.slice(0, 10)}T00:00:00`)
  return Number.isNaN(date.getTime())
    ? '날짜 확인 필요'
    : new Intl.DateTimeFormat('ko-KR', {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
      }).format(date)
}

function FailureMemoryResults({
  failures,
  totalCount,
  onNavigate,
}: {
  failures: RelatedFailure[]
  totalCount: number
  onNavigate: (screen: ScreenId) => void
}) {
  const isLimited = totalCount > failures.length
  return (
    <section className="panel prompt-failure-memory-results">
      <div className="panel-heading">
        <div>
          <h2>과거 실패 사례 기억</h2>
          <p>키워드/태그가 직접 일치하거나 모델·목적·조건 중 2개 이상 일치한 기록입니다.</p>
        </div>
        <span className="failure-memory-count">
          {failures.length}건{isLimited ? ` / 관련 ${totalCount}건` : ''}
        </span>
      </div>
      {isLimited && (
        <ProFeatureNotice
          compact
          title="Free 모드에서는 관련 실패 사례 1건만 표시합니다."
          description="Pro 체험에서는 조건에 맞는 개인 실패 기억 전체를 확인할 수 있습니다."
          onNavigate={onNavigate}
        />
      )}
      {failures.length > 0 ? (
        <div className="prompt-failure-memory-list">
          {failures.map((failure) => {
            const recordDate =
              failure.record.createdAt ?? failure.generation.createdAt
            return (
              <article className="prompt-failure-memory-card" key={failure.record.id}>
                <div className="prompt-failure-memory-top">
                  <div>
                    <span className="failure-type-badge">
                      {failure.record.failureType}
                    </span>
                    <h3>
                      {failure.model?.platformName ?? '플랫폼 정보 없음'} ·{' '}
                      {failure.model?.modelName ?? '모델 정보 없음'}
                    </h3>
                    <p>
                      {failure.project?.name ?? '프로젝트 정보 없음'} /{' '}
                      {failure.scene?.name ?? '장면 정보 없음'} ·{' '}
                      {formatDate(recordDate)}
                    </p>
                  </div>
                  <div className="failure-record-cost">
                    <strong>{formatKrw(failure.generation.costKrw)}</strong>
                    <span>
                      {failure.generation.creditsUsed.toLocaleString('ko-KR')} 크레딧 손실
                    </span>
                  </div>
                </div>
                <div className="failure-match-reasons">
                  <strong>일치 조건</strong>
                  <ul>
                    {failure.matchReasons.map((reason) => (
                      <li key={reason}>{reason}</li>
                    ))}
                  </ul>
                </div>
                <div className="failure-memory-details">
                  <div>
                    <strong>당시 실패 원인</strong>
                    <p>{failure.record.cause}</p>
                  </div>
                  <div>
                    <strong>저장된 개선 방안</strong>
                    <p>{failure.record.improvement}</p>
                  </div>
                  <details>
                    <summary>당시 프롬프트 보기</summary>
                    <p>{failure.record.prompt}</p>
                  </details>
                </div>
                {(failure.record.tags?.length ?? 0) > 0 && (
                  <div className="failure-record-tags">
                    {failure.record.tags?.map((tag) => (
                      <span className="failure-memory-tag" key={tag}>{tag}</span>
                    ))}
                  </div>
                )}
              </article>
            )
          })}
        </div>
      ) : (
        <div className="prompt-no-related-failures">
          <strong>관련 실패 기록이 없습니다.</strong>
          <span>
            같은 모델·목적·조건의 조합이나 관련 키워드/태그가 기록에 없습니다.
            실패를 경험한 뒤 실패 기록 화면에서 저장하면 이후 검사에 참고됩니다.
          </span>
        </div>
      )}
      <p className="failure-memory-disclaimer">
        이 결과는 명시된 조건과 키워드의 규칙 기반 비교이며, 의미 기반 유사도 분석이 아닙니다.
        손실 비용은 연결된 생성 기록을 그대로 표시하고 별도 합산하지 않습니다.
      </p>
    </section>
  )
}

function PromptCheckPage({
  data,
  currentPlan,
  onDataChange,
  onNavigate,
}: PromptCheckPageProps) {
  const [modelId, setModelId] = useState(data.models[0]?.id ?? '')
  const [productionPurpose, setProductionPurpose] = useState('')
  const [videoLength, setVideoLength] = useState(
    data.models[0] ? String(data.models[0].videoLengthSeconds) : '',
  )
  const [personAppears, setPersonAppears] = useState(false)
  const [usesReferenceImage, setUsesReferenceImage] = useState(false)
  const [includesDialogue, setIncludesDialogue] = useState(false)
  const [cameraMovementNeeded, setCameraMovementNeeded] = useState(false)
  const [prompt, setPrompt] = useState('')
  const [analysis, setAnalysis] = useState<PromptInspectionResult | null>(null)
  const [promptError, setPromptError] = useState('')
  const [criteriaError, setCriteriaError] = useState('')
  const [modelLengthDrafts, setModelLengthDrafts] = useState<
    Record<string, string>
  >({})
  const [lengthLimitError, setLengthLimitError] = useState('')
  const [lengthLimitNotice, setLengthLimitNotice] = useState('')
  const [copyNotice, setCopyNotice] = useState('')
  const [manualChecklist, setManualChecklist] = useState<string[]>([])
  const [failureKeywords, setFailureKeywords] = useState('')
  const [selectedFailureTags, setSelectedFailureTags] = useState<string[]>([])
  const [relatedFailures, setRelatedFailures] = useState<RelatedFailure[]>([])
  const [relatedFailureCount, setRelatedFailureCount] = useState(0)

  const selectedModel = data.models.find((model) => model.id === modelId)
  const configuredLengthLimit =
    modelId !== ''
      ? data.userSettings.promptLengthLimitsByModel?.[modelId] ?? null
      : null
  const lengthLimitDraft = modelId
    ? modelLengthDrafts[modelId] ?? String(configuredLengthLimit ?? '')
    : ''
  const desiredVideoLength = Number(videoLength)
  const videoLengthIsValid =
    videoLength.trim() !== '' &&
    Number.isFinite(desiredVideoLength) &&
    desiredVideoLength > 0
  const modelPurposeIsSupported =
    selectedModel?.supportedPurposes?.includes(productionPurpose) ?? false
  const applicableItems =
    analysis?.items.filter((item) => item.status !== 'skipped') ?? []
  const availableFailureTags = [
    ...new Set(
      data.failureRecords
        .flatMap((record) => record.tags ?? [])
        .filter((tag) => tag.trim()),
    ),
  ]
  const checkedFinalItemCount =
    applicableItems.filter((item) => manualChecklist.includes(item.id)).length +
    relatedFailures.filter((failure) =>
      manualChecklist.includes(`failure-memory-${failure.record.id}`),
    ).length
  const allFinalItemsChecked =
    applicableItems.length > 0 &&
    applicableItems.every((item) => manualChecklist.includes(item.id)) &&
    relatedFailures.every((failure) =>
      manualChecklist.includes(`failure-memory-${failure.record.id}`),
    )

  function invalidateAnalysis() {
    setAnalysis(null)
    setRelatedFailures([])
    setRelatedFailureCount(0)
    setManualChecklist([])
    setCopyNotice('')
  }

  function handleModelChange(nextModelId: string) {
    const nextModel = data.models.find((model) => model.id === nextModelId)
    setModelId(nextModelId)
    setVideoLength(
      nextModel ? String(nextModel.videoLengthSeconds) : '',
    )
    setLengthLimitError('')
    setLengthLimitNotice('')
    setCriteriaError('')
    invalidateAnalysis()
  }

  function handleLengthLimitDraftChange(value: string) {
    if (!modelId) {
      return
    }
    setModelLengthDrafts((current) => ({ ...current, [modelId]: value }))
    setLengthLimitError('')
    setLengthLimitNotice('')
    invalidateAnalysis()
  }

  function handleSaveLengthLimit() {
    if (!modelId || !selectedModel) {
      setLengthLimitError('먼저 검사할 AI 모델을 선택해 주세요.')
      return
    }
    if (lengthLimitDraft.trim() !== '') {
      const parsedLimit = Number(lengthLimitDraft)
      if (!Number.isSafeInteger(parsedLimit) || parsedLimit <= 0) {
        setLengthLimitError('모델 제한은 1 이상의 정수로 입력해 주세요.')
        setLengthLimitNotice('')
        return
      }
      onDataChange((currentData) => ({
        ...currentData,
        userSettings: {
          ...currentData.userSettings,
          promptLengthLimitsByModel: {
            ...currentData.userSettings.promptLengthLimitsByModel,
            [modelId]: parsedLimit,
          },
        },
      }))
      setLengthLimitNotice(
        `${selectedModel.modelName}의 제한 ${parsedLimit.toLocaleString('ko-KR')}자를 저장했습니다.`,
      )
    } else {
      onDataChange((currentData) => {
        const promptLengthLimitsByModel = {
          ...currentData.userSettings.promptLengthLimitsByModel,
        }
        delete promptLengthLimitsByModel[modelId]
        return {
          ...currentData,
          userSettings: {
            ...currentData.userSettings,
            promptLengthLimitsByModel,
          },
        }
      })
      setLengthLimitNotice('모델별 프롬프트 길이 제한을 미설정으로 변경했습니다.')
    }
    setLengthLimitError('')
    invalidateAnalysis()
  }

  function handleRunInspection() {
    setPromptError('')
    setCriteriaError('')
    setCopyNotice('')
    setManualChecklist([])

    if (!prompt.trim()) {
      setPromptError('검사할 프롬프트를 입력해 주세요.')
      setAnalysis(null)
      return
    }
    if (!selectedModel) {
      setCriteriaError('검사할 AI 모델을 선택해 주세요.')
      setAnalysis(null)
      return
    }
    if (!productionPurpose) {
      setCriteriaError('영상 제작 목적을 선택해 주세요.')
      setAnalysis(null)
      return
    }
    if (!videoLengthIsValid) {
      setCriteriaError('영상 길이는 0보다 큰 유효한 숫자여야 합니다.')
      setAnalysis(null)
      return
    }

    const inspection = inspectPrompt({
        prompt,
        productionPurpose,
        desiredVideoLengthSeconds: desiredVideoLength,
        modelVideoLengthSeconds: selectedModel.videoLengthSeconds,
        personAppears,
        usesReferenceImage,
        includesDialogue,
        cameraMovementNeeded,
        promptLengthLimit: configuredLengthLimit,
      })
    setAnalysis(getPlanPromptInspection(inspection, currentPlan))
    const matchingFailures = getRelatedFailures(data, {
        modelId,
        productionPurpose,
        prompt,
        keywords: failureKeywords,
        selectedTags: selectedFailureTags,
        conditions: {
          videoLengthSeconds: desiredVideoLength,
          personAppears,
          usesReferenceImage,
          includesDialogue,
          cameraMovementNeeded,
        },
      })
    setRelatedFailureCount(matchingFailures.length)
    setRelatedFailures(
      currentPlan === 'Pro' ? matchingFailures : matchingFailures.slice(0, 1),
    )
  }

  async function handleCopyImprovedPrompt() {
    if (!analysis) {
      return
    }
    if (!navigator.clipboard?.writeText) {
      setCopyNotice('이 브라우저에서는 클립보드 복사를 사용할 수 없습니다.')
      return
    }
    try {
      await navigator.clipboard.writeText(analysis.improvedPrompt)
      setCopyNotice(
        analysis.suggestions.length > 0
          ? '보완 제안이 포함된 프롬프트를 복사했습니다.'
          : '추가 제안은 없으며 입력한 프롬프트를 복사했습니다.',
      )
    } catch (error) {
      setCopyNotice(
        error instanceof Error
          ? `복사하지 못했습니다: ${error.message}`
          : '클립보드에 복사하지 못했습니다. 권한을 확인해 주세요.',
      )
    }
  }

  function toggleManualChecklist(itemId: string) {
    setManualChecklist((current) =>
      current.includes(itemId)
        ? current.filter((id) => id !== itemId)
        : [...current, itemId],
    )
  }

  function updatePrompt(value: string) {
    setPrompt(value)
    setPromptError('')
    invalidateAnalysis()
  }

  function updatePurpose(value: string) {
    setProductionPurpose(value)
    setCriteriaError('')
    invalidateAnalysis()
  }

  function handleLoadSavedPrompt(content: string, savedModelId: string) {
    setPrompt(content)
    setPromptError('')
    if (data.models.some((model) => model.id === savedModelId)) {
      handleModelChange(savedModelId)
    } else {
      setModelId(savedModelId)
      setVideoLength('')
      invalidateAnalysis()
    }
  }

  const statusCards = analysis
    ? [
        {
          label: '확인된 항목',
          count: analysis.confirmedItems.length,
          status: 'pass',
        },
        {
          label: '확인이 필요한 항목',
          count: analysis.reviewItems.length,
          status: 'review',
        },
        {
          label: '잠재 위험 항목',
          count: analysis.riskItems.length,
          status: 'risk',
        },
      ]
    : []

  return (
    <div className="prompt-check-page">
      <div className="page-heading-block prompt-page-heading">
        <div>
          <div className="eyebrow">
            <span className="eyebrow-line" /> FR-07 · FR-10 · PROMPT PRE-CHECK
          </div>
          <h1>프롬프트 사전 검사</h1>
          <p className="page-lead">
            생성하기 전에 빠진 조건과 상충 표현을 규칙 기반으로 점검합니다.
          </p>
        </div>
        <div className="page-heading-actions">
          <button
            className="button button-secondary"
            type="button"
            onClick={() => onNavigate('projects')}
          >
            생성 결과 기록
          </button>
          <button
            className="button button-secondary"
            type="button"
            onClick={() => onNavigate('failure-log')}
          >
            실패 기억
          </button>
        </div>
      </div>

      {currentPlan === 'Free' && (
        <ProFeatureNotice
          compact
          title="Free 기본 검사는 핵심 5개 항목을 적용합니다."
          description="텍스트·워터마크, 모델별 길이 제한, 상충·모호 표현 등 확장 검사는 Pro 체험에서 사용할 수 있습니다."
          onNavigate={onNavigate}
        />
      )}

      <div className="prompt-rule-notice" role="note">
        <span aria-hidden="true">i</span>
        <div>
          <strong>규칙 기반 검사입니다. AI 의미 분석이나 생성 성공률 예측이 아닙니다.</strong>
          <p>
            정해진 한국어·영어 키워드만 확인하므로 문맥을 완전히 이해하지 못합니다.
            확인 필요·잠재 위험 항목은 직접 검토해 주세요.
          </p>
        </div>
      </div>

      <div className="prompt-workspace">
        <section className="panel prompt-input-panel">
          <div className="panel-heading">
            <div>
              <h2>제작 조건과 프롬프트</h2>
              <p>선택한 조건에 해당하는 검사 항목만 적용합니다.</p>
            </div>
          </div>

          <div className="prompt-condition-grid">
            <div className="calculator-field field-full">
              <label htmlFor="prompt-model">사용할 AI 모델</label>
              {data.models.length > 0 ? (
                <select
                  id="prompt-model"
                  value={modelId}
                  onChange={(event) => handleModelChange(event.target.value)}
                >
                  <option value="">모델 선택</option>
                  {data.models.map((model) => (
                    <option key={model.id} value={model.id}>
                      {model.platformName} · {model.modelName}
                      {(model.dataOrigin ?? data.dataOrigin) === 'sample' &&
                      !model.modelName.includes('예시')
                        ? ' (예시)'
                        : ''}
                    </option>
                  ))}
                </select>
              ) : (
                <div className="prompt-no-model">
                  <span>등록된 모델이 없습니다.</span>
                  <button
                    className="text-button"
                    type="button"
                    onClick={() => onNavigate('models')}
                  >
                    모델 추가하기 <span aria-hidden="true">→</span>
                  </button>
                </div>
              )}
              {selectedModel && productionPurpose && !modelPurposeIsSupported && (
                <span className="prompt-field-note warning">
                  선택 목적이 모델 정보의 지원 목적에 없습니다. 모델 정보가 예시이거나 미입력일 수 있으니 직접 확인하세요.
                </span>
              )}
            </div>

            <div className="calculator-field">
              <label htmlFor="prompt-purpose">영상 제작 목적</label>
              <select
                id="prompt-purpose"
                value={productionPurpose}
                onChange={(event) => updatePurpose(event.target.value)}
                aria-invalid={Boolean(criteriaError && !productionPurpose)}
              >
                <option value="">목적 선택</option>
                {MODEL_PURPOSES.map((purpose) => (
                  <option key={purpose} value={purpose}>
                    {purpose}
                  </option>
                ))}
              </select>
            </div>
            <div className="calculator-field">
              <label htmlFor="prompt-video-length">영상 길이</label>
              <div className="input-with-unit">
                <input
                  id="prompt-video-length"
                  type="number"
                  min="0"
                  step="any"
                  value={videoLength}
                  onChange={(event) => {
                    setVideoLength(event.target.value)
                    setCriteriaError('')
                    invalidateAnalysis()
                  }}
                  aria-invalid={Boolean(criteriaError && !videoLengthIsValid)}
                />
                <span>초</span>
              </div>
            </div>
            <label className="prompt-condition-toggle">
              <input
                type="checkbox"
                checked={personAppears}
                onChange={(event) => {
                  setPersonAppears(event.target.checked)
                  invalidateAnalysis()
                }}
              />
              <span>인물이 등장합니다</span>
            </label>
            <label className="prompt-condition-toggle">
              <input
                type="checkbox"
                checked={usesReferenceImage}
                onChange={(event) => {
                  setUsesReferenceImage(event.target.checked)
                  invalidateAnalysis()
                }}
              />
              <span>레퍼런스 이미지를 사용합니다</span>
            </label>
            <label className="prompt-condition-toggle">
              <input
                type="checkbox"
                checked={includesDialogue}
                onChange={(event) => {
                  setIncludesDialogue(event.target.checked)
                  invalidateAnalysis()
                }}
              />
              <span>대사가 포함됩니다</span>
            </label>
            <label className="prompt-condition-toggle">
              <input
                type="checkbox"
                checked={cameraMovementNeeded}
                onChange={(event) => {
                  setCameraMovementNeeded(event.target.checked)
                  invalidateAnalysis()
                }}
              />
              <span>카메라 움직임이 필요합니다</span>
            </label>
          </div>

          {selectedModel && currentPlan === 'Pro' && (
            <div className="prompt-length-settings">
              <div className="prompt-length-settings-copy">
                <strong>모델별 프롬프트 길이 제한 설정</strong>
                <span>
                  공식 안내를 확인해 문자 수 제한을 입력하세요. 비워 두면 제한을 미설정합니다.
                </span>
              </div>
              <div className="prompt-length-settings-controls">
                <div className="input-with-unit">
                  <input
                    id="prompt-length-limit"
                    aria-label="모델별 프롬프트 문자 수 제한"
                    type="number"
                    min="1"
                    step="1"
                    inputMode="numeric"
                    placeholder="예: 2000"
                    value={lengthLimitDraft}
                    onChange={(event) =>
                      handleLengthLimitDraftChange(event.target.value)
                    }
                    aria-invalid={Boolean(lengthLimitError)}
                  />
                  <span>자</span>
                </div>
                <button
                  className="button button-secondary"
                  type="button"
                  onClick={handleSaveLengthLimit}
                >
                  제한 저장
                </button>
              </div>
              <span className="prompt-field-note">
                현재 저장된 제한:{' '}
                {configuredLengthLimit === null
                  ? '미설정'
                  : `${configuredLengthLimit.toLocaleString('ko-KR')}자`}
                {' · '}문자 수 기준이며 실제 토큰·플랫폼 기준과 다를 수 있습니다.
              </span>
              {lengthLimitError && (
                <span className="field-error">{lengthLimitError}</span>
              )}
              {lengthLimitNotice && (
                <span className="prompt-field-note" role="status">
                  {lengthLimitNotice}
                </span>
              )}
            </div>
          )}
          {selectedModel && currentPlan === 'Free' && (
            <p className="form-helper">
              모델별 프롬프트 길이 제한 설정과 검사는 Pro 체험의 확장 검사에 포함됩니다.
            </p>
          )}

          <div className="calculator-field prompt-body-field">
            <label htmlFor="prompt-body">프롬프트 본문</label>
            <textarea
              id="prompt-body"
              rows={9}
              value={prompt}
              onChange={(event) => updatePrompt(event.target.value)}
              aria-invalid={Boolean(promptError)}
              placeholder="검사할 한국어 또는 영어 프롬프트를 입력하세요."
            />
            <div className="prompt-body-meta">
              <span>
                {prompt.trim() ? [...prompt].length.toLocaleString('ko-KR') : '0'}자 입력
              </span>
              <span>모델 제한은 위에서 확인·설정</span>
            </div>
            {promptError && (
              <span className="field-error" role="alert">
                {promptError}
              </span>
            )}
          </div>

          <section className="prompt-memory-settings">
            <div>
              <strong>개인 실패 기억 비교 조건</strong>
              <span>
                등록된 실패 기록을 선택 모델·제작 목적·조건과 키워드로 비교합니다.
              </span>
            </div>
            <div className="calculator-field">
              <label htmlFor="failure-memory-keywords">
                과거 실패 관련 키워드 (쉼표로 구분, 선택)
              </label>
              <input
                id="failure-memory-keywords"
                type="text"
                value={failureKeywords}
                onChange={(event) => {
                  setFailureKeywords(event.target.value)
                  invalidateAnalysis()
                }}
                placeholder="예: 기자, 얼굴 일관성"
              />
            </div>
            <fieldset className="failure-tag-fieldset">
              <legend>비교할 저장 태그</legend>
              {availableFailureTags.length > 0 ? (
                <div className="failure-tag-choices">
                  {availableFailureTags.map((tag) => (
                    <label className="failure-tag-choice" key={tag}>
                      <input
                        type="checkbox"
                        checked={selectedFailureTags.includes(tag)}
                        onChange={(event) => {
                          setSelectedFailureTags((current) =>
                            event.target.checked
                              ? [...current, tag]
                              : current.filter((value) => value !== tag),
                          )
                          invalidateAnalysis()
                        }}
                      />
                      <span>{tag}</span>
                    </label>
                  ))}
                </div>
              ) : (
                <span className="form-helper">
                  저장된 실패 태그가 없습니다. 실패 기록에 태그를 추가하면 선택할 수 있습니다.
                </span>
              )}
            </fieldset>
          </section>

          {criteriaError && (
            <p className="prompt-form-error" role="alert">
              {criteriaError}
            </p>
          )}
          <button
            className="button button-primary prompt-run-button"
            type="button"
            onClick={handleRunInspection}
          >
            프롬프트 검사 실행
          </button>
        </section>

        <section className="prompt-results-column" aria-live="polite">
          {!analysis ? (
            <div className="panel prompt-results-empty">
              <div className="prompt-empty-icon" aria-hidden="true">✓</div>
              <strong>검사 결과가 여기에 표시됩니다</strong>
              <span>
                제작 조건과 프롬프트를 입력한 뒤 검사를 실행하세요.
              </span>
              <span>프롬프트는 이 검사 과정에서 외부 API로 전송되지 않습니다.</span>
            </div>
          ) : (
            <>
              <section className="panel prompt-analysis-summary">
                <div className="prompt-analysis-heading">
                  <div>
                    <span className="prompt-analysis-kicker">RULE-BASED REVIEW</span>
                    <h2>검사 결과</h2>
                    <p>
                      {selectedModel?.platformName} · {selectedModel?.modelName} ·{' '}
                      {productionPurpose} · {desiredVideoLength}초
                    </p>
                  </div>
                  <div
                    className="prompt-completion-rate"
                    role="img"
                    aria-label={`검사 항목 충족률 ${analysis.completionRate}퍼센트`}
                  >
                    <strong>{analysis.completionRate}%</strong>
                    <span>항목 충족률</span>
                  </div>
                </div>
                <div className="prompt-completion-track" role="progressbar"
                  aria-label="적용 가능한 검사 항목 중 확인된 항목 비율"
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuenow={analysis.completionRate}
                >
                  <span style={{ width: `${analysis.completionRate}%` }} />
                </div>
                <p className="prompt-completion-note">
                  확인된 항목 {analysis.confirmedItems.length} / 적용 항목{' '}
                  {analysis.applicableCount} · 실제 영상 생성 성공률이 아닙니다.
                </p>
                <div className="prompt-status-cards">
                  {statusCards.map((card) => (
                    <article
                      className={`prompt-status-card ${card.status}`}
                      key={card.status}
                    >
                      <span>{card.label}</span>
                      <strong>{card.count}</strong>
                    </article>
                  ))}
                </div>
              </section>

              <section className="panel prompt-item-results">
                <div className="panel-heading">
                  <div>
                    <h2>검사 항목별 결과</h2>
                    <p>조건과 일치하지 않는 항목은 검사에서 제외됩니다.</p>
                  </div>
                </div>
                <ul className="prompt-check-list">
                  {analysis.items.map((item) => (
                    <li className={getPromptItemClass(item)} key={item.id}>
                      <div className="prompt-check-item-heading">
                        <strong>{item.title}</strong>
                        <span className={getItemStatusClass(item.status)}>
                          {STATUS_LABELS[item.status]}
                        </span>
                      </div>
                      <p>{item.reason}</p>
                    </li>
                  ))}
                </ul>
              </section>

              <FailureMemoryResults
                failures={relatedFailures}
                totalCount={relatedFailureCount}
                onNavigate={onNavigate}
              />

              <section className="panel prompt-risk-panel">
                <div className="panel-heading">
                  <div>
                    <h2>잠재적 위험 표현</h2>
                    <p>정해진 상충·모호 표현 규칙에서 감지한 내용입니다.</p>
                  </div>
                </div>
                {analysis.riskExpressions.length > 0 ? (
                  <ul className="prompt-risk-list">
                    {analysis.riskExpressions.map((expression) => (
                      <li key={expression}>{expression}</li>
                    ))}
                  </ul>
                ) : (
                  <p className="prompt-no-risk">
                    사전 정의된 위험 표현을 찾지 못했습니다. 모든 문맥이 안전하다는 뜻은 아닙니다.
                  </p>
                )}
              </section>

              <section className="panel prompt-improvement-panel">
                <div className="panel-heading">
                  <div>
                    <h2>규칙 기반 개선 문구</h2>
                    <p>
                      기존 프롬프트에 검사 결과의 보완 제안을 덧붙인 초안입니다.
                    </p>
                  </div>
                  <button
                    className="button button-secondary prompt-copy-button"
                    type="button"
                    onClick={() => void handleCopyImprovedPrompt()}
                  >
                    문구 복사
                  </button>
                </div>
                <textarea
                  className="prompt-improved-text"
                  rows={7}
                  value={analysis.improvedPrompt}
                  readOnly
                  aria-label="규칙 기반 개선 문구"
                />
                {analysis.suggestions.length === 0 && (
                  <p className="prompt-no-suggestions">
                    추가 보완 제안은 없습니다. 키워드 검사 결과만으로 충분하다고 판단하지 말고 최종 내용을 확인하세요.
                  </p>
                )}
                {copyNotice && (
                  <p className="prompt-copy-notice" role="status">
                    {copyNotice}
                  </p>
                )}
              </section>

              <section className="panel prompt-final-checklist">
                <div className="panel-heading">
                  <div>
                    <h2>생성 전 최종 체크리스트</h2>
                    <p>각 내용을 직접 확인한 뒤 체크하세요.</p>
                  </div>
                  <span>
                    {checkedFinalItemCount} /{' '}
                    {applicableItems.length + relatedFailures.length} 확인
                  </span>
                </div>
                <div className="prompt-final-check-items">
                  {applicableItems.map((item) => (
                    <label className="prompt-final-check" key={item.id}>
                      <input
                        type="checkbox"
                        checked={manualChecklist.includes(item.id)}
                        onChange={() => toggleManualChecklist(item.id)}
                      />
                      <span>{item.title} 직접 확인</span>
                    </label>
                  ))}
                  {relatedFailures.map((failure) => {
                    const checklistId = `failure-memory-${failure.record.id}`
                    return (
                      <label className="prompt-final-check failure-memory-check" key={checklistId}>
                        <input
                          type="checkbox"
                          checked={manualChecklist.includes(checklistId)}
                          onChange={() => toggleManualChecklist(checklistId)}
                        />
                        <span>
                          과거 실패 확인 · {failure.record.failureType} ·{' '}
                          {failure.model?.platformName ?? '모델'} 개선 방안 반영
                        </span>
                      </label>
                    )
                  })}
                </div>
                {allFinalItemsChecked && (
                  <p className="prompt-final-ready" role="status">
                    모든 체크 항목을 직접 확인했습니다. 그래도 실제 생성 결과를 보장하지는 않습니다.
                  </p>
                )}
              </section>
            </>
          )}
        </section>
      </div>
      <PromptVersionManager
        data={data}
        prompt={prompt}
        modelId={modelId}
        onDataChange={onDataChange}
        onLoadPrompt={handleLoadSavedPrompt}
      />
    </div>
  )
}

export default PromptCheckPage
