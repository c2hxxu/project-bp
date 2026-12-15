import type {
  CreditGuardData,
  DataOrigin,
  FailureRecord,
  GenerationRecord,
  Project,
} from '../types'

export type DashboardProjectBudget = {
  project: Project
  usedKrw: number
  remainingKrw: number
  usagePercent: number | null
}

export type DashboardModelCost = {
  modelId: string
  modelName: string
  platformName: string
  costKrw: number
  generationCount: number
}

export type DashboardFailureTypeCount = {
  failureType: string
  count: number
}

export type DashboardRecentFailure = {
  failure: FailureRecord
  generation: GenerationRecord
  createdAt: string
  projectName: string
}

export type DashboardMetrics = {
  projects: Project[]
  projectBudgets: DashboardProjectBudget[]
  generationRecords: GenerationRecord[]
  failureRecords: FailureRecord[]
  recentRecords: GenerationRecord[]
  recentFailures: DashboardRecentFailure[]
  modelCosts: DashboardModelCost[]
  failureTypeCounts: DashboardFailureTypeCount[]
  totalBudgetKrw: number
  totalCostKrw: number
  remainingBudgetKrw: number
  failedCostKrw: number
  successCostKrw: number
  generationCount: number
  successGenerationCount: number
  personalGenerationCount: number
  personalSuccessCount: number
  hasScopedData: boolean
  hasSampleData: boolean
  hasUserData: boolean
}

function getOrigin(
  origin: DataOrigin | undefined,
  defaultOrigin: DataOrigin,
): DataOrigin {
  return origin ?? defaultOrigin
}

function sumRecordCosts(records: GenerationRecord[]): number {
  return records.reduce((total, record) => total + record.costKrw, 0)
}

export function calculateDashboardMetrics(
  data: CreditGuardData,
  selectedProjectId: string | 'all',
): DashboardMetrics {
  const projects =
    selectedProjectId === 'all'
      ? data.projects
      : data.projects.filter((project) => project.id === selectedProjectId)
  const projectIds = new Set(projects.map((project) => project.id))
  const generationRecords =
    selectedProjectId === 'all'
      ? data.generationRecords
      : data.generationRecords.filter((record) =>
          projectIds.has(record.projectId),
        )
  const generationById = new Map(
    generationRecords.map((record) => [record.id, record]),
  )
  const failureRecords = data.failureRecords.filter((failure) =>
    generationById.has(failure.generationRecordId),
  )
  const totalBudgetKrw = projects.reduce(
    (total, project) => total + project.totalBudgetKrw,
    0,
  )
  const totalCostKrw = sumRecordCosts(generationRecords)
  const failedCostKrw = sumRecordCosts(
    generationRecords.filter((record) => record.outcome === 'failure'),
  )
  const successCostKrw = sumRecordCosts(
    generationRecords.filter((record) => record.outcome === 'success'),
  )
  const userRecords = generationRecords.filter(
    (record) => getOrigin(record.dataOrigin, data.dataOrigin) === 'user',
  )
  const failureCounts = new Map<string, number>()

  for (const failure of failureRecords) {
    const failureType = failure.failureType.trim() || '유형 미분류'
    failureCounts.set(failureType, (failureCounts.get(failureType) ?? 0) + 1)
  }

  const projectBudgets = projects.map((project) => {
    const usedKrw = sumRecordCosts(
      generationRecords.filter((record) => record.projectId === project.id),
    )
    return {
      project,
      usedKrw,
      remainingKrw: project.totalBudgetKrw - usedKrw,
      usagePercent:
        project.totalBudgetKrw > 0
          ? (usedKrw / project.totalBudgetKrw) * 100
          : null,
    }
  })

  const modelCostsById = new Map<string, DashboardModelCost>()
  for (const record of generationRecords) {
    const model = data.models.find((item) => item.id === record.modelId)
    const current = modelCostsById.get(record.modelId) ?? {
      modelId: record.modelId,
      modelName: model?.modelName ?? '모델 정보 없음',
      platformName: model?.platformName ?? '플랫폼 정보 없음',
      costKrw: 0,
      generationCount: 0,
    }
    current.costKrw += record.costKrw
    current.generationCount += 1
    modelCostsById.set(record.modelId, current)
  }

  const projectById = new Map(
    data.projects.map((project) => [project.id, project]),
  )
  const recentRecords = [...generationRecords]
    .sort((first, second) => second.createdAt.localeCompare(first.createdAt))
    .slice(0, 5)
  const recentFailures = failureRecords
    .map((failure) => {
      const generation = generationById.get(failure.generationRecordId)
      if (!generation) {
        return null
      }
      return {
        failure,
        generation,
        createdAt: failure.createdAt ?? generation.createdAt,
        projectName:
          projectById.get(generation.projectId)?.name ?? '프로젝트 정보 없음',
      }
    })
    .filter((item): item is DashboardRecentFailure => item !== null)
    .sort((first, second) => second.createdAt.localeCompare(first.createdAt))
    .slice(0, 3)

  const scopedScenes =
    selectedProjectId === 'all'
      ? data.scenes
      : data.scenes.filter((scene) => projectIds.has(scene.projectId))
  const scopedDataOrigins = [
    ...projects.map((item) => getOrigin(item.dataOrigin, data.dataOrigin)),
    ...scopedScenes.map((item) => getOrigin(item.dataOrigin, data.dataOrigin)),
    ...generationRecords.map((item) =>
      getOrigin(item.dataOrigin, data.dataOrigin),
    ),
    ...failureRecords.map((item) =>
      getOrigin(item.dataOrigin, data.dataOrigin),
    ),
  ]
  const hasSampleData = scopedDataOrigins.includes('sample')
  const hasUserData = scopedDataOrigins.includes('user')

  return {
    projects,
    projectBudgets,
    generationRecords,
    failureRecords,
    recentRecords,
    recentFailures,
    modelCosts: [...modelCostsById.values()].sort(
      (first, second) => second.costKrw - first.costKrw,
    ),
    failureTypeCounts: [...failureCounts.entries()]
      .map(([failureType, count]) => ({ failureType, count }))
      .sort((first, second) => second.count - first.count),
    totalBudgetKrw,
    totalCostKrw,
    remainingBudgetKrw: totalBudgetKrw - totalCostKrw,
    failedCostKrw,
    successCostKrw,
    generationCount: generationRecords.length,
    successGenerationCount: generationRecords.filter(
      (record) => record.outcome === 'success',
    ).length,
    personalGenerationCount: userRecords.length,
    personalSuccessCount: userRecords.filter(
      (record) => record.outcome === 'success',
    ).length,
    hasScopedData: projects.length > 0 || generationRecords.length > 0,
    hasSampleData,
    hasUserData,
  }
}

export type DashboardPeriod = 'all' | '7' | '30'

export type DashboardDailyCost = {
  date: string
  successKrw: number
  failedKrw: number
}

export type DashboardFailureLoss = {
  failureType: string
  count: number
  lossKrw: number
}

export type DashboardPeriodAnalysis = {
  records: GenerationRecord[]
  totalCostKrw: number
  failedCostKrw: number
  dailyCosts: DashboardDailyCost[]
  modelCosts: DashboardModelCost[]
  failureLosses: DashboardFailureLoss[]
  failureLossTotalKrw: number
}

function toLocalDateKey(date: Date): string {
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${date.getFullYear()}-${month}-${day}`
}

// 생성 기록의 날짜(YYYY-MM-DD) 기준으로 기간을 나눕니다. 날짜 형식이 아니면 '전체 기간'에서만 집계합니다.
function getRecordDateKey(record: GenerationRecord): string | null {
  const key = record.createdAt.slice(0, 10)
  return /^\d{4}-\d{2}-\d{2}$/.test(key) ? key : null
}

export function calculateDashboardPeriodAnalysis(
  data: CreditGuardData,
  metrics: DashboardMetrics,
  period: DashboardPeriod,
  today: Date = new Date(),
): DashboardPeriodAnalysis {
  let records = metrics.generationRecords
  if (period !== 'all') {
    const start = new Date(today)
    start.setDate(start.getDate() - (Number(period) - 1))
    const startKey = toLocalDateKey(start)
    const endKey = toLocalDateKey(today)
    records = records.filter((record) => {
      const key = getRecordDateKey(record)
      return key !== null && key >= startKey && key <= endKey
    })
  }

  const dailyByDate = new Map<string, DashboardDailyCost>()
  for (const record of records) {
    const key = getRecordDateKey(record)
    if (!key) {
      continue
    }
    const current = dailyByDate.get(key) ?? {
      date: key,
      successKrw: 0,
      failedKrw: 0,
    }
    if (record.outcome === 'failure') {
      current.failedKrw += record.costKrw
    } else {
      current.successKrw += record.costKrw
    }
    dailyByDate.set(key, current)
  }

  const modelCostsById = new Map<string, DashboardModelCost>()
  for (const record of records) {
    const model = data.models.find((item) => item.id === record.modelId)
    const current = modelCostsById.get(record.modelId) ?? {
      modelId: record.modelId,
      modelName: model?.modelName ?? '모델 정보 없음',
      platformName: model?.platformName ?? '플랫폼 정보 없음',
      costKrw: 0,
      generationCount: 0,
    }
    current.costKrw += record.costKrw
    current.generationCount += 1
    modelCostsById.set(record.modelId, current)
  }

  // 실패 유형별 손실: 실패 기록이 연결된 생성 기록의 비용을 유형마다 한 번만 더합니다.
  const recordById = new Map(records.map((record) => [record.id, record]))
  const lossByType = new Map<
    string,
    { count: number; lossKrw: number; generationIds: Set<string> }
  >()
  for (const failure of metrics.failureRecords) {
    const generation = recordById.get(failure.generationRecordId)
    if (!generation) {
      continue
    }
    const failureType = failure.failureType.trim() || '유형 미분류'
    const current = lossByType.get(failureType) ?? {
      count: 0,
      lossKrw: 0,
      generationIds: new Set<string>(),
    }
    current.count += 1
    if (!current.generationIds.has(generation.id)) {
      current.generationIds.add(generation.id)
      current.lossKrw += generation.costKrw
    }
    lossByType.set(failureType, current)
  }
  const failureLosses = [...lossByType.entries()]
    .map(([failureType, item]) => ({
      failureType,
      count: item.count,
      lossKrw: item.lossKrw,
    }))
    .sort(
      (first, second) =>
        second.lossKrw - first.lossKrw || second.count - first.count,
    )

  return {
    records,
    totalCostKrw: sumRecordCosts(records),
    failedCostKrw: sumRecordCosts(
      records.filter((record) => record.outcome === 'failure'),
    ),
    dailyCosts: [...dailyByDate.values()].sort((first, second) =>
      first.date.localeCompare(second.date),
    ),
    modelCosts: [...modelCostsById.values()].sort(
      (first, second) => second.costKrw - first.costKrw,
    ),
    failureLosses,
    failureLossTotalKrw: failureLosses.reduce(
      (total, item) => total + item.lossKrw,
      0,
    ),
  }
}
