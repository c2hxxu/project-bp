import type { CreditGuardData } from '../types'
import type { ScreenId } from './screens'

type HomePageProps = {
  data: CreditGuardData
  onNavigate: (screen: ScreenId) => void
}

const shortcuts: {
  title: string
  description: string
  screen: ScreenId
  icon: string
  action: string
}[] = [
  {
    title: '크레딧 계산기',
    description: '크레딧의 원화 가치와 생성 비용을 계산합니다.',
    screen: 'calculator',
    icon: '₩',
    action: '비용 계산하기',
  },
  {
    title: '프롬프트 사전 검사',
    description: '생성 전에 프롬프트의 누락과 위험 요소를 확인합니다.',
    screen: 'prompt-check',
    icon: '✓',
    action: '프롬프트 점검하기',
  },
  {
    title: '프로젝트 관리',
    description: '프로젝트 예산과 장면별 소비 기록을 관리합니다.',
    screen: 'projects',
    icon: '▦',
    action: '프로젝트 열기',
  },
  {
    title: '개인 실패 기억',
    description: '생성 실패 원인과 개선 방법을 다음 제작에 활용합니다.',
    screen: 'failure-log',
    icon: '↻',
    action: '실패 기록 보기',
  },
]

function formatKrw(amount: number): string {
  return new Intl.NumberFormat('ko-KR', {
    style: 'currency',
    currency: 'KRW',
    maximumFractionDigits: 0,
  }).format(amount)
}

function HomePage({ data, onNavigate }: HomePageProps) {
  const projectCount = data.projects.length
  const totalBudgetKrw = data.projects.reduce(
    (total, project) => total + project.totalBudgetKrw,
    0,
  )
  const hasSampleProjects = data.projects.some(
    (project) => (project.dataOrigin ?? data.dataOrigin) === 'sample',
  )
  const hasUserProjects = data.projects.some(
    (project) => (project.dataOrigin ?? data.dataOrigin) === 'user',
  )
  const projectSource = hasSampleProjects && hasUserProjects
    ? '예시와 내 기록 포함'
    : hasSampleProjects
      ? '예시 데이터 포함'
      : '저장된 내 기록 기준'

  return (
    <div className="home-page">
      <section className="home-hero">
        <div className="home-hero-copy">
          <span className="eyebrow">
            <span className="eyebrow-line" /> AI 영상 제작 비용 관리
          </span>
          <h1>생성하기 전에 점검하고,<br />실패할 때마다 더 똑똑하게.</h1>
          <p>
            AI 영상 제작 비용부터 생성 실패까지, CreditGuard로 효율적으로 관리하세요.
          </p>
          <button
            className="button button-primary"
            type="button"
            onClick={() => onNavigate('projects')}
          >
            프로젝트 시작하기 <span aria-hidden="true">→</span>
          </button>
        </div>
        <div className="home-hero-mark" aria-hidden="true">
          <span>CG</span>
          <i />
          <i />
          <i />
        </div>
      </section>

      <section className="home-shortcuts" aria-labelledby="home-shortcuts-title">
        <div className="home-section-heading">
          <div>
            <h2 id="home-shortcuts-title">무엇을 시작할까요?</h2>
            <p>자주 사용하는 기능으로 바로 이동하세요.</p>
          </div>
        </div>
        <div className="home-shortcut-grid">
          {shortcuts.map((shortcut) => (
            <button
              className="home-shortcut-card"
              type="button"
              key={shortcut.screen}
              onClick={() => onNavigate(shortcut.screen)}
            >
              <span className="home-shortcut-icon" aria-hidden="true">
                {shortcut.icon}
              </span>
              <strong>{shortcut.title}</strong>
              <span className="home-shortcut-description">
                {shortcut.description}
              </span>
              <span className="home-shortcut-action">
                {shortcut.action} <span aria-hidden="true">→</span>
              </span>
            </button>
          ))}
        </div>
      </section>

      <section className="home-overview" aria-labelledby="home-overview-title">
        <div className="home-section-heading">
          <div>
            <h2 id="home-overview-title">내 제작 현황</h2>
            <p>저장된 프로젝트 정보로 요약한 현황입니다.</p>
          </div>
          <button
            className="button button-secondary"
            type="button"
            onClick={() => onNavigate('dashboard')}
          >
            대시보드 바로가기 <span aria-hidden="true">→</span>
          </button>
        </div>
        <div className="home-metrics">
          <article className="home-metric-card">
            <span className="home-metric-icon" aria-hidden="true">▦</span>
            <div>
              <span className="home-metric-label">진행 중인 프로젝트 수</span>
              <strong>{projectCount}개</strong>
              <small>등록된 프로젝트 기준 · {projectSource}</small>
            </div>
          </article>
          <article className="home-metric-card">
            <span className="home-metric-icon" aria-hidden="true">₩</span>
            <div>
              <span className="home-metric-label">총 제작 예산</span>
              <strong>{formatKrw(totalBudgetKrw)}</strong>
              <small>저장된 프로젝트 예산 합계 · {projectSource}</small>
            </div>
          </article>
        </div>
      </section>
    </div>
  )
}

export default HomePage
