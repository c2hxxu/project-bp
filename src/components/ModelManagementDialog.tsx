import { useState } from 'react'
import { getCreditPackageUnitPrice } from '../data/projectBudget'
import { MODEL_PURPOSES } from '../data/modelComparison'
import type { AIModel, CreditPackage } from '../types'

type ModelManagementDialogProps = {
  model?: AIModel
  creditPackages: CreditPackage[]
  onSave: (model: AIModel) => void
  onClose: () => void
}

function createModelId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `model-${crypto.randomUUID()}`
  }
  return `model-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`
}

function parseTags(value: string): string[] {
  return [...new Set(value.split(/[,\n]/).map((tag) => tag.trim()).filter(Boolean))]
}

export default function ModelManagementDialog({
  model,
  creditPackages,
  onSave,
  onClose,
}: ModelManagementDialogProps) {
  const [platformName, setPlatformName] = useState(model?.platformName ?? '')
  const [modelName, setModelName] = useState(model?.modelName ?? '')
  const [videoLength, setVideoLength] = useState(
    model ? String(model.videoLengthSeconds) : '',
  )
  const [requiredCredits, setRequiredCredits] = useState(
    model ? String(model.requiredCredits) : '',
  )
  const [unitPrice, setUnitPrice] = useState(
    model ? String(model.creditUnitCostKrw) : '',
  )
  const [purposes, setPurposes] = useState<string[]>(
    model?.supportedPurposes ?? [],
  )
  const [characteristics, setCharacteristics] = useState(
    model?.characteristics.join(', ') ?? '',
  )
  const [priceCheckedAt, setPriceCheckedAt] = useState(
    model?.priceCheckedAt ?? '',
  )
  const [selectedPackageId, setSelectedPackageId] = useState('')
  const [submitted, setSubmitted] = useState(false)
  const matchingPackages = creditPackages
    .filter(
      (creditPackage) =>
        creditPackage.platformName.trim().toLowerCase() ===
        platformName.trim().toLowerCase(),
    )
    .sort((first, second) =>
      second.purchasedAt.localeCompare(first.purchasedAt),
    )
  const parsedVideoLength = Number(videoLength)
  const parsedCredits = Number(requiredCredits)
  const parsedUnitPrice = Number(unitPrice)
  const isVideoLengthValid =
    videoLength.trim() !== '' &&
    Number.isFinite(parsedVideoLength) &&
    parsedVideoLength > 0
  const isCreditsValid =
    requiredCredits.trim() !== '' &&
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
  const isCostSafe =
    estimatedCost !== null && Number.isSafeInteger(estimatedCost)
  const platformError =
    submitted && !platformName.trim() ? '플랫폼명을 입력해 주세요.' : null
  const modelError =
    submitted && !modelName.trim() ? '모델명을 입력해 주세요.' : null
  const videoLengthError =
    submitted && !isVideoLengthValid
      ? '영상 길이는 0보다 큰 유효한 숫자여야 합니다.'
      : null
  const creditsError =
    submitted && !isCreditsValid
      ? '필요 크레딧은 0보다 큰 유효한 숫자여야 합니다.'
      : null
  const unitPriceError =
    submitted && !isUnitPriceValid
      ? '크레딧당 비용은 0 이상의 유효한 숫자여야 합니다.'
      : null
  const costError =
    submitted &&
    isCreditsValid &&
    isUnitPriceValid &&
    !isCostSafe
      ? '계산된 생성 비용이 안전한 숫자 범위를 벗어났습니다.'
      : null
  const checkedAtError =
    submitted &&
    priceCheckedAt !== '' &&
    Number.isNaN(Date.parse(`${priceCheckedAt}T00:00:00`))
      ? '가격 확인일을 확인해 주세요.'
      : null

  function applyPackagePrice(packageId: string) {
    const selectedPackage = matchingPackages.find(
      (creditPackage) => creditPackage.id === packageId,
    )
    const packageUnitPrice = selectedPackage
      ? getCreditPackageUnitPrice(selectedPackage)
      : null
    if (packageUnitPrice !== null) {
      setUnitPrice(String(packageUnitPrice))
    }
  }

  function togglePurpose(purpose: string) {
    setPurposes((current) =>
      current.includes(purpose)
        ? current.filter((item) => item !== purpose)
        : [...current, purpose],
    )
  }

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setSubmitted(true)
    if (
      !platformName.trim() ||
      !modelName.trim() ||
      !isVideoLengthValid ||
      !isCreditsValid ||
      !isUnitPriceValid ||
      !isCostSafe ||
      checkedAtError
    ) {
      return
    }

    onSave({
      id: model?.id ?? createModelId(),
      platformName: platformName.trim(),
      modelName: modelName.trim(),
      videoLengthSeconds: parsedVideoLength,
      requiredCredits: parsedCredits,
      creditUnitCostKrw: parsedUnitPrice,
      supportedPurposes: purposes,
      characteristics: parseTags(characteristics),
      ...(priceCheckedAt ? { priceCheckedAt } : {}),
      dataOrigin: 'user',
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
        className="modal-dialog model-management-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="model-dialog-title"
      >
        <div className="modal-header">
          <div>
            <span className="modal-kicker">MODEL SETTINGS</span>
            <h2 id="model-dialog-title">
              {model ? '모델 정보 수정' : '모델 추가'}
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
          <div className="modal-body model-dialog-body">
            <div className="model-form-grid">
              <div className="calculator-field">
                <label htmlFor="model-platform">플랫폼명</label>
                <input
                  autoFocus
                  id="model-platform"
                  value={platformName}
                  onChange={(event) => setPlatformName(event.target.value)}
                  aria-invalid={Boolean(platformError)}
                  placeholder="예: Kling"
                  maxLength={60}
                />
                {platformError && (
                  <span className="field-error">{platformError}</span>
                )}
              </div>
              <div className="calculator-field">
                <label htmlFor="model-name">실제 생성 모델명</label>
                <input
                  id="model-name"
                  value={modelName}
                  onChange={(event) => setModelName(event.target.value)}
                  aria-invalid={Boolean(modelError)}
                  placeholder="예: 영상 모델명 또는 계열"
                  maxLength={80}
                />
                {modelError && <span className="field-error">{modelError}</span>}
              </div>
              <div className="calculator-field">
                <label htmlFor="model-video-length">영상 길이</label>
                <div className="input-with-unit">
                  <input
                    id="model-video-length"
                    type="number"
                    min="0"
                    step="any"
                    inputMode="decimal"
                    value={videoLength}
                    onChange={(event) => setVideoLength(event.target.value)}
                    aria-invalid={Boolean(videoLengthError)}
                    placeholder="예: 10"
                  />
                  <span>초</span>
                </div>
                {videoLengthError && (
                  <span className="field-error">{videoLengthError}</span>
                )}
              </div>
              <div className="calculator-field">
                <label htmlFor="model-required-credits">생성 필요 크레딧</label>
                <div className="input-with-unit">
                  <input
                    id="model-required-credits"
                    type="number"
                    min="0"
                    step="any"
                    inputMode="decimal"
                    value={requiredCredits}
                    onChange={(event) => setRequiredCredits(event.target.value)}
                    aria-invalid={Boolean(creditsError)}
                    placeholder="예: 30"
                  />
                  <span>크레딧</span>
                </div>
                {creditsError && (
                  <span className="field-error">{creditsError}</span>
                )}
              </div>
              <div className="calculator-field field-full">
                <label htmlFor="model-unit-price">크레딧당 원화 비용</label>
                {matchingPackages.length > 0 && (
                  <select
                    className="model-package-select"
                    aria-label="크레딧 계산기 구매 단가 적용"
                    value={selectedPackageId}
                    onChange={(event) => {
                      setSelectedPackageId(event.target.value)
                      applyPackagePrice(event.target.value)
                    }}
                  >
                    <option value="">크레딧 계산기 구매 단가를 가져오기</option>
                    {matchingPackages.map((creditPackage) => {
                      const unitPrice = getCreditPackageUnitPrice(creditPackage)
                      return (
                        <option
                          key={creditPackage.id}
                          value={creditPackage.id}
                          disabled={unitPrice === null}
                        >
                          {creditPackage.platformName} ·{' '}
                          {unitPrice === null
                            ? '단가 확인 필요'
                            : `${unitPrice.toLocaleString('ko-KR', {
                                maximumFractionDigits: 2,
                              })}원/크레딧`}
                          {' · '}
                          {(creditPackage.dataOrigin ?? 'sample') === 'sample'
                            ? '예시'
                            : '저장 구매'}
                        </option>
                      )
                    })}
                  </select>
                )}
                <div className="input-with-unit">
                  <input
                    id="model-unit-price"
                    type="number"
                    min="0"
                    step="any"
                    inputMode="decimal"
                    value={unitPrice}
                    onChange={(event) => {
                      setUnitPrice(event.target.value)
                      setSelectedPackageId('')
                    }}
                    aria-invalid={Boolean(unitPriceError || costError)}
                    placeholder="예: 72"
                  />
                  <span>원 / 크레딧</span>
                </div>
                {unitPriceError && (
                  <span className="field-error">{unitPriceError}</span>
                )}
                {costError && <span className="field-error">{costError}</span>}
                <span className="model-field-note">
                  구매 단가를 불러온 뒤에도 직접 수정할 수 있습니다.
                </span>
              </div>
              <div className="calculator-field field-full">
                <label htmlFor="model-price-checked-at">가격 확인일</label>
                <input
                  id="model-price-checked-at"
                  type="date"
                  value={priceCheckedAt}
                  onChange={(event) => setPriceCheckedAt(event.target.value)}
                  aria-invalid={Boolean(checkedAtError)}
                />
                {checkedAtError && (
                  <span className="field-error">{checkedAtError}</span>
                )}
                <span className="model-field-note">
                  공식 가격을 확인하지 않았다면 비워 두세요.
                </span>
              </div>
              <fieldset className="model-choice-fieldset field-full">
                <legend>지원하는 제작 목적</legend>
                <div className="model-checkbox-grid">
                  {MODEL_PURPOSES.map((purpose) => (
                    <label className="model-checkbox" key={purpose}>
                      <input
                        type="checkbox"
                        checked={purposes.includes(purpose)}
                        onChange={() => togglePurpose(purpose)}
                      />
                      <span>{purpose}</span>
                    </label>
                  ))}
                </div>
              </fieldset>
              <div className="calculator-field field-full">
                <label htmlFor="model-characteristics">모델 특성</label>
                <textarea
                  id="model-characteristics"
                  rows={3}
                  value={characteristics}
                  onChange={(event) => setCharacteristics(event.target.value)}
                  placeholder="예: 시네마틱, 인물 일관성 (쉼표 또는 줄바꿈으로 구분)"
                />
              </div>
            </div>
            <div className="record-cost-preview model-cost-preview">
              <span>입력한 정보 기준 1회 예상 생성 비용</span>
              <strong>
                {isCostSafe && estimatedCost !== null
                  ? `₩${estimatedCost.toLocaleString('ko-KR')}`
                  : '입력값 확인 필요'}
              </strong>
              <small>
                예시 데이터의 가격·특성은 공식 확인 정보가 아닙니다. 실제 과금과 다를 수 있습니다.
              </small>
            </div>
          </div>
          <div className="modal-actions">
            <button
              className="button button-secondary"
              type="button"
              onClick={onClose}
            >
              취소
            </button>
            <button className="button button-primary" type="submit">
              {model ? '변경 사항 저장' : '모델 저장'}
            </button>
          </div>
        </form>
      </section>
    </div>
  )
}
