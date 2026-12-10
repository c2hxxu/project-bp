import { useState } from 'react'
import {
  calculateCostOptimization,
  type CostOptimizationInputs,
  type CostOptimizationResult,
} from '../data/costOptimization'
import { getCreditPackageUnitPrice } from '../data/projectBudget'
import type { AIModel, CreditGuardData, PlanTier } from '../types'
import type { ScreenId } from './screens'
import ProFeatureNotice from './ProFeatureNotice'

type CostOptimizationPageProps = {
  data: CreditGuardData
  currentPlan: PlanTier
  onNavigate: (screen: ScreenId) => void
}

type UnitPriceDefault = {
  value: string
  source: string
}

type SavingsSimulatorInputs = {
  monthlyProductionCostKrw: string
  failureCostPercent: string
  expectedSavingsPercent: string
  monthlySubscriptionKrw: string
}

type SavingsSimulatorValues = {
  monthlyFailureCostKrw: number
  monthlyEstimatedSavingsKrw: number
  monthlyNetSavingsKrw: number
  annualNetSavingsKrw: number
  breakEvenSavingsPercent: number | null
  subscriptionValueMultiple: number | null
}

const MIN_GENERATION_RECORDS_FOR_FAILURE_RATE = 3

function parseSimulatorNumber(
  value: string,
  maximum?: number,
): number | null {
  if (value.trim() === '') {
    return null
  }
  const parsed = Number(value)
  if (
    !Number.isFinite(parsed) ||
    parsed < 0 ||
    parsed > Number.MAX_SAFE_INTEGER ||
    (maximum !== undefined && parsed > maximum)
  ) {
    return null
  }
  return parsed
}

function calculateSavingsSimulator(
  inputs: SavingsSimulatorInputs,
): SavingsSimulatorValues | null {
  const monthlyProductionCostKrw = parseSimulatorNumber(
    inputs.monthlyProductionCostKrw,
  )
  const failureCostPercent = parseSimulatorNumber(
    inputs.failureCostPercent,
    100,
  )
  const expectedSavingsPercent = parseSimulatorNumber(
    inputs.expectedSavingsPercent,
    100,
  )
  const monthlySubscriptionKrw = parseSimulatorNumber(
    inputs.monthlySubscriptionKrw,
  )

  if (
    monthlyProductionCostKrw === null ||
    failureCostPercent === null ||
    expectedSavingsPercent === null ||
    monthlySubscriptionKrw === null
  ) {
    return null
  }

  const monthlyFailureCostKrw =
    (monthlyProductionCostKrw * failureCostPercent) / 100
  const monthlyEstimatedSavingsKrw =
    (monthlyFailureCostKrw * expectedSavingsPercent) / 100
  const monthlyNetSavingsKrw =
    monthlyEstimatedSavingsKrw - monthlySubscriptionKrw
  const annualNetSavingsKrw = monthlyNetSavingsKrw * 12
  const breakEvenSavingsPercent =
    monthlyFailureCostKrw > 0
      ? (monthlySubscriptionKrw / monthlyFailureCostKrw) * 100
      : null
  const subscriptionValueMultiple =
    monthlySubscriptionKrw > 0
      ? monthlyEstimatedSavingsKrw / monthlySubscriptionKrw
      : null
  const calculatedValues = [
    monthlyFailureCostKrw,
    monthlyEstimatedSavingsKrw,
    monthlyNetSavingsKrw,
    annualNetSavingsKrw,
    breakEvenSavingsPercent,
    subscriptionValueMultiple,
  ]
  if (
    calculatedValues.some(
      (value) =>
        value !== null &&
        (!Number.isFinite(value) ||
          Math.abs(value) > Number.MAX_SAFE_INTEGER),
    )
  ) {
    return null
  }

  return {
    monthlyFailureCostKrw,
    monthlyEstimatedSavingsKrw,
    monthlyNetSavingsKrw,
    annualNetSavingsKrw,
    breakEvenSavingsPercent,
    subscriptionValueMultiple,
  }
}

function formatPercent(value: number): string {
  return `${new Intl.NumberFormat('ko-KR', {
    maximumFractionDigits: 1,
  }).format(value)}%`
}

function CostSavingsSimulator({
  data,
  onNavigate,
}: CostOptimizationPageProps) {
  const [inputs, setInputs] = useState<SavingsSimulatorInputs>({
    monthlyProductionCostKrw: '150000',
    failureCostPercent: '30',
    expectedSavingsPercent: '40',
    monthlySubscriptionKrw: '6900',
  })
  const actualGenerationRecords = data.generationRecords.filter(
    (record) => (record.dataOrigin ?? data.dataOrigin) === 'user',
  )
  const actualTotalCostKrw = actualGenerationRecords.reduce(
    (total, record) => total + record.costKrw,
    0,
  )
  const actualFailureCostKrw = actualGenerationRecords
    .filter((record) => record.outcome === 'failure')
    .reduce((total, record) => total + record.costKrw, 0)
  const actualFailureCostPercent =
    actualTotalCostKrw > 0
      ? (actualFailureCostKrw / actualTotalCostKrw) * 100
      : null
  const canImportActualRate =
    actualGenerationRecords.length >= MIN_GENERATION_RECORDS_FOR_FAILURE_RATE &&
    actualFailureCostPercent !== null
  const result = calculateSavingsSimulator(inputs)
  const chartMaximum = result
    ? Math.max(result.monthlyEstimatedSavingsKrw, Number(inputs.monthlySubscriptionKrw), 0)
    : 0
  const savingsBarWidth =
    result && chartMaximum > 0
      ? (result.monthlyEstimatedSavingsKrw / chartMaximum) * 100
      : 0
  const subscriptionBarWidth =
    result && chartMaximum > 0
      ? (Number(inputs.monthlySubscriptionKrw) / chartMaximum) * 100
      : 0

  function updateInput(
    key: keyof SavingsSimulatorInputs,
    value: string,
  ) {
    setInputs((current) => ({ ...current, [key]: value }))
  }

  function importActualFailureRate() {
    if (canImportActualRate && actualFailureCostPercent !== null) {
      updateInput('failureCostPercent', actualFailureCostPercent.toFixed(1))
    }
  }

  return (
    <section className="panel savings-simulator">
      <div className="savings-simulator-heading">
        <div>
          <div className="eyebrow">
            <span className="eyebrow-line" /> FR-12 · PRO VALUE SIMULATOR
          </div>
          <h2>Pro 비용 절감 시뮬레이터</h2>
          <p>
            월간 실패 비용과 가정한 절감률을 바탕으로 구독료 대비 예상 효과를 계산합니다.
          </p>
        </div>
        <button
          className="button button-secondary savings-plans-link"
          type="button"
          onClick={() => onNavigate('plans')}
        >
          요금제 확인 <span aria-hidden="true">→</span>
        </button>
      </div>

      <div className="savings-assumption-note" role="note">
        <span aria-hidden="true">i</span>
        <p>
          기본값은 기획서의 시연용 가정입니다. 예상 절감률은 검증된 실제 성과가 아니며,
          입력한 값에 따른 시뮬레이션 결과입니다.
        </p>
      </div>

      <div className="savings-simulator-layout">
        <div className="savings-simulator-inputs">
          <div className="savings-simulator-fields">
            <div className="calculator-field">
              <label htmlFor="savings-monthly-production">
                월간 AI 영상 제작 비용
              </label>
              <div className="input-with-unit">
                <input
                  id="savings-monthly-production"
                  type="number"
                  min="0"
                  step="any"
                  inputMode="decimal"
                  value={inputs.monthlyProductionCostKrw}
                  onChange={(event) =>
                    updateInput('monthlyProductionCostKrw', event.target.value)
                  }
                />
                <span>원 / 월</span>
              </div>
            </div>

            <div className="calculator-field">
              <label htmlFor="savings-failure-percent">실패 생성 비용 비율</label>
              <div className="input-with-unit">
                <input
                  id="savings-failure-percent"
                  type="number"
                  min="0"
                  max="100"
                  step="any"
                  inputMode="decimal"
                  value={inputs.failureCostPercent}
                  onChange={(event) =>
                    updateInput('failureCostPercent', event.target.value)
                  }
                />
                <span>%</span>
              </div>
            </div>

            <div className="calculator-field">
              <label htmlFor="savings-estimated-percent">
                예상 실패 비용 절감률
              </label>
              <div className="input-with-unit">
                <input
                  id="savings-estimated-percent"
                  type="number"
                  min="0"
                  max="100"
                  step="any"
                  inputMode="decimal"
                  value={inputs.expectedSavingsPercent}
                  onChange={(event) =>
                    updateInput('expectedSavingsPercent', event.target.value)
                  }
                />
                <span>%</span>
              </div>
              <span className="optimization-source-note">
                실제 성과가 아닌 사용자의 예상값입니다.
              </span>
            </div>

            <div className="calculator-field">
              <label htmlFor="savings-subscription">월 구독료</label>
              <div className="input-with-unit">
                <input
                  id="savings-subscription"
                  type="number"
                  min="0"
                  step="any"
                  inputMode="decimal"
                  value={inputs.monthlySubscriptionKrw}
                  onChange={(event) =>
                    updateInput('monthlySubscriptionKrw', event.target.value)
                  }
                />
                <span>원 / 월</span>
              </div>
            </div>
          </div>

          <div className="savings-actual-import">
            <button
              className="button button-secondary"
              type="button"
              onClick={importActualFailureRate}
              disabled={!canImportActualRate}
              title={
                canImportActualRate
                  ? '사용자 생성 기록의 실제 실패 비용 비율을 불러옵니다.'
                  : '비용 비율을 계산하려면 실제 생성 기록 3건 이상과 0원보다 큰 기록 비용이 필요합니다.'
              }
            >
              실제 기록 비율 불러오기
            </button>
            <span>
              {canImportActualRate && actualFailureCostPercent !== null
                ? `내 기록 ${actualGenerationRecords.length}건 · 실패 비용 비율 ${formatPercent(actualFailureCostPercent)}`
                : `사용자 생성 기록 ${MIN_GENERATION_RECORDS_FOR_FAILURE_RATE}건 이상부터 사용 가능 (${actualGenerationRecords.length}건)`}
            </span>
          </div>
        </div>

        <div className="savings-simulator-results" aria-live="polite">
          {result ? (
            <>
              <div className="savings-metric-grid">
                <article>
                  <span>월간 실패 비용</span>
                  <strong>{formatKrw(result.monthlyFailureCostKrw)}</strong>
                </article>
                <article>
                  <span>월간 예상 절감액</span>
                  <strong>{formatKrw(result.monthlyEstimatedSavingsKrw)}</strong>
                </article>
                <article>
                  <span>월 구독료</span>
                  <strong>{formatKrw(Number(inputs.monthlySubscriptionKrw))}</strong>
                </article>
                <article
                  className={
                    result.monthlyNetSavingsKrw < 0 ? 'is-negative' : 'is-positive'
                  }
                >
                  <span>월간 예상 순절감액</span>
                  <strong>{formatKrw(result.monthlyNetSavingsKrw)}</strong>
                </article>
                <article>
                  <span>연간 예상 순절감액</span>
                  <strong>{formatKrw(result.annualNetSavingsKrw)}</strong>
                </article>
                <article>
                  <span>구독료 회수에 필요한 절감률</span>
                  <strong>
                    {result.breakEvenSavingsPercent === null
                      ? '계산 불가'
                      : formatPercent(result.breakEvenSavingsPercent)}
                  </strong>
                  {result.breakEvenSavingsPercent === null && (
                    <small>월 실패 비용이 0원입니다.</small>
                  )}
                </article>
                <article className="savings-effect-metric">
                  <span>구독료 대비 경제적 효과</span>
                  <strong>
                    {result.subscriptionValueMultiple === null
                      ? '구독료 없음'
                      : `${new Intl.NumberFormat('ko-KR', {
                          maximumFractionDigits: 2,
                        }).format(result.subscriptionValueMultiple)}배`}
                  </strong>
                  <small>월 예상 절감액 ÷ 월 구독료</small>
                </article>
              </div>

              <div
                className={`savings-effect-note ${
                  result.monthlyNetSavingsKrw < 0 ? 'is-negative' : 'is-positive'
                }`}
                role="status"
              >
                <strong>
                  {result.monthlyNetSavingsKrw < 0
                    ? '현재 가정에서는 구독료 대비 경제적 효과가 부족합니다.'
                    : result.monthlyNetSavingsKrw === 0
                      ? '현재 가정에서 예상 절감액과 구독료가 같습니다.'
                      : '현재 가정에서는 예상 절감액이 월 구독료보다 큽니다.'}
                </strong>
                <p>
                  {result.breakEvenSavingsPercent === null
                    ? '월 실패 비용이 0원이므로 구독료 회수에 필요한 절감률은 산정하지 않습니다.'
                    : `구독료 회수 기준 절감률은 ${formatPercent(result.breakEvenSavingsPercent)}입니다.`}
                </p>
              </div>

              <div className="savings-chart-panel">
                <div>
                  <h3>예상 절감액과 구독료 비교</h3>
                  <p>같은 월간 기준으로 입력값에 따른 금액을 비교합니다.</p>
                </div>
                <div
                  className="savings-bar-chart"
                  role="img"
                  aria-label={`월간 예상 절감액 ${formatKrw(result.monthlyEstimatedSavingsKrw)}, 월 구독료 ${formatKrw(Number(inputs.monthlySubscriptionKrw))}`}
                >
                  <div className="savings-bar-row">
                    <span>예상 절감액</span>
                    <div className="savings-bar-track">
                      <i
                        className="savings-estimate-bar"
                        style={{ width: `${savingsBarWidth}%` }}
                      />
                    </div>
                    <strong>{formatKrw(result.monthlyEstimatedSavingsKrw)}</strong>
                  </div>
                  <div className="savings-bar-row">
                    <span>월 구독료</span>
                    <div className="savings-bar-track">
                      <i
                        className="savings-subscription-bar"
                        style={{ width: `${subscriptionBarWidth}%` }}
                      />
                    </div>
                    <strong>{formatKrw(Number(inputs.monthlySubscriptionKrw))}</strong>
                  </div>
                </div>
              </div>
            </>
          ) : (
            <div className="savings-invalid-state" role="alert">
              월 제작 비용과 구독료는 0 이상, 비율은 0~100 사이의 유효한 숫자를 입력해 주세요. 계산 결과가 안전한 범위를 넘는 값은 사용할 수 없습니다.
            </div>
          )}
        </div>
      </div>
    </section>
  )
}

function getDefaultUnitPrice(
  data: CreditGuardData,
  model: AIModel | undefined,
): UnitPriceDefault {
  if (!model) {
    return { value: '', source: '' }
  }

  const creditPackage = data.creditPackages
    .filter(
      (item) =>
        item.platformName.toLocaleLowerCase() ===
        model.platformName.toLocaleLowerCase(),
    )
    .sort((first, second) =>
      second.purchasedAt.localeCompare(first.purchasedAt),
    )[0]
  const packageUnitPrice = creditPackage
    ? getCreditPackageUnitPrice(creditPackage)
    : null

  if (creditPackage && packageUnitPrice !== null) {
    const origin =
      (creditPackage.dataOrigin ?? data.dataOrigin) === 'sample'
        ? '계산기 저장 구매정보 · 예시'
        : '계산기 저장 구매정보'
    return {
      value: String(packageUnitPrice),
      source: `${origin} · ${creditPackage.purchasedAt}`,
    }
  }

  return {
    value: String(model.creditUnitCostKrw),
    source: 'AI 모델 비교에 저장된 크레딧 단가',
  }
}

function formatKrw(amount: number): string {
  return new Intl.NumberFormat('ko-KR', {
    style: 'currency',
    currency: 'KRW',
    maximumFractionDigits: 0,
  }).format(amount)
}

function getRecommendationLabel(
  option: CostOptimizationResult['recommendedOption'],
): string {
  if (option === 'editing') {
    return '기존 영상 편집 활용'
  }
  if (option === 'regeneration') {
    return '전체 영상 재생성'
  }
  return '비용 차이 없음'
}

function getRecommendationClass(
  option: CostOptimizationResult['recommendedOption'],
): string {
  return `optimization-recommendation ${option}`
}

function CostComparisonResults({
  result,
  editability,
}: {
  result: CostOptimizationResult
  editability: CostOptimizationInputs['editability']
}) {
  const highestCost = Math.max(
    result.regenerationCostKrw,
    result.editingCostKrw,
  )
  const regenerationWidth =
    highestCost > 0
      ? (result.regenerationCostKrw / highestCost) * 100
      : 0
  const editingWidth =
    highestCost > 0
      ? (result.editingCostKrw / highestCost) * 100
      : 0
  const lowerCostDescription =
    result.regenerationCostKrw < result.editingCostKrw
      ? `계산상 재생성이 ${formatKrw(result.costDifferenceKrw)} 저렴합니다.`
      : result.editingCostKrw < result.regenerationCostKrw
        ? `계산상 편집이 ${formatKrw(result.costDifferenceKrw)} 저렴합니다.`
        : '두 방법의 계산 비용이 같습니다.'

  return (
    <div className="optimization-results">
      <section className={getRecommendationClass(result.recommendedOption)}>
        <span className="optimization-recommendation-kicker">비용 기준 추천</span>
        <h3>{getRecommendationLabel(result.recommendedOption)}</h3>
        <p>{result.recommendationReason}</p>
        {editability === 'not-editable' && (
          <small>
            편집이 불가능한 것으로 선택되어 비용이 낮아도 편집은 추천하지 않습니다.
          </small>
        )}
      </section>

      <div className="optimization-cost-cards">
        <article>
          <span>예상 재생성 비용</span>
          <strong>{formatKrw(result.regenerationCostKrw)}</strong>
          <small>필요 크레딧 × 크레딧 단가 × 재생성 횟수</small>
        </article>
        <article>
          <span>예상 편집 비용</span>
          <strong>{formatKrw(result.editingCostKrw)}</strong>
          <small>편집 시간 비용 + 추가 편집 비용</small>
        </article>
      </div>

      <section className="optimization-chart-panel">
        <div className="optimization-chart-heading">
          <div>
            <h3>비용 비교</h3>
            <p>{lowerCostDescription}</p>
          </div>
        </div>
        <div
          className="optimization-bar-chart"
          role="img"
          aria-label={`재생성 ${formatKrw(result.regenerationCostKrw)}, 편집 ${formatKrw(result.editingCostKrw)}`}
        >
          <div className="optimization-bar-row">
            <span>전체 재생성</span>
            <div className="optimization-bar-track">
              <i
                className="regeneration-bar"
                style={{ width: `${regenerationWidth}%` }}
              />
            </div>
            <strong>{formatKrw(result.regenerationCostKrw)}</strong>
          </div>
          <div className="optimization-bar-row">
            <span>기존 영상 편집</span>
            <div className="optimization-bar-track">
              <i
                className="editing-bar"
                style={{ width: `${editingWidth}%` }}
              />
            </div>
            <strong>{formatKrw(result.editingCostKrw)}</strong>
          </div>
        </div>
      </section>

      <div className="optimization-outcome-grid">
        <article>
          <span>두 방법의 비용 차이</span>
          <strong>{formatKrw(result.costDifferenceKrw)}</strong>
        </article>
        <article className="savings-outcome">
          <span>추천안 선택 시 예상 절감액</span>
          <strong>{formatKrw(result.savingsPotentialKrw)}</strong>
          <small>
            {editability === 'not-editable'
              ? '편집 불가 선택으로 편집 절감액은 산정하지 않았습니다.'
              : result.recommendedOption === 'tie'
                ? '비용 차이가 없어 절감액이 없습니다.'
                : '입력값에 따른 비교 금액이며 실제 절감액을 보장하지 않습니다.'}
          </small>
        </article>
      </div>
    </div>
  )
}

function BasicCostReport({
  data,
  onNavigate,
}: CostOptimizationPageProps) {
  const userProjects = data.projects.filter(
    (project) => (project.dataOrigin ?? data.dataOrigin) === 'user',
  )
  const userProjectIds = new Set(userProjects.map((project) => project.id))
  // 예산과 비용을 같은 범위(사용자 프로젝트)로 맞춰야 잔액이 의미가 있다.
  const userRecords = data.generationRecords.filter(
    (record) =>
      (record.dataOrigin ?? data.dataOrigin) === 'user' &&
      userProjectIds.has(record.projectId),
  )
  const excludedRecordCount = data.generationRecords.filter(
    (record) =>
      (record.dataOrigin ?? data.dataOrigin) === 'user' &&
      !userProjectIds.has(record.projectId),
  ).length
  const totalCost = userRecords.reduce((total, record) => total + record.costKrw, 0)
  const failureCost = userRecords
    .filter((record) => record.outcome === 'failure')
    .reduce((total, record) => total + record.costKrw, 0)
  const totalBudget = userProjects.reduce(
    (total, project) => total + project.totalBudgetKrw,
    0,
  )
  const remainingBudget = totalBudget - totalCost
  const isOverBudget = remainingBudget < 0

  return (
    <section className="panel basic-cost-report">
      <div className="panel-heading">
        <div>
          <div className="eyebrow">
            <span className="eyebrow-line" /> BASIC COST REPORT
          </div>
          <h2>기본 비용 요약 · 내 기록</h2>
          <p>내가 만든 프로젝트의 예산과 그 프로젝트의 생성 기록만 합산하며, 실패 기록 비용은 중복 합산하지 않습니다.</p>
          {excludedRecordCount > 0 && (
            <p>
              샘플 프로젝트에 저장한 내 생성 기록 {excludedRecordCount}건은 예산과 비교할 수 없어 이 요약에서 제외했습니다.
            </p>
          )}
        </div>
      </div>
      {userProjects.length > 0 ? (
        <div className="basic-cost-report-grid">
          <article>
            <span>프로젝트 예산</span>
            <strong>{formatKrw(totalBudget)}</strong>
            <small>{userProjects.length}개 프로젝트</small>
          </article>
          <article>
            <span>생성 기록 사용 비용</span>
            <strong>{formatKrw(totalCost)}</strong>
            <small>{userRecords.length}회 기록</small>
          </article>
          <article className="failure-cost">
            <span>실패 생성 비용</span>
            <strong>{formatKrw(failureCost)}</strong>
            <small>실패한 생성 기록 기준</small>
          </article>
          <article className={isOverBudget ? 'over-budget' : undefined}>
            <span>예산 잔액</span>
            <strong>
              {isOverBudget
                ? `초과 ${formatKrw(Math.abs(remainingBudget))}`
                : formatKrw(remainingBudget)}
            </strong>
            <small>프로젝트 예산 합계 - 생성 비용</small>
          </article>
        </div>
      ) : (
        <div className="result-placeholder">
          <strong>요약할 사용자 기록이 없습니다.</strong>
          <p>프로젝트 관리에서 예산과 생성 기록을 저장하면 기본 요약을 확인할 수 있습니다.</p>
        </div>
      )}
      <ProFeatureNotice
        title="상세 비용 최적화는 Pro 체험에서 사용할 수 있습니다."
        description="재생성·편집 비용 비교와 비용 절감 시뮬레이터를 사용하려면 Pro 체험 모드로 전환하세요."
        onNavigate={onNavigate}
      />
    </section>
  )
}

function CostOptimizationPage({
  data,
  currentPlan,
  onNavigate,
}: CostOptimizationPageProps) {
  const firstModel = data.models[0]
  const initialPrice = getDefaultUnitPrice(data, firstModel)
  const [inputs, setInputs] = useState<CostOptimizationInputs>({
    modelId: firstModel?.id ?? '',
    regenerationCredits: firstModel
      ? String(firstModel.requiredCredits)
      : '',
    creditUnitCostKrw: initialPrice.value,
    expectedRegenerationCount: '1',
    editingMinutes: '30',
    hourlyEditingCostKrw: '',
    additionalEditingCostKrw: '0',
    editability: '',
  })
  const [unitPriceSource, setUnitPriceSource] = useState(initialPrice.source)
  const [hasCalculated, setHasCalculated] = useState(false)
  const selectedModel = data.models.find(
    (model) => model.id === inputs.modelId,
  )
  const calculation = calculateCostOptimization(inputs)
  const displayedErrors = hasCalculated ? calculation.errors : {}

  function updateInput<K extends keyof CostOptimizationInputs>(
    key: K,
    value: CostOptimizationInputs[K],
  ) {
    setInputs((current) => ({ ...current, [key]: value }))
  }

  function handleModelChange(modelId: string) {
    const model = data.models.find((item) => item.id === modelId)
    const price = getDefaultUnitPrice(data, model)
    setInputs((current) => ({
      ...current,
      modelId,
      regenerationCredits: model ? String(model.requiredCredits) : '',
      creditUnitCostKrw: price.value,
    }))
    setUnitPriceSource(price.source)
  }

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setHasCalculated(true)
  }

  return (
    <div className="optimization-page">
      <div className="page-heading-block optimization-page-heading">
        <div>
          <div className="eyebrow">
            <span className="eyebrow-line" /> FR-06 · REGENERATION VS EDITING
          </div>
          <h1>재생성·편집 비용 비교</h1>
          <p className="page-lead">
            실패한 영상의 전체 재생성과 기존 영상 편집 비용을 입력값으로 비교합니다.
          </p>
        </div>
      </div>

      <div className="optimization-disclaimer" role="note">
        <span aria-hidden="true">i</span>
        <p>
          예상 비용은 입력한 크레딧 단가와 편집 비용에 따른 계산값입니다.
          편집 가능 여부는 사용자가 판단하며 실제 비용 절감이나 결과 품질을 보장하지 않습니다.
        </p>
      </div>

      {currentPlan === 'Pro' ? (
      <>
      {data.models.length === 0 ? (
        <section className="panel optimization-no-models">
          <strong>비교할 AI 모델이 없습니다.</strong>
          <span>먼저 AI 모델 비교 화면에서 모델과 크레딧 단가를 등록해 주세요.</span>
          <button
            className="button button-secondary"
            type="button"
            onClick={() => onNavigate('models')}
          >
            AI 모델 비교로 이동
          </button>
        </section>
      ) : (
        <div className="optimization-layout">
          <section className="panel optimization-input-panel">
            <div className="calculator-section-heading">
              <div>
                <h2>재생성 및 편집 조건</h2>
                <p>계산기 구매 정보와 모델 단가를 불러오며, 직접 수정할 수 있습니다.</p>
              </div>
              <span className="calculator-section-icon" aria-hidden="true">₩</span>
            </div>

            <form onSubmit={handleSubmit} noValidate>
              <div className="calculator-fields optimization-fields">
                <div className="calculator-field field-full">
                  <label htmlFor="optimization-model">사용 모델</label>
                  <select
                    id="optimization-model"
                    value={inputs.modelId}
                    onChange={(event) => handleModelChange(event.target.value)}
                    aria-invalid={Boolean(displayedErrors.modelId)}
                  >
                    <option value="">모델 선택</option>
                    {data.models.map((model) => (
                      <option key={model.id} value={model.id}>
                        {model.platformName} · {model.modelName}
                      </option>
                    ))}
                  </select>
                  {displayedErrors.modelId && (
                    <span className="field-error">{displayedErrors.modelId}</span>
                  )}
                  {selectedModel && (
                    <span className="optimization-source-note">
                      {unitPriceSource || '크레딧 단가를 확인하세요.'}
                    </span>
                  )}
                </div>

                <div className="calculator-field">
                  <label htmlFor="optimization-credits">재생성 필요 크레딧</label>
                  <div className="input-with-unit">
                    <input
                      id="optimization-credits"
                      type="number"
                      min="0"
                      step="any"
                      inputMode="decimal"
                      value={inputs.regenerationCredits}
                      onChange={(event) =>
                        updateInput('regenerationCredits', event.target.value)
                      }
                      aria-invalid={Boolean(displayedErrors.regenerationCredits)}
                    />
                    <span>크레딧</span>
                  </div>
                  {displayedErrors.regenerationCredits && (
                    <span className="field-error">
                      {displayedErrors.regenerationCredits}
                    </span>
                  )}
                </div>

                <div className="calculator-field">
                  <label htmlFor="optimization-unit-cost">크레딧당 원화 비용</label>
                  <div className="input-with-unit">
                    <input
                      id="optimization-unit-cost"
                      type="number"
                      min="0"
                      step="any"
                      inputMode="decimal"
                      value={inputs.creditUnitCostKrw}
                      onChange={(event) => {
                        updateInput('creditUnitCostKrw', event.target.value)
                        setUnitPriceSource('직접 입력')
                      }}
                      aria-invalid={Boolean(displayedErrors.creditUnitCostKrw)}
                    />
                    <span>원 / 개</span>
                  </div>
                  {displayedErrors.creditUnitCostKrw && (
                    <span className="field-error">
                      {displayedErrors.creditUnitCostKrw}
                    </span>
                  )}
                </div>

                <div className="calculator-field">
                  <label htmlFor="optimization-count">예상 재생성 횟수</label>
                  <div className="input-with-unit">
                    <input
                      id="optimization-count"
                      type="number"
                      min="1"
                      step="1"
                      inputMode="numeric"
                      value={inputs.expectedRegenerationCount}
                      onChange={(event) =>
                        updateInput('expectedRegenerationCount', event.target.value)
                      }
                      aria-invalid={Boolean(
                        displayedErrors.expectedRegenerationCount,
                      )}
                    />
                    <span>회</span>
                  </div>
                  {displayedErrors.expectedRegenerationCount && (
                    <span className="field-error">
                      {displayedErrors.expectedRegenerationCount}
                    </span>
                  )}
                </div>

                <div className="calculator-field">
                  <label htmlFor="optimization-edit-minutes">예상 편집 시간</label>
                  <div className="input-with-unit">
                    <input
                      id="optimization-edit-minutes"
                      type="number"
                      min="0"
                      step="any"
                      inputMode="decimal"
                      value={inputs.editingMinutes}
                      onChange={(event) =>
                        updateInput('editingMinutes', event.target.value)
                      }
                      aria-invalid={Boolean(displayedErrors.editingMinutes)}
                    />
                    <span>분</span>
                  </div>
                  {displayedErrors.editingMinutes && (
                    <span className="field-error">
                      {displayedErrors.editingMinutes}
                    </span>
                  )}
                </div>

                <div className="calculator-field">
                  <label htmlFor="optimization-hourly-cost">
                    시간당 편집 작업 비용
                  </label>
                  <div className="input-with-unit">
                    <input
                      id="optimization-hourly-cost"
                      type="number"
                      min="0"
                      step="any"
                      inputMode="decimal"
                      placeholder="예: 20000"
                      value={inputs.hourlyEditingCostKrw}
                      onChange={(event) =>
                        updateInput('hourlyEditingCostKrw', event.target.value)
                      }
                      aria-invalid={Boolean(displayedErrors.hourlyEditingCostKrw)}
                    />
                    <span>원 / 시간</span>
                  </div>
                  {displayedErrors.hourlyEditingCostKrw && (
                    <span className="field-error">
                      {displayedErrors.hourlyEditingCostKrw}
                    </span>
                  )}
                </div>

                <div className="calculator-field field-full">
                  <label htmlFor="optimization-extra-cost">추가 편집 비용</label>
                  <div className="input-with-unit">
                    <input
                      id="optimization-extra-cost"
                      type="number"
                      min="0"
                      step="any"
                      inputMode="decimal"
                      value={inputs.additionalEditingCostKrw}
                      onChange={(event) =>
                        updateInput('additionalEditingCostKrw', event.target.value)
                      }
                      aria-invalid={Boolean(
                        displayedErrors.additionalEditingCostKrw,
                      )}
                    />
                    <span>원</span>
                  </div>
                  {displayedErrors.additionalEditingCostKrw && (
                    <span className="field-error">
                      {displayedErrors.additionalEditingCostKrw}
                    </span>
                  )}
                  <span className="optimization-source-note">
                    외주·소프트웨어 등 추가 비용이 없다면 0원을 입력하세요.
                  </span>
                </div>
              </div>

              <fieldset
                className="optimization-editability"
                aria-invalid={Boolean(displayedErrors.editability)}
              >
                <legend>기존 영상 편집 가능 여부</legend>
                <div>
                  <label>
                    <input
                      type="radio"
                      name="optimization-editability"
                      value="editable"
                      checked={inputs.editability === 'editable'}
                      onChange={() => updateInput('editability', 'editable')}
                    />
                    <span>편집 가능</span>
                  </label>
                  <label>
                    <input
                      type="radio"
                      name="optimization-editability"
                      value="not-editable"
                      checked={inputs.editability === 'not-editable'}
                      onChange={() => updateInput('editability', 'not-editable')}
                    />
                    <span>편집 불가능</span>
                  </label>
                </div>
                {displayedErrors.editability && (
                  <span className="field-error">{displayedErrors.editability}</span>
                )}
              </fieldset>

              {displayedErrors.calculation && (
                <p className="optimization-calculation-error" role="alert">
                  {displayedErrors.calculation}
                </p>
              )}
              <button
                className="button button-primary optimization-calculate-button"
                type="submit"
              >
                비용 비교하기 <span aria-hidden="true">→</span>
              </button>
            </form>
          </section>

          <aside
            className="panel optimization-result-panel"
            aria-live="polite"
          >
            <div className="calculator-section-heading">
              <div>
                <h2>비용 비교 결과</h2>
                <p>두 방법의 예상 비용과 추천 기준을 확인하세요.</p>
              </div>
              <span className="result-spark" aria-hidden="true">↗</span>
            </div>
            {!hasCalculated ? (
              <div className="result-placeholder">
                <span className="placeholder-icon" aria-hidden="true">₩</span>
                <strong>비교 조건을 입력해 주세요</strong>
                <p>필수 비용과 편집 가능 여부를 입력한 뒤 비교를 실행하세요.</p>
              </div>
            ) : calculation.result ? (
              <CostComparisonResults
                result={calculation.result}
                editability={inputs.editability}
              />
            ) : (
              <div className="result-placeholder validation-placeholder" role="alert">
                <span className="placeholder-icon" aria-hidden="true">!</span>
                <strong>입력값을 확인해 주세요</strong>
                <p>
                  {Object.values(calculation.errors).join(' ')}
                </p>
              </div>
            )}
          </aside>
        </div>
      )}
      <CostSavingsSimulator
        data={data}
        currentPlan={currentPlan}
        onNavigate={onNavigate}
      />
      </>
      ) : (
        <BasicCostReport
          data={data}
          currentPlan={currentPlan}
          onNavigate={onNavigate}
        />
      )}
    </div>
  )
}

export default CostOptimizationPage
