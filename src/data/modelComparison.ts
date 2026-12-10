import type { AIModel, CreditGuardData } from '../types'

export const MODEL_PURPOSES = [
  '제품·브랜드 홍보',
  '시네마틱 스토리',
  '소셜 숏폼',
  '교육·설명',
  '뮤직비디오·아트',
  '애니메이션·캐릭터',
] as const

export const MODEL_CONDITIONS = [
  '제품 장면',
  '시네마틱',
  '카메라 움직임',
  '짧은 영상',
  '장면 연출',
  '인물 일관성',
] as const

export const PERSONAL_SUCCESS_MINIMUM_RECORDS = 5

export interface ModelComparisonCriteria {
  purpose: string
  desiredVideoLengthSeconds: number
  maximumBudgetKrw: number
  expectedGenerationCount: number
  importantConditions: string[]
}

export interface ModelComparison {
  model: AIModel
  oneGenerationCostKrw: number
  totalEstimatedCostKrw: number
  withinBudget: boolean
  matchedConditions: string[]
  personalRecordCount: number
  personalSuccessCount: number
  personalSuccessRate: number | null
}

export function compareModels(
  data: CreditGuardData,
  criteria: ModelComparisonCriteria,
): ModelComparison[] {
  return data.models
    .filter((model) => {
      const supportsPurpose =
        criteria.purpose === '' ||
        (model.supportedPurposes ?? []).includes(criteria.purpose)
      return (
        supportsPurpose &&
        model.videoLengthSeconds >= criteria.desiredVideoLengthSeconds
      )
    })
    .map((model) => {
      const oneGenerationCostKrw = Math.round(
        model.requiredCredits * model.creditUnitCostKrw,
      )
      const totalEstimatedCostKrw =
        oneGenerationCostKrw * criteria.expectedGenerationCount
      const personalRecords = data.generationRecords.filter(
        (record) =>
          record.modelId === model.id &&
          (record.dataOrigin ?? data.dataOrigin) === 'user',
      )
      const personalSuccessCount = personalRecords.filter(
        (record) => record.outcome === 'success',
      ).length
      const personalRecordCount = personalRecords.length
      const matchedConditions = criteria.importantConditions.filter((condition) =>
        model.characteristics.includes(condition),
      )

      return {
        model,
        oneGenerationCostKrw,
        totalEstimatedCostKrw,
        withinBudget: totalEstimatedCostKrw <= criteria.maximumBudgetKrw,
        matchedConditions,
        personalRecordCount,
        personalSuccessCount,
        personalSuccessRate:
          personalRecordCount >= PERSONAL_SUCCESS_MINIMUM_RECORDS
            ? personalSuccessCount / personalRecordCount
            : null,
      }
    })
    .filter(
      (comparison) =>
        Number.isSafeInteger(comparison.oneGenerationCostKrw) &&
        Number.isSafeInteger(comparison.totalEstimatedCostKrw),
    )
    .sort(
      (first, second) =>
        first.totalEstimatedCostKrw - second.totalEstimatedCostKrw ||
        first.oneGenerationCostKrw - second.oneGenerationCostKrw,
    )
}

export function recommendModel(
  comparisons: ModelComparison[],
): ModelComparison | null {
  return (
    [...comparisons].sort(
      (first, second) =>
        Number(second.withinBudget) - Number(first.withinBudget) ||
        second.matchedConditions.length - first.matchedConditions.length ||
        first.totalEstimatedCostKrw - second.totalEstimatedCostKrw,
    )[0] ?? null
  )
}
