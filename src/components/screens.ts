export type ScreenId =
  | 'home'
  | 'dashboard'
  | 'calculator'
  | 'projects'
  | 'models'
  | 'prompt-check'
  | 'failure-log'
  | 'optimization'
  | 'plans'
  | 'profile'

export type ScreenDefinition = {
  id: ScreenId
  label: string
  title: string
  description: string
  featureIds?: string[]
  plannedItems?: string[]
}

export type ScreenGroup = {
  label: string
  screenIds: ScreenId[]
}

export const screens: ScreenDefinition[] = [
  {
    id: 'home',
    label: '홈',
    title: '홈',
    description: 'CreditGuard의 주요 기능과 제작 현황을 확인하세요.',
  },
  {
    id: 'dashboard',
    label: '대시보드',
    title: '대시보드',
    description: '제작 비용과 프로젝트 예산을 한눈에 확인하세요.',
  },
  {
    id: 'projects',
    label: '프로젝트 관리',
    title: '프로젝트 관리',
    description: '프로젝트와 장면별 예산, 소비 기록을 관리합니다.',
    featureIds: ['FR-02', 'FR-03', 'FR-08', 'FR-09'],
    plannedItems: [
      '프로젝트·장면별 예산과 소비 기록',
      '예산 잔액 표시 및 초과 경고',
      '프로젝트 기준을 활용한 장면 연속성 검사',
    ],
  },
  {
    id: 'calculator',
    label: '크레딧 계산기',
    title: '크레딧 계산기',
    description: '크레딧 구매 비용과 생성 비용을 원화 기준으로 확인합니다.',
    featureIds: ['FR-01'],
    plannedItems: ['Frankfurter 환율 조회 및 원화 환산', '크레딧당 비용과 생성 예상 비용 계산'],
  },
  {
    id: 'models',
    label: 'AI 모델 비교',
    title: 'AI 모델 비교',
    description: '제작 조건과 입력한 비용 정보를 바탕으로 모델을 비교합니다.',
    featureIds: ['FR-04'],
    plannedItems: ['영상 길이·예산·제작 목적별 비교', '사용자가 확인하고 수정할 수 있는 모델 비용'],
  },
  {
    id: 'prompt-check',
    label: '프롬프트 사전 검사',
    title: '프롬프트 사전 검사',
    description: '생성 전에 프롬프트의 누락 및 위험 요소를 점검합니다.',
    featureIds: ['FR-07', 'FR-10'],
    plannedItems: [
      '인물 일관성·카메라 움직임·촬영 대상 등 체크리스트',
      '규칙 기반 위험 안내 (AI 문맥 분석 아님)',
      '프롬프트 수정 버전 저장·비교 및 이전 버전 불러오기',
    ],
  },
  {
    id: 'failure-log',
    label: '실패 기록',
    title: '실패 기록',
    description: '생성 실패 원인과 비용을 기록해 다음 제작에 활용합니다.',
    featureIds: ['FR-05'],
    plannedItems: ['모델·프롬프트·실패 원인 및 소비 비용 기록', '키워드와 조건을 활용한 유사 사례 안내'],
  },
  {
    id: 'optimization',
    label: '비용 최적화',
    title: '비용 최적화',
    description: '재생성과 편집 중 비용 측면에서 더 나은 선택을 돕습니다.',
    featureIds: ['FR-06', 'FR-11', 'FR-12'],
    plannedItems: ['편집 비용과 재생성 예상 비용 비교', '예산 사용 현황 및 절감 효과 시뮬레이션'],
  },
  {
    id: 'plans',
    label: '요금제',
    title: '요금제',
    description: 'CreditGuard의 무료 및 Pro 요금제 구성을 확인합니다.',
  },
  {
    id: 'profile',
    label: '마이페이지',
    title: '마이페이지',
    description: '브라우저에 저장되는 사용자 환경 설정을 관리합니다.',
  },
]

export const screenGroups: ScreenGroup[] = [
  { label: '서비스', screenIds: ['home', 'dashboard'] },
  {
    label: '제작 및 비용 관리',
    screenIds: ['projects', 'calculator', 'models'],
  },
  {
    label: '생성 실패 예방',
    screenIds: ['prompt-check', 'failure-log', 'optimization'],
  },
  { label: '내 계정 및 설정', screenIds: ['plans', 'profile'] },
]
