import { useCallback, useEffect, useState } from 'react'
import AppShell from './components/AppShell'
import CalculatorPage from './components/CalculatorPage'
import CostOptimizationPage from './components/CostOptimizationPage'
import DashboardPage from './components/DashboardPage'
import FailureLogPage from './components/FailureLogPage'
import FeaturePage from './components/FeaturePage'
import HomePage from './components/HomePage'
import ModelComparisonPage from './components/ModelComparisonPage'
import PlansPage from './components/PlansPage'
import ProfilePage from './components/ProfilePage'
import PromptCheckPage from './components/PromptCheckPage'
import ProjectManagementPage from './components/ProjectManagementPage'
import TrialLoginPage from './components/TrialLoginPage'
import { screens, type ScreenId } from './components/screens'
import { createSampleData } from './data/dataStore'
import {
  createTrialProfile,
  defaultLocalUserPreferences,
  loadProfileSession,
  logoutCurrentProfile,
  saveProfileWorkspace,
  selectTrialProfile,
  startDemoProfile,
  updateTrialProfileNickname,
} from './data/profileStore'
import type {
  CreditGuardData,
  CreditGuardDataUpdater,
  CreditPackage,
  ExchangeRate,
  LocalUserPreferences,
} from './types'
import './App.css'

const SIDEBAR_STORAGE_KEY = 'creditguard:sidebar-open:v1'
const MOBILE_LAYOUT_QUERY = '(max-width: 760px)'

type SidebarPreference = {
  isOpen: boolean
  notice: string | null
}

function getDefaultSidebarOpen(): boolean {
  return !window.matchMedia(MOBILE_LAYOUT_QUERY).matches
}

function loadSidebarPreference(): SidebarPreference {
  const defaultOpen = getDefaultSidebarOpen()
  try {
    const storedPreference = localStorage.getItem(SIDEBAR_STORAGE_KEY)
    if (storedPreference === 'true' || storedPreference === 'false') {
      return { isOpen: storedPreference === 'true', notice: null }
    }
    return { isOpen: defaultOpen, notice: null }
  } catch {
    return {
      isOpen: defaultOpen,
      notice: '사이드바 표시 설정을 브라우저에서 읽지 못했습니다.',
    }
  }
}

// 시연용 주소(?demo)로 들어오면 로그인된 프로필이 없을 때 데모 계정으로 바로 시작합니다.
function loadInitialProfileSession(): ReturnType<typeof loadProfileSession> {
  const session = loadProfileSession()
  const params = new URLSearchParams(window.location.search)
  if (!params.has('demo')) {
    return session
  }
  params.delete('demo')
  const query = params.toString()
  window.history.replaceState(
    null,
    '',
    `${window.location.pathname}${query ? `?${query}` : ''}${window.location.hash}`,
  )
  if (session.activeProfile || session.isBlocked) {
    return session
  }
  try {
    return startDemoProfile()
  } catch {
    return session
  }
}

function App() {
  const [activeScreen, setActiveScreen] = useState<ScreenId>('home')
  const [initialProfileSession] = useState(loadInitialProfileSession)
  const [sidebarPreference] = useState(loadSidebarPreference)
  const [isSidebarOpen, setIsSidebarOpen] = useState(
    sidebarPreference.isOpen,
  )
  const [sidebarStorageNotice, setSidebarStorageNotice] = useState(
    sidebarPreference.notice,
  )
  const [profiles, setProfiles] = useState(initialProfileSession.profiles)
  const [activeProfile, setActiveProfile] = useState(
    initialProfileSession.activeProfile,
  )
  const [profileNotice, setProfileNotice] = useState(
    initialProfileSession.notice,
  )
  const [profileLoadBlocked, setProfileLoadBlocked] = useState(
    initialProfileSession.isBlocked,
  )
  const [data, setData] = useState<CreditGuardData>(
    initialProfileSession.data ?? createSampleData(),
  )
  const [storageNotice, setStorageNotice] = useState<string | null>(null)
  const [localPreferences, setLocalPreferences] = useState(
    initialProfileSession.preferences,
  )
  const currentScreen = screens.find((screen) => screen.id === activeScreen)

  const applyProfileSession = useCallback((session: ReturnType<typeof loadProfileSession>) => {
    setProfiles(session.profiles)
    setProfileNotice(session.notice)
    setProfileLoadBlocked(session.isBlocked)
    if (session.activeProfile && session.data) {
      setActiveProfile(session.activeProfile)
      setData(session.data)
      setLocalPreferences(session.preferences)
      setActiveScreen('home')
      setStorageNotice(null)
    } else {
      setActiveProfile(null)
    }
  }, [])

  const handleProfileAction = useCallback(
    (action: () => ReturnType<typeof loadProfileSession>) => {
      try {
        applyProfileSession(action())
      } catch (error) {
        setProfileNotice(
          error instanceof Error
            ? error.message
            : '체험 프로필을 처리하지 못했습니다. 저장된 데이터는 변경하지 않았습니다.',
        )
        setProfileLoadBlocked(false)
      }
    },
    [applyProfileSession],
  )

  const handleCreateProfile = useCallback(
    (nickname: string) =>
      handleProfileAction(() => createTrialProfile(nickname)),
    [handleProfileAction],
  )

  const handleSelectProfile = useCallback(
    (profileId: string) =>
      handleProfileAction(() => selectTrialProfile(profileId)),
    [handleProfileAction],
  )

  const handleStartDemo = useCallback(
    () => handleProfileAction(startDemoProfile),
    [handleProfileAction],
  )

  const handleRetryProfileLoad = useCallback(
    () => applyProfileSession(loadProfileSession()),
    [applyProfileSession],
  )

  const handleLogout = useCallback(() => {
    try {
      if (activeProfile) {
        saveProfileWorkspace(
          activeProfile.id,
          data,
          localPreferences,
        )
      }
      logoutCurrentProfile()
      setActiveProfile(null)
      setActiveScreen('home')
      setData(createSampleData())
      setLocalPreferences(defaultLocalUserPreferences)
      setProfileNotice(null)
      setStorageNotice(null)
    } catch {
      setStorageNotice(
        '프로필 데이터를 저장하거나 로그아웃하지 못했습니다. 데이터 보존을 위해 현재 프로필을 유지합니다.',
      )
    }
  }, [activeProfile, data, localPreferences])

  const handleExchangeRateLoaded = useCallback((exchangeRate: ExchangeRate) => {
    setData((currentData) => ({ ...currentData, exchangeRate }))
  }, [])

  const handleDataChange = useCallback(
    (update: CreditGuardDataUpdater) => setData(update),
    [],
  )

  const handlePlanChange = useCallback((plan: CreditGuardData['userSettings']['plan']) => {
    setData((currentData) => ({
      ...currentData,
      userSettings: {
        ...currentData.userSettings,
        plan,
      },
    }))
  }, [])

  const handleLocalPreferencesChange = useCallback(
    (preferences: LocalUserPreferences) => setLocalPreferences(preferences),
    [],
  )

  const handleProfileNicknameChange = useCallback(
    (nickname: string) => {
      if (!activeProfile) {
        return
      }
      try {
        const updatedProfiles = updateTrialProfileNickname(
          activeProfile.id,
          nickname,
        )
        setProfiles(updatedProfiles)
        const updatedProfile = updatedProfiles.find(
          (profile) => profile.id === activeProfile.id,
        )
        if (updatedProfile) {
          setActiveProfile(updatedProfile)
        }
        setStorageNotice(null)
      } catch (error) {
        setStorageNotice(
          error instanceof Error
            ? error.message
            : '닉네임을 저장하지 못했습니다.',
        )
      }
    },
    [activeProfile],
  )

  const handleSidebarOpenChange = useCallback((isOpen: boolean) => {
    setIsSidebarOpen(isOpen)
    try {
      localStorage.setItem(SIDEBAR_STORAGE_KEY, String(isOpen))
      setSidebarStorageNotice(null)
    } catch {
      setSidebarStorageNotice(
        '사이드바 표시 설정을 저장하지 못했습니다. 브라우저 저장소를 확인하세요.',
      )
    }
  }, [])

  const handleSidebarToggle = useCallback(() => {
    handleSidebarOpenChange(!isSidebarOpen)
  }, [handleSidebarOpenChange, isSidebarOpen])

  useEffect(() => {
    const mobileLayout = window.matchMedia(MOBILE_LAYOUT_QUERY)
    function handleLayoutChange(event: MediaQueryListEvent) {
      if (event.matches) {
        handleSidebarOpenChange(false)
      }
    }

    mobileLayout.addEventListener('change', handleLayoutChange)
    return () =>
      mobileLayout.removeEventListener('change', handleLayoutChange)
  }, [handleSidebarOpenChange])

  useEffect(() => {
    document.documentElement.dataset.fontSize = localPreferences.fontSize
    return () => {
      delete document.documentElement.dataset.fontSize
    }
  }, [localPreferences.fontSize])

  const handleSaveCreditPackage = (creditPackage: CreditPackage): boolean => {
    const updatedData = {
      ...data,
      creditPackages: [...data.creditPackages, creditPackage],
    }

    if (!activeProfile) {
      return false
    }

    try {
      saveProfileWorkspace(
        activeProfile.id,
        updatedData,
        localPreferences,
      )
    } catch {
      setStorageNotice(
        '브라우저 저장소에 저장하지 못했습니다. 저장 공간과 브라우저 설정을 확인하세요.',
      )
      setData(updatedData)
      return false
    }

    setData(updatedData)
    setStorageNotice(null)
    return true
  }

  useEffect(() => {
    if (!activeProfile) {
      return
    }

    try {
      saveProfileWorkspace(activeProfile.id, data, localPreferences)
      setStorageNotice(null)
    } catch {
      setStorageNotice(
        '브라우저 저장소에 저장하지 못했습니다. 저장 공간과 브라우저 설정을 확인하세요.',
      )
    }
  }, [activeProfile, data, localPreferences])

  if (!activeProfile) {
    return (
      <TrialLoginPage
        profiles={profiles}
        notice={profileNotice}
        isBlocked={profileLoadBlocked}
        onCreateProfile={handleCreateProfile}
        onSelectProfile={handleSelectProfile}
        onStartDemo={handleStartDemo}
        onRetry={handleRetryProfileLoad}
      />
    )
  }

  if (!currentScreen) {
    return null
  }

  return (
    <AppShell
      activeScreen={activeScreen}
      onNavigate={setActiveScreen}
      currentPlan={data.userSettings.plan}
      currentProfile={activeProfile}
      onPlanChange={handlePlanChange}
      onLogout={handleLogout}
      isSidebarOpen={isSidebarOpen}
      onToggleSidebar={handleSidebarToggle}
      onSidebarOpenChange={handleSidebarOpenChange}
      currentScreen={currentScreen}
      storageNotice={storageNotice ?? profileNotice ?? sidebarStorageNotice}
    >
      {activeScreen === 'home' ? (
        <HomePage data={data} onNavigate={setActiveScreen} />
      ) : activeScreen === 'dashboard' ? (
        <DashboardPage data={data} onNavigate={setActiveScreen} />
      ) : activeScreen === 'projects' ? (
        <ProjectManagementPage
          data={data}
          currentPlan={data.userSettings.plan}
          onDataChange={handleDataChange}
          onNavigate={setActiveScreen}
        />
      ) : activeScreen === 'models' ? (
        <ModelComparisonPage
          data={data}
          currentPlan={data.userSettings.plan}
          onDataChange={handleDataChange}
          onNavigate={setActiveScreen}
        />
      ) : activeScreen === 'calculator' ? (
        <CalculatorPage
          data={data}
          onExchangeRateLoaded={handleExchangeRateLoaded}
          onSaveCreditPackage={handleSaveCreditPackage}
        />
      ) : activeScreen === 'prompt-check' ? (
        <PromptCheckPage
          data={data}
          currentPlan={data.userSettings.plan}
          onDataChange={handleDataChange}
          onNavigate={setActiveScreen}
        />
      ) : activeScreen === 'failure-log' ? (
        <FailureLogPage
          data={data}
          currentPlan={data.userSettings.plan}
          onDataChange={handleDataChange}
          onNavigate={setActiveScreen}
        />
      ) : activeScreen === 'optimization' ? (
        <CostOptimizationPage
          data={data}
          currentPlan={data.userSettings.plan}
          onNavigate={setActiveScreen}
        />
      ) : activeScreen === 'plans' ? (
        <PlansPage
          currentPlan={data.userSettings.plan}
          onPlanChange={handlePlanChange}
          onNavigate={setActiveScreen}
        />
      ) : activeScreen === 'profile' ? (
        <ProfilePage
          profile={activeProfile}
          preferences={localPreferences}
          currentPlan={data.userSettings.plan}
          platforms={data.models.map((model) => model.platformName)}
          onPreferencesChange={handleLocalPreferencesChange}
          onNicknameChange={handleProfileNicknameChange}
          onLogout={handleLogout}
          onNavigate={setActiveScreen}
        />
      ) : (
        <FeaturePage data={data} screen={currentScreen} />
      )}
    </AppShell>
  )
}

export default App
