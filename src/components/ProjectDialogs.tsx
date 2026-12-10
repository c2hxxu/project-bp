import { useState } from 'react'
import type {
  AIModel,
  CreditPackage,
  GenerationOutcome,
  GenerationRecord,
  Importance,
  Project,
  Scene,
} from '../types'
import { getCreditPackageUnitPrice } from '../data/projectBudget'
import { distributeSceneBudgets } from '../data/sceneBudgetAllocation'

function createId(prefix: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}-${crypto.randomUUID()}`
  }
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`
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

function isNonNegativeWholeNumber(value: string): boolean {
  const parsed = Number(value)
  return value.trim() !== '' && Number.isSafeInteger(parsed) && parsed >= 0
}

type ProjectDialogProps = {
  project?: Project
  onSave: (project: Project) => void
  onClose: () => void
}

export function ProjectDialog({ project, onSave, onClose }: ProjectDialogProps) {
  const [name, setName] = useState(project?.name ?? '')
  const [budget, setBudget] = useState(
    project ? String(project.totalBudgetKrw) : '',
  )
  const [submitted, setSubmitted] = useState(false)
  const nameError = submitted && !name.trim() ? '프로젝트명을 입력해 주세요.' : null
  const budgetError =
    submitted && !isNonNegativeWholeNumber(budget)
      ? '예산은 0 이상의 정수로 입력해 주세요.'
      : null

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setSubmitted(true)
    if (!name.trim() || !isNonNegativeWholeNumber(budget)) {
      return
    }

    onSave({
      id: project?.id ?? createId('project'),
      name: name.trim(),
      totalBudgetKrw: Number(budget),
      createdAt: project?.createdAt ?? getLocalDate(),
      dataOrigin: project?.dataOrigin ?? 'user',
    })
  }

  return (
    <div className="modal-backdrop" onMouseDown={(event) => {
      if (event.target === event.currentTarget) onClose()
    }}>
      <section
        className="modal-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="project-dialog-title"
      >
        <div className="modal-header">
          <div>
            <span className="modal-kicker">PROJECT SETTINGS</span>
            <h2 id="project-dialog-title">{project ? '프로젝트 수정' : '새 프로젝트'}</h2>
          </div>
          <button className="modal-close" type="button" onClick={onClose} aria-label="닫기">×</button>
        </div>
        <form onSubmit={handleSubmit}>
          <div className="modal-body">
            <div className="calculator-field">
              <label htmlFor="project-name">프로젝트명</label>
              <input
                autoFocus
                id="project-name"
                type="text"
                maxLength={80}
                value={name}
                onChange={(event) => setName(event.target.value)}
                aria-invalid={Boolean(nameError)}
                placeholder="예: 브랜드 영상 캠페인"
              />
              {nameError && <span className="field-error">{nameError}</span>}
            </div>
            <div className="calculator-field">
              <label htmlFor="project-budget">총 제작 예산 (KRW)</label>
              <div className="input-with-unit">
                <input
                  id="project-budget"
                  type="number"
                  min="0"
                  step="1"
                  inputMode="numeric"
                  value={budget}
                  onChange={(event) => setBudget(event.target.value)}
                  aria-invalid={Boolean(budgetError)}
                  placeholder="예: 200000"
                />
                <span>원</span>
              </div>
              {budgetError && <span className="field-error">{budgetError}</span>}
            </div>
          </div>
          <div className="modal-actions">
            <button className="button button-secondary" type="button" onClick={onClose}>취소</button>
            <button className="button button-primary" type="submit">
              {project ? '변경 사항 저장' : '프로젝트 생성'}
            </button>
          </div>
        </form>
      </section>
    </div>
  )
}

type SceneDialogProps = {
  projectId: string
  projectBudget: number
  projectScenes: Scene[]
  scene?: Scene
  canAllocateBudget: boolean
  onSave: (scene: Scene, useWeightedAllocation: boolean) => void
  onClose: () => void
}

function getSuggestedSceneBudget(
  projectId: string,
  projectBudget: number,
  projectScenes: Scene[],
  sceneId: string | undefined,
  importance: Importance,
): number {
  const previewId = sceneId ?? '__scene-allocation-preview__'
  const scenes = [
    ...projectScenes.filter((item) => item.id !== sceneId),
    {
      id: previewId,
      projectId,
      name: '',
      importance,
      allocatedBudgetKrw: 0,
    },
  ]
  return distributeSceneBudgets(projectBudget, scenes).get(previewId) ?? 0
}

export function SceneDialog({
  projectId,
  projectBudget,
  projectScenes,
  scene,
  canAllocateBudget,
  onSave,
  onClose,
}: SceneDialogProps) {
  const [name, setName] = useState(scene?.name ?? '')
  const [importance, setImportance] = useState<Importance>(
    scene?.importance ?? 'medium',
  )
  const [useWeightedAllocation, setUseWeightedAllocation] = useState(
    canAllocateBudget && !scene,
  )
  const [budget, setBudget] = useState(
    scene
      ? String(scene.allocatedBudgetKrw)
      : canAllocateBudget
        ? String(
          getSuggestedSceneBudget(
            projectId,
            projectBudget,
            projectScenes,
            undefined,
            'medium',
          ),
          )
        : '0',
  )
  const [submitted, setSubmitted] = useState(false)
  const nameError = submitted && !name.trim() ? '장면명을 입력해 주세요.' : null
  const budgetError =
    canAllocateBudget && submitted && !isNonNegativeWholeNumber(budget)
      ? '배정 예산은 0 이상의 정수로 입력해 주세요.'
      : null

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setSubmitted(true)
    if (
      !name.trim() ||
      (canAllocateBudget && !isNonNegativeWholeNumber(budget))
    ) {
      return
    }

    onSave({
      id: scene?.id ?? createId('scene'),
      projectId,
      name: name.trim(),
      importance,
      allocatedBudgetKrw: canAllocateBudget
        ? Number(budget)
        : scene?.allocatedBudgetKrw ?? 0,
      dataOrigin: scene?.dataOrigin ?? 'user',
    }, canAllocateBudget && useWeightedAllocation)
  }

  return (
    <div className="modal-backdrop" onMouseDown={(event) => {
      if (event.target === event.currentTarget) onClose()
    }}>
      <section
        className="modal-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="scene-dialog-title"
      >
        <div className="modal-header">
          <div>
            <span className="modal-kicker">SCENE BUDGET</span>
            <h2 id="scene-dialog-title">{scene ? '장면 수정' : '장면 추가'}</h2>
          </div>
          <button className="modal-close" type="button" onClick={onClose} aria-label="닫기">×</button>
        </div>
        <form onSubmit={handleSubmit}>
          <div className="modal-body">
            <div className="calculator-field">
              <label htmlFor="scene-name">장면명</label>
              <input
                autoFocus
                id="scene-name"
                type="text"
                maxLength={80}
                value={name}
                onChange={(event) => setName(event.target.value)}
                aria-invalid={Boolean(nameError)}
                placeholder="예: 제품 소개 장면"
              />
              {nameError && <span className="field-error">{nameError}</span>}
            </div>
            <div className="calculator-fields modal-field-grid">
              <div className="calculator-field">
                <label htmlFor="scene-importance">중요도</label>
                <select
                  id="scene-importance"
                  value={importance}
                  onChange={(event) => {
                    const nextImportance = event.target.value as Importance
                    setImportance(nextImportance)
                    if (!canAllocateBudget) {
                      return
                    }
                    setUseWeightedAllocation(true)
                    setBudget(
                      String(
                        getSuggestedSceneBudget(
                          projectId,
                          projectBudget,
                          projectScenes,
                          scene?.id,
                          nextImportance,
                        ),
                      ),
                    )
                  }}
                >
                  <option value="very-high">매우 높음</option>
                  <option value="high">높음</option>
                  <option value="medium">보통</option>
                  <option value="low">낮음</option>
                </select>
              </div>
              {canAllocateBudget && <div className="calculator-field">
                <label htmlFor="scene-budget">장면 배정 예산 (KRW)</label>
                <div className="input-with-unit">
                  <input
                    id="scene-budget"
                    type="number"
                    min="0"
                    step="1"
                    inputMode="numeric"
                    value={budget}
                    onChange={(event) => {
                      setBudget(event.target.value)
                      setUseWeightedAllocation(false)
                    }}
                    aria-invalid={Boolean(budgetError)}
                    placeholder="예: 50000"
                  />
                  <span>원</span>
                </div>
                {budgetError && <span className="field-error">{budgetError}</span>}
              </div>}
            </div>
            {canAllocateBudget ? (
              <label className="scene-allocation-toggle">
                <input
                  type="checkbox"
                  checked={useWeightedAllocation}
                  onChange={(event) => {
                    const enabled = event.target.checked
                    setUseWeightedAllocation(enabled)
                    if (enabled) {
                      setBudget(
                        String(
                          getSuggestedSceneBudget(
                            projectId,
                            projectBudget,
                            projectScenes,
                            scene?.id,
                            importance,
                          ),
                        ),
                      )
                    }
                  }}
                />
                <span>
                  중요도 가중치로 자동 배분
                  <small>
                    {useWeightedAllocation
                      ? '저장 시 프로젝트 내 모든 장면 예산을 다시 배분합니다.'
                      : '직접 입력한 금액으로 이 장면 예산을 저장합니다.'}
                  </small>
                </span>
              </label>
            ) : (
              <p className="form-helper">
                장면 예산 배정과 자동 배분은 Pro 체험 기능입니다. 기존 배정 금액은 변경되지 않습니다.
              </p>
            )}
          </div>
          <div className="modal-actions">
            <button className="button button-secondary" type="button" onClick={onClose}>취소</button>
            <button className="button button-primary" type="submit">
              {scene ? '변경 사항 저장' : '장면 추가'}
            </button>
          </div>
        </form>
      </section>
    </div>
  )
}

type GenerationRecordDialogProps = {
  projectId: string
  scenes: Scene[]
  models: AIModel[]
  creditPackages: CreditPackage[]
  record?: GenerationRecord
  onSave: (record: GenerationRecord) => void
  onClose: () => void
}

export function GenerationRecordDialog({
  projectId,
  scenes,
  models,
  creditPackages,
  record,
  onSave,
  onClose,
}: GenerationRecordDialogProps) {
  const initialModel = models.find((model) => model.id === record?.modelId) ?? models[0]
  const initialPackage = record
    ? undefined
    : creditPackages.find(
        (creditPackage) =>
          creditPackage.platformName.toLowerCase() ===
          initialModel?.platformName.toLowerCase(),
      )
  const initialPackagePrice = initialPackage
    ? getCreditPackageUnitPrice(initialPackage)
    : null
  const [sceneId, setSceneId] = useState(
    record?.sceneId ?? scenes[0]?.id ?? '',
  )
  const [modelId, setModelId] = useState(initialModel?.id ?? '')
  const [creditPackageId, setCreditPackageId] = useState(initialPackage?.id ?? '')
  const [creditsUsed, setCreditsUsed] = useState(
    record ? String(record.creditsUsed) : String(initialModel?.requiredCredits ?? ''),
  )
  const [unitPrice, setUnitPrice] = useState(
    record
      ? String(record.appliedUnitPriceKrw)
      : String(initialPackagePrice ?? initialModel?.creditUnitCostKrw ?? ''),
  )
  const [outcome, setOutcome] = useState<GenerationOutcome>(
    record?.outcome ?? 'success',
  )
  const [createdAt, setCreatedAt] = useState(record?.createdAt ?? getLocalDate())
  const [submitted, setSubmitted] = useState(false)
  const selectedModel = models.find((model) => model.id === modelId)
  const availablePackages = selectedModel
    ? creditPackages.filter(
        (creditPackage) =>
          creditPackage.platformName.toLowerCase() ===
          selectedModel.platformName.toLowerCase(),
      )
    : []
  const parsedCredits = Number(creditsUsed)
  const parsedUnitPrice = Number(unitPrice)
  const isCreditsValid =
    creditsUsed.trim() !== '' &&
    Number.isFinite(parsedCredits) &&
    parsedCredits > 0
  const isUnitPriceValid =
    unitPrice.trim() !== '' &&
    Number.isFinite(parsedUnitPrice) &&
    parsedUnitPrice >= 0
  const estimatedCost =
    isCreditsValid && isUnitPriceValid
      ? Math.round(parsedCredits * parsedUnitPrice)
      : null
  const costIsFinite =
    estimatedCost !== null && Number.isSafeInteger(estimatedCost)
  const sceneError = submitted && !sceneId ? '장면을 선택해 주세요.' : null
  const modelError = submitted && !selectedModel ? 'AI 모델을 선택해 주세요.' : null
  const creditsError =
    submitted && !isCreditsValid
      ? '사용 크레딧은 0보다 큰 유효한 숫자여야 합니다.'
      : null
  const unitPriceError =
    submitted && !isUnitPriceValid
      ? '적용 단가는 0 이상의 유효한 숫자여야 합니다.'
      : null
  const costError =
    submitted &&
    isCreditsValid &&
    isUnitPriceValid &&
    !costIsFinite
      ? '계산된 비용이 안전한 숫자 범위를 벗어났습니다.'
      : null
  const dateError =
    submitted &&
    (!createdAt || Number.isNaN(Date.parse(`${createdAt}T00:00:00`)))
      ? '생성일을 확인해 주세요.'
      : null

  function handleModelChange(nextModelId: string) {
    const nextModel = models.find((model) => model.id === nextModelId)
    const nextPackage = nextModel
      ? creditPackages.find(
          (creditPackage) =>
            creditPackage.platformName.toLowerCase() ===
            nextModel.platformName.toLowerCase(),
        )
      : undefined
    setModelId(nextModelId)
    setCreditPackageId(nextPackage?.id ?? '')
    setUnitPrice(
      String(
        (nextPackage ? getCreditPackageUnitPrice(nextPackage) : null) ??
          nextModel?.creditUnitCostKrw ??
          '',
      ),
    )
  }

  function handlePackageChange(nextPackageId: string) {
    setCreditPackageId(nextPackageId)
    const selectedPackage = creditPackages.find(
      (creditPackage) => creditPackage.id === nextPackageId,
    )
    const packageUnitPrice = selectedPackage
      ? getCreditPackageUnitPrice(selectedPackage)
      : null
    setUnitPrice(
      String(packageUnitPrice ?? selectedModel?.creditUnitCostKrw ?? ''),
    )
  }

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setSubmitted(true)
    if (
      !sceneId ||
      !selectedModel ||
      !isCreditsValid ||
      !isUnitPriceValid ||
      !costIsFinite ||
      !createdAt ||
      Number.isNaN(Date.parse(`${createdAt}T00:00:00`))
    ) {
      return
    }

    onSave({
      id: record?.id ?? createId('generation'),
      projectId,
      sceneId,
      modelId: selectedModel.id,
      createdAt,
      creditsUsed: parsedCredits,
      appliedUnitPriceKrw: parsedUnitPrice,
      costKrw: estimatedCost,
      outcome,
      dataOrigin: record?.dataOrigin ?? 'user',
    })
  }

  return (
    <div className="modal-backdrop" onMouseDown={(event) => {
      if (event.target === event.currentTarget) onClose()
    }}>
      <section
        className="modal-dialog generation-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="generation-dialog-title"
      >
        <div className="modal-header">
          <div>
            <span className="modal-kicker">GENERATION RECORD</span>
            <h2 id="generation-dialog-title">
              {record ? '생성 기록 수정' : '생성 기록 추가'}
            </h2>
          </div>
          <button className="modal-close" type="button" onClick={onClose} aria-label="닫기">×</button>
        </div>
        <form onSubmit={handleSubmit}>
          <div className="modal-body">
            <div className="calculator-fields modal-field-grid">
              <div className="calculator-field">
                <label htmlFor="record-scene">장면</label>
                <select
                  id="record-scene"
                  value={sceneId}
                  onChange={(event) => setSceneId(event.target.value)}
                  aria-invalid={Boolean(sceneError)}
                >
                  <option value="">장면 선택</option>
                  {scenes.map((scene) => (
                    <option key={scene.id} value={scene.id}>{scene.name}</option>
                  ))}
                </select>
                {sceneError && <span className="field-error">{sceneError}</span>}
              </div>
              <div className="calculator-field">
                <label htmlFor="record-model">플랫폼 및 AI 모델</label>
                <select
                  id="record-model"
                  value={modelId}
                  onChange={(event) => handleModelChange(event.target.value)}
                  aria-invalid={Boolean(modelError)}
                >
                  <option value="">AI 모델 선택</option>
                  {models.map((model) => (
                    <option key={model.id} value={model.id}>
                      {model.platformName} · {model.modelName}
                    </option>
                  ))}
                </select>
                {modelError && <span className="field-error">{modelError}</span>}
              </div>
              <div className="calculator-field">
                <label htmlFor="record-credits">사용 크레딧</label>
                <div className="input-with-unit">
                  <input
                    id="record-credits"
                    type="number"
                    min="0"
                    step="any"
                    inputMode="decimal"
                    value={creditsUsed}
                    onChange={(event) => setCreditsUsed(event.target.value)}
                    aria-invalid={Boolean(creditsError)}
                    placeholder="예: 20"
                  />
                  <span>크레딧</span>
                </div>
                {creditsError && <span className="field-error">{creditsError}</span>}
              </div>
              <div className="calculator-field">
                <label htmlFor="record-date">생성일</label>
                <input
                  id="record-date"
                  type="date"
                  value={createdAt}
                  onChange={(event) => setCreatedAt(event.target.value)}
                  aria-invalid={Boolean(dateError)}
                />
                {dateError && <span className="field-error">{dateError}</span>}
              </div>
              <div className="calculator-field field-full">
                <label htmlFor="record-credit-package">크레딧 구매 정보 (선택)</label>
                <select
                  id="record-credit-package"
                  value={creditPackageId}
                  onChange={(event) => handlePackageChange(event.target.value)}
                >
                  <option value="">모델에 등록된 크레딧 단가 사용</option>
                  {availablePackages.map((creditPackage) => (
                    <option key={creditPackage.id} value={creditPackage.id}>
                      {creditPackage.platformName} · {creditPackage.purchasedCredits.toLocaleString('ko-KR')} 크레딧 구매 ·{' '}
                      {creditPackage.dataOrigin === 'sample' ? '예시' : '저장됨'}
                    </option>
                  ))}
                </select>
                <span className="form-helper">
                  Step 03에서 저장한 동일 플랫폼 구매 정보를 선택하면 당시 적용 환율로 크레딧 단가를 계산합니다.
                </span>
              </div>
              <div className="calculator-field">
                <label htmlFor="record-unit-price">적용 크레딧 단가 (KRW)</label>
                <div className="input-with-unit">
                  <input
                    id="record-unit-price"
                    type="number"
                    min="0"
                    step="any"
                    inputMode="decimal"
                    value={unitPrice}
                    onChange={(event) => {
                      setUnitPrice(event.target.value)
                      setCreditPackageId('')
                    }}
                    aria-invalid={Boolean(unitPriceError)}
                    placeholder="예: 72"
                  />
                  <span>원 / 크레딧</span>
                </div>
                {unitPriceError && <span className="field-error">{unitPriceError}</span>}
              </div>
              <div className="calculator-field">
                <label htmlFor="record-outcome">생성 결과</label>
                <select
                  id="record-outcome"
                  value={outcome}
                  onChange={(event) => setOutcome(event.target.value as GenerationOutcome)}
                >
                  <option value="success">성공</option>
                  <option value="failure">실패</option>
                </select>
              </div>
            </div>

            <div className="record-cost-preview">
              <span>기록할 원화 비용</span>
              <strong>{costIsFinite ? formatKrw(estimatedCost) : '입력값 확인 필요'}</strong>
              <small>사용 크레딧 × 적용 단가로 산출하며, 저장된 당시 단가는 이후 환율 변경에 영향받지 않습니다.</small>
              {costError && <span className="field-error">{costError}</span>}
            </div>
          </div>
          <div className="modal-actions">
            <button className="button button-secondary" type="button" onClick={onClose}>취소</button>
            <button className="button button-primary" type="submit">
              {record ? '변경 사항 저장' : '생성 기록 저장'}
            </button>
          </div>
        </form>
      </section>
    </div>
  )
}

type ConfirmDialogProps = {
  title: string
  message: string
  detail: string
  confirmLabel: string
  onConfirm: () => void
  onCancel: () => void
}

export function ConfirmDialog({
  title,
  message,
  detail,
  confirmLabel,
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  return (
    <div className="modal-backdrop" role="presentation">
      <section
        className="modal-dialog confirm-dialog"
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="confirm-dialog-title"
        aria-describedby="confirm-dialog-message"
      >
        <div className="confirm-symbol" aria-hidden="true">!</div>
        <div className="confirm-copy">
          <h2 id="confirm-dialog-title">{title}</h2>
          <p id="confirm-dialog-message">{message}</p>
          <span>{detail}</span>
        </div>
        <div className="modal-actions">
          <button className="button button-secondary" type="button" onClick={onCancel}>취소</button>
          <button className="button button-danger" type="button" onClick={onConfirm}>{confirmLabel}</button>
        </div>
      </section>
    </div>
  )
}
