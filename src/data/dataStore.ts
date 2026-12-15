import type {
  AIModel,
  CreditGuardData,
  DataOrigin,
  ExchangeRate,
  FailureConditions,
  FailureRecord,
  GenerationRecord,
  PromptVersion,
  Project,
  SavedContinuityAnalysis,
  SharedAppData,
  Scene,
  SceneContinuityStandard,
} from '../types'

export const STORAGE_KEY = 'creditguard:data:v1'

const SAMPLE_MODEL_PURPOSES: Record<string, string[]> = {
  'sample-model-kling': ['제품·브랜드 홍보', '시네마틱 스토리', '애니메이션·캐릭터'],
  'sample-model-higgsfield': ['시네마틱 스토리', '소셜 숏폼', '뮤직비디오·아트'],
  'sample-model-seedance': ['제품·브랜드 홍보', '교육·설명', '뮤직비디오·아트'],
}

// 예시 모델 목록. 가격·버전은 공식 가격표로 확인한 값이 아니므로 모두 "(예시)"로 표시한다.
const SAMPLE_MODELS: AIModel[] = [
  {
    id: 'sample-model-kling',
    platformName: 'Kling',
    modelName: 'Kling 영상 모델 (예시)',
    videoLengthSeconds: 10,
    requiredCredits: 30,
    creditUnitCostKrw: 72,
    supportedPurposes: ['제품·브랜드 홍보', '시네마틱 스토리', '애니메이션·캐릭터'],
    characteristics: ['제품 장면', '시네마틱'],
    dataOrigin: 'sample',
  },
  {
    id: 'sample-model-higgsfield',
    platformName: 'Higgsfield',
    modelName: 'Higgsfield 영상 모델 (예시)',
    videoLengthSeconds: 8,
    requiredCredits: 24,
    creditUnitCostKrw: 80,
    supportedPurposes: ['시네마틱 스토리', '소셜 숏폼', '뮤직비디오·아트'],
    characteristics: ['카메라 움직임', '짧은 영상'],
    dataOrigin: 'sample',
  },
  {
    id: 'sample-model-seedance',
    platformName: 'Seedance 계열',
    modelName: 'Seedance 영상 모델 (예시)',
    videoLengthSeconds: 10,
    requiredCredits: 20,
    creditUnitCostKrw: 65,
    supportedPurposes: ['제품·브랜드 홍보', '교육·설명', '뮤직비디오·아트'],
    characteristics: ['장면 연출', '예시 가격'],
    dataOrigin: 'sample',
  },
  {
    id: 'sample-model-veo',
    platformName: 'Google Veo',
    modelName: 'Veo 3.1 (예시)',
    videoLengthSeconds: 8,
    requiredCredits: 100,
    creditUnitCostKrw: 40,
    supportedPurposes: ['제품·브랜드 홍보', '시네마틱 스토리', '뮤직비디오·아트'],
    characteristics: ['시네마틱', '장면 연출', '인물 일관성'],
    dataOrigin: 'sample',
  },
  {
    id: 'sample-model-runway',
    platformName: 'Runway',
    modelName: 'Gen-4.5 (예시)',
    videoLengthSeconds: 10,
    requiredCredits: 120,
    creditUnitCostKrw: 18,
    supportedPurposes: ['시네마틱 스토리', '제품·브랜드 홍보', '뮤직비디오·아트'],
    characteristics: ['카메라 움직임', '시네마틱', '장면 연출'],
    dataOrigin: 'sample',
  },
  {
    id: 'sample-model-hailuo',
    platformName: 'MiniMax Hailuo',
    modelName: 'Hailuo 영상 모델 (예시)',
    videoLengthSeconds: 6,
    requiredCredits: 25,
    creditUnitCostKrw: 40,
    supportedPurposes: ['소셜 숏폼', '교육·설명', '애니메이션·캐릭터'],
    characteristics: ['짧은 영상', '인물 일관성'],
    dataOrigin: 'sample',
  },
  {
    id: 'sample-model-luma',
    platformName: 'Luma',
    modelName: 'Ray3 (예시)',
    videoLengthSeconds: 10,
    requiredCredits: 800,
    creditUnitCostKrw: 4,
    supportedPurposes: ['시네마틱 스토리', '제품·브랜드 홍보', '뮤직비디오·아트'],
    characteristics: ['시네마틱', '카메라 움직임'],
    dataOrigin: 'sample',
  },
  {
    id: 'sample-model-pika',
    platformName: 'Pika',
    modelName: 'Pika 2.5 (예시)',
    videoLengthSeconds: 5,
    requiredCredits: 10,
    creditUnitCostKrw: 23,
    supportedPurposes: ['소셜 숏폼', '애니메이션·캐릭터'],
    characteristics: ['짧은 영상'],
    dataOrigin: 'sample',
  },
  {
    id: 'sample-model-pixverse',
    platformName: 'PixVerse',
    modelName: 'PixVerse 영상 모델 (예시)',
    videoLengthSeconds: 8,
    requiredCredits: 60,
    creditUnitCostKrw: 6,
    supportedPurposes: ['소셜 숏폼', '제품·브랜드 홍보', '애니메이션·캐릭터'],
    characteristics: ['짧은 영상', '제품 장면'],
    dataOrigin: 'sample',
  },
  {
    id: 'sample-model-vidu',
    platformName: 'Vidu',
    modelName: 'Vidu Q3 (예시)',
    videoLengthSeconds: 16,
    requiredCredits: 40,
    creditUnitCostKrw: 30,
    supportedPurposes: ['시네마틱 스토리', '교육·설명', '애니메이션·캐릭터'],
    characteristics: ['장면 연출', '인물 일관성'],
    dataOrigin: 'sample',
  },
  {
    id: 'sample-model-wan',
    platformName: 'Alibaba Wan',
    modelName: 'Wan 영상 모델 (예시)',
    videoLengthSeconds: 10,
    requiredCredits: 10,
    creditUnitCostKrw: 100,
    supportedPurposes: ['교육·설명', '소셜 숏폼', '애니메이션·캐릭터'],
    characteristics: ['예시 가격', '장면 연출'],
    dataOrigin: 'sample',
  },
]

// 예시 모델 목록 버전. 기존 사용자 데이터에도 한 번만 반영한다.
// 2: 예시 모델 8개 추가, 3: 제작 목적 2개(뮤직비디오·아트, 애니메이션·캐릭터) 추가
const SAMPLE_MODELS_VERSION = 3
export const SAMPLE_MODEL_IDS_V1 = new Set([
  'sample-model-kling',
  'sample-model-higgsfield',
  'sample-model-seedance',
])

export type DataLoadResult = {
  data: CreditGuardData
  notice: string | null
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function isString(value: unknown): value is string {
  return typeof value === 'string'
}

function isNonEmptyString(value: unknown): value is string {
  return isString(value) && value.trim().length > 0
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value)
}

function isNonNegativeNumber(value: unknown): value is number {
  return isFiniteNumber(value) && value >= 0
}

function isPositiveNumber(value: unknown): value is number {
  return isFiniteNumber(value) && value > 0
}

function isPositiveSafeInteger(value: unknown): value is number {
  return (
    typeof value === 'number' &&
    Number.isSafeInteger(value) &&
    value > 0
  )
}

function isStringArray(value: unknown): value is string[] {
  return Array.isArray(value) && value.every(isString)
}

function isPositiveIntegerRecord(value: unknown): value is Record<string, number> {
  return (
    isRecord(value) &&
    Object.entries(value).every(
      ([key, item]) =>
        key.trim().length > 0 &&
        typeof item === 'number' &&
        Number.isSafeInteger(item) &&
        item > 0,
    )
  )
}

function hasOptionalDataOrigin(value: Record<string, unknown>): boolean {
  return (
    value.dataOrigin === undefined ||
    value.dataOrigin === 'sample' ||
    value.dataOrigin === 'user'
  )
}

function isProject(value: unknown): value is Project {
  return (
    isRecord(value) &&
    isNonEmptyString(value.id) &&
    isNonEmptyString(value.name) &&
    isNonNegativeNumber(value.totalBudgetKrw) &&
    isNonEmptyString(value.createdAt) &&
    hasOptionalDataOrigin(value)
  )
}

function isScene(value: unknown): value is Scene {
  return (
    isRecord(value) &&
    isNonEmptyString(value.id) &&
    isNonEmptyString(value.projectId) &&
    isNonEmptyString(value.name) &&
    (value.importance === 'low' ||
      value.importance === 'medium' ||
      value.importance === 'high' ||
      value.importance === 'very-high') &&
    isNonNegativeNumber(value.allocatedBudgetKrw) &&
    hasOptionalDataOrigin(value)
  )
}

function isSceneContinuityStandard(
  value: unknown,
): value is SceneContinuityStandard {
  return (
    isRecord(value) &&
    isNonEmptyString(value.projectId) &&
    isString(value.characterName) &&
    isString(value.faceAppearance) &&
    isString(value.hairstyle) &&
    isString(value.outfit) &&
    isString(value.background) &&
    isString(value.lighting) &&
    isString(value.colorTone) &&
    isString(value.aspectRatio) &&
    isString(value.referenceName)
  )
}

const CONTINUITY_FIELD_SOURCES = ['rule', 'common', 'user', 'external']

function isSavedContinuityAnalysis(
  value: unknown,
): value is SavedContinuityAnalysis {
  return (
    isRecord(value) &&
    isNonEmptyString(value.projectId) &&
    isNonEmptyString(value.savedAt) &&
    !Number.isNaN(Date.parse(value.savedAt)) &&
    (value.method === 'rule' || value.method === 'external-ai') &&
    isString(value.sourcePrompt) &&
    isStringArray(value.intendedRowIds) &&
    Array.isArray(value.scenes) &&
    value.scenes.every(
      (scene) =>
        isRecord(scene) &&
        isNonEmptyString(scene.label) &&
        isString(scene.text) &&
        typeof scene.isFlashback === 'boolean' &&
        isRecord(scene.fields) &&
        Object.values(scene.fields).every(
          (field) =>
            isRecord(field) &&
            isString(field.value) &&
            isStringArray(field.evidence) &&
            CONTINUITY_FIELD_SOURCES.includes(field.source as string),
        ),
    )
  )
}

function isAIModel(value: unknown): value is AIModel {
  return (
    isRecord(value) &&
    isNonEmptyString(value.id) &&
    isNonEmptyString(value.platformName) &&
    isNonEmptyString(value.modelName) &&
    isPositiveNumber(value.videoLengthSeconds) &&
    isNonNegativeNumber(value.requiredCredits) &&
    isNonNegativeNumber(value.creditUnitCostKrw) &&
    (value.supportedPurposes === undefined ||
      isStringArray(value.supportedPurposes)) &&
    isStringArray(value.characteristics) &&
    (value.priceCheckedAt === undefined ||
      (isString(value.priceCheckedAt) &&
        (value.priceCheckedAt === '' ||
          !Number.isNaN(Date.parse(`${value.priceCheckedAt}T00:00:00`))))) &&
    hasOptionalDataOrigin(value)
  )
}

function isGenerationRecord(value: unknown): value is GenerationRecord {
  return (
    isRecord(value) &&
    isNonEmptyString(value.id) &&
    isNonEmptyString(value.projectId) &&
    isNonEmptyString(value.sceneId) &&
    isNonEmptyString(value.modelId) &&
    isNonEmptyString(value.createdAt) &&
    isNonNegativeNumber(value.creditsUsed) &&
    isNonNegativeNumber(value.appliedUnitPriceKrw) &&
    isNonNegativeNumber(value.costKrw) &&
    (value.outcome === 'success' || value.outcome === 'failure') &&
    hasOptionalDataOrigin(value)
  )
}

function isFailureConditions(value: unknown): value is FailureConditions {
  return (
    isRecord(value) &&
    (value.videoLengthSeconds === undefined ||
      isPositiveNumber(value.videoLengthSeconds)) &&
    (value.personAppears === undefined ||
      typeof value.personAppears === 'boolean') &&
    (value.usesReferenceImage === undefined ||
      typeof value.usesReferenceImage === 'boolean') &&
    (value.includesDialogue === undefined ||
      typeof value.includesDialogue === 'boolean') &&
    (value.cameraMovementNeeded === undefined ||
      typeof value.cameraMovementNeeded === 'boolean')
  )
}

function isFailureRecord(value: unknown): value is FailureRecord {
  return (
    isRecord(value) &&
    isNonEmptyString(value.id) &&
    isNonEmptyString(value.generationRecordId) &&
    isString(value.prompt) &&
    isString(value.failureType) &&
    isString(value.cause) &&
    isString(value.improvement) &&
    (value.createdAt === undefined ||
      (isString(value.createdAt) &&
        !Number.isNaN(Date.parse(`${value.createdAt}T00:00:00`)))) &&
    (value.productionPurpose === undefined ||
      isString(value.productionPurpose)) &&
    (value.tags === undefined || isStringArray(value.tags)) &&
    (value.conditions === undefined ||
      isFailureConditions(value.conditions)) &&
    hasOptionalDataOrigin(value)
  )
}

function isPromptVersion(value: unknown): value is PromptVersion {
  return (
    isRecord(value) &&
    isNonEmptyString(value.id) &&
    isNonEmptyString(value.promptId) &&
    isPositiveSafeInteger(value.versionNumber) &&
    isNonEmptyString(value.projectId) &&
    isNonEmptyString(value.sceneId) &&
    isNonEmptyString(value.title) &&
    isNonEmptyString(value.content) &&
    isNonEmptyString(value.modelId) &&
    isNonEmptyString(value.modelPlatformName) &&
    isNonEmptyString(value.modelName) &&
    isNonEmptyString(value.savedAt) &&
    !Number.isNaN(Date.parse(value.savedAt)) &&
    isNonEmptyString(value.changeReason) &&
    (value.outcome === null ||
      value.outcome === 'success' ||
      value.outcome === 'failure') &&
    (value.generationRecordId === null ||
      isNonEmptyString(value.generationRecordId)) &&
    hasOptionalDataOrigin(value)
  )
}

function isCreditPackage(value: unknown): boolean {
  return (
    isRecord(value) &&
    isNonEmptyString(value.id) &&
    isNonEmptyString(value.platformName) &&
    isNonNegativeNumber(value.purchaseAmount) &&
    (value.paymentCurrency === 'USD' || value.paymentCurrency === 'KRW') &&
    isPositiveNumber(value.purchasedCredits) &&
    isPositiveNumber(value.appliedExchangeRate) &&
    isNonEmptyString(value.purchasedAt) &&
    (value.dataOrigin === undefined ||
      value.dataOrigin === 'sample' ||
      value.dataOrigin === 'user')
  )
}

function isExchangeRate(value: unknown): value is ExchangeRate {
  return (
    isRecord(value) &&
    isNonEmptyString(value.baseCurrency) &&
    isNonEmptyString(value.quoteCurrency) &&
    isPositiveNumber(value.rate) &&
    isNonEmptyString(value.referenceDate)
  )
}

function hasUniqueIds(items: Array<{ id: string }>): boolean {
  return new Set(items.map((item) => item.id)).size === items.length
}

function isValidData(value: unknown): value is CreditGuardData {
  if (
    !isRecord(value) ||
    value.schemaVersion !== 1 ||
    (value.dataOrigin !== 'sample' && value.dataOrigin !== 'user') ||
    !Array.isArray(value.projects) ||
    !value.projects.every(isProject) ||
    !Array.isArray(value.scenes) ||
    !value.scenes.every(isScene) ||
    (value.continuityStandards !== undefined &&
      (!Array.isArray(value.continuityStandards) ||
        !value.continuityStandards.every(isSceneContinuityStandard))) ||
    (value.continuityAnalyses !== undefined &&
      (!Array.isArray(value.continuityAnalyses) ||
        !value.continuityAnalyses.every(isSavedContinuityAnalysis))) ||
    !Array.isArray(value.models) ||
    !value.models.every(isAIModel) ||
    !Array.isArray(value.generationRecords) ||
    !value.generationRecords.every(isGenerationRecord) ||
    !Array.isArray(value.failureRecords) ||
    !value.failureRecords.every(isFailureRecord) ||
    (value.promptVersions !== undefined &&
      (!Array.isArray(value.promptVersions) ||
        !value.promptVersions.every(isPromptVersion))) ||
    !Array.isArray(value.creditPackages) ||
    !value.creditPackages.every(isCreditPackage) ||
    !isRecord(value.userSettings) ||
    (value.userSettings.plan !== 'Free' && value.userSettings.plan !== 'Pro') ||
    !isStringArray(value.userSettings.preferredModelIds) ||
    (value.userSettings.sampleModelsVersion !== undefined &&
      !isPositiveSafeInteger(value.userSettings.sampleModelsVersion)) ||
    (value.userSettings.promptLengthLimitsByModel !== undefined &&
      !isPositiveIntegerRecord(value.userSettings.promptLengthLimitsByModel)) ||
    (value.exchangeRate !== null && !isExchangeRate(value.exchangeRate))
  ) {
    return false
  }

  const projectIds = new Set(value.projects.map((project) => project.id))
  const modelIds = new Set(value.models.map((model) => model.id))
  const recordIds = new Set(
    value.generationRecords.map((record) => record.id),
  )
  const recordById = new Map(
    value.generationRecords.map((record) => [record.id, record]),
  )
  const sceneById = new Map(
    value.scenes.map((scene) => [scene.id, scene]),
  )
  const promptVersions = value.promptVersions ?? []
  const promptVersionKeys = new Set(
    promptVersions.map(
      (version) => `${version.promptId}\u0000${version.versionNumber}`,
    ),
  )
  const promptGroupContexts = new Map<string, string>()
  for (const version of promptVersions) {
    const context = `${version.projectId}\u0000${version.sceneId}`
    const existingContext = promptGroupContexts.get(version.promptId)
    if (existingContext !== undefined && existingContext !== context) {
      return false
    }
    promptGroupContexts.set(version.promptId, context)
  }
  const continuityStandards = value.continuityStandards ?? []
  const continuityAnalyses = value.continuityAnalyses ?? []

  return (
    hasUniqueIds(value.projects) &&
    hasUniqueIds(value.scenes) &&
    hasUniqueIds(value.models) &&
    hasUniqueIds(value.generationRecords) &&
    hasUniqueIds(value.failureRecords) &&
    hasUniqueIds(value.creditPackages) &&
    hasUniqueIds(promptVersions) &&
    promptVersionKeys.size === promptVersions.length &&
    new Set(continuityStandards.map((standard) => standard.projectId)).size ===
      continuityStandards.length &&
    continuityStandards.every((standard) =>
      projectIds.has(standard.projectId),
    ) &&
    new Set(continuityAnalyses.map((analysis) => analysis.projectId)).size ===
      continuityAnalyses.length &&
    continuityAnalyses.every((analysis) => projectIds.has(analysis.projectId)) &&
    value.scenes.every((scene) => projectIds.has(scene.projectId)) &&
    value.generationRecords.every((record) => {
      const scene = sceneById.get(record.sceneId)
      return (
        projectIds.has(record.projectId) &&
        modelIds.has(record.modelId) &&
        scene !== undefined &&
        scene.projectId === record.projectId
      )
    }) &&
    value.failureRecords.every((record) => {
      const generationRecord = recordById.get(record.generationRecordId)
      return (
        recordIds.has(record.generationRecordId) &&
        generationRecord?.outcome === 'failure'
      )
    }) &&
    promptVersions.every((version) => {
      const scene = sceneById.get(version.sceneId)
      const generationRecord = version.generationRecordId
        ? recordById.get(version.generationRecordId)
        : undefined
      return (
        projectIds.has(version.projectId) &&
        scene?.projectId === version.projectId &&
        (version.generationRecordId === null ||
          (generationRecord?.projectId === version.projectId &&
            generationRecord.sceneId === version.sceneId &&
            generationRecord.modelId === version.modelId &&
            generationRecord.outcome === version.outcome))
      )
    }) &&
    value.userSettings.preferredModelIds.every((id) => modelIds.has(id))
  )
}

export function isValidCreditGuardData(
  value: unknown,
): value is CreditGuardData {
  return isValidData(value)
}

export function isValidSharedAppData(
  value: unknown,
): value is SharedAppData {
  return (
    isRecord(value) &&
    Array.isArray(value.models) &&
    value.models.every(isAIModel) &&
    hasUniqueIds(value.models) &&
    (value.exchangeRate === null || isExchangeRate(value.exchangeRate))
  )
}

export function createSampleData(): CreditGuardData {
  const today = new Date().toISOString().slice(0, 10)

  return {
    schemaVersion: 1,
    dataOrigin: 'sample',
    projects: [
      {
        id: 'sample-project-campaign',
        name: '브랜드 티저 영상',
        totalBudgetKrw: 200000,
        createdAt: today,
        dataOrigin: 'sample',
      },
      {
        id: 'sample-project-portfolio',
        name: '도시의 하루',
        totalBudgetKrw: 120000,
        createdAt: today,
        dataOrigin: 'sample',
      },
    ],
    scenes: [
      {
        id: 'sample-scene-product',
        projectId: 'sample-project-campaign',
        name: '제품 소개 장면',
        importance: 'high',
        allocatedBudgetKrw: 90000,
        dataOrigin: 'sample',
      },
      {
        id: 'sample-scene-outro',
        projectId: 'sample-project-campaign',
        name: '브랜드 아웃트로',
        importance: 'medium',
        allocatedBudgetKrw: 50000,
        dataOrigin: 'sample',
      },
      {
        id: 'sample-scene-city',
        projectId: 'sample-project-portfolio',
        name: '도시 거리 장면',
        importance: 'high',
        allocatedBudgetKrw: 70000,
        dataOrigin: 'sample',
      },
    ],
    continuityStandards: [],
    continuityAnalyses: [],
    models: SAMPLE_MODELS.map((model) => ({ ...model })),
    generationRecords: [
      {
        id: 'sample-generation-001',
        projectId: 'sample-project-campaign',
        sceneId: 'sample-scene-product',
        modelId: 'sample-model-kling',
        createdAt: today,
        creditsUsed: 30,
        appliedUnitPriceKrw: 72,
        costKrw: 2160,
        outcome: 'success',
        dataOrigin: 'sample',
      },
      {
        id: 'sample-generation-002',
        projectId: 'sample-project-campaign',
        sceneId: 'sample-scene-outro',
        modelId: 'sample-model-higgsfield',
        createdAt: today,
        creditsUsed: 24,
        appliedUnitPriceKrw: 80,
        costKrw: 1920,
        outcome: 'success',
        dataOrigin: 'sample',
      },
      {
        id: 'sample-generation-003',
        projectId: 'sample-project-portfolio',
        sceneId: 'sample-scene-city',
        modelId: 'sample-model-seedance',
        createdAt: today,
        creditsUsed: 20,
        appliedUnitPriceKrw: 65,
        costKrw: 1300,
        outcome: 'failure',
        dataOrigin: 'sample',
      },
    ],
    failureRecords: [
      {
        id: 'sample-failure-001',
        generationRecordId: 'sample-generation-003',
        prompt: '도시의 야경을 배경으로 인물이 걷는 장면 (예시 프롬프트)',
        failureType: '촬영 대상 오류',
        cause: '주요 인물과 배경의 우선순위가 명확하지 않은 예시',
        improvement: '촬영 대상과 인물의 동작을 먼저 명시하는 예시',
        createdAt: today,
        productionPurpose: '교육·설명',
        tags: ['인물', '촬영 대상', '장면 우선순위'],
        conditions: {
          videoLengthSeconds: 10,
          personAppears: true,
          usesReferenceImage: false,
          includesDialogue: false,
          cameraMovementNeeded: false,
        },
        dataOrigin: 'sample',
      },
    ],
    promptVersions: [],
    creditPackages: [
      {
        id: 'sample-package-kling',
        platformName: 'Kling',
        purchaseAmount: 10,
        paymentCurrency: 'USD',
        purchasedCredits: 200,
        appliedExchangeRate: 1430,
        purchasedAt: today,
        dataOrigin: 'sample',
      },
      {
        id: 'sample-package-seedance',
        platformName: 'Seedance 계열',
        purchaseAmount: 5,
        paymentCurrency: 'USD',
        purchasedCredits: 110,
        appliedExchangeRate: 1430,
        purchasedAt: today,
        dataOrigin: 'sample',
      },
    ],
    userSettings: {
      plan: 'Free',
      preferredModelIds: ['sample-model-kling'],
      promptLengthLimitsByModel: {},
      sampleModelsVersion: SAMPLE_MODELS_VERSION,
    },
    exchangeRate: {
      baseCurrency: 'USD',
      quoteCurrency: 'KRW',
      rate: 1430,
      referenceDate: today,
    },
  }
}

function noticeForInvalidData(dataOrigin: DataOrigin | undefined): string {
  if (dataOrigin === 'user') {
    return '저장된 사용자 데이터의 구조가 올바르지 않아 샘플 데이터로 초기화했습니다.'
  }
  return '저장된 데이터가 손상되었거나 형식이 달라 샘플 데이터로 초기화했습니다.'
}

function normalizeDataOrigins(data: CreditGuardData): CreditGuardData {
  const generationById = new Map(
    data.generationRecords.map((record) => [record.id, record]),
  )

  return {
    ...data,
    promptVersions: (data.promptVersions ?? []).map((version) => ({
      ...version,
      dataOrigin: version.dataOrigin ?? data.dataOrigin,
    })),
    projects: data.projects.map((project) => ({
      ...project,
      dataOrigin: project.dataOrigin ?? data.dataOrigin,
    })),
    scenes: data.scenes.map((scene) => ({
      ...scene,
      dataOrigin: scene.dataOrigin ?? data.dataOrigin,
    })),
    continuityStandards: data.continuityStandards ?? [],
    continuityAnalyses: data.continuityAnalyses ?? [],
    models: data.models.map((model) => {
      const dataOrigin = model.dataOrigin ?? data.dataOrigin
      const samplePurposes = SAMPLE_MODEL_PURPOSES[model.id]
      return {
        ...model,
        supportedPurposes:
          (model.supportedPurposes?.length ?? 0) > 0
            ? model.supportedPurposes
            : dataOrigin === 'sample'
              ? samplePurposes ?? model.supportedPurposes ?? []
              : model.supportedPurposes ?? [],
        dataOrigin,
      }
    }),
    generationRecords: data.generationRecords.map((record) => ({
      ...record,
      dataOrigin: record.dataOrigin ?? data.dataOrigin,
    })),
    failureRecords: data.failureRecords.map((record) => {
      const dataOrigin = record.dataOrigin ?? data.dataOrigin
      if (record.id === 'sample-failure-001' && dataOrigin === 'sample') {
        return {
          ...record,
          failureType:
            record.failureType === '촬영 대상 불일치'
              ? '촬영 대상 오류'
              : record.failureType,
          createdAt:
            record.createdAt ??
            generationById.get(record.generationRecordId)?.createdAt,
          productionPurpose: record.productionPurpose ?? '교육·설명',
          tags:
            record.tags?.length
              ? record.tags
              : ['인물', '촬영 대상', '장면 우선순위'],
          conditions: record.conditions ?? {
            videoLengthSeconds: 10,
            personAppears: true,
            usesReferenceImage: false,
            includesDialogue: false,
            cameraMovementNeeded: false,
          },
          dataOrigin,
        }
      }
      return { ...record, dataOrigin }
    }),
    creditPackages: data.creditPackages.map((creditPackage) => ({
      ...creditPackage,
      dataOrigin: creditPackage.dataOrigin ?? data.dataOrigin,
    })),
  }
}

export const BACKUP_STORAGE_KEY_PREFIX = 'creditguard:data:v1:backup:'

// 샘플 데이터로 초기화하면 App의 저장 effect가 곧바로 STORAGE_KEY를 덮어쓴다.
// 그 전에 원래 문자열을 별도 키에 남겨 두어야 데이터를 되살릴 수 있다.
function backupRawData(serialized: string): string | null {
  const backupKey = `${BACKUP_STORAGE_KEY_PREFIX}${new Date().toISOString()}`
  try {
    // 같은 내용이 이미 백업돼 있으면 (개발 모드의 StrictMode 이중 실행 등) 다시 만들지 않는다.
    for (let index = 0; index < localStorage.length; index += 1) {
      const key = localStorage.key(index)
      if (
        key?.startsWith(BACKUP_STORAGE_KEY_PREFIX) &&
        localStorage.getItem(key) === serialized
      ) {
        return key
      }
    }

    localStorage.setItem(backupKey, serialized)
    return backupKey
  } catch {
    return null
  }
}

function withBackupNotice(notice: string, backupKey: string | null): string {
  return backupKey
    ? `${notice} 기존 데이터는 브라우저 저장소의 "${backupKey}" 키에 백업했습니다.`
    : `${notice} 기존 데이터를 백업하지 못했습니다.`
}

// 이전 버전에서 저장된 데이터에는 새 예시 모델이 없다. 한 번만 추가하고 버전을 올려서,
// 사용자가 나중에 예시 모델을 삭제해도 다시 생기지 않게 한다.
function addNewSampleModels(data: CreditGuardData): CreditGuardData {
  const version = data.userSettings.sampleModelsVersion ?? 1
  if (version >= SAMPLE_MODELS_VERSION) {
    return data
  }
  let models = data.models
  if (version < 2) {
    const existingIds = new Set(models.map((model) => model.id))
    const modelsToAdd = SAMPLE_MODELS.filter(
      (model) => !SAMPLE_MODEL_IDS_V1.has(model.id) && !existingIds.has(model.id),
    ).map((model) => ({ ...model }))
    models = [...models, ...modelsToAdd]
  }
  if (version < 3) {
    // 새 제작 목적을 예시 모델에만 덧붙인다. 사용자가 만든 모델은 건드리지 않는다.
    const sampleById = new Map(SAMPLE_MODELS.map((model) => [model.id, model]))
    models = models.map((model) => {
      const sample = sampleById.get(model.id)
      if (!sample || model.dataOrigin !== 'sample') {
        return model
      }
      const purposes = new Set(model.supportedPurposes ?? [])
      for (const purpose of sample.supportedPurposes ?? []) {
        if (purpose === '뮤직비디오·아트' || purpose === '애니메이션·캐릭터') {
          purposes.add(purpose)
        }
      }
      return { ...model, supportedPurposes: [...purposes] }
    })
  }
  return {
    ...data,
    models,
    userSettings: {
      ...data.userSettings,
      sampleModelsVersion: SAMPLE_MODELS_VERSION,
    },
  }
}

export function loadAppData(): DataLoadResult {
  let serialized: string | null

  try {
    serialized = localStorage.getItem(STORAGE_KEY)
  } catch {
    return {
      data: createSampleData(),
      notice: '브라우저 저장소에 접근할 수 없어 샘플 데이터를 불러왔습니다.',
    }
  }

  if (serialized === null) {
    return { data: createSampleData(), notice: null }
  }

  let parsed: unknown
  try {
    parsed = JSON.parse(serialized)
  } catch {
    return {
      data: createSampleData(),
      notice: withBackupNotice(
        '저장 데이터 형식을 읽지 못해 샘플 데이터로 초기화했습니다.',
        backupRawData(serialized),
      ),
    }
  }

  if (!isValidData(parsed)) {
    const dataOrigin =
      isRecord(parsed) && parsed.dataOrigin === 'user'
        ? 'user'
        : undefined
    return {
      data: createSampleData(),
      notice: withBackupNotice(
        noticeForInvalidData(dataOrigin),
        backupRawData(serialized),
      ),
    }
  }

  return { data: addNewSampleModels(normalizeDataOrigins(parsed)), notice: null }
}
