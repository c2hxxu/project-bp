import { useState } from 'react'
import type {
  FontSizePreference,
  LocalUserPreferences,
  PlanTier,
  TrialProfile,
} from '../types'
import type { ScreenId } from './screens'

type ProfilePageProps = {
  profile: TrialProfile
  preferences: LocalUserPreferences
  currentPlan: PlanTier
  platforms: string[]
  onPreferencesChange: (preferences: LocalUserPreferences) => void
  onNicknameChange: (nickname: string) => void
  onLogout: () => void
  onNavigate: (screen: ScreenId) => void
}

const fontSizeOptions: {
  value: FontSizePreference
  label: string
  description: string
}[] = [
  { value: 'default', label: '기본', description: '기본 크기' },
  { value: 'large', label: '크게', description: '한 단계 크게' },
  { value: 'largest', label: '매우 크게', description: '가장 큰 크기' },
]

function ProfilePage({
  profile,
  preferences,
  currentPlan,
  platforms,
  onPreferencesChange,
  onNicknameChange,
  onLogout,
  onNavigate,
}: ProfilePageProps) {
  const [nickname, setNickname] = useState(profile.nickname)
  const [nicknameNotice, setNicknameNotice] = useState<string | null>(null)
  const availablePlatforms = [...new Set(platforms)]
  if (
    preferences.preferredPlatform &&
    !availablePlatforms.includes(preferences.preferredPlatform)
  ) {
    availablePlatforms.push(preferences.preferredPlatform)
  }

  function updatePreference<K extends keyof LocalUserPreferences>(
    key: K,
    value: LocalUserPreferences[K],
  ) {
    onPreferencesChange({ ...preferences, [key]: value })
  }

  return (
    <div className="profile-page">
      <div className="page-heading-block">
        <div className="eyebrow">
          <span className="eyebrow-line" /> LOCAL USER PREFERENCES
        </div>
        <h1>마이페이지</h1>
        <p className="page-lead">
          이 브라우저에서 사용할 이름과 제작 환경을 설정하세요.
        </p>
      </div>

      <div className="profile-grid">
        <section className="panel profile-settings-panel">
          <div className="panel-heading">
            <div>
              <h2>사용자 환경 설정</h2>
              <p>변경한 설정은 현재 브라우저에 저장됩니다.</p>
            </div>
          </div>
          <div className="profile-fields">
            <div className="profile-field">
              <label htmlFor="profile-nickname">사용자 닉네임</label>
              <input
                id="profile-nickname"
                type="text"
                maxLength={40}
                value={nickname}
                onChange={(event) => {
                  setNickname(event.target.value)
                  setNicknameNotice(null)
                }}
                onBlur={() => {
                  const cleanNickname = nickname.trim()
                  if (!cleanNickname) {
                    setNickname(profile.nickname)
                    setNicknameNotice('닉네임은 비워 둘 수 없습니다.')
                    return
                  }
                  onNicknameChange(cleanNickname)
                }}
                placeholder="닉네임을 입력하세요"
              />
              {nicknameNotice && (
                <span className="profile-field-error" role="alert">
                  {nicknameNotice}
                </span>
              )}
            </div>
            <div className="profile-field">
              <label htmlFor="profile-monthly-budget">월간 제작 목표 예산</label>
              <div className="profile-input-unit">
                <input
                  id="profile-monthly-budget"
                  type="number"
                  min="0"
                  step="1000"
                  inputMode="numeric"
                  value={preferences.monthlyBudgetKrw ?? ''}
                  onChange={(event) => {
                    const rawValue = event.target.value
                    if (rawValue === '') {
                      updatePreference('monthlyBudgetKrw', null)
                      return
                    }
                    const budget = Number(rawValue)
                    if (Number.isFinite(budget) && budget >= 0) {
                      updatePreference('monthlyBudgetKrw', budget)
                    }
                  }}
                  placeholder="목표 예산을 입력하세요"
                />
                <span>원</span>
              </div>
            </div>
            <div className="profile-field">
              <label htmlFor="profile-platform">주로 사용하는 AI 플랫폼</label>
              <select
                id="profile-platform"
                value={preferences.preferredPlatform}
                onChange={(event) =>
                  updatePreference('preferredPlatform', event.target.value)
                }
              >
                <option value="">선택 안 함</option>
                {availablePlatforms.map((platform) => (
                  <option value={platform} key={platform}>
                    {platform}
                  </option>
                ))}
              </select>
            </div>
            <fieldset className="profile-font-size">
              <legend>글자 크기</legend>
              <div className="profile-font-options">
                {fontSizeOptions.map((option) => (
                  <label
                    className={`profile-font-option${preferences.fontSize === option.value ? ' is-selected' : ''}`}
                    key={option.value}
                  >
                    <input
                      type="radio"
                      name="profile-font-size"
                      value={option.value}
                      checked={preferences.fontSize === option.value}
                      onChange={() => updatePreference('fontSize', option.value)}
                    />
                    <span>
                      <strong>{option.label}</strong>
                      <small>{option.description}</small>
                    </span>
                  </label>
                ))}
              </div>
            </fieldset>
          </div>
        </section>

        <aside className="profile-side-panels">
          <section className="panel profile-plan-panel">
            <span className="profile-panel-kicker">현재 이용 상태</span>
            <h2>{currentPlan === 'Pro' ? 'Pro 체험 모드' : 'Free 모드'}</h2>
            <p>
              {currentPlan === 'Pro'
                ? '결제 없이 Pro 기능을 체험하고 있습니다.'
                : '기본 기능을 이용하고 있습니다.'}
            </p>
            <button
              className="button button-secondary"
              type="button"
              onClick={() => onNavigate('plans')}
            >
              요금제 확인하기 <span aria-hidden="true">→</span>
            </button>
            <button
              className="button button-secondary profile-logout-button"
              type="button"
              onClick={onLogout}
            >
              로그아웃
            </button>
            <small>실제 로그인, 결제 및 구독은 제공하지 않습니다.</small>
          </section>
          <section className="panel profile-storage-panel">
            <span className="profile-panel-kicker">데이터 안내</span>
            <h2>로컬 사용자 환경 설정</h2>
            <p>
              닉네임, 목표 예산, 선호 플랫폼, 글자 크기는 브라우저의
              localStorage에 저장됩니다. 현재 프로필: {profile.kind === 'demo' ? '데모 계정' : '체험 프로필'}.
            </p>
            <p>
              브라우저 데이터 삭제, 다른 브라우저·기기 사용 시 설정이
              자동으로 이전되지 않습니다.
            </p>
          </section>
        </aside>
      </div>
    </div>
  )
}

export default ProfilePage
