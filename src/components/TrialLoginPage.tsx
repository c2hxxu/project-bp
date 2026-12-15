import { useState } from 'react'
import type { FormEvent } from 'react'
import type { TrialProfile } from '../types'

type TrialLoginPageProps = {
  profiles: TrialProfile[]
  notice: string | null
  isBlocked: boolean
  onCreateProfile: (nickname: string) => void
  onSelectProfile: (profileId: string) => void
  onStartDemo: () => void
  onRetry: () => void
}

const serviceFeatures = [
  '생성 전 프롬프트 점검',
  '프로젝트별 제작 비용 관리',
  '개인 실패 경험을 활용한 재발 예방',
]

function formatLastLogin(value: string): string {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) {
    return '접속 기록 확인 필요'
  }
  return new Intl.DateTimeFormat('ko-KR', {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date)
}

function TrialLoginPage({
  profiles,
  notice,
  isBlocked,
  onCreateProfile,
  onSelectProfile,
  onStartDemo,
  onRetry,
}: TrialLoginPageProps) {
  const [nickname, setNickname] = useState('')
  const [nicknameNotice, setNicknameNotice] = useState<string | null>(null)

  function handleCreateProfile(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const cleanNickname = nickname.trim()
    if (!cleanNickname) {
      setNicknameNotice('닉네임을 입력한 뒤 체험 프로필을 만들어 주세요.')
      return
    }

    setNicknameNotice(null)
    onCreateProfile(cleanNickname)
  }

  return (
    <main className="trial-login-page">
      <section className="trial-login-intro" aria-labelledby="trial-intro-title">
        <div className="trial-login-brand" aria-label="CreditGuard">
          <span className="trial-login-brand-mark" aria-hidden="true">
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
          <strong>CreditGuard</strong>
        </div>
        <div className="trial-login-intro-copy">
          <span className="trial-login-kicker">AI VIDEO PRODUCTION GUARD</span>
          <h1 id="trial-intro-title">AI 영상 제작,<br />비용은 더 스마트하게.</h1>
          <p>불필요한 크레딧 낭비를 줄이고 창작에 집중하세요.</p>
        </div>
        <ul className="trial-login-feature-list">
          {serviceFeatures.map((feature, index) => (
            <li key={feature}>
              <span aria-hidden="true">{String(index + 1).padStart(2, '0')}</span>
              {feature}
            </li>
          ))}
        </ul>
        <p className="trial-login-tagline">
          생성하기 전에 점검하고,<br />실패할 때마다 더 똑똑하게.
        </p>
      </section>

      <section className="trial-login-form-panel" aria-labelledby="trial-welcome-title">
        <div className="trial-login-form-content">
          <span className="trial-login-form-kicker">LOCAL TRIAL PROFILE</span>
          <h2 id="trial-welcome-title">환영합니다!</h2>
          <p className="trial-login-subtitle">
            나만의 AI 제작 워크스페이스를 시작하세요.
          </p>
          <p className="trial-login-disclaimer">
            이메일이나 비밀번호 없이 이 브라우저에서 사용하는 체험 프로필입니다.
          </p>

          {notice && (
            <div className="trial-login-notice" role="alert">
              <span>{notice}</span>
              {isBlocked && (
                <button type="button" onClick={onRetry}>
                  다시 확인
                </button>
              )}
            </div>
          )}

          <form className="trial-profile-form" onSubmit={handleCreateProfile}>
            <label htmlFor="trial-profile-nickname">닉네임</label>
            <input
              id="trial-profile-nickname"
              type="text"
              value={nickname}
              maxLength={40}
              autoComplete="nickname"
              placeholder="발표자 또는 사용자 이름"
              disabled={isBlocked}
              onChange={(event) => {
                setNickname(event.target.value)
                setNicknameNotice(null)
              }}
            />
            {nicknameNotice && (
              <p className="trial-profile-validation" role="alert">
                {nicknameNotice}
              </p>
            )}
            <button
              className="button button-primary trial-create-button"
              type="submit"
              disabled={isBlocked}
            >
              새 체험 프로필 만들기
            </button>
          </form>

          {profiles.length > 0 && (
            <section className="trial-existing-profiles" aria-labelledby="existing-profiles-title">
              <div className="trial-login-divider">
                <span />
                <span id="existing-profiles-title">기존 체험 프로필</span>
                <span />
              </div>
              <div className="trial-existing-profile-list">
                {profiles.map((profile) => (
                  <button
                    className="trial-existing-profile"
                    key={profile.id}
                    type="button"
                    disabled={isBlocked}
                    onClick={() => onSelectProfile(profile.id)}
                  >
                    <span className="trial-profile-avatar" aria-hidden="true">
                      {profile.nickname.slice(0, 1)}
                    </span>
                    <span className="trial-profile-copy">
                      <strong>{profile.nickname}</strong>
                      <small>
                        {profile.kind === 'demo' ? '데모 계정' : '체험 프로필'}
                        {' · '}
                        {formatLastLogin(profile.lastLoginAt)}
                      </small>
                    </span>
                    <span className="trial-profile-arrow" aria-hidden="true">→</span>
                  </button>
                ))}
              </div>
            </section>
          )}

          <button
            className="button button-secondary trial-demo-button"
            type="button"
            disabled={isBlocked}
            onClick={onStartDemo}
          >
            데모 계정으로 바로 시작하기
          </button>
          <p className="trial-demo-caption">
            샘플 프로젝트와 실패 기록을 사용하며, 반복 실행 시 같은 데모 프로필을 이용합니다.
          </p>
          <div className="trial-local-storage-note">
            <span aria-hidden="true">i</span>
            <p>
              프로필과 제작 데이터는 이 브라우저의 localStorage에 저장됩니다.
              브라우저 데이터 삭제나 다른 기기에서는 자동으로 동기화되지 않습니다.
            </p>
          </div>
        </div>
      </section>
    </main>
  )
}

export default TrialLoginPage
