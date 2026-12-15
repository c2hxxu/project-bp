// CreditGuard 발표용 '순호' 프로필 추가 코드
// 사용법: https://project2-bp.vercel.app 을 연 브라우저에서 F12 → Console 탭에 이 파일 내용 전체를 붙여 넣고 Enter.
// (붙여 넣기가 막히면 먼저 allow pasting 을 입력하고 Enter)
// 기존 프로필과 데이터는 지우지 않고 '순호' 프로필만 추가합니다. 날짜는 실행한 날을 기준으로 최근 7일에 맞춰집니다.
(() => {
  const PROFILE_ID = '5e0f1a2b-3c4d-4e5f-8a6b-7c8d9e0f1a2b'
  const NICKNAME = '순호'
  const PROFILES_KEY = 'creditguard:profiles:v1'
  const SHARED_KEY = 'creditguard:shared-data:v1'
  const WORKSPACE_KEY = `creditguard:profile:${PROFILE_ID}:workspace:v1`

  const shared = JSON.parse(localStorage.getItem(SHARED_KEY) || 'null')
  const modelIds = new Set((shared?.data?.models || []).map((model) => model.id))
  const needed = ['sample-model-veo', 'sample-model-kling', 'sample-model-hailuo', 'sample-model-runway', 'sample-model-seedance', 'sample-model-higgsfield']
  if (!shared || !needed.every((id) => modelIds.has(id))) {
    alert('먼저 이 사이트에서 "데모 계정으로 바로 시작하기"를 한 번 누른 뒤 로그아웃하고 다시 실행해 주세요.')
    return
  }

  const profiles = JSON.parse(localStorage.getItem(PROFILES_KEY) || '[]')
  if (profiles.some((profile) => profile.id === PROFILE_ID)) {
    if (!confirm('이미 추가된 순호 프로필이 있습니다. 처음 상태로 다시 만들까요? (순호 프로필에서 바꾼 내용은 사라집니다)')) {
      return
    }
  }

  const day = (offset) => {
    const date = new Date()
    date.setDate(date.getDate() - offset)
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
  }
  const P1 = 'soonho-project-contest'
  const P2 = 'soonho-project-vlog'

  const projects = [
    { id: P1, name: '생성형 AI 공모전', totalBudgetKrw: 70000, createdAt: day(7), dataOrigin: 'user' },
    { id: P2, name: '대외활동 AI영상 브이로그', totalBudgetKrw: 120000, createdAt: day(7), dataOrigin: 'user' },
  ]
  const scenes = [
    { id: 'soonho-scene-opening', projectId: P1, name: '오프닝 타이틀', importance: 'medium', allocatedBudgetKrw: 15000, dataOrigin: 'user' },
    { id: 'soonho-scene-hero', projectId: P1, name: '주인공 등장 장면', importance: 'very-high', allocatedBudgetKrw: 35000, dataOrigin: 'user' },
    { id: 'soonho-scene-ending', projectId: P1, name: '엔딩 메시지', importance: 'high', allocatedBudgetKrw: 20000, dataOrigin: 'user' },
    { id: 'soonho-scene-intro', projectId: P2, name: '활동 소개 인트로', importance: 'medium', allocatedBudgetKrw: 30000, dataOrigin: 'user' },
    { id: 'soonho-scene-field', projectId: P2, name: '현장 스케치 장면', importance: 'high', allocatedBudgetKrw: 60000, dataOrigin: 'user' },
    { id: 'soonho-scene-interview', projectId: P2, name: '마무리 인터뷰', importance: 'high', allocatedBudgetKrw: 30000, dataOrigin: 'user' },
  ]
  const unitPrice = {
    'sample-model-veo': 40,
    'sample-model-kling': 72,
    'sample-model-hailuo': 40,
    'sample-model-runway': 18,
    'sample-model-seedance': 65,
    'sample-model-higgsfield': 80,
  }
  const gen = (id, projectId, sceneId, modelId, offset, creditsUsed, outcome) => ({
    id, projectId, sceneId, modelId,
    createdAt: day(offset),
    creditsUsed,
    appliedUnitPriceKrw: unitPrice[modelId],
    costKrw: creditsUsed * unitPrice[modelId],
    outcome,
    dataOrigin: 'user',
  })
  const generationRecords = [
    gen('soonho-gen-01', P1, 'soonho-scene-opening', 'sample-model-veo', 6, 200, 'success'),
    gen('soonho-gen-02', P2, 'soonho-scene-intro', 'sample-model-runway', 6, 500, 'success'),
    gen('soonho-gen-03', P1, 'soonho-scene-hero', 'sample-model-kling', 5, 150, 'failure'),
    gen('soonho-gen-04', P2, 'soonho-scene-field', 'sample-model-seedance', 5, 200, 'success'),
    gen('soonho-gen-05', P1, 'soonho-scene-hero', 'sample-model-kling', 4, 150, 'success'),
    gen('soonho-gen-06', P2, 'soonho-scene-field', 'sample-model-higgsfield', 3, 150, 'failure'),
    gen('soonho-gen-07', P2, 'soonho-scene-field', 'sample-model-higgsfield', 3, 150, 'success'),
    gen('soonho-gen-08', P1, 'soonho-scene-hero', 'sample-model-veo', 2, 300, 'success'),
    gen('soonho-gen-09', P1, 'soonho-scene-ending', 'sample-model-hailuo', 1, 250, 'success'),
    gen('soonho-gen-10', P2, 'soonho-scene-interview', 'sample-model-kling', 1, 100, 'success'),
    gen('soonho-gen-11', P1, 'soonho-scene-hero', 'sample-model-veo', 0, 300, 'success'),
  ]
  const failureRecords = [
    {
      id: 'soonho-failure-01',
      generationRecordId: 'soonho-gen-03',
      prompt: '공모전 출품작 주인공(20대 여성, 단발머리, 흰 셔츠)이 도서관 문을 열고 걸어 나오는 장면, 10초, 정면에서 천천히 따라가는 카메라',
      failureType: '인물 외형 불일치',
      cause: '참고 이미지 없이 글로만 인물을 설명해 앞 장면과 헤어스타일·얼굴 인상이 다르게 생성됨',
      improvement: '인물 참고 이미지를 함께 넣고, 헤어스타일·의상·얼굴 특징 문장을 모든 장면 프롬프트에 똑같이 반복',
      createdAt: day(5),
      productionPurpose: '시네마틱 스토리',
      tags: ['인물', '헤어스타일', '참고 이미지'],
      conditions: { videoLengthSeconds: 10, personAppears: true, usesReferenceImage: false, includesDialogue: false, cameraMovementNeeded: true },
      dataOrigin: 'user',
    },
    {
      id: 'soonho-failure-02',
      generationRecordId: 'soonho-gen-06',
      prompt: '대외활동 팀원들이 파란 단체 티셔츠를 입고 캠퍼스 행사 부스를 준비하는 현장 스케치, 8초, 브이로그 느낌의 핸드헬드 촬영',
      failureType: '의상 변경',
      cause: '장면 중간에 단체 티셔츠 색이 파란색에서 초록색으로 바뀌고 가슴 로고가 사라짐',
      improvement: '티셔츠 색상과 로고 위치를 구체적으로 적고, "장면 내내 의상 변경 없음" 조건을 프롬프트 끝에 추가',
      createdAt: day(3),
      productionPurpose: '소셜 숏폼',
      tags: ['의상', '단체복', '색상 유지'],
      conditions: { videoLengthSeconds: 8, personAppears: true, usesReferenceImage: false, includesDialogue: false, cameraMovementNeeded: true },
      dataOrigin: 'user',
    },
  ]
  const creditPackages = [
    { id: 'soonho-package-veo', platformName: 'Google Veo', purchaseAmount: 28, paymentCurrency: 'USD', purchasedCredits: 1000, appliedExchangeRate: 1430, purchasedAt: day(7), dataOrigin: 'user' },
    { id: 'soonho-package-kling', platformName: 'Kling', purchaseAmount: 10, paymentCurrency: 'USD', purchasedCredits: 200, appliedExchangeRate: 1430, purchasedAt: day(7), dataOrigin: 'user' },
  ]

  const workspace = {
    schemaVersion: 1,
    data: {
      schemaVersion: 1,
      dataOrigin: 'user',
      projects,
      scenes,
      continuityStandards: [],
      continuityAnalyses: [],
      generationRecords,
      failureRecords,
      promptVersions: [],
      creditPackages,
      userSettings: {
        plan: 'Pro',
        preferredModelIds: ['sample-model-veo', 'sample-model-kling'],
        promptLengthLimitsByModel: {},
        sampleModelsVersion: 3,
      },
    },
    modelOverrides: [],
    deletedModelIds: [],
    preferences: { fontSize: 'default', monthlyBudgetKrw: 200000, preferredPlatform: 'Google Veo' },
  }

  const now = new Date().toISOString()
  const profile = { id: PROFILE_ID, nickname: NICKNAME, createdAt: now, lastLoginAt: now, kind: 'personal' }
  localStorage.setItem(WORKSPACE_KEY, JSON.stringify(workspace))
  localStorage.setItem(PROFILES_KEY, JSON.stringify([...profiles.filter((item) => item.id !== PROFILE_ID), profile]))
  localStorage.setItem('creditguard:current-profile:v1', PROFILE_ID)
  location.reload()
})()
