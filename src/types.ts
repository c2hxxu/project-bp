export type Importance = 'low' | 'medium' | 'high' | 'very-high'
export type GenerationOutcome = 'success' | 'failure'
export type PaymentCurrency = 'USD' | 'KRW'
export type PlanTier = 'Free' | 'Pro'
export type FontSizePreference = 'default' | 'large' | 'largest'
export type DataOrigin = 'sample' | 'user'
export type TrialProfileKind = 'personal' | 'demo'
export type FailureType =
  | '인물 외형 불일치'
  | '의상 변경'
  | '카메라 움직임 오류'
  | '촬영 대상 오류'
  | '배경 및 색감 불일치'
  | '대사 및 립싱크 오류'
  | '부자연스러운 움직임'
  | '원하지 않는 객체 생성'
  | '기타'

export interface Project {
  id: string
  name: string
  totalBudgetKrw: number
  createdAt: string
  dataOrigin?: DataOrigin
}

export interface Scene {
  id: string
  projectId: string
  name: string
  importance: Importance
  allocatedBudgetKrw: number
  dataOrigin?: DataOrigin
}

export interface SceneContinuityStandard {
  projectId: string
  characterName: string
  faceAppearance: string
  hairstyle: string
  outfit: string
  background: string
  lighting: string
  colorTone: string
  aspectRatio: string
  referenceName: string
}

// FR-09 전체 프롬프트 일괄 분석 결과 (프로젝트당 1개)
export type SavedContinuityFieldSource = 'rule' | 'common' | 'user' | 'external'

export interface SavedContinuityField {
  value: string
  evidence: string[]
  source: SavedContinuityFieldSource
}

export interface SavedContinuityScene {
  label: string
  text: string
  isFlashback: boolean
  fields: Record<string, SavedContinuityField>
}

export interface SavedContinuityAnalysis {
  projectId: string
  savedAt: string
  method: 'rule' | 'external-ai'
  sourcePrompt: string
  scenes: SavedContinuityScene[]
  intendedRowIds: string[]
}

export interface PromptVersion {
  id: string
  promptId: string
  versionNumber: number
  projectId: string
  sceneId: string
  title: string
  content: string
  modelId: string
  modelPlatformName: string
  modelName: string
  savedAt: string
  changeReason: string
  outcome: GenerationOutcome | null
  generationRecordId: string | null
  dataOrigin?: DataOrigin
}

export interface AIModel {
  id: string
  platformName: string
  modelName: string
  videoLengthSeconds: number
  requiredCredits: number
  creditUnitCostKrw: number
  supportedPurposes?: string[]
  characteristics: string[]
  priceCheckedAt?: string
  dataOrigin?: DataOrigin
}

export interface GenerationRecord {
  id: string
  projectId: string
  sceneId: string
  modelId: string
  createdAt: string
  creditsUsed: number
  appliedUnitPriceKrw: number
  costKrw: number
  outcome: GenerationOutcome
  dataOrigin?: DataOrigin
}

export interface FailureRecord {
  id: string
  generationRecordId: string
  prompt: string
  failureType: string
  cause: string
  improvement: string
  createdAt?: string
  productionPurpose?: string
  tags?: string[]
  conditions?: FailureConditions
  dataOrigin?: DataOrigin
}

export interface FailureConditions {
  videoLengthSeconds?: number
  personAppears?: boolean
  usesReferenceImage?: boolean
  includesDialogue?: boolean
  cameraMovementNeeded?: boolean
}

export interface CreditPackage {
  id: string
  platformName: string
  purchaseAmount: number
  paymentCurrency: PaymentCurrency
  purchasedCredits: number
  appliedExchangeRate: number
  purchasedAt: string
  dataOrigin?: DataOrigin
}

export interface UserSettings {
  plan: PlanTier
  preferredModelIds: string[]
  promptLengthLimitsByModel?: Record<string, number>
  sampleModelsVersion?: number
}

export interface LocalUserPreferences {
  monthlyBudgetKrw: number | null
  preferredPlatform: string
  fontSize: FontSizePreference
}

export interface TrialProfile {
  id: string
  nickname: string
  createdAt: string
  lastLoginAt: string
  kind: TrialProfileKind
}

export type UserWorkspaceData = Omit<CreditGuardData, 'models' | 'exchangeRate'>

export interface SharedAppData {
  models: AIModel[]
  exchangeRate: ExchangeRate | null
}

export interface ExchangeRate {
  baseCurrency: string
  quoteCurrency: string
  rate: number
  referenceDate: string
}

export interface CreditGuardData {
  schemaVersion: 1
  dataOrigin: DataOrigin
  projects: Project[]
  scenes: Scene[]
  models: AIModel[]
  generationRecords: GenerationRecord[]
  failureRecords: FailureRecord[]
  creditPackages: CreditPackage[]
  promptVersions?: PromptVersion[]
  continuityStandards?: SceneContinuityStandard[]
  continuityAnalyses?: SavedContinuityAnalysis[]
  userSettings: UserSettings
  exchangeRate: ExchangeRate | null
}

export type CreditGuardDataUpdater = (
  currentData: CreditGuardData,
) => CreditGuardData
