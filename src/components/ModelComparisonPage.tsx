import { useState } from 'react'
import SwipeCarousel from './SwipeCarousel'
import { SAMPLE_MODEL_IDS_V1 } from '../data/dataStore'
import {
  compareModels,
  MODEL_CONDITIONS,
  MODEL_PURPOSES,
  PERSONAL_SUCCESS_MINIMUM_RECORDS,
  recommendModel,
} from '../data/modelComparison'
import type {
  AIModel,
  CreditGuardData,
  CreditGuardDataUpdater,
  PlanTier,
} from '../types'
import type { ScreenId } from './screens'
import { ConfirmDialog } from './ProjectDialogs'
import ModelManagementDialog from './ModelManagementDialog'
import ProFeatureNotice from './ProFeatureNotice'

type ModelComparisonPageProps = {
  data: CreditGuardData
  currentPlan: PlanTier
  onDataChange: (update: CreditGuardDataUpdater) => void
  onNavigate: (screen: ScreenId) => void
}

function formatKrw(amount: number): string {
  return new Intl.NumberFormat('ko-KR', {
    style: 'currency',
    currency: 'KRW',
    maximumFractionDigits: 0,
  }).format(amount)
}

function formatUnitPrice(amount: number): string {
  return `${new Intl.NumberFormat('ko-KR', {
    maximumFractionDigits: 2,
  }).format(amount)}원`
}

function ModelComparisonPage({
  data,
  currentPlan,
  onDataChange,
  onNavigate,
}: ModelComparisonPageProps) {
  const [purpose, setPurpose] = useState('')
  const [desiredVideoLength, setDesiredVideoLength] = useState('8')
  const [maximumBudget, setMaximumBudget] = useState('10000')
  const [expectedGenerationCount, setExpectedGenerationCount] = useState('1')
  const [importantConditions, setImportantConditions] = useState<string[]>([])
  const [withinBudgetOnly, setWithinBudgetOnly] = useState(false)
  const [isModelDialogOpen, setIsModelDialogOpen] = useState(false)
  const [editingModel, setEditingModel] = useState<AIModel | undefined>()
  const [modelToDelete, setModelToDelete] = useState<AIModel | null>(null)
  const [actionNotice, setActionNotice] = useState('')

  const videoLengthValue = Number(desiredVideoLength)
  const budgetValue = Number(maximumBudget)
  const generationCountValue = Number(expectedGenerationCount)
  const videoLengthIsValid =
    desiredVideoLength.trim() !== '' &&
    Number.isFinite(videoLengthValue) &&
    videoLengthValue > 0
  const budgetIsValid =
    maximumBudget.trim() !== '' &&
    Number.isSafeInteger(budgetValue) &&
    budgetValue >= 0
  const generationCountIsValid =
    expectedGenerationCount.trim() !== '' &&
    Number.isSafeInteger(generationCountValue) &&
    generationCountValue > 0
  const criteriaAreValid =
    videoLengthIsValid && budgetIsValid && generationCountIsValid
  const comparisons = criteriaAreValid
    ? compareModels(data, {
        purpose,
        desiredVideoLengthSeconds: videoLengthValue,
        maximumBudgetKrw: budgetValue,
        expectedGenerationCount: generationCountValue,
        importantConditions,
      })
    : []
  const filteredComparisons = withinBudgetOnly
    ? comparisons.filter((comparison) => comparison.withinBudget)
    : comparisons
  // Free 기본 비교는 처음부터 있던 예시 모델(Kling·Higgsfield·Seedance)과 사용자가 직접 추가한 모델만 대상으로 한다.
  // 나중에 추가한 예시 모델은 Pro 확장 비교에서 보여 준다.
  const freeComparisons = filteredComparisons.filter(
    (comparison) =>
      (comparison.model.dataOrigin ?? data.dataOrigin) !== 'sample' ||
      SAMPLE_MODEL_IDS_V1.has(comparison.model.id),
  )
  const visibleComparisons =
    currentPlan === 'Free'
      ? freeComparisons.slice(0, 3)
      : filteredComparisons
  const comparisonLimitApplied =
    currentPlan === 'Free' && filteredComparisons.length > visibleComparisons.length
  const recommendation = recommendModel(visibleComparisons)
  const maxTotalCost = Math.max(
    0,
    ...visibleComparisons.map((comparison) => comparison.totalEstimatedCostKrw),
  )

  function toggleCondition(condition: string) {
    setImportantConditions((current) =>
      current.includes(condition)
        ? current.filter((item) => item !== condition)
        : [...current, condition],
    )
  }

  function openCreateDialog() {
    setEditingModel(undefined)
    setIsModelDialogOpen(true)
  }

  function openEditDialog(model: AIModel) {
    setEditingModel(model)
    setIsModelDialogOpen(true)
  }

  function handleSaveModel(model: AIModel) {
    const modelAlreadyExists = data.models.some((item) => item.id === model.id)
    onDataChange((currentData) => {
      const exists = currentData.models.some((item) => item.id === model.id)
      return {
        ...currentData,
        models: exists
          ? currentData.models.map((item) =>
              item.id === model.id ? model : item,
            )
          : [...currentData.models, model],
      }
    })
    setIsModelDialogOpen(false)
    setEditingModel(undefined)
    setActionNotice(
      modelAlreadyExists ? '모델 정보를 저장했습니다.' : '모델을 추가했습니다.',
    )
  }

  function handleDeleteModel() {
    if (!modelToDelete) {
      return
    }

    const modelId = modelToDelete.id
    onDataChange((currentData) => ({
      ...currentData,
      models: currentData.models.filter((model) => model.id !== modelId),
      userSettings: {
        ...currentData.userSettings,
        preferredModelIds: currentData.userSettings.preferredModelIds.filter(
          (id) => id !== modelId,
        ),
        promptLengthLimitsByModel: Object.fromEntries(
          Object.entries(
            currentData.userSettings.promptLengthLimitsByModel ?? {},
          ).filter(([id]) => id !== modelId),
        ),
      },
    }))
    setModelToDelete(null)
    setActionNotice('모델을 삭제했습니다.')
  }

  function getModelHistoryLabel(model: AIModel): string {
    const comparison = comparisons.find((item) => item.model.id === model.id)
    if (!comparison || comparison.personalRecordCount === 0) {
      return '개인 생성 기록 없음'
    }
    if (comparison.personalSuccessRate === null) {
      return `개인 기록 ${comparison.personalRecordCount}건 · 비율 산출 보류`
    }
    return `개인 성공률 ${(comparison.personalSuccessRate * 100).toFixed(1)}% · ${comparison.personalRecordCount}건`
  }

  function getRecommendationReasons(
    model: NonNullable<typeof recommendation>,
  ): string[] {
    const reasons = [
      purpose ? `제작 목적 ‘${purpose}’ 지원` : '제작 목적 필터에 적합',
      `${model.model.videoLengthSeconds}초 영상으로 희망 길이 충족`,
    ]
    if (importantConditions.length > 0) {
      reasons.push(
        `중요 조건 ${model.matchedConditions.length}/${importantConditions.length}개 지원`,
      )
    }
    reasons.push(
      model.withinBudget
        ? `예상 총비용 ${formatKrw(model.totalEstimatedCostKrw)}으로 예산 내`
        : `예산 범위 내 후보가 없어 가장 많은 조건을 지원하는 대안`,
    )
    return reasons
  }

  const recommendationReasons = recommendation
    ? getRecommendationReasons(recommendation)
    : []
  const deleteModelUsageCount = modelToDelete
    ? data.generationRecords.filter(
        (record) => record.modelId === modelToDelete.id,
      ).length
    : 0

  return (
    <div className="model-comparison-page">
      <div className="page-heading-block model-page-heading">
        <div>
          <div className="eyebrow">
            <span className="eyebrow-line" /> FR-04 · MODEL COMPARISON
          </div>
          <h1>AI 모델 비교</h1>
          <p className="page-lead">
            제작 조건과 저장된 비용을 비교해 예산에 맞는 모델을 찾아보세요.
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
            className="button button-primary"
            type="button"
            onClick={openCreateDialog}
          >
            <span aria-hidden="true">＋</span> 모델 추가
          </button>
        </div>
      </div>
      {actionNotice && (
        <p className="action-feedback" role="status" aria-live="polite">
          {actionNotice}
        </p>
      )}

      {currentPlan === 'Free' && (
        <ProFeatureNotice
          compact
          title="Free 기본 비교는 Kling·Higgsfield·Seedance와 직접 추가한 모델 중 최대 3개를 표시합니다."
          description="Veo·Runway·Luma 등 추가 모델까지 비교하고 추천받으려면 Pro 체험 모드로 전환하세요."
          onNavigate={onNavigate}
        />
      )}

      <section className="panel model-criteria-panel">
        <div className="panel-heading">
          <div>
            <h2>제작 조건</h2>
            <p>목적과 길이는 후보 필터로, 중요 조건은 추천 순위에 반영됩니다.</p>
          </div>
        </div>
        <div className="model-criteria-grid">
          <div className="calculator-field">
            <label htmlFor="model-purpose">제작 목적</label>
            <select
              id="model-purpose"
              value={purpose}
              onChange={(event) => setPurpose(event.target.value)}
            >
              <option value="">목적을 선택해 주세요</option>
              {MODEL_PURPOSES.map((item) => (
                <option key={item} value={item}>
                  {item}
                </option>
              ))}
            </select>
          </div>
          <div className="calculator-field">
            <label htmlFor="model-desired-length">희망 영상 길이</label>
            <div className="input-with-unit">
              <input
                id="model-desired-length"
                type="number"
                min="0.1"
                step="any"
                value={desiredVideoLength}
                onChange={(event) => setDesiredVideoLength(event.target.value)}
                aria-invalid={!videoLengthIsValid}
              />
              <span>초 이상</span>
            </div>
            {!videoLengthIsValid && (
              <span className="field-error">0보다 큰 숫자를 입력하세요.</span>
            )}
          </div>
          <div className="calculator-field">
            <label htmlFor="model-maximum-budget">최대 생성 예산</label>
            <div className="input-with-unit">
              <input
                id="model-maximum-budget"
                type="number"
                min="0"
                step="1"
                inputMode="numeric"
                value={maximumBudget}
                onChange={(event) => setMaximumBudget(event.target.value)}
                aria-invalid={!budgetIsValid}
              />
              <span>원</span>
            </div>
            {!budgetIsValid && (
              <span className="field-error">0 이상의 원화 정수를 입력하세요.</span>
            )}
          </div>
          <div className="calculator-field">
            <label htmlFor="model-generation-count">예상 생성 횟수</label>
            <div className="input-with-unit">
              <input
                id="model-generation-count"
                type="number"
                min="1"
                step="1"
                inputMode="numeric"
                value={expectedGenerationCount}
                onChange={(event) =>
                  setExpectedGenerationCount(event.target.value)
                }
                aria-invalid={!generationCountIsValid}
              />
              <span>회</span>
            </div>
            {!generationCountIsValid && (
              <span className="field-error">1 이상의 정수를 입력하세요.</span>
            )}
          </div>
        </div>
        <fieldset className="model-condition-fieldset">
          <legend>중요하게 생각하는 제작 조건</legend>
          <div className="model-condition-options">
            {MODEL_CONDITIONS.map((condition) => (
              <label className="model-condition-chip" key={condition}>
                <input
                  type="checkbox"
                  checked={importantConditions.includes(condition)}
                  onChange={() => toggleCondition(condition)}
                />
                <span>{condition}</span>
              </label>
            ))}
          </div>
        </fieldset>
        <label className="model-budget-filter">
          <input
            type="checkbox"
            checked={withinBudgetOnly}
            onChange={(event) => setWithinBudgetOnly(event.target.checked)}
          />
          <span>예산 범위 내 모델만 보기</span>
        </label>
      </section>

      <section className="model-inventory-panel">
        <div className="panel-heading">
          <div>
            <h2>비교 결과</h2>
            <p>
              {visibleComparisons.length}개 모델
              {comparisonLimitApplied
                ? ` / 전체 후보 ${filteredComparisons.length}개 중`
                : ''} · 총 예상 비용이 낮은 순
            </p>
          </div>
          <span className="model-records-note">
            개인 기록은 사용자 생성 기록만 집계
          </span>
        </div>

        {recommendation ? (
          <section className="panel model-recommendation" aria-label="추천 모델">
            <div className="recommendation-badge">조건 기반 추천</div>
            <div className="recommendation-main">
              <div>
                <span className="model-platform">
                  {recommendation.model.platformName}
                </span>
                <h2>{recommendation.model.modelName}</h2>
                <p>
                  1회 {formatKrw(recommendation.oneGenerationCostKrw)} ·{' '}
                  {generationCountValue}회 예상{' '}
                  {formatKrw(recommendation.totalEstimatedCostKrw)}
                </p>
              </div>
              <span
                className={`model-budget-badge ${
                  recommendation.withinBudget ? 'within-budget' : 'over-budget'
                }`}
              >
                {recommendation.withinBudget ? '예산 내' : '예산 초과'}
              </span>
            </div>
            <ul className="recommendation-reasons">
              {recommendationReasons.map((reason) => (
                <li key={reason}>{reason}</li>
              ))}
            </ul>
          </section>
        ) : (
          <div className="model-empty-state">
            <strong>
              {criteriaAreValid
                ? '조건에 맞는 모델이 없습니다'
                : '제작 조건을 확인해 주세요'}
            </strong>
            <span>
              {withinBudgetOnly && criteriaAreValid
                ? '예산 범위를 넓히거나 예산 필터를 해제해 보세요.'
                : '영상 길이 또는 제작 목적을 조정하거나 모델을 추가하세요.'}
            </span>
          </div>
        )}

        {visibleComparisons.length > 0 && (
          <>
            <SwipeCarousel label="모델 비교 카드" className="model-card-grid">
              {visibleComparisons.map((comparison) => {
                const model = comparison.model
                const isSample =
                  (model.dataOrigin ?? data.dataOrigin) === 'sample'
                const barWidth =
                  maxTotalCost > 0
                    ? (comparison.totalEstimatedCostKrw / maxTotalCost) * 100
                    : 100
                const hasGenerationHistory = data.generationRecords.some(
                  (record) => record.modelId === model.id,
                )
                const isRecommended = recommendation?.model.id === model.id
                return (
                  <article
                    className={`panel model-comparison-card${isRecommended ? ' is-recommended' : ''}`}
                    key={model.id}
                  >
                    <div className="model-card-top">
                      <div>
                        <span className="model-platform">{model.platformName}</span>
                        <h3>{model.modelName}</h3>
                      </div>
                      <span
                        className={`model-origin-badge ${
                          isSample ? 'sample-origin' : 'user-origin'
                        }`}
                      >
                        {isSample ? '예시 데이터' : '내 모델'}
                      </span>
                    </div>
                    <div className="model-card-facts">
                      <span>{model.videoLengthSeconds}초 영상</span>
                      <span>{model.requiredCredits.toLocaleString('ko-KR')} 크레딧</span>
                      <span>{formatUnitPrice(model.creditUnitCostKrw)} / 크레딧</span>
                    </div>
                    <div className="model-card-costs">
                      <div>
                        <span>1회 생성 예상</span>
                        <strong>{formatKrw(comparison.oneGenerationCostKrw)}</strong>
                      </div>
                      <div>
                        <span>{generationCountValue}회 전체 예상</span>
                        <strong>{formatKrw(comparison.totalEstimatedCostKrw)}</strong>
                      </div>
                    </div>
                    <div className="model-cost-bar-block">
                      <div className="model-cost-bar-label">
                        <span>전체 예상 비용 비교</span>
                        <span>{Math.round(barWidth)}%</span>
                      </div>
                      <div
                        className="model-cost-bar-track"
                        role="img"
                        aria-label={`전체 예상 비용 ${formatKrw(comparison.totalEstimatedCostKrw)}`}
                      >
                        <span style={{ width: `${barWidth}%` }} />
                      </div>
                    </div>
                    <div className="model-fit-row">
                      <span
                        className={`model-budget-badge ${
                          comparison.withinBudget ? 'within-budget' : 'over-budget'
                        }`}
                      >
                        {comparison.withinBudget ? '예산 내' : '예산 초과'}
                      </span>
                      <span className="model-history-label">
                        {getModelHistoryLabel(model)}
                      </span>
                    </div>
                    <div className="model-tags">
                      {(model.supportedPurposes ?? []).length > 0 ? (
                        (model.supportedPurposes ?? []).map((item) => (
                          <span className="model-tag purpose-tag" key={item}>
                            {item}
                          </span>
                        ))
                      ) : (
                        <span className="model-tag">목적 정보 미입력</span>
                      )}
                      {model.characteristics.map((item) => (
                        <span className="model-tag" key={item}>
                          {item}
                        </span>
                      ))}
                    </div>
                    <div className="model-price-check">
                      {isSample
                        ? '예시 가격 · 공식 미확인'
                        : model.priceCheckedAt
                          ? `가격 확인일 ${model.priceCheckedAt}`
                          : '가격 확인일 미입력'}
                    </div>
                    <div className="model-card-actions">
                      <button
                        className="button button-secondary"
                        type="button"
                        onClick={() => openEditDialog(model)}
                      >
                        수정
                      </button>
                      <button
                        className="button button-danger-outline"
                        type="button"
                        disabled={hasGenerationHistory}
                        title={
                          hasGenerationHistory
                            ? '생성 기록이 연결된 모델은 기록 보존을 위해 삭제할 수 없습니다.'
                            : '모델 삭제'
                        }
                        onClick={() => setModelToDelete(model)}
                      >
                        삭제
                      </button>
                    </div>
                    {hasGenerationHistory && (
                      <span className="model-delete-note">
                        생성 기록이 연결되어 삭제할 수 없습니다.
                      </span>
                    )}
                  </article>
                )
              })}
            </SwipeCarousel>

            <section className="panel model-comparison-table-panel">
              <div className="panel-heading">
                <div>
                  <h2>모델별 비교 표</h2>
                  <p>원화 비용은 입력한 크레딧 단가를 기준으로 계산합니다.</p>
                </div>
              </div>
              <div className="table-scroll">
                <table className="model-comparison-table">
                  <thead>
                    <tr>
                      <th>플랫폼 · 모델</th>
                      <th>길이 / 크레딧</th>
                      <th>크레딧당 비용</th>
                      <th>1회 생성 비용</th>
                      <th>{generationCountValue}회 예상 비용</th>
                      <th>예산</th>
                      <th>개인 기록</th>
                    </tr>
                  </thead>
                  <tbody>
                    {visibleComparisons.map((comparison) => (
                      <tr key={comparison.model.id}>
                        <td>
                          <strong>{comparison.model.platformName}</strong>
                          <span>{comparison.model.modelName}</span>
                        </td>
                        <td>
                          {comparison.model.videoLengthSeconds}초 ·{' '}
                          {comparison.model.requiredCredits} 크레딧
                        </td>
                        <td>{formatUnitPrice(comparison.model.creditUnitCostKrw)}</td>
                        <td>{formatKrw(comparison.oneGenerationCostKrw)}</td>
                        <td>
                          <strong>
                            {formatKrw(comparison.totalEstimatedCostKrw)}
                          </strong>
                        </td>
                        <td>
                          <span
                            className={`model-budget-badge ${
                              comparison.withinBudget
                                ? 'within-budget'
                                : 'over-budget'
                            }`}
                          >
                            {comparison.withinBudget ? '예산 내' : '초과'}
                          </span>
                        </td>
                        <td>{getModelHistoryLabel(comparison.model)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          </>
        )}
      </section>

      <p className="model-disclaimer">
        <span aria-hidden="true">i</span>
        비용과 모델 특성은 저장된 정보를 기준으로 한 예상치입니다. 예시 데이터는 공식 가격이나 객관적 성능 평가가 아니며, 실제 플랫폼의 가격·과금과 다를 수 있습니다.
        개인 성공률은 사용자 생성 기록 {PERSONAL_SUCCESS_MINIMUM_RECORDS}건 이상일 때만 표시합니다.
      </p>

      {isModelDialogOpen && (
        <ModelManagementDialog
          model={editingModel}
          creditPackages={data.creditPackages}
          onSave={handleSaveModel}
          onClose={() => {
            setIsModelDialogOpen(false)
            setEditingModel(undefined)
          }}
        />
      )}
      {modelToDelete && (
        <ConfirmDialog
          title="모델을 삭제할까요?"
          message={`“${modelToDelete.modelName}” 모델 정보를 삭제합니다.`}
          detail={
            deleteModelUsageCount > 0
              ? `연결된 생성 기록 ${deleteModelUsageCount}건이 있어 삭제할 수 없습니다.`
              : '연결된 생성 기록이 없는 경우에만 삭제할 수 있습니다.'
          }
          confirmLabel="삭제"
          onConfirm={handleDeleteModel}
          onCancel={() => setModelToDelete(null)}
        />
      )}
    </div>
  )
}

export default ModelComparisonPage
