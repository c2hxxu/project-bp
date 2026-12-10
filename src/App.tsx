import { useCallback, useEffect, useState } from 'react'
import AppShell from './components/AppShell'
import CalculatorPage from './components/CalculatorPage'
import CostOptimizationPage from './components/CostOptimizationPage'
import DashboardPage from './components/DashboardPage'
import FailureLogPage from './components/FailureLogPage'
import FeaturePage from './components/FeaturePage'
import ModelComparisonPage from './components/ModelComparisonPage'
import PlansPage from './components/PlansPage'
import PromptCheckPage from './components/PromptCheckPage'
import ProjectManagementPage from './components/ProjectManagementPage'
import { screens, type ScreenId } from './components/screens'
import { loadAppData, STORAGE_KEY } from './data/dataStore'
import type {
  CreditGuardData,
  CreditGuardDataUpdater,
  CreditPackage,
  ExchangeRate,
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

function App() {
  const [activeScreen, setActiveScreen] = useState<ScreenId>('dashboard')
  const [initialLoad] = useState(() => loadAppData())
  const [sidebarPreference] = useState(loadSidebarPreference)
  const [isSidebarOpen, setIsSidebarOpen] = useState(
    sidebarPreference.isOpen,
  )
  const [sidebarStorageNotice, setSidebarStorageNotice] = useState(
    sidebarPreference.notice,
  )
  const [data, setData] = useState<CreditGuardData>(initialLoad.data)
  const [storageNotice, setStorageNotice] = useState<string | null>(
    initialLoad.notice,
  )
  const currentScreen = screens.find((screen) => screen.id === activeScreen)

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

  const handleSaveCreditPackage = (creditPackage: CreditPackage): boolean => {
    const updatedData = {
      ...data,
      creditPackages: [...data.creditPackages, creditPackage],
    }

    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(updatedData))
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
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(data))
      if (initialLoad.notice === null) {
        setStorageNotice(null)
      }
    } catch {
      setStorageNotice(
        '브라우저 저장소에 저장하지 못했습니다. 저장 공간과 브라우저 설정을 확인하세요.',
      )
    }
  }, [data, initialLoad.notice])

  if (!currentScreen) {
    return null
  }

  return (
    <AppShell
      activeScreen={activeScreen}
      onNavigate={setActiveScreen}
      currentPlan={data.userSettings.plan}
      onPlanChange={handlePlanChange}
      isSidebarOpen={isSidebarOpen}
      onToggleSidebar={handleSidebarToggle}
      onSidebarOpenChange={handleSidebarOpenChange}
      currentScreen={currentScreen}
      storageNotice={storageNotice ?? sidebarStorageNotice}
    >
      {activeScreen === 'dashboard' ? (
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
      ) : (
        <FeaturePage data={data} screen={currentScreen} />
      )}
    </AppShell>
  )
}

export default App
