import { useEffect } from 'react'
import type { ReactNode } from 'react'
import type { PlanTier, TrialProfile } from '../types'
import {
  screenGroups,
  screens,
  type ScreenDefinition,
  type ScreenId,
} from './screens'

type AppShellProps = {
  activeScreen: ScreenId
  onNavigate: (screen: ScreenId) => void
  currentPlan: PlanTier
  currentProfile: TrialProfile
  onPlanChange: (plan: PlanTier) => void
  onLogout: () => void
  isSidebarOpen: boolean
  onToggleSidebar: () => void
  onSidebarOpenChange: (isOpen: boolean) => void
  currentScreen: ScreenDefinition
  storageNotice: string | null
  children: ReactNode
}

const iconPaths: Record<ScreenId, string> = {
  home: 'm3 10 9-7 9 7v10a1 1 0 0 1-1 1h-6v-6h-4v6H4a1 1 0 0 1-1-1z',
  dashboard: 'M3 3h7v8H3z M14 3h7v5h-7z M14 12h7v9h-7z M3 15h7v6H3z',
  calculator: 'M5 3h14v18H5z M8 7h8 M8 11h2 M14 11h2 M8 15h2 M14 15h2 M8 18h2',
  projects: 'M3 7h7l2 2h9v10H3z M3 7V5h7l2 2',
  models: 'M12 3 4 7v10l8 4 8-4V7z M4 7l8 4 8-4 M12 11v10',
  'prompt-check': 'M8 4h11v17H5V7z M8 4V2h8v2 M8 12l2 2 5-5 M8 17h7',
  'failure-log': 'M12 3a9 9 0 1 0 9 9 M12 7v5l3 2 M17 3v5h5',
  optimization: 'M4 19V5 M4 19h17 M8 15l4-5 3 2 5-7',
  plans: 'M4 5h16v15H4z M8 3v4 M16 3v4 M4 9h16 M8 13h3 M8 16h6',
  profile: 'M20 21a8 8 0 0 0-16 0 M12 13a5 5 0 1 0 0-10 5 5 0 0 0 0 10z',
}

function MenuIcon({ screen }: { screen: ScreenId }) {
  return (
    <svg
      aria-hidden="true"
      className="menu-icon"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth="1.7"
    >
      <path d={iconPaths[screen]} />
    </svg>
  )
}

function SidebarToggle({
  isOpen,
  onToggle,
  inSidebar = false,
}: {
  isOpen: boolean
  onToggle: () => void
  inSidebar?: boolean
}) {
  return (
    <button
      className={`sidebar-toggle${inSidebar ? ' sidebar-toggle-in-sidebar' : ''}`}
      type="button"
      onClick={onToggle}
      aria-label={isOpen ? '사이드바 숨기기' : '사이드바 표시하기'}
      aria-expanded={isOpen}
      aria-controls="primary-sidebar"
      title={isOpen ? '사이드바 숨기기' : '사이드바 표시하기'}
    >
      {isOpen ? (
        <svg
          aria-hidden="true"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth="1.8"
        >
          <rect x="3.5" y="4.5" width="17" height="15" rx="2" />
          <path d="M9 4.5v15m7-10.5-3 3 3 3" />
        </svg>
      ) : (
        <svg
          aria-hidden="true"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth="1.8"
        >
          <rect x="3.5" y="4.5" width="17" height="15" rx="2" />
          <path d="M9 4.5v15m4-10.5 3 3-3 3" />
        </svg>
      )}
    </button>
  )
}

function AppShell({
  activeScreen,
  onNavigate,
  currentPlan,
  currentProfile,
  onPlanChange,
  onLogout,
  isSidebarOpen,
  onToggleSidebar,
  onSidebarOpenChange,
  currentScreen,
  storageNotice,
  children,
}: AppShellProps) {
  useEffect(() => {
    if (!isSidebarOpen) {
      return
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        onSidebarOpenChange(false)
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [isSidebarOpen, onSidebarOpenChange])

  function handleNavigate(screen: ScreenId) {
    onNavigate(screen)
    if (window.matchMedia('(max-width: 760px)').matches) {
      onSidebarOpenChange(false)
    }
  }

  return (
    <div className={`app-shell${isSidebarOpen ? '' : ' is-sidebar-collapsed'}`}>
      <aside
        id="primary-sidebar"
        className={`sidebar${isSidebarOpen ? ' is-open' : ''}`}
        aria-hidden={!isSidebarOpen}
        inert={!isSidebarOpen}
      >
        <div className="sidebar-header">
          <button
            className="brand"
            type="button"
            onClick={() => handleNavigate('home')}
            aria-label="CreditGuard 홈으로 이동"
          >
            <span className="brand-mark" aria-hidden="true">
              <svg viewBox="0 0 32 32" fill="none">
                <path
                  d="M16 3.5 26 7v7.4c0 6.5-4.1 11-10 14.1C10.1 25.4 6 20.9 6 14.4V7l10-3.5Z"
                  stroke="currentColor"
                  strokeWidth="2"
                />
                <path
                  d="m11.5 15.6 3 3 6-6.2"
                  stroke="currentColor"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth="2"
                />
              </svg>
            </span>
            <span className="brand-copy">
              <strong>CreditGuard</strong>
              <small>AI 제작 비용 관리</small>
            </span>
          </button>
          {isSidebarOpen && (
            <SidebarToggle
              isOpen={isSidebarOpen}
              onToggle={onToggleSidebar}
              inSidebar
            />
          )}
        </div>

        <nav className="side-nav" aria-label="주 메뉴">
          {screenGroups.map((group) => (
            <div className="nav-group" key={group.label}>
              <div className="nav-section-label">{group.label}</div>
              {group.screenIds.map((screenId) => {
                const screen = screens.find((item) => item.id === screenId)
                if (!screen) {
                  return null
                }
                return (
                  <button
                    className={`nav-item${activeScreen === screen.id ? ' is-active' : ''}`}
                    key={screen.id}
                    type="button"
                    onClick={() => handleNavigate(screen.id)}
                    aria-current={activeScreen === screen.id ? 'page' : undefined}
                  >
                    <MenuIcon screen={screen.id} />
                    <span>{screen.label}</span>
                    {screen.id === 'prompt-check' && (
                      <span className="nav-new">핵심</span>
                    )}
                  </button>
                )
              })}
            </div>
          ))}
        </nav>

        <div className="sidebar-bottom">
          <div className="plan-status">
            <div className="plan-status-top">
              <span className="plan-dot" />
              <span>현재 요금제</span>
            </div>
            <strong>
              {currentPlan === 'Pro' ? 'Pro ' : 'Free '}
              <span>{currentPlan === 'Pro' ? '체험 모드' : '모드'}</span>
            </strong>
            <button
              type="button"
              className="trial-button"
              onClick={() => handleNavigate('plans')}
              title="요금제 화면에서 Free 및 Pro 체험 모드를 전환합니다."
            >
              {currentPlan === 'Pro' ? '요금제 모드 변경' : 'Pro 체험하기'}
              <span aria-hidden="true">→</span>
            </button>
          </div>
          <p className="sidebar-footnote">생성하기 전에 점검하고,<br />실패할 때마다 더 똑똑하게.</p>
          <div className="sidebar-user-panel">
            <button
              className="sidebar-user-link"
              type="button"
              onClick={() => handleNavigate('profile')}
              aria-label={`${currentProfile.nickname} 마이페이지로 이동`}
            >
              <span className="sidebar-user-avatar" aria-hidden="true">
                {currentProfile.nickname.slice(0, 1)}
              </span>
              <span className="sidebar-user-copy">
                <strong>{currentProfile.nickname}</strong>
                <small>
                  {currentProfile.kind === 'demo' ? '데모 프로필' : '체험 프로필'}
                  {' · '}
                  {currentPlan === 'Pro' ? 'Pro 체험' : 'Free'}
                </small>
              </span>
            </button>
            <button
              className="sidebar-logout-button"
              type="button"
              onClick={onLogout}
              aria-label="로그아웃"
              title="현재 프로필 선택을 해제합니다."
            >
              <svg
                aria-hidden="true"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth="1.8"
              >
                <path d="M10 17l5-5-5-5M15 12H3" />
                <path d="M12 3h6a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-6" />
              </svg>
            </button>
          </div>
        </div>
      </aside>

      {isSidebarOpen && (
        <button
          className="sidebar-backdrop"
          type="button"
          aria-label="사이드바 바깥 영역을 눌러 닫기"
          onClick={() => onSidebarOpenChange(false)}
        />
      )}

      <div className="app-main">
        <header className="topbar">
          <div className="topbar-leading">
            {!isSidebarOpen && (
              <SidebarToggle
                isOpen={isSidebarOpen}
                onToggle={onToggleSidebar}
              />
            )}
            <div className="breadcrumb">
              <span>CreditGuard</span>
              <span className="breadcrumb-divider">/</span>
              <strong>{currentScreen.label}</strong>
            </div>
          </div>
          <div className="topbar-trailing">
            {/* 발표·시연 중 어느 화면에서든 Free와 Pro 체험 모드를 바로 바꿀 수 있는 버튼 */}
            <div className="plan-switch" role="group" aria-label="요금제 모드 전환">
              {(['Free', 'Pro'] as const).map((plan) => (
                <button
                  key={plan}
                  type="button"
                  className={`plan-switch-option${currentPlan === plan ? ' is-active' : ''}`}
                  aria-pressed={currentPlan === plan}
                  onClick={() => onPlanChange(plan)}
                >
                  {plan}
                </button>
              ))}
            </div>
            <div className="topbar-status">
              <span className="status-indicator" />
              <span>{currentProfile.nickname}님의 워크스페이스</span>
            </div>
          </div>
        </header>
        {storageNotice && (
          <div className="storage-notice" role="status">
            <span aria-hidden="true">!</span>
            {storageNotice}
          </div>
        )}
        <main className="page-content">{children}</main>
        <footer className="app-footer">
          <span>CreditGuard</span>
          <span>AI 영상 제작 비용 관리</span>
        </footer>
      </div>
    </div>
  )
}

export default AppShell
