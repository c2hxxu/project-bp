import type {
  CreditPackage,
  GenerationRecord,
  Project,
  Scene,
} from '../types'

export type BudgetSafetyStatus = 'normal' | 'caution' | 'exceeded'

export type ProjectBudgetSummary = {
  usedKrw: number
  remainingKrw: number
  usagePercent: number | null
  successCostKrw: number
  failureCostKrw: number
  sceneCostById: Map<string, number>
}

export type BudgetSafetyAssessment = {
  status: BudgetSafetyStatus
  remainingKrw: number
  projectedUsagePercent: number | null
  message: string
}

export function summarizeProjectBudget(
  project: Project,
  scenes: Scene[],
  records: GenerationRecord[],
): ProjectBudgetSummary {
  const projectRecords = records.filter(
    (record) => record.projectId === project.id,
  )
  const usedKrw = projectRecords.reduce(
    (total, record) => total + record.costKrw,
    0,
  )
  const successCostKrw = projectRecords.reduce(
    (total, record) =>
      record.outcome === 'success' ? total + record.costKrw : total,
    0,
  )
  const failureCostKrw = projectRecords.reduce(
    (total, record) =>
      record.outcome === 'failure' ? total + record.costKrw : total,
    0,
  )
  const sceneCostById = new Map<string, number>()

  for (const scene of scenes) {
    sceneCostById.set(scene.id, 0)
  }
  for (const record of projectRecords) {
    sceneCostById.set(
      record.sceneId,
      (sceneCostById.get(record.sceneId) ?? 0) + record.costKrw,
    )
  }

  return {
    usedKrw,
    remainingKrw: project.totalBudgetKrw - usedKrw,
    usagePercent:
      project.totalBudgetKrw > 0
        ? (usedKrw / project.totalBudgetKrw) * 100
        : null,
    successCostKrw,
    failureCostKrw,
    sceneCostById,
  }
}

export function assessBudgetSafety(
  totalBudgetKrw: number,
  usedKrw: number,
  nextGenerationCostKrw: number | null,
): BudgetSafetyAssessment {
  const remainingKrw = totalBudgetKrw - usedKrw
  const usagePercent =
    totalBudgetKrw > 0 ? (usedKrw / totalBudgetKrw) * 100 : null
  const projectedUsagePercent =
    totalBudgetKrw > 0 && nextGenerationCostKrw !== null
      ? ((usedKrw + nextGenerationCostKrw) / totalBudgetKrw) * 100
      : usagePercent

  if (totalBudgetKrw <= 0 || usedKrw >= totalBudgetKrw) {
    return {
      status: 'exceeded',
      remainingKrw,
      projectedUsagePercent,
      message:
        totalBudgetKrw <= 0
          ? '프로젝트 예산이 0원입니다. 예산 소진 상태로 확인이 필요합니다.'
          : '현재 예산 사용률이 100% 이상입니다. 예산 소진 또는 초과 상태입니다.',
    }
  }

  if (
    nextGenerationCostKrw !== null &&
    nextGenerationCostKrw >= remainingKrw
  ) {
    return {
      status: 'exceeded',
      remainingKrw,
      projectedUsagePercent,
      message:
        nextGenerationCostKrw > remainingKrw
          ? '다음 생성 예상 비용이 남은 예산보다 큽니다.'
          : '다음 생성을 진행하면 예산이 100% 소진될 것으로 예상됩니다.',
    }
  }

  if (
    (usagePercent !== null && usagePercent >= 80) ||
    (projectedUsagePercent !== null && projectedUsagePercent >= 80)
  ) {
    return {
      status: 'caution',
      remainingKrw,
      projectedUsagePercent,
      message:
        usagePercent !== null && usagePercent >= 80
          ? '프로젝트 예산 사용률이 80% 이상입니다.'
          : '다음 생성 후 예산 사용률이 80% 이상이 될 수 있습니다.',
    }
  }

  return {
    status: 'normal',
    remainingKrw,
    projectedUsagePercent,
    message: '예상 생성 비용이 현재 프로젝트 예산 범위 내에 있습니다.',
  }
}

export function getCreditPackageUnitPrice(
  creditPackage: CreditPackage,
): number | null {
  const packageCostKrw =
    creditPackage.paymentCurrency === 'USD'
      ? creditPackage.purchaseAmount * creditPackage.appliedExchangeRate
      : creditPackage.purchaseAmount
  const unitPrice = packageCostKrw / creditPackage.purchasedCredits

  return Number.isFinite(unitPrice) && unitPrice >= 0 ? unitPrice : null
}
