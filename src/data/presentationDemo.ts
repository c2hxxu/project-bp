import type {
  CreditGuardData,
  FailureRecord,
  GenerationRecord,
  LocalUserPreferences,
  Project,
  PromptVersion,
  Scene,
} from '../types'

// 발표 시연용 데모 계정 데이터입니다.
// 실제 사용자 기록이 아니므로 모든 항목을 dataOrigin: 'sample'(예시)로 표시합니다.
// 날짜는 데모 계정을 처음 만든 날을 기준으로 최근 7일에 맞춰집니다.

export const PRESENTATION_DEMO_NICKNAME = '순호'

export const presentationDemoPreferences: LocalUserPreferences = {
  monthlyBudgetKrw: 200000,
  preferredPlatform: 'Google Veo',
  fontSize: 'default',
}

const CONTEST = 'demo-project-contest'
const VLOG = 'demo-project-vlog'

function dateKey(offset: number, today: Date): string {
  const date = new Date(today)
  date.setDate(date.getDate() - offset)
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${date.getFullYear()}-${month}-${day}`
}

function savedAt(offset: number, hour: number, today: Date): string {
  const date = new Date(today)
  date.setDate(date.getDate() - offset)
  date.setHours(hour, 0, 0, 0)
  return date.toISOString()
}

export function createPresentationDemoData(
  base: CreditGuardData,
  today: Date = new Date(),
): CreditGuardData {
  const day = (offset: number) => dateKey(offset, today)
  const modelById = new Map(base.models.map((model) => [model.id, model]))
  const unitPrice = (modelId: string) =>
    modelById.get(modelId)?.creditUnitCostKrw ?? 0

  const projects: Project[] = [
    { id: CONTEST, name: '생성형 AI 공모전', totalBudgetKrw: 70000, createdAt: day(7), dataOrigin: 'sample' },
    { id: VLOG, name: '대외활동 AI영상 브이로그', totalBudgetKrw: 120000, createdAt: day(7), dataOrigin: 'sample' },
  ]

  const scenes: Scene[] = [
    { id: 'demo-scene-opening', projectId: CONTEST, name: '오프닝 타이틀', importance: 'medium', allocatedBudgetKrw: 15000, dataOrigin: 'sample' },
    { id: 'demo-scene-hero', projectId: CONTEST, name: '주인공 등장 장면', importance: 'very-high', allocatedBudgetKrw: 35000, dataOrigin: 'sample' },
    { id: 'demo-scene-ending', projectId: CONTEST, name: '엔딩 메시지', importance: 'high', allocatedBudgetKrw: 20000, dataOrigin: 'sample' },
    { id: 'demo-scene-intro', projectId: VLOG, name: '활동 소개 인트로', importance: 'medium', allocatedBudgetKrw: 30000, dataOrigin: 'sample' },
    { id: 'demo-scene-field', projectId: VLOG, name: '현장 스케치 장면', importance: 'high', allocatedBudgetKrw: 60000, dataOrigin: 'sample' },
    { id: 'demo-scene-interview', projectId: VLOG, name: '마무리 인터뷰', importance: 'high', allocatedBudgetKrw: 30000, dataOrigin: 'sample' },
  ]

  const generation = (
    id: string,
    projectId: string,
    sceneId: string,
    modelId: string,
    offset: number,
    creditsUsed: number,
    outcome: GenerationRecord['outcome'],
  ): GenerationRecord => ({
    id,
    projectId,
    sceneId,
    modelId,
    createdAt: day(offset),
    creditsUsed,
    appliedUnitPriceKrw: unitPrice(modelId),
    costKrw: creditsUsed * unitPrice(modelId),
    outcome,
    dataOrigin: 'sample',
  })

  const generationRecords: GenerationRecord[] = [
    generation('demo-gen-01', CONTEST, 'demo-scene-opening', 'sample-model-veo', 6, 200, 'success'),
    generation('demo-gen-02', VLOG, 'demo-scene-intro', 'sample-model-runway', 6, 500, 'success'),
    generation('demo-gen-03', CONTEST, 'demo-scene-hero', 'sample-model-kling', 5, 150, 'failure'),
    generation('demo-gen-04', VLOG, 'demo-scene-field', 'sample-model-seedance', 5, 200, 'success'),
    generation('demo-gen-05', CONTEST, 'demo-scene-hero', 'sample-model-kling', 4, 150, 'success'),
    generation('demo-gen-06', VLOG, 'demo-scene-field', 'sample-model-higgsfield', 3, 150, 'failure'),
    generation('demo-gen-07', VLOG, 'demo-scene-field', 'sample-model-higgsfield', 3, 150, 'success'),
    generation('demo-gen-08', CONTEST, 'demo-scene-hero', 'sample-model-veo', 2, 300, 'success'),
    generation('demo-gen-09', CONTEST, 'demo-scene-ending', 'sample-model-hailuo', 1, 250, 'success'),
    generation('demo-gen-10', VLOG, 'demo-scene-interview', 'sample-model-kling', 1, 100, 'success'),
    generation('demo-gen-11', CONTEST, 'demo-scene-hero', 'sample-model-veo', 0, 300, 'success'),
  ]

  const heroPromptV1 =
    '공모전 출품작 주인공(20대 여성, 단발머리, 흰 셔츠)이 도서관 문을 열고 걸어 나오는 장면, 10초, 정면에서 천천히 따라가는 카메라'
  const fieldPromptV1 =
    '대외활동 팀원들이 파란 단체 티셔츠를 입고 캠퍼스 행사 부스를 준비하는 현장 스케치, 8초, 브이로그 느낌의 핸드헬드 촬영'

  const failureRecords: FailureRecord[] = [
    {
      id: 'demo-failure-01',
      generationRecordId: 'demo-gen-03',
      prompt: heroPromptV1,
      failureType: '인물 외형 불일치',
      cause: '참고 이미지 없이 글로만 인물을 설명해 앞 장면과 헤어스타일·얼굴 인상이 다르게 생성됨',
      improvement: '인물 참고 이미지를 함께 넣고, 헤어스타일·의상·얼굴 특징 문장을 모든 장면 프롬프트에 똑같이 반복',
      createdAt: day(5),
      productionPurpose: '시네마틱 스토리',
      tags: ['인물', '헤어스타일', '참고 이미지'],
      conditions: { videoLengthSeconds: 10, personAppears: true, usesReferenceImage: false, includesDialogue: false, cameraMovementNeeded: true },
      dataOrigin: 'sample',
    },
    {
      id: 'demo-failure-02',
      generationRecordId: 'demo-gen-06',
      prompt: fieldPromptV1,
      failureType: '의상 변경',
      cause: '장면 중간에 단체 티셔츠 색이 파란색에서 초록색으로 바뀌고 가슴 로고가 사라짐',
      improvement: '티셔츠 색상과 로고 위치를 구체적으로 적고, "장면 내내 의상 변경 없음" 조건을 프롬프트 끝에 추가',
      createdAt: day(3),
      productionPurpose: '소셜 숏폼',
      tags: ['의상', '단체복', '색상 유지'],
      conditions: { videoLengthSeconds: 8, personAppears: true, usesReferenceImage: false, includesDialogue: false, cameraMovementNeeded: true },
      dataOrigin: 'sample',
    },
  ]

  const recordById = new Map(generationRecords.map((record) => [record.id, record]))
  const version = (
    id: string,
    promptId: string,
    versionNumber: number,
    title: string,
    recordId: string,
    offset: number,
    hour: number,
    content: string,
    changeReason: string,
  ): PromptVersion => {
    const record = recordById.get(recordId)
    const model = record ? modelById.get(record.modelId) : undefined
    return {
      id,
      promptId,
      versionNumber,
      projectId: record?.projectId ?? '',
      sceneId: record?.sceneId ?? '',
      title,
      content,
      modelId: record?.modelId ?? '',
      modelPlatformName: model?.platformName ?? '플랫폼 정보 없음',
      modelName: model?.modelName ?? '모델 정보 없음',
      savedAt: savedAt(offset, hour, today),
      changeReason,
      outcome: record?.outcome ?? null,
      generationRecordId: recordId,
      dataOrigin: 'sample',
    }
  }

  const heroTitle = '공모전 주인공 등장 장면'
  const fieldTitle = '브이로그 현장 스케치'
  const heroIdentity =
    '[참고 이미지: 주인공 정면 사진 사용] 20대 여성 주인공, 턱선 길이의 검은 단발머리, 앞머리 없음, 흰색 옥스퍼드 셔츠와 남색 슬랙스.'
  const promptVersions: PromptVersion[] = [
    version('demo-pv-hero-1', 'demo-prompt-hero', 1, heroTitle, 'demo-gen-03', 5, 10, heroPromptV1, '첫 작성'),
    version(
      'demo-pv-hero-2', 'demo-prompt-hero', 2, heroTitle, 'demo-gen-05', 4, 14,
      `${heroIdentity} 주인공이 도서관 문을 열고 걸어 나오는 장면, 10초, 정면에서 천천히 따라가는 카메라. 장면 내내 헤어스타일과 얼굴 특징 유지.`,
      '인물 외형 불일치 실패 후 참고 이미지를 넣고 헤어스타일·의상 문장을 구체적으로 고정',
    ),
    version(
      'demo-pv-hero-3', 'demo-prompt-hero', 3, heroTitle, 'demo-gen-08', 2, 11,
      `${heroIdentity} 해 질 녘 도서관 앞, 주인공이 문을 열고 걸어 나와 하늘을 올려다보는 장면, 10초. 카메라는 정면에서 천천히 뒤로 물러나며 전신이 보이도록 촬영. 따뜻한 오렌지 톤, 장면 내내 헤어스타일과 얼굴 특징 유지.`,
      '카메라 움직임 표현을 위해 모델을 Veo로 바꾸고 시간대·색감·카메라 지시를 추가',
    ),
    version('demo-pv-field-1', 'demo-prompt-field', 1, fieldTitle, 'demo-gen-06', 3, 13, fieldPromptV1, '첫 작성'),
    version(
      'demo-pv-field-2', 'demo-prompt-field', 2, fieldTitle, 'demo-gen-07', 3, 16,
      '대외활동 팀원 4명이 하늘색 단체 티셔츠(왼쪽 가슴에 흰색 원형 로고)를 입고 캠퍼스 행사 부스를 준비하는 현장 스케치, 8초, 브이로그 느낌의 핸드헬드 촬영. 장면 내내 의상 변경 없음, 티셔츠 색상과 로고 위치 유지.',
      '의상 변경 실패 후 티셔츠 색상·로고 위치를 구체적으로 적고 "의상 변경 없음" 조건 추가',
    ),
  ]

  return {
    ...base,
    dataOrigin: 'sample',
    projects,
    scenes,
    continuityStandards: [],
    continuityAnalyses: [],
    generationRecords,
    failureRecords,
    promptVersions,
    creditPackages: [
      { id: 'demo-package-veo', platformName: 'Google Veo', purchaseAmount: 28, paymentCurrency: 'USD', purchasedCredits: 1000, appliedExchangeRate: 1430, purchasedAt: day(7), dataOrigin: 'sample' },
      { id: 'demo-package-kling', platformName: 'Kling', purchaseAmount: 10, paymentCurrency: 'USD', purchasedCredits: 200, appliedExchangeRate: 1430, purchasedAt: day(7), dataOrigin: 'sample' },
    ],
    userSettings: {
      ...base.userSettings,
      plan: 'Pro',
      preferredModelIds: ['sample-model-veo', 'sample-model-kling'].filter((id) =>
        modelById.has(id),
      ),
    },
  }
}
