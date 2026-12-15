// CreditGuard '순호' 프로필에 프롬프트 버전 예시를 추가하는 코드
// 사용법: 순호 프로필을 추가했던 브라우저에서 https://project2-bp.vercel.app 을 열고
// F12 → Console 탭에 이 파일 내용 전체를 붙여 넣고 Enter. (막히면 먼저 allow pasting 입력)
// 순호 프로필의 다른 데이터는 그대로 두고, 이 코드가 만든 프롬프트 버전만 추가(또는 다시 생성)합니다.
(() => {
  const PROFILE_ID = '5e0f1a2b-3c4d-4e5f-8a6b-7c8d9e0f1a2b'
  const WORKSPACE_KEY = `creditguard:profile:${PROFILE_ID}:workspace:v1`
  const raw = localStorage.getItem(WORKSPACE_KEY)
  if (!raw) {
    alert('순호 프로필을 찾지 못했습니다. 먼저 soonho-profile.js 를 실행해 주세요.')
    return
  }
  const workspace = JSON.parse(raw)
  const data = workspace.data
  const shared = JSON.parse(localStorage.getItem('creditguard:shared-data:v1') || 'null')
  const models = new Map((shared?.data?.models || []).map((model) => [model.id, model]))
  const records = new Map(data.generationRecords.map((record) => [record.id, record]))

  const needed = ['soonho-gen-03', 'soonho-gen-05', 'soonho-gen-08', 'soonho-gen-06', 'soonho-gen-07']
  if (!needed.every((id) => records.has(id))) {
    alert('순호 프로필의 생성 기록이 처음과 달라 버전을 연결할 수 없습니다. soonho-profile.js 를 다시 실행한 뒤 시도해 주세요.')
    return
  }

  // 연결된 생성 기록과 같은 날 오전/오후 시각으로 저장 시간을 맞춥니다.
  const savedAt = (recordId, hour) => {
    const [y, m, d] = records.get(recordId).createdAt.slice(0, 10).split('-').map(Number)
    return new Date(y, m - 1, d, hour, 0, 0).toISOString()
  }
  const version = (id, promptId, versionNumber, title, recordId, hour, content, changeReason) => {
    const record = records.get(recordId)
    const model = models.get(record.modelId)
    return {
      id,
      promptId,
      versionNumber,
      projectId: record.projectId,
      sceneId: record.sceneId,
      title,
      content,
      modelId: record.modelId,
      modelPlatformName: model?.platformName || '플랫폼 정보 없음',
      modelName: model?.modelName || '모델 정보 없음',
      savedAt: savedAt(recordId, hour),
      changeReason,
      outcome: record.outcome,
      generationRecordId: recordId,
      dataOrigin: 'user',
    }
  }

  const HERO = 'soonho-prompt-hero'
  const FIELD = 'soonho-prompt-field'
  const heroTitle = '공모전 주인공 등장 장면'
  const fieldTitle = '브이로그 현장 스케치'
  const newVersions = [
    version('soonho-pv-hero-1', HERO, 1, heroTitle, 'soonho-gen-03', 10,
      '공모전 출품작 주인공(20대 여성, 단발머리, 흰 셔츠)이 도서관 문을 열고 걸어 나오는 장면, 10초, 정면에서 천천히 따라가는 카메라',
      '첫 작성'),
    version('soonho-pv-hero-2', HERO, 2, heroTitle, 'soonho-gen-05', 14,
      '[참고 이미지: 주인공 정면 사진 사용] 20대 여성 주인공, 턱선 길이의 검은 단발머리, 앞머리 없음, 흰색 옥스퍼드 셔츠와 남색 슬랙스. 주인공이 도서관 문을 열고 걸어 나오는 장면, 10초, 정면에서 천천히 따라가는 카메라. 장면 내내 헤어스타일과 얼굴 특징 유지.',
      '인물 외형 불일치 실패 후 참고 이미지를 넣고 헤어스타일·의상 문장을 구체적으로 고정'),
    version('soonho-pv-hero-3', HERO, 3, heroTitle, 'soonho-gen-08', 11,
      '[참고 이미지: 주인공 정면 사진 사용] 20대 여성 주인공, 턱선 길이의 검은 단발머리, 앞머리 없음, 흰색 옥스퍼드 셔츠와 남색 슬랙스. 해 질 녘 도서관 앞, 주인공이 문을 열고 걸어 나와 하늘을 올려다보는 장면, 10초. 카메라는 정면에서 천천히 뒤로 물러나며 전신이 보이도록 촬영. 따뜻한 오렌지 톤, 장면 내내 헤어스타일과 얼굴 특징 유지.',
      '카메라 움직임 표현을 위해 모델을 Veo로 바꾸고 시간대·색감·카메라 지시를 추가'),
    version('soonho-pv-field-1', FIELD, 1, fieldTitle, 'soonho-gen-06', 13,
      '대외활동 팀원들이 파란 단체 티셔츠를 입고 캠퍼스 행사 부스를 준비하는 현장 스케치, 8초, 브이로그 느낌의 핸드헬드 촬영',
      '첫 작성'),
    version('soonho-pv-field-2', FIELD, 2, fieldTitle, 'soonho-gen-07', 16,
      '대외활동 팀원 4명이 하늘색 단체 티셔츠(왼쪽 가슴에 흰색 원형 로고)를 입고 캠퍼스 행사 부스를 준비하는 현장 스케치, 8초, 브이로그 느낌의 핸드헬드 촬영. 장면 내내 의상 변경 없음, 티셔츠 색상과 로고 위치 유지.',
      '의상 변경 실패 후 티셔츠 색상·로고 위치를 구체적으로 적고 "의상 변경 없음" 조건 추가'),
  ]

  data.promptVersions = [
    ...(data.promptVersions || []).filter((item) => !String(item.id).startsWith('soonho-pv-')),
    ...newVersions,
  ]
  localStorage.setItem(WORKSPACE_KEY, JSON.stringify(workspace))
  location.reload()
})()
