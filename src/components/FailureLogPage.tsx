import { useMemo, useState } from 'react'
import { MODEL_PURPOSES } from '../data/modelComparison'
import type {
  CreditGuardData,
  CreditGuardDataUpdater,
  FailureConditions,
  FailureRecord,
  FailureType,
  GenerationRecord,
  PlanTier,
} from '../types'
import type { ScreenId } from './screens'
import { ConfirmDialog } from './ProjectDialogs'
import ProFeatureNotice from './ProFeatureNotice'

type FailureLogPageProps = {
  data: CreditGuardData
  currentPlan: PlanTier
  onDataChange: (update: CreditGuardDataUpdater) => void
  onNavigate: (screen: ScreenId) => void
}

const FAILURE_TYPES: FailureType[] = [
  '인물 외형 불일치',
  '의상 변경',
  '카메라 움직임 오류',
  '촬영 대상 오류',
  '배경 및 색감 불일치',
  '대사 및 립싱크 오류',
  '부자연스러운 움직임',
  '원하지 않는 객체 생성',
  '기타',
]

function createId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `failure-${crypto.randomUUID()}`
  }
  return `failure-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`
}

function getLocalDate(): string {
  const now = new Date()
  return [
    now.getFullYear(),
    String(now.getMonth() + 1).padStart(2, '0'),
    String(now.getDate()).padStart(2, '0'),
  ].join('-')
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

function getOriginLabel(record: FailureRecord, data: CreditGuardData): string {
  return (record.dataOrigin ?? data.dataOrigin) === 'sample' ? '예시' : '내 기록'
}

function FailureRecordForm({
  data,
  record,
  generations,
  onSave,
  onClose,
}: {
  data: CreditGuardData
  record: FailureRecord | null
  generations: GenerationRecord[]
  onSave: (record: FailureRecord) => void
  onClose: () => void
}) {
  const editingGeneration = data.generationRecords.find(
    (generation) => generation.id === record?.generationRecordId,
  )
  const defaultGeneration = editingGeneration ?? generations[0]
  const defaultModel = data.models.find(
    (model) => model.id === defaultGeneration?.modelId,
  )
  const [generationRecordId, setGenerationRecordId] = useState(
    record?.generationRecordId ?? defaultGeneration?.id ?? '',
  )
  const [failureType, setFailureType] = useState(
    record?.failureType ?? '기타',
  )
  const [prompt, setPrompt] = useState(record?.prompt ?? '')
  const [cause, setCause] = useState(record?.cause ?? '')
  const [improvement, setImprovement] = useState(record?.improvement ?? '')
  const [productionPurpose, setProductionPurpose] = useState(
    record?.productionPurpose ?? '',
  )
  const [tagsDraft, setTagsDraft] = useState((record?.tags ?? []).join(', '))
  const [createdAt, setCreatedAt] = useState(
    record?.createdAt ?? editingGeneration?.createdAt ?? getLocalDate(),
  )
  const [videoLength, setVideoLength] = useState(
    String(
      record?.conditions?.videoLengthSeconds ??
        defaultModel?.videoLengthSeconds ??
        '',
    ),
  )
  const [conditions, setConditions] = useState<FailureConditions>({
    personAppears: record?.conditions?.personAppears ?? false,
    usesReferenceImage: record?.conditions?.usesReferenceImage ?? false,
    includesDialogue: record?.conditions?.includesDialogue ?? false,
    cameraMovementNeeded: record?.conditions?.cameraMovementNeeded ?? false,
  })
  const [submitted, setSubmitted] = useState(false)
  const selectedGeneration = data.generationRecords.find(
    (generation) => generation.id === generationRecordId,
  )
  const selectedModel = data.models.find(
    (model) => model.id === selectedGeneration?.modelId,
  )
  const selectedProject = data.projects.find(
    (project) => project.id === selectedGeneration?.projectId,
  )
  const selectedScene = data.scenes.find(
    (scene) => scene.id === selectedGeneration?.sceneId,
  )
  const parsedVideoLength = Number(videoLength)
  const videoLengthIsValid =
    videoLength.trim() !== '' &&
    Number.isFinite(parsedVideoLength) &&
    parsedVideoLength > 0
  const promptError = submitted && !prompt.trim()
  const causeError = submitted && !cause.trim()
  const improvementError = submitted && !improvement.trim()
  const generationError = submitted && !selectedGeneration
  const dateError =
    submitted &&
    (!createdAt || Number.isNaN(Date.parse(`${createdAt}T00:00:00`)))
  const lengthError = submitted && !videoLengthIsValid

  function handleGenerationChange(nextGenerationId: string) {
    const nextGeneration = data.generationRecords.find(
      (generation) => generation.id === nextGenerationId,
    )
    const nextModel = data.models.find(
      (model) => model.id === nextGeneration?.modelId,
    )
    setGenerationRecordId(nextGenerationId)
    if (nextModel) {
      setVideoLength(String(nextModel.videoLengthSeconds))
    }
  }

  function handleConditionChange(
    key: keyof Omit<FailureConditions, 'videoLengthSeconds'>,
    checked: boolean,
  ) {
    setConditions((current) => ({ ...current, [key]: checked }))
  }

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setSubmitted(true)
    if (
      !selectedGeneration ||
      !prompt.trim() ||
      !cause.trim() ||
      !improvement.trim() ||
      !videoLengthIsValid ||
      !createdAt ||
      Number.isNaN(Date.parse(`${createdAt}T00:00:00`))
    ) {
      return
    }

    const tags = [...new Set(
      tagsDraft
        .split(/[,\n，]/)
        .map((tag) => tag.trim())
        .filter(Boolean),
    )]

    onSave({
      id: record?.id ?? createId(),
      generationRecordId: selectedGeneration.id,
      prompt: prompt.trim(),
      failureType,
      cause: cause.trim(),
      improvement: improvement.trim(),
      createdAt,
      productionPurpose,
      tags,
      conditions: {
        ...conditions,
        videoLengthSeconds: parsedVideoLength,
      },
      dataOrigin: record?.dataOrigin ?? 'user',
    })
  }

  return (
    <div
      className="modal-backdrop"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose()
      }}
    >
      <section
        className="modal-dialog failure-record-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="failure-dialog-title"
      >
        <div className="modal-header">
          <div>
            <span className="modal-kicker">PERSONAL FAILURE MEMORY</span>
            <h2 id="failure-dialog-title">
              {record ? '실패 기록 수정' : '실패 기록 추가'}
            </h2>
          </div>
          <button
            className="modal-close"
            type="button"
            onClick={onClose}
            aria-label="닫기"
          >
            ×
          </button>
        </div>
        <form onSubmit={handleSubmit}>
          <div className="modal-body">
            {generations.length > 0 ? (
              <>
                <div className="calculator-field">
                  <label htmlFor="failure-generation">연결할 실패 생성 기록</label>
                  <select
                    id="failure-generation"
                    value={generationRecordId}
                    onChange={(event) =>
                      handleGenerationChange(event.target.value)
                    }
                    aria-invalid={Boolean(generationError)}
                  >
                    <option value="">생성 기록 선택</option>
                    {generations.map((generation) => {
                      const project = data.projects.find(
                        (item) => item.id === generation.projectId,
                      )
                      const scene = data.scenes.find(
                        (item) => item.id === generation.sceneId,
                      )
                      const model = data.models.find(
                        (item) => item.id === generation.modelId,
                      )
                      return (
                        <option key={generation.id} value={generation.id}>
                          {project?.name ?? '프로젝트'} · {scene?.name ?? '장면'} ·{' '}
                          {model?.platformName ?? '모델'} · {formatDate(generation.createdAt)}
                        </option>
                      )
                    })}
                  </select>
                  {generationError && (
                    <span className="field-error">
                      연결할 실패 생성 기록을 선택해 주세요.
                    </span>
                  )}
                  {selectedGeneration && (
                    <div className="failure-linked-generation">
                      <strong>
                        {selectedProject?.name ?? '프로젝트 정보 없음'} /{' '}
                        {selectedScene?.name ?? '장면 정보 없음'}
                      </strong>
                      <span>
                        {selectedModel?.platformName ?? '플랫폼 정보 없음'} ·{' '}
                        {selectedModel?.modelName ?? '모델 정보 없음'}
                      </span>
                      <span>
                        {selectedGeneration.creditsUsed.toLocaleString('ko-KR')} 크레딧
                        {' · '}
                        {formatKrw(selectedGeneration.costKrw)} 손실
                        {' · '}
                        {formatDate(selectedGeneration.createdAt)}
                      </span>
                    </div>
                  )}
                </div>
                <div className="calculator-fields modal-field-grid">
                  <div className="calculator-field">
                    <label htmlFor="failure-type">실패 유형</label>
                    <select
                      id="failure-type"
                      value={failureType}
                      onChange={(event) => setFailureType(event.target.value)}
                    >
                      {record &&
                        !FAILURE_TYPES.includes(record.failureType as FailureType) && (
                          <option value={record.failureType}>
                            {record.failureType} (기존 기록)
                          </option>
                        )}
                      {FAILURE_TYPES.map((type) => (
                        <option key={type} value={type}>{type}</option>
                      ))}
                    </select>
                  </div>
                  <div className="calculator-field">
                    <label htmlFor="failure-date">기록 날짜</label>
                    <input
                      id="failure-date"
                      type="date"
                      value={createdAt}
                      onChange={(event) => setCreatedAt(event.target.value)}
                      aria-invalid={Boolean(dateError)}
                    />
                    {dateError && (
                      <span className="field-error">기록 날짜를 확인해 주세요.</span>
                    )}
                  </div>
                  <div className="calculator-field">
                    <label htmlFor="failure-purpose">영상 제작 목적</label>
                    <select
                      id="failure-purpose"
                      value={productionPurpose}
                      onChange={(event) => setProductionPurpose(event.target.value)}
                    >
                      <option value="">기록하지 않음</option>
                      {MODEL_PURPOSES.map((purpose) => (
                        <option key={purpose} value={purpose}>{purpose}</option>
                      ))}
                    </select>
                  </div>
                  <div className="calculator-field">
                    <label htmlFor="failure-video-length">영상 길이</label>
                    <div className="input-with-unit">
                      <input
                        id="failure-video-length"
                        type="number"
                        min="0"
                        step="any"
                        value={videoLength}
                        onChange={(event) => setVideoLength(event.target.value)}
                        aria-invalid={Boolean(lengthError)}
                      />
                      <span>초</span>
                    </div>
                    {lengthError && (
                      <span className="field-error">
                        영상 길이는 0보다 큰 숫자로 입력해 주세요.
                      </span>
                    )}
                  </div>
                  <div className="calculator-field field-full">
                    <label htmlFor="failure-tags">실패 태그 (쉼표로 구분, 선택)</label>
                    <input
                      id="failure-tags"
                      type="text"
                      value={tagsDraft}
                      onChange={(event) => setTagsDraft(event.target.value)}
                      placeholder="예: 얼굴 일관성, 제품 광고"
                    />
                  </div>
                </div>
                <fieldset className="failure-condition-fieldset">
                  <legend>당시 제작 조건</legend>
                  <div className="failure-condition-grid">
                    {([
                      ['personAppears', '인물 등장'],
                      ['usesReferenceImage', '레퍼런스 이미지 사용'],
                      ['includesDialogue', '대사 포함'],
                      ['cameraMovementNeeded', '카메라 움직임 필요'],
                    ] as const).map(([key, label]) => (
                      <label key={key}>
                        <input
                          type="checkbox"
                          checked={conditions[key] ?? false}
                          onChange={(event) =>
                            handleConditionChange(key, event.target.checked)
                          }
                        />
                        <span>{label}</span>
                      </label>
                    ))}
                  </div>
                  <span className="form-helper">
                    이후 유사한 제작 조건의 과거 실패 사례를 찾는 데 사용합니다.
                  </span>
                </fieldset>
                <div className="calculator-field">
                  <label htmlFor="failure-prompt">당시 프롬프트</label>
                  <textarea
                    id="failure-prompt"
                    rows={4}
                    value={prompt}
                    onChange={(event) => setPrompt(event.target.value)}
                    aria-invalid={Boolean(promptError)}
                    placeholder="실패 당시 사용한 프롬프트를 입력하세요."
                  />
                  {promptError && (
                    <span className="field-error">당시 프롬프트를 입력해 주세요.</span>
                  )}
                </div>
                <div className="calculator-field">
                  <label htmlFor="failure-cause">구체적인 실패 원인</label>
                  <textarea
                    id="failure-cause"
                    rows={3}
                    value={cause}
                    onChange={(event) => setCause(event.target.value)}
                    aria-invalid={Boolean(causeError)}
                    placeholder="무엇이 의도와 달랐는지 기록하세요."
                  />
                  {causeError && (
                    <span className="field-error">실패 원인을 입력해 주세요.</span>
                  )}
                </div>
                <div className="calculator-field">
                  <label htmlFor="failure-improvement">개선 방안</label>
                  <textarea
                    id="failure-improvement"
                    rows={3}
                    value={improvement}
                    onChange={(event) => setImprovement(event.target.value)}
                    aria-invalid={Boolean(improvementError)}
                    placeholder="다음 생성에서 확인하거나 보완할 점을 기록하세요."
                  />
                  {improvementError && (
                    <span className="field-error">개선 방안을 입력해 주세요.</span>
                  )}
                </div>
                <div className="failure-cost-preview">
                  <span>손실 비용은 연결된 생성 기록의 비용을 사용합니다.</span>
                  <strong>
                    {selectedGeneration
                      ? `${formatKrw(selectedGeneration.costKrw)} · ${selectedGeneration.creditsUsed.toLocaleString('ko-KR')} 크레딧`
                      : '생성 기록을 선택해 주세요.'}
                  </strong>
                  <small>
                    생성 비용을 별도로 다시 저장하지 않아 프로젝트 비용에 중복 집계되지 않습니다.
                  </small>
                </div>
              </>
            ) : (
              <div className="failure-form-prerequisite">
                <strong>연결할 실패 생성 기록이 없습니다.</strong>
                <span>
                  프로젝트 관리에서 실패 결과와 실제 사용 크레딧을 먼저 기록한 뒤 돌아오세요.
                </span>
                <button
                  className="button button-secondary"
                  type="button"
                  onClick={() => onClose()}
                >
                  닫기
                </button>
              </div>
            )}
          </div>
          {generations.length > 0 && (
            <div className="modal-actions">
              <button
                className="button button-secondary"
                type="button"
                onClick={onClose}
              >
                취소
              </button>
              <button className="button button-primary" type="submit">
                {record ? '변경 사항 저장' : '실패 기록 저장'}
              </button>
            </div>
          )}
        </form>
      </section>
    </div>
  )
}

function FailureLogPage({
  data,
  currentPlan,
  onDataChange,
  onNavigate,
}: FailureLogPageProps) {
  const [activeRecord, setActiveRecord] = useState<FailureRecord | null>(null)
  const [isCreating, setIsCreating] = useState(false)
  const [deleteRecord, setDeleteRecord] = useState<FailureRecord | null>(null)
  const [modelFilter, setModelFilter] = useState('')
  const [typeFilter, setTypeFilter] = useState('')
  const [searchText, setSearchText] = useState('')
  const [actionNotice, setActionNotice] = useState('')

  const generationById = useMemo(
    () => new Map(data.generationRecords.map((record) => [record.id, record])),
    [data.generationRecords],
  )
  const eligibleGenerations = data.generationRecords
    .filter(
      (generation) =>
        generation.outcome === 'failure' &&
        !data.failureRecords.some(
          (record) =>
            record.generationRecordId === generation.id &&
            record.id !== activeRecord?.id,
        ),
    )
    .sort((first, second) => second.createdAt.localeCompare(first.createdAt))

  const uniqueGenerationById = new Map<string, GenerationRecord>()
  for (const record of data.failureRecords) {
    const generation = generationById.get(record.generationRecordId)
    if (generation) {
      uniqueGenerationById.set(generation.id, generation)
    }
  }
  const totalFailureCost = [...uniqueGenerationById.values()].reduce(
    (total, generation) => total + generation.costKrw,
    0,
  )
  const typeGroups = new Map<
    string,
    { generationIds: Set<string>; costKrw: number }
  >()
  for (const record of data.failureRecords) {
    const generation = generationById.get(record.generationRecordId)
    if (!generation) {
      continue
    }
    const group = typeGroups.get(record.failureType) ?? {
      generationIds: new Set<string>(),
      costKrw: 0,
    }
    if (!group.generationIds.has(generation.id)) {
      group.generationIds.add(generation.id)
      group.costKrw += generation.costKrw
    }
    typeGroups.set(record.failureType, group)
  }
  const repeatedTypes = [...typeGroups.entries()]
    .filter(([, group]) => group.generationIds.size > 1)
    .sort((first, second) => second[1].generationIds.size - first[1].generationIds.size)
  const userFailureCount = data.failureRecords.filter(
    (record) => (record.dataOrigin ?? data.dataOrigin) === 'user',
  ).length
  const freeFailureLimitReached =
    currentPlan === 'Free' && userFailureCount >= 5

  const filteredRecords = data.failureRecords
    .filter((record) => {
      const generation = generationById.get(record.generationRecordId)
      if (modelFilter && generation?.modelId !== modelFilter) {
        return false
      }
      if (typeFilter && record.failureType !== typeFilter) {
        return false
      }
      const model = data.models.find((item) => item.id === generation?.modelId)
      const project = data.projects.find(
        (item) => item.id === generation?.projectId,
      )
      const scene = data.scenes.find((item) => item.id === generation?.sceneId)
      const searchTarget = [
        record.prompt,
        record.failureType,
        record.cause,
        record.improvement,
        record.productionPurpose,
        ...(record.tags ?? []),
        model?.platformName,
        model?.modelName,
        project?.name,
        scene?.name,
      ]
        .filter(Boolean)
        .join(' ')
        .toLocaleLowerCase()
      return searchTarget.includes(searchText.trim().toLocaleLowerCase())
    })
    .sort((first, second) =>
      (second.createdAt ?? generationById.get(second.generationRecordId)?.createdAt ?? '')
        .localeCompare(
          first.createdAt ??
            generationById.get(first.generationRecordId)?.createdAt ??
            '',
        ),
    )

  function handleSave(record: FailureRecord) {
    const isExistingRecord = data.failureRecords.some(
      (item) => item.id === record.id,
    )
    if (!isExistingRecord && freeFailureLimitReached) {
      setActiveRecord(null)
      setIsCreating(false)
      onNavigate('plans')
      return
    }

    onDataChange((currentData) => ({
      ...currentData,
      failureRecords: currentData.failureRecords.some(
        (item) => item.id === record.id,
      )
        ? currentData.failureRecords.map((item) =>
            item.id === record.id ? record : item,
          )
        : [...currentData.failureRecords, record],
    }))
    setActiveRecord(null)
    setIsCreating(false)
    setActionNotice(
      isExistingRecord
        ? '실패 기록을 수정했습니다.'
        : '실패 기록을 저장했습니다. 다음 프롬프트 검사에 참고됩니다.',
    )
  }

  function handleDelete() {
    if (!deleteRecord) {
      return
    }
    onDataChange((currentData) => ({
      ...currentData,
      failureRecords: currentData.failureRecords.filter(
        (record) => record.id !== deleteRecord.id,
      ),
    }))
    setDeleteRecord(null)
    setActionNotice('실패 기록을 삭제했습니다.')
  }

  function openCreateForm() {
    if (freeFailureLimitReached) {
      onNavigate('plans')
      return
    }
    setActiveRecord(null)
    setIsCreating(true)
  }

  return (
    <div className="failure-log-page">
      <div className="page-heading-block failure-page-heading">
        <div>
          <div className="eyebrow">
            <span className="eyebrow-line" /> FR-05 · PERSONAL FAILURE MEMORY
          </div>
          <h1>개인 실패 기억</h1>
          <p className="page-lead">
            실패 원인과 개선 방안을 기록해 다음 프롬프트 검사에 참고합니다.
          </p>
        </div>
        <div className="page-heading-actions">
          <button
            className="button button-secondary"
            type="button"
            onClick={() => onNavigate('prompt-check')}
          >
            프롬프트 검사
          </button>
          <button
            className={freeFailureLimitReached ? 'button button-secondary' : 'button button-primary'}
            type="button"
            onClick={openCreateForm}
            disabled={eligibleGenerations.length === 0}
            title={
              eligibleGenerations.length === 0
                ? '먼저 프로젝트 관리에서 실패 생성 기록을 추가하세요.'
                : freeFailureLimitReached
                  ? 'Free 모드의 실패 기록 한도에 도달했습니다.'
                  : undefined
            }
          >
            {freeFailureLimitReached
              ? 'Pro 체험으로 기록 확장'
              : <><span aria-hidden="true">＋</span> 실패 기록 추가</>}
          </button>
        </div>
      </div>
      {actionNotice && (
        <p className="action-feedback" role="status" aria-live="polite">
          {actionNotice}
        </p>
      )}
      {freeFailureLimitReached && (
        <ProFeatureNotice
          compact
          title="Free 실패 기록 한도에 도달했습니다."
          description="Free 모드에서는 실제 사용자 실패 기록을 최대 5개까지 저장할 수 있습니다. 기존 기록은 삭제되지 않으며 Pro 체험에서 제한 없이 추가할 수 있습니다."
          onNavigate={onNavigate}
        />
      )}

      <div className="failure-rule-notice" role="note">
        <span aria-hidden="true">i</span>
        <p>
          기록을 같은 모델·제작 목적·조건·키워드·사용자 태그로 비교합니다.
          직접 키워드/태그가 일치하거나 모델·목적·조건 중 2개 이상이 일치한 사례를 표시합니다.
          의미를 이해하는 AI 분석이나 실제 생성 성공률 예측은 하지 않습니다.
        </p>
      </div>

      <section className="failure-summary-grid" aria-label="실패 기록 요약">
        <article className="failure-summary-card">
          <span>실패 사례</span>
          <strong>{data.failureRecords.length}건</strong>
        </article>
        <article className="failure-summary-card">
          <span>연결된 실패 생성</span>
          <strong>{uniqueGenerationById.size}건</strong>
        </article>
        <article className="failure-summary-card is-cost">
          <span>실패 손실 비용</span>
          <strong>{formatKrw(totalFailureCost)}</strong>
          <small>연결된 생성 기록을 중복 없이 합산</small>
        </article>
        <article className="failure-summary-card">
          <span>반복 실패 유형</span>
          <strong>{repeatedTypes.length}종</strong>
        </article>
      </section>

      <section className="panel repeated-failure-panel">
        <div className="panel-heading">
          <div>
            <h2>반복 실패 유형</h2>
            <p>서로 다른 실패 생성 기록에서 같은 유형이 반복된 경우만 표시합니다.</p>
          </div>
        </div>
        {repeatedTypes.length > 0 ? (
          <div className="repeated-failure-list">
            {repeatedTypes.map(([type, group]) => (
              <article key={type}>
                <div>
                  <strong>{type}</strong>
                  <span>{group.generationIds.size}회 반복</span>
                </div>
                <strong>{formatKrw(group.costKrw)}</strong>
              </article>
            ))}
          </div>
        ) : (
          <p className="failure-empty-inline">
            아직 반복된 실패 유형이 없습니다. 같은 유형이 여러 생성 기록에 남으면 여기에 집계됩니다.
          </p>
        )}
      </section>

      <section className="panel failure-records-panel">
        <div className="panel-heading">
          <div>
            <h2>실패 기록</h2>
            <p>생성 기록의 소비 크레딧과 원화 비용을 연결해 표시합니다.</p>
          </div>
        </div>
        <div className="failure-filter-grid">
          <div className="calculator-field">
            <label htmlFor="failure-filter-model">플랫폼 및 모델</label>
            <select
              id="failure-filter-model"
              value={modelFilter}
              onChange={(event) => setModelFilter(event.target.value)}
            >
              <option value="">모든 모델</option>
              {data.models.map((model) => (
                <option key={model.id} value={model.id}>
                  {model.platformName} · {model.modelName}
                </option>
              ))}
            </select>
          </div>
          <div className="calculator-field">
            <label htmlFor="failure-filter-type">실패 유형</label>
            <select
              id="failure-filter-type"
              value={typeFilter}
              onChange={(event) => setTypeFilter(event.target.value)}
            >
              <option value="">모든 유형</option>
              {FAILURE_TYPES.map((type) => (
                <option key={type} value={type}>{type}</option>
              ))}
              {data.failureRecords
                .map((record) => record.failureType)
                .filter((type) => !FAILURE_TYPES.includes(type as FailureType))
                .filter((type, index, types) => types.indexOf(type) === index)
                .map((type) => (
                  <option key={type} value={type}>{type} (기존 기록)</option>
                ))}
            </select>
          </div>
          <div className="calculator-field failure-search-field">
            <label htmlFor="failure-search">키워드 검색</label>
            <input
              id="failure-search"
              type="search"
              value={searchText}
              onChange={(event) => setSearchText(event.target.value)}
              placeholder="프롬프트, 원인, 개선 내용, 태그 검색"
            />
          </div>
        </div>

        {data.failureRecords.length === 0 ? (
          <div className="failure-empty-state">
            <strong>
              {eligibleGenerations.length > 0
                ? '상세 실패 기록이 없습니다.'
                : '기록할 실패 사례가 없습니다.'}
            </strong>
            <span>
              {eligibleGenerations.length > 0
                ? `연결 가능한 실패 생성 기록 ${eligibleGenerations.length}건이 있습니다. 원인과 개선 방안을 추가해 보세요.`
                : '프로젝트 관리에서 실패 결과와 실제 사용 비용을 먼저 저장하면 개인 실패 기억으로 등록할 수 있습니다.'}
            </span>
            {eligibleGenerations.length > 0 ? (
              <button
                className="button button-primary"
                type="button"
                onClick={openCreateForm}
              >
                첫 실패 기록 등록
              </button>
            ) : (
              <button
                className="button button-secondary"
                type="button"
                onClick={() => onNavigate('projects')}
              >
                프로젝트 관리로 이동
              </button>
            )}
          </div>
        ) : filteredRecords.length > 0 ? (
          <div className="failure-record-list">
            {filteredRecords.map((record) => {
              const generation = generationById.get(record.generationRecordId)
              const model = data.models.find(
                (item) => item.id === generation?.modelId,
              )
              const project = data.projects.find(
                (item) => item.id === generation?.projectId,
              )
              const scene = data.scenes.find(
                (item) => item.id === generation?.sceneId,
              )
              if (!generation) {
                return null
              }
              return (
                <article className="failure-record-card" key={record.id}>
                  <div className="failure-record-top">
                    <div>
                      <div className="failure-record-meta">
                        <span className="failure-type-badge">{record.failureType}</span>
                        <span className={`origin-badge ${
                          getOriginLabel(record, data) === '예시'
                            ? 'sample-origin'
                            : 'user-origin'
                        }`}>
                          {getOriginLabel(record, data)}
                        </span>
                      </div>
                      <h3>{model?.platformName ?? '플랫폼 정보 없음'} · {model?.modelName ?? '모델 정보 없음'}</h3>
                      <p>
                        {project?.name ?? '프로젝트 정보 없음'} /{' '}
                        {scene?.name ?? '장면 정보 없음'}
                        {' · '}
                        {formatDate(record.createdAt ?? generation.createdAt)}
                      </p>
                    </div>
                    <div className="failure-record-cost">
                      <strong>{formatKrw(generation.costKrw)}</strong>
                      <span>{generation.creditsUsed.toLocaleString('ko-KR')} 크레딧 손실</span>
                    </div>
                  </div>
                  <div className="failure-record-content">
                    <div>
                      <strong>당시 프롬프트</strong>
                      <p>{record.prompt}</p>
                    </div>
                    <div>
                      <strong>실패 원인</strong>
                      <p>{record.cause}</p>
                    </div>
                    <div>
                      <strong>개선 방안</strong>
                      <p>{record.improvement}</p>
                    </div>
                  </div>
                  {(record.productionPurpose || (record.tags?.length ?? 0) > 0) && (
                    <div className="failure-record-tags">
                      {record.productionPurpose && (
                        <span className="failure-memory-tag">
                          목적 · {record.productionPurpose}
                        </span>
                      )}
                      {record.tags?.map((tag) => (
                        <span className="failure-memory-tag" key={tag}>{tag}</span>
                      ))}
                    </div>
                  )}
                  <div className="failure-record-actions">
                    <span>
                      {record.conditions?.videoLengthSeconds
                        ? `${record.conditions.videoLengthSeconds}초 제작 조건 기록됨`
                        : '제작 조건 미기록'}
                    </span>
                    <div>
                      <button
                        className="table-action"
                        type="button"
                        onClick={() => {
                          setIsCreating(false)
                          setActiveRecord(record)
                        }}
                      >
                        수정
                      </button>
                      <button
                        className="table-action danger"
                        type="button"
                        onClick={() => setDeleteRecord(record)}
                      >
                        삭제
                      </button>
                    </div>
                  </div>
                </article>
              )
            })}
          </div>
        ) : (
          <div className="failure-empty-inline">
            <strong>검색 조건과 일치하는 실패 기록이 없습니다.</strong>
            <span>모델·실패 유형 필터를 바꾸거나 검색어를 확인하세요.</span>
          </div>
        )}
        {eligibleGenerations.length === 0 && data.failureRecords.length > 0 && (
          <div className="failure-prerequisite-note">
            <span>
              추가로 기록하려면 프로젝트 관리에서 새로운 실패 결과를 먼저 저장하세요.
            </span>
            <button
              className="text-button"
              type="button"
              onClick={() => onNavigate('projects')}
            >
              프로젝트 관리로 이동 <span aria-hidden="true">→</span>
            </button>
          </div>
        )}
      </section>

      {(isCreating || activeRecord) && (
        <FailureRecordForm
          data={data}
          record={activeRecord}
          generations={eligibleGenerations}
          onSave={handleSave}
          onClose={() => {
            setIsCreating(false)
            setActiveRecord(null)
          }}
        />
      )}
      {deleteRecord && (
        <ConfirmDialog
          title="실패 기록을 삭제할까요?"
          message="실패 원인과 개선 메모만 삭제됩니다."
          detail="연결된 생성 기록과 예산 비용은 유지되며 실패 기록 합계에서만 제외됩니다."
          confirmLabel="실패 기록 삭제"
          onConfirm={handleDelete}
          onCancel={() => setDeleteRecord(null)}
        />
      )}
    </div>
  )
}

export default FailureLogPage
