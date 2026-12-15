import { useState } from 'react'
import {
  calculateDashboardMetrics,
  calculateDashboardPeriodAnalysis,
  type DashboardPeriod,
} from '../data/dashboardMetrics'
import type { CreditGuardData } from '../types'
import type { ScreenId } from './screens'

type DashboardPageProps = {
  data: CreditGuardData
  onNavigate: (screen: ScreenId) => void
}

type BudgetStatus = 'normal' | 'caution' | 'exceeded' | 'unset'

type RiskItem = {
  key: string
  tone: 'danger' | 'caution' | 'repeat'
  tag: string
  title: string
  detail: string
  action: string
  screen: ScreenId
}

const PERIOD_OPTIONS: { id: DashboardPeriod; label: string }[] = [
  { id: 'all', label: '전체 기간' },
  { id: '30', label: '최근 30일' },
  { id: '7', label: '최근 7일' },
]

const STATUS_LABELS: Record<BudgetStatus, string> = {
  normal: '정상',
  caution: '주의',
  exceeded: '초과',
  unset: '예산 미설정',
}

// 차트에는 최근 날짜부터 최대 14일만 표시합니다.
const MAX_CHART_DAYS = 14

// 기록이 2일 미만일 때 보여 주는 예시 그래프 값입니다. 실제 기록이 아니며 화면에 '예시'로 표시합니다.
const EXAMPLE_DAILY_COSTS: { successKrw: number; failedKrw: number }[] = [
  { successKrw: 28000, failedKrw: 6500 },
  { successKrw: 41200, failedKrw: 12300 },
  { successKrw: 35600, failedKrw: 18900 },
  { successKrw: 22400, failedKrw: 4000 },
  { successKrw: 48900, failedKrw: 21500 },
  { successKrw: 39800, failedKrw: 15200 },
  { successKrw: 39300, failedKrw: 8300 },
]

function createExampleDailyCosts(today: Date = new Date()) {
  return EXAMPLE_DAILY_COSTS.map((item, index) => {
    const date = new Date(today)
    date.setDate(date.getDate() - (EXAMPLE_DAILY_COSTS.length - 1 - index))
    const month = String(date.getMonth() + 1).padStart(2, '0')
    const day = String(date.getDate()).padStart(2, '0')
    return { ...item, date: `${date.getFullYear()}-${month}-${day}` }
  })
}

function formatKrw(amount: number): string {
  return new Intl.NumberFormat('ko-KR', {
    style: 'currency',
    currency: 'KRW',
    maximumFractionDigits: 0,
  }).format(amount)
}

function formatShortKrw(amount: number): string {
  if (amount >= 10000) {
    return `${(amount / 10000).toFixed(amount >= 100000 ? 0 : 1)}만`
  }
  return amount.toLocaleString('ko-KR')
}

function formatPercent(value: number): string {
  return `${value.toFixed(1)}%`
}

function formatDate(value: string): string {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) {
    return '날짜 확인 필요'
  }
  return new Intl.DateTimeFormat('ko-KR', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  }).format(date)
}

function formatChartDate(dateKey: string): string {
  const [, month, day] = dateKey.split('-')
  return `${Number(month)}/${Number(day)}`
}

function getOriginLabel(
  origin: 'sample' | 'user' | undefined,
  defaultOrigin: 'sample' | 'user',
): string {
  return (origin ?? defaultOrigin) === 'sample' ? '예시' : '내 기록'
}

function getBudgetStatus(
  budgetKrw: number,
  usagePercent: number | null,
): BudgetStatus {
  if (budgetKrw <= 0 || usagePercent === null) {
    return 'unset'
  }
  if (usagePercent > 100) {
    return 'exceeded'
  }
  if (usagePercent >= 80) {
    return 'caution'
  }
  return 'normal'
}

function clampPercent(value: number): number {
  return Math.min(Math.max(value, 0), 100)
}

function DashboardPage({ data, onNavigate }: DashboardPageProps) {
  const [selectedProjectId, setSelectedProjectId] = useState<string | 'all'>(
    'all',
  )
  const [period, setPeriod] = useState<DashboardPeriod>('all')
  const metrics = calculateDashboardMetrics(data, selectedProjectId)
  const analysis = calculateDashboardPeriodAnalysis(data, metrics, period)
  const periodLabel =
    PERIOD_OPTIONS.find((option) => option.id === period)?.label ?? '전체 기간'

  const projectById = new Map(
    data.projects.map((project) => [project.id, project]),
  )
  const sceneById = new Map(data.scenes.map((scene) => [scene.id, scene]))
  const modelById = new Map(data.models.map((model) => [model.id, model]))

  const isMixedData = metrics.hasSampleData && metrics.hasUserData
  const isSampleOnly = metrics.hasSampleData && !metrics.hasUserData
  const dataNotice = !metrics.hasScopedData
    ? '선택한 범위에 프로젝트나 생성 기록이 없습니다. 프로젝트를 만들고 생성 결과를 기록하면 이곳에 집계됩니다.'
    : isSampleOnly
      ? '현재 범위는 화면 예시용 샘플 데이터입니다. 실제 사용자 생성 성과가 아닙니다.'
      : isMixedData
        ? '샘플 데이터와 내 기록이 함께 집계됩니다. 표의 예시 표기를 확인하세요.'
        : null

  // 핵심 지표 (선택한 프로젝트 범위의 누적 값)
  const budgetUsagePercent =
    metrics.totalBudgetKrw > 0
      ? (metrics.totalCostKrw / metrics.totalBudgetKrw) * 100
      : null
  const failureSharePercent =
    metrics.totalCostKrw > 0
      ? (metrics.failedCostKrw / metrics.totalCostKrw) * 100
      : null
  const failureCount = metrics.generationRecords.filter(
    (record) => record.outcome === 'failure',
  ).length

  const projectRows = metrics.projectBudgets.map((item) => ({
    ...item,
    status: getBudgetStatus(item.project.totalBudgetKrw, item.usagePercent),
  }))
  const overBudgetRows = projectRows.filter((row) => row.status === 'exceeded')
  const cautionRows = projectRows.filter((row) => row.status === 'caution')
  const repeatedFailureTypes = metrics.failureTypeCounts.filter(
    (item) => item.count >= 2,
  )

  const risks: RiskItem[] = [
    ...overBudgetRows.map((row) => ({
      key: `over-${row.project.id}`,
      tone: 'danger' as const,
      tag: '초과',
      title: `${row.project.name} · 예산 ${formatPercent(row.usagePercent ?? 0)} 사용`,
      detail: `${formatKrw(Math.abs(row.remainingKrw))} 초과했습니다. 남은 장면 예산을 조정하세요.`,
      action: '프로젝트 관리',
      screen: 'projects' as ScreenId,
    })),
    ...cautionRows.map((row) => ({
      key: `caution-${row.project.id}`,
      tone: 'caution' as const,
      tag: '주의',
      title: `${row.project.name} · 예산 ${formatPercent(row.usagePercent ?? 0)} 사용`,
      detail: `남은 예산 ${formatKrw(row.remainingKrw)} · 재생성 전에 비용을 확인하세요.`,
      action: '프로젝트 관리',
      screen: 'projects' as ScreenId,
    })),
    ...repeatedFailureTypes.map((item) => ({
      key: `repeat-${item.failureType}`,
      tone: 'repeat' as const,
      tag: '반복',
      title: `${item.failureType} ${item.count}회 기록`,
      detail: '같은 유형의 실패가 반복되었습니다. 기록된 개선 방법을 확인하세요.',
      action: '실패 기록',
      screen: 'failure-log' as ScreenId,
    })),
  ]
  const hasRepeatedFailure = repeatedFailureTypes.length > 0

  const kpis = [
    {
      key: 'budget',
      label: '총 제작 예산',
      icon: '₩',
      tone: 'blue',
      value: formatKrw(metrics.totalBudgetKrw),
      meter: metrics.totalBudgetKrw > 0 ? 100 : 0,
      caption:
        metrics.projects.length > 0
          ? `프로젝트 ${metrics.projects.length}개 예산 합계`
          : '등록된 프로젝트가 없습니다',
    },
    {
      key: 'used',
      label: '누적 사용 비용',
      icon: '↗',
      tone: 'blue',
      value: formatKrw(metrics.totalCostKrw),
      meter: budgetUsagePercent === null ? 0 : clampPercent(budgetUsagePercent),
      caption:
        budgetUsagePercent === null
          ? `생성 ${metrics.generationCount}회 · 설정된 예산 없음`
          : `예산의 ${formatPercent(budgetUsagePercent)} 사용 · 생성 ${metrics.generationCount}회`,
    },
    {
      key: 'remaining',
      label: '남은 제작 예산',
      icon: '◎',
      tone: metrics.remainingBudgetKrw < 0 ? 'red' : 'green',
      value:
        metrics.remainingBudgetKrw >= 0
          ? formatKrw(metrics.remainingBudgetKrw)
          : `초과 ${formatKrw(Math.abs(metrics.remainingBudgetKrw))}`,
      meter:
        budgetUsagePercent === null ? 0 : clampPercent(100 - budgetUsagePercent),
      caption:
        budgetUsagePercent === null
          ? '예산을 설정하면 남은 금액을 계산합니다'
          : `${formatPercent(Math.max(100 - budgetUsagePercent, 0))} 남음 · 초과 프로젝트 ${overBudgetRows.length}개`,
    },
    {
      key: 'failure',
      label: '실패로 인한 손실',
      icon: '!',
      tone: 'orange',
      value: formatKrw(metrics.failedCostKrw),
      meter: failureSharePercent === null ? 0 : clampPercent(failureSharePercent),
      caption:
        failureSharePercent === null
          ? '실패 기록 없음'
          : `누적 사용 비용의 ${formatPercent(failureSharePercent)} · 실패 ${failureCount}회 (사용 비용에 포함)`,
    },
  ]

  // 날짜별 비용 차트
  const recordedDays = analysis.dailyCosts.slice(-MAX_CHART_DAYS)
  const hasChart =
    recordedDays.length >= 2 &&
    recordedDays.some((day) => day.successKrw + day.failedKrw > 0)
  const isExampleChart = !hasChart
  const chartDays = hasChart ? recordedDays : createExampleDailyCosts()
  const chartMaximum = Math.max(
    ...chartDays.map((day) => day.successKrw + day.failedKrw),
    1,
  )
  const modelCostMaximum = Math.max(
    ...analysis.modelCosts.map((item) => item.costKrw),
    0,
  )
  const failureLossMaximum = Math.max(
    ...analysis.failureLosses.map((item) => item.lossKrw),
    0,
  )

  return (
    <div className="dashboard-page cg-dashboard">
      <header className="cg-dash-header">
        <div>
          <h1>제작 대시보드</h1>
          <p>나의 AI 영상 제작 비용과 실패 현황을 확인하세요.</p>
        </div>
        <div className="cg-dash-filters">
          <div className="cg-period-group" role="group" aria-label="기간 선택">
            {PERIOD_OPTIONS.map((option) => (
              <button
                key={option.id}
                type="button"
                className={period === option.id ? 'is-active' : ''}
                aria-pressed={period === option.id}
                onClick={() => setPeriod(option.id)}
              >
                {option.label}
              </button>
            ))}
          </div>
          <label className="cg-project-filter">
            <span>프로젝트</span>
            <select
              value={selectedProjectId}
              onChange={(event) => setSelectedProjectId(event.target.value)}
            >
              <option value="all">전체 프로젝트 ({data.projects.length})</option>
              {data.projects.map((project) => (
                <option key={project.id} value={project.id}>
                  {project.name} · {getOriginLabel(project.dataOrigin, data.dataOrigin)}
                </option>
              ))}
            </select>
          </label>
        </div>
      </header>

      {dataNotice && (
        <div className="cg-dash-notice" role="note">
          <span className="cg-dash-notice-icon" aria-hidden="true">i</span>
          <span>{dataNotice}</span>
        </div>
      )}

      <section className="cg-kpi-grid" aria-label="핵심 지표 (누적)">
        {kpis.map((kpi) => (
          <article className={`cg-kpi-card is-${kpi.key}`} key={kpi.key}>
            <div className="cg-kpi-head">
              <span>{kpi.label}</span>
              <span className={`cg-kpi-icon is-${kpi.tone}`} aria-hidden="true">
                {kpi.icon}
              </span>
            </div>
            <strong className={`cg-kpi-value is-${kpi.tone}`}>{kpi.value}</strong>
            <div className="cg-meter" aria-hidden="true">
              <span
                className={`is-${kpi.tone}`}
                style={{ width: `${kpi.meter}%` }}
              />
            </div>
            <span className="cg-kpi-caption">{kpi.caption}</span>
          </article>
        ))}
      </section>

      <section className="cg-analysis-grid" aria-label="제작 비용 분석">
        <article className="cg-card">
          <div className="cg-card-heading">
            <div>
              <h2>날짜별 제작 비용</h2>
              <p>
                {periodLabel} · 생성 기록 날짜 기준
                {analysis.dailyCosts.length > MAX_CHART_DAYS
                  ? ` · 최근 ${MAX_CHART_DAYS}일 표시`
                  : ''}
              </p>
            </div>
            <div className="cg-legend" aria-hidden="true">
              <span><i className="is-success" />정상 생성 비용</span>
              <span><i className="is-failure" />실패 비용</span>
            </div>
          </div>
          {isExampleChart && (
            <div className="cg-example-note" role="note">
              <span className="cg-example-badge">예시 그래프</span>
              <span>
                실제 기록이 아닌 화면 예시입니다.{' '}
                {analysis.records.length === 0
                  ? `${periodLabel}에 저장된 생성 기록이 없습니다.`
                  : `서로 다른 날짜의 생성 기록이 2일 이상 쌓이면 내 기록으로 바뀝니다. (현재 ${analysis.dailyCosts.length}일 · ${formatKrw(analysis.totalCostKrw)})`}
              </span>
            </div>
          )}
          <>
              <div className={`cg-bar-chart${isExampleChart ? ' is-example' : ''}`}>
                {chartDays.map((day) => {
                  const total = day.successKrw + day.failedKrw
                  return (
                    <div
                      className="cg-bar-column"
                      key={day.date}
                      role="img"
                      aria-label={`${isExampleChart ? '예시 · ' : ''}${formatChartDate(day.date)} 정상 ${formatKrw(day.successKrw)}, 실패 ${formatKrw(day.failedKrw)}`}
                    >
                      <span className="cg-bar-total">{formatShortKrw(total)}</span>
                      <div
                        className="cg-bar-stack"
                        style={{ height: `calc((100% - 1.5rem) * ${total / chartMaximum})` }}
                      >
                        <span
                          className="is-failure"
                          style={{ flexGrow: day.failedKrw }}
                        />
                        <span
                          className="is-success"
                          style={{ flexGrow: day.successKrw }}
                        />
                      </div>
                    </div>
                  )
                })}
              </div>
              <div className="cg-bar-labels" aria-hidden="true">
                {chartDays.map((day) => (
                  <span key={day.date}>{formatChartDate(day.date)}</span>
                ))}
              </div>
              {isExampleChart ? (
                <div className="cg-chart-summary">
                  <button
                    className="cg-link-button"
                    type="button"
                    onClick={() => onNavigate('projects')}
                  >
                    생성 결과 기록하기 →
                  </button>
                </div>
              ) : (
                <div className="cg-chart-summary">
                  <span>
                    기간 합계 <strong>{formatKrw(analysis.totalCostKrw)}</strong>
                  </span>
                  <span>
                    실패 비용 <strong className="is-failure">{formatKrw(analysis.failedCostKrw)}</strong>
                  </span>
                </div>
              )}
          </>
        </article>

        <article className="cg-card">
          <div className="cg-card-heading">
            <div>
              <h2>AI 모델별 사용 비용</h2>
              <p>{periodLabel} · 사용 비용 중 비중</p>
            </div>
            <button
              className="cg-link-button"
              type="button"
              onClick={() => onNavigate('models')}
            >
              모델 비교 →
            </button>
          </div>
          {analysis.modelCosts.length > 0 ? (
            <ul className="cg-hbar-list">
              {analysis.modelCosts.map((item) => (
                <li key={item.modelId}>
                  <div className="cg-hbar-row">
                    <span className="cg-hbar-name">
                      <strong>{item.modelName}</strong>
                      <small>{item.platformName} · {item.generationCount}회</small>
                    </span>
                    <span className="cg-hbar-value">
                      <strong>{formatKrw(item.costKrw)}</strong>
                      <small>
                        {analysis.totalCostKrw > 0
                          ? formatPercent((item.costKrw / analysis.totalCostKrw) * 100)
                          : '0.0%'}
                      </small>
                    </span>
                  </div>
                  <div className="cg-meter is-thick" aria-hidden="true">
                    <span
                      className="is-blue"
                      style={{
                        width:
                          modelCostMaximum > 0
                            ? `${(item.costKrw / modelCostMaximum) * 100}%`
                            : '0%',
                      }}
                    />
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <div className="cg-empty">
              <strong>집계할 모델 비용이 없습니다</strong>
              <span>생성 기록을 저장하면 모델별 비용이 표시됩니다.</span>
            </div>
          )}
        </article>
      </section>

      <section className="cg-card cg-table-card" aria-labelledby="cg-budget-title">
        <div className="cg-card-heading">
          <div>
            <h2 id="cg-budget-title">프로젝트별 예산 현황</h2>
            <p>누적 기준 · 80% 이상 사용은 주의, 100% 초과는 초과로 표시합니다.</p>
          </div>
          <button
            className="cg-link-button"
            type="button"
            onClick={() => onNavigate('projects')}
          >
            프로젝트 관리 →
          </button>
        </div>
        {projectRows.length > 0 ? (
          <div className="cg-table-scroll">
            <table className="cg-table">
              <thead>
                <tr>
                  <th scope="col">프로젝트</th>
                  <th scope="col" className="is-number">설정 예산</th>
                  <th scope="col" className="is-number">사용 비용</th>
                  <th scope="col" className="is-number">남은 예산</th>
                  <th scope="col" className="cg-usage-col">예산 사용률</th>
                  <th scope="col">상태</th>
                  <th scope="col"><span className="visually-hidden">이동</span></th>
                </tr>
              </thead>
              <tbody>
                {projectRows.map((row) => (
                  <tr key={row.project.id}>
                    <th scope="row">
                      <span className="cg-project-name">{row.project.name}</span>
                      <small>{getOriginLabel(row.project.dataOrigin, data.dataOrigin)}</small>
                    </th>
                    <td className="is-number">{formatKrw(row.project.totalBudgetKrw)}</td>
                    <td className="is-number">{formatKrw(row.usedKrw)}</td>
                    <td className={`is-number${row.remainingKrw < 0 ? ' is-over' : ''}`}>
                      {row.remainingKrw >= 0
                        ? formatKrw(row.remainingKrw)
                        : `−${formatKrw(Math.abs(row.remainingKrw))}`}
                    </td>
                    <td>
                      <div className="cg-usage">
                        <div className="cg-meter" aria-hidden="true">
                          <span
                            className={`is-status-${row.status}`}
                            style={{ width: `${clampPercent(row.usagePercent ?? 0)}%` }}
                          />
                        </div>
                        <span>
                          {row.usagePercent === null ? '—' : formatPercent(row.usagePercent)}
                        </span>
                      </div>
                    </td>
                    <td>
                      <span className={`cg-status is-${row.status}`}>
                        {STATUS_LABELS[row.status]}
                      </span>
                    </td>
                    <td>
                      <button
                        className="cg-link-button"
                        type="button"
                        onClick={() => onNavigate('projects')}
                        aria-label={`${row.project.name} 상세 보기`}
                      >
                        상세 보기
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="cg-empty">
            <strong>표시할 프로젝트가 없습니다</strong>
            <span>프로젝트를 만들고 예산을 설정해 주세요.</span>
          </div>
        )}
      </section>

      <section className="cg-insight-grid" aria-label="실패 분석 및 확인 사항">
        <article className="cg-card">
          <div className="cg-card-heading">
            <div>
              <h2>주요 실패 원인</h2>
              <p>{periodLabel} · 실패 기록 유형별 횟수와 손실 비용</p>
            </div>
            <button
              className="cg-link-button"
              type="button"
              onClick={() => onNavigate('failure-log')}
            >
              실패 기록 →
            </button>
          </div>
          {analysis.failureLosses.length > 0 ? (
            <div className="cg-table-scroll">
              <table className="cg-table is-compact">
                <thead>
                  <tr>
                    <th scope="col">실패 유형</th>
                    <th scope="col" className="is-number">횟수</th>
                    <th scope="col" className="is-number">손실 비용</th>
                    <th scope="col" className="cg-share-col">손실 비중</th>
                  </tr>
                </thead>
                <tbody>
                  {analysis.failureLosses.map((item) => (
                    <tr key={item.failureType}>
                      <th scope="row">{item.failureType}</th>
                      <td className="is-number">{item.count}회</td>
                      <td className="is-number">{formatKrw(item.lossKrw)}</td>
                      <td>
                        <div className="cg-usage">
                          <div className="cg-meter is-failure-track" aria-hidden="true">
                            <span
                              className="is-orange"
                              style={{
                                width:
                                  failureLossMaximum > 0
                                    ? `${(item.lossKrw / failureLossMaximum) * 100}%`
                                    : '0%',
                              }}
                            />
                          </div>
                          <span>
                            {analysis.failureLossTotalKrw > 0
                              ? formatPercent((item.lossKrw / analysis.failureLossTotalKrw) * 100)
                              : '—'}
                          </span>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="cg-empty">
              <strong>실패 유형 기록이 없습니다</strong>
              <span>
                {analysis.failedCostKrw > 0
                  ? '실패한 생성은 있지만 원인 기록이 없습니다. 실패 원인을 기록해 두면 다음 검사에 활용됩니다.'
                  : `${periodLabel}에 기록된 실패가 없습니다.`}
              </span>
            </div>
          )}
        </article>

        <article className="cg-card">
          <div className="cg-card-heading">
            <div>
              <h2>지금 확인할 사항</h2>
              <p>저장된 예산과 실패 기록에서 규칙으로 찾은 항목</p>
            </div>
            <span className={`cg-risk-count${risks.length > 0 ? ' has-risk' : ''}`}>
              {risks.length > 0 ? `${risks.length}건 확인 필요` : '이상 없음'}
            </span>
          </div>
          {risks.length > 0 ? (
            <ul className="cg-risk-list">
              {risks.map((risk) => (
                <li key={risk.key}>
                  <button
                    className={`cg-risk-item is-${risk.tone}`}
                    type="button"
                    onClick={() => onNavigate(risk.screen)}
                  >
                    <span className="cg-risk-tag">{risk.tag}</span>
                    <span className="cg-risk-text">
                      <strong>{risk.title}</strong>
                      <small>{risk.detail}</small>
                    </span>
                    <span className="cg-risk-action">{risk.action} →</span>
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <div className="cg-ok-state">
              현재 범위에서 예산 초과, 예산 주의, 반복 실패 기록이 없습니다.
            </div>
          )}
          {hasRepeatedFailure && (
            <button
              className="cg-check-shortcut"
              type="button"
              onClick={() => onNavigate('prompt-check')}
            >
              반복 실패를 줄이려면 생성 전에 <strong>프롬프트 사전 검사</strong>를 실행하세요 →
            </button>
          )}
        </article>
      </section>

      <details className="cg-card cg-records">
        <summary>
          <span>
            <strong>최근 생성 기록</strong>
            <small>
              성공 {metrics.successGenerationCount}회 · 실패 {failureCount}회 · 최근 5건 보기
            </small>
          </span>
        </summary>
        <div className="cg-table-scroll">
          <table className="cg-table is-compact">
            <thead>
              <tr>
                <th scope="col">장면 / 프로젝트</th>
                <th scope="col">모델</th>
                <th scope="col" className="is-number">사용 비용</th>
                <th scope="col">결과</th>
                <th scope="col">기록일</th>
              </tr>
            </thead>
            <tbody>
              {metrics.recentRecords.length > 0 ? (
                metrics.recentRecords.map((record) => {
                  const scene = sceneById.get(record.sceneId)
                  const project = projectById.get(record.projectId)
                  const model = modelById.get(record.modelId)
                  const success = record.outcome === 'success'
                  return (
                    <tr key={record.id}>
                      <th scope="row">
                        <span className="cg-project-name">
                          {scene?.name ?? '장면 정보 없음'}
                        </span>
                        <small>
                          {project?.name ?? '프로젝트 정보 없음'} ·{' '}
                          {getOriginLabel(record.dataOrigin, data.dataOrigin)}
                        </small>
                      </th>
                      <td>{model?.modelName ?? '모델 정보 없음'}</td>
                      <td className="is-number">{formatKrw(record.costKrw)}</td>
                      <td>
                        <span className={`cg-status ${success ? 'is-normal' : 'is-exceeded'}`}>
                          {success ? '성공' : '실패'}
                        </span>
                      </td>
                      <td>{formatDate(record.createdAt)}</td>
                    </tr>
                  )
                })
              ) : (
                <tr>
                  <td colSpan={5} className="cg-table-empty">
                    선택 범위에 생성 기록이 없습니다.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </details>
    </div>
  )
}

export default DashboardPage
