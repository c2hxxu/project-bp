import { useState } from 'react'
import { calculateDashboardMetrics } from '../data/dashboardMetrics'
import type { CreditGuardData } from '../types'
import type { ScreenId } from './screens'

type DashboardPageProps = {
  data: CreditGuardData
  onNavigate: (screen: ScreenId) => void
}

function formatKrw(amount: number): string {
  return new Intl.NumberFormat('ko-KR', {
    style: 'currency',
    currency: 'KRW',
    maximumFractionDigits: 0,
  }).format(amount)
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

function getOriginLabel(
  origin: 'sample' | 'user' | undefined,
  defaultOrigin: 'sample' | 'user',
): string {
  return (origin ?? defaultOrigin) === 'sample' ? '예시' : '내 기록'
}

const workflowSteps: {
  title: string
  description: string
  screen: ScreenId | null
}[] = [
  {
    title: '프로젝트와 예산 설정',
    description: '제작 예산과 장면을 등록합니다.',
    screen: 'projects',
  },
  {
    title: '모델 및 비용 비교',
    description: '제작 조건에 맞는 모델을 살펴봅니다.',
    screen: 'models',
  },
  {
    title: '프롬프트 사전 검사',
    description: '조건과 과거 실패 기록을 점검합니다.',
    screen: 'prompt-check',
  },
  {
    title: '외부 플랫폼에서 생성',
    description: '영상 생성은 선택한 AI 플랫폼에서 직접 진행합니다.',
    screen: null,
  },
  {
    title: '생성 결과와 비용 기록',
    description: '실제 성공 여부와 발생 비용을 기록합니다.',
    screen: 'projects',
  },
  {
    title: '실패 원인 기억하기',
    description: '실패 원인과 개선 방안을 다음 검사에 활용합니다.',
    screen: 'failure-log',
  },
]

function DashboardPage({ data, onNavigate }: DashboardPageProps) {
  const [selectedProjectId, setSelectedProjectId] = useState<string | 'all'>(
    'all',
  )
  const metrics = calculateDashboardMetrics(data, selectedProjectId)
  const projectById = new Map(
    data.projects.map((project) => [project.id, project]),
  )
  const sceneById = new Map(data.scenes.map((scene) => [scene.id, scene]))
  const modelById = new Map(data.models.map((model) => [model.id, model]))
  const modelCostMaximum = Math.max(
    ...metrics.modelCosts.map((item) => item.costKrw),
    0,
  )
  const failureCountMaximum = Math.max(
    ...metrics.failureTypeCounts.map((item) => item.count),
    0,
  )
  const successCostPercent =
    metrics.totalCostKrw > 0
      ? (metrics.successCostKrw / metrics.totalCostKrw) * 100
      : 0
  const failureCostPercent =
    metrics.totalCostKrw > 0
      ? (metrics.failedCostKrw / metrics.totalCostKrw) * 100
      : 0
  const isMixedData = metrics.hasSampleData && metrics.hasUserData
  const isSampleOnly = metrics.hasSampleData && !metrics.hasUserData
  const provenanceLabel = !metrics.hasScopedData
    ? '저장된 데이터 없음'
    : isSampleOnly
      ? '샘플 데이터'
      : isMixedData
        ? '샘플 + 사용자 기록'
        : '사용자 기록'
  const highUsageProjects = metrics.projectBudgets.filter(
    (item) => item.usagePercent !== null && item.usagePercent >= 80,
  )
  const overBudgetProjects = metrics.projectBudgets.filter(
    (item) => item.remainingKrw < 0,
  )
  const repeatedFailureTypes = metrics.failureTypeCounts.filter(
    (item) => item.count >= 2,
  )
  const summaryItems = [
    {
      label: '전체 프로젝트 수',
      value: `${metrics.projects.length}개`,
      caption: provenanceLabel,
      tone: 'blue',
      icon: '▦',
    },
    {
      label: '총 제작 예산',
      value: formatKrw(metrics.totalBudgetKrw),
      caption: '선택 범위 프로젝트 예산 합계',
      tone: 'blue',
      icon: '₩',
    },
    {
      label: '총 사용 비용',
      value: formatKrw(metrics.totalCostKrw),
      caption: `${metrics.generationCount}건 · 생성 기록 기준`,
      tone: 'orange',
      icon: '↗',
    },
    {
      label: '남은 예산',
      value:
        metrics.remainingBudgetKrw >= 0
          ? formatKrw(metrics.remainingBudgetKrw)
          : `초과 ${formatKrw(Math.abs(metrics.remainingBudgetKrw))}`,
      caption: '총 예산 − 생성 기록 비용',
      tone: metrics.remainingBudgetKrw < 0 ? 'red' : 'green',
      icon: '◎',
    },
    {
      label: '실패 발생 비용',
      value: formatKrw(metrics.failedCostKrw),
      caption: '실패 상태 생성 기록 비용',
      tone: 'red',
      icon: '!',
    },
    {
      label: '전체 생성 횟수',
      value: `${metrics.generationCount}회`,
      caption: '성공 및 실패 기록',
      tone: 'blue',
      icon: '▤',
    },
    {
      label: '성공 생성 횟수',
      value: `${metrics.successGenerationCount}회`,
      caption: '성공 상태 생성 기록',
      tone: 'green',
      icon: '✓',
    },
    {
      label: '개인 생성 성공 비율',
      value:
        metrics.personalGenerationCount === 0
          ? '기록 없음'
          : `${(
              (metrics.personalSuccessCount / metrics.personalGenerationCount) *
              100
            ).toFixed(1)}%`,
      caption:
        metrics.personalGenerationCount === 0
          ? '사용자 생성 기록이 없습니다'
          : `${metrics.personalSuccessCount} 성공 / ${metrics.personalGenerationCount}건`,
      tone: 'green',
      icon: '%',
    },
  ]

  return (
    <div className="dashboard-page dashboard-live-page">
      <section className="welcome-row">
        <div>
          <div className="eyebrow">
            <span className="eyebrow-line" /> FR-11 · 실제 저장 데이터
          </div>
          <h1>
            안녕하세요, 크리에이터님 <span aria-hidden="true">✦</span>
          </h1>
          <p className="page-lead">
            프로젝트 비용과 생성 기록, 제작 위험을 한곳에서 확인하세요.
          </p>
        </div>
        <div className="welcome-actions">
          <button
            className="button button-secondary"
            type="button"
            onClick={() => onNavigate('calculator')}
          >
            <span aria-hidden="true">＋</span> 크레딧 계산하기
          </button>
          <button
            className="button button-primary"
            type="button"
            onClick={() => onNavigate('projects')}
          >
            <span aria-hidden="true">＋</span> 프로젝트 관리
          </button>
        </div>
      </section>

      <div className="dashboard-filter-row">
        <label htmlFor="dashboard-project-filter">프로젝트 범위</label>
        <select
          id="dashboard-project-filter"
          value={selectedProjectId}
          onChange={(event) => setSelectedProjectId(event.target.value)}
        >
          <option value="all">전체 프로젝트</option>
          {data.projects.map((project) => (
            <option key={project.id} value={project.id}>
              {project.name} · {getOriginLabel(project.dataOrigin, data.dataOrigin)}
            </option>
          ))}
        </select>
      </div>

      <div className="sample-notice dashboard-data-notice">
        <span className="notice-icon" aria-hidden="true">i</span>
        <span>
          {!metrics.hasScopedData
            ? '선택한 범위에 표시할 프로젝트 또는 생성 데이터가 없습니다. 프로젝트를 만들고 생성 기록을 저장해 보세요.'
            : isSampleOnly
              ? '현재 범위는 화면 예시용 샘플 데이터입니다. 실제 사용자 생성 성과가 아닙니다.'
              : isMixedData
                ? '샘플 데이터와 사용자 기록이 함께 표시됩니다. 각 항목의 예시 표기를 확인하세요.'
                : '개인 성공 비율은 사용자 생성 기록만으로 계산합니다. 예시 기록은 별도로 표시됩니다.'}
        </span>
      </div>

      <section className="dashboard-workflow panel" aria-labelledby="workflow-title">
        <div className="panel-heading">
          <div>
            <h2 id="workflow-title">안전한 영상 제작 흐름</h2>
            <p>
              CreditGuard는 비용과 프롬프트를 점검하고 기록합니다. 영상 생성은 외부 플랫폼에서 진행하세요.
            </p>
          </div>
        </div>
        <ol className="dashboard-workflow-list">
          {workflowSteps.map((step, index) => (
            <li key={step.title}>
              {step.screen ? (
                <button
                  className="workflow-step"
                  type="button"
                  onClick={() => {
                    if (step.screen) {
                      onNavigate(step.screen)
                    }
                  }}
                  aria-label={`${step.title} 화면으로 이동`}
                >
                  <span className="workflow-step-number">
                    {String(index + 1).padStart(2, '0')}
                  </span>
                  <strong>{step.title}</strong>
                  <span className="workflow-step-description">
                    {step.description}
                  </span>
                  <span className="workflow-step-action">화면 이동 <span aria-hidden="true">→</span></span>
                </button>
              ) : (
                <article className="workflow-step workflow-step-external">
                  <span className="workflow-step-number">
                    {String(index + 1).padStart(2, '0')}
                  </span>
                  <strong>{step.title}</strong>
                  <span className="workflow-step-description">
                    {step.description}
                  </span>
                  <span className="workflow-step-action">CreditGuard 외부 작업</span>
                </article>
              )}
            </li>
          ))}
        </ol>
      </section>

      <section className="summary-grid dashboard-kpi-grid" aria-label="통합 대시보드 핵심 지표">
        {summaryItems.map((item) => (
          <article className="summary-card" key={item.label}>
            <div className="summary-card-head">
              <span>{item.label}</span>
              <span
                className={`summary-icon ${item.tone}`}
                aria-hidden="true"
              >
                {item.icon}
              </span>
            </div>
            <strong
              className={`summary-value${item.label === '개인 생성 성공 비율' && metrics.personalGenerationCount === 0 ? ' is-unavailable' : ''}`}
            >
              {item.value}
            </strong>
            <span className="summary-caption">{item.caption}</span>
          </article>
        ))}
      </section>

      <section className="dashboard-visual-grid" aria-label="비용 및 실패 분석">
        <article className="panel dashboard-detail-panel">
          <div className="panel-heading">
            <div>
              <h2>프로젝트별 예산 사용률</h2>
              <p>{provenanceLabel} · 생성 기록 비용 기준</p>
            </div>
            <button
              className="text-button"
              type="button"
              onClick={() => onNavigate('projects')}
            >
              예산 관리 <span aria-hidden="true">→</span>
            </button>
          </div>
          {metrics.projectBudgets.length > 0 ? (
            <div className="dashboard-project-list">
              {metrics.projectBudgets.map((item) => {
                const percent = item.usagePercent ?? 0
                const progress = Math.min(Math.max(percent, 0), 100)
                const status =
                  item.remainingKrw < 0 || item.project.totalBudgetKrw === 0
                    ? 'exceeded'
                    : percent >= 80
                      ? 'caution'
                      : 'normal'
                return (
                  <div className="dashboard-project-item" key={item.project.id}>
                    <div className="dashboard-project-heading">
                      <div>
                        <strong>{item.project.name}</strong>
                        <span
                          className={`dashboard-origin-tag ${
                            (item.project.dataOrigin ?? data.dataOrigin) ===
                            'sample'
                              ? 'sample'
                              : 'user'
                          }`}
                        >
                          {getOriginLabel(item.project.dataOrigin, data.dataOrigin)}
                        </span>
                      </div>
                      <strong>
                        {item.usagePercent === null
                          ? '예산 0원'
                          : `${item.usagePercent.toFixed(1)}%`}
                      </strong>
                    </div>
                    <div
                      className="dashboard-progress-track"
                      role="progressbar"
                      aria-label={`${item.project.name} 예산 사용률`}
                      aria-valuemin={0}
                      aria-valuemax={100}
                      aria-valuenow={progress}
                    >
                      <span
                        className={status}
                        style={{ width: `${progress}%` }}
                      />
                    </div>
                    <div className="dashboard-project-foot">
                      <span>
                        {formatKrw(item.usedKrw)} /{' '}
                        {formatKrw(item.project.totalBudgetKrw)}
                      </span>
                      <strong className={item.remainingKrw < 0 ? 'is-over' : ''}>
                        {item.remainingKrw >= 0
                          ? `잔액 ${formatKrw(item.remainingKrw)}`
                          : `초과 ${formatKrw(Math.abs(item.remainingKrw))}`}
                      </strong>
                    </div>
                  </div>
                )
              })}
            </div>
          ) : (
            <div className="dashboard-empty-state">
              <strong>표시할 프로젝트가 없습니다</strong>
              <span>프로젝트를 선택하거나 새 프로젝트를 만들어 주세요.</span>
            </div>
          )}
        </article>

        <article className="panel dashboard-detail-panel">
          <div className="panel-heading">
            <div>
              <h2>모델별 사용 비용</h2>
              <p>선택 범위의 생성 기록에 저장된 비용 합계</p>
            </div>
            <button
              className="text-button"
              type="button"
              onClick={() => onNavigate('models')}
            >
              모델 비교 <span aria-hidden="true">→</span>
            </button>
          </div>
          {metrics.modelCosts.length > 0 ? (
            <div className="dashboard-model-list">
              {metrics.modelCosts.map((item) => (
                <div className="dashboard-model-item" key={item.modelId}>
                  <div className="dashboard-model-heading">
                    <div>
                      <span>{item.platformName}</span>
                      <strong>{item.modelName}</strong>
                    </div>
                    <strong>{formatKrw(item.costKrw)}</strong>
                  </div>
                  <div className="dashboard-model-track">
                    <span
                      style={{
                        width:
                          modelCostMaximum > 0
                            ? `${(item.costKrw / modelCostMaximum) * 100}%`
                            : '0%',
                      }}
                    />
                  </div>
                  <small>{item.generationCount}회 생성</small>
                </div>
              ))}
            </div>
          ) : (
            <div className="dashboard-empty-state">
              <strong>집계할 모델 비용이 없습니다</strong>
              <span>생성 기록을 저장하면 모델별 비용이 표시됩니다.</span>
            </div>
          )}
        </article>

        <article className="panel dashboard-detail-panel">
          <div className="panel-heading">
            <div>
              <h2>성공·실패 생성 비용</h2>
              <p>생성 기록의 결과 구분으로 집계</p>
            </div>
          </div>
          {metrics.generationCount > 0 ? (
            <>
              <div
                className="dashboard-cost-ratio"
                role="img"
                aria-label={`성공 비용 ${formatKrw(metrics.successCostKrw)}, 실패 비용 ${formatKrw(metrics.failedCostKrw)}`}
              >
                <span
                  className="success-cost-segment"
                  style={{ width: `${successCostPercent}%` }}
                />
                <span
                  className="failure-cost-segment"
                  style={{ width: `${failureCostPercent}%` }}
                />
              </div>
              <div className="dashboard-ratio-legend">
                <div>
                  <i className="success-cost-dot" />
                  <span>성공 비용</span>
                  <strong>{formatKrw(metrics.successCostKrw)}</strong>
                  <small>{successCostPercent.toFixed(1)}%</small>
                </div>
                <div>
                  <i className="failure-cost-dot" />
                  <span>실패 비용</span>
                  <strong>{formatKrw(metrics.failedCostKrw)}</strong>
                  <small>{failureCostPercent.toFixed(1)}%</small>
                </div>
              </div>
            </>
          ) : (
            <div className="dashboard-empty-state">
              <strong>아직 비용 비율을 계산할 기록이 없습니다</strong>
              <span>생성 결과를 기록하면 성공·실패 비용을 비교합니다.</span>
            </div>
          )}
        </article>

        <article className="panel dashboard-detail-panel">
          <div className="panel-heading">
            <div>
              <h2>실패 유형별 발생 횟수</h2>
              <p>실패 기록을 유형별로 집계합니다. 비용은 중복 합산하지 않습니다.</p>
            </div>
            <button
              className="text-button"
              type="button"
              onClick={() => onNavigate('failure-log')}
            >
              실패 기록 <span aria-hidden="true">→</span>
            </button>
          </div>
          {metrics.failureTypeCounts.length > 0 ? (
            <div className="dashboard-failure-type-list">
              {metrics.failureTypeCounts.map((item) => (
                <div className="dashboard-failure-type" key={item.failureType}>
                  <span>{item.failureType}</span>
                  <div>
                    <i
                      style={{
                        width: `${(item.count / failureCountMaximum) * 100}%`,
                      }}
                    />
                  </div>
                  <strong>{item.count}회</strong>
                </div>
              ))}
            </div>
          ) : (
            <div className="dashboard-empty-state">
              <strong>실패 유형 기록이 없습니다</strong>
              <span>실패 기록을 추가하면 유형별 횟수를 집계합니다.</span>
            </div>
          )}
        </article>
      </section>

      <section className="panel dashboard-risk-panel">
        <div className="panel-heading">
          <div>
            <h2>제작 위험 알림</h2>
            <p>현재 선택 범위에서 확인이 필요한 항목</p>
          </div>
          <span className="dashboard-risk-badge">
            {highUsageProjects.length +
              overBudgetProjects.length +
              repeatedFailureTypes.length +
              metrics.recentFailures.length +
              1}
            개 확인
          </span>
        </div>
        <div className="dashboard-alert-list">
          {highUsageProjects.map((item) => (
            <button
              className="dashboard-alert-item caution"
              type="button"
              key={`usage-${item.project.id}`}
              onClick={() => onNavigate('projects')}
            >
              <span className="dashboard-alert-icon" aria-hidden="true">!</span>
              <span>
                <strong>예산 사용률 주의 · {item.project.name}</strong>
                <small>
                  현재 사용률 {item.usagePercent?.toFixed(1)}% · 예산을 확인해 주세요.
                </small>
              </span>
              <i aria-hidden="true">→</i>
            </button>
          ))}
          {overBudgetProjects.map((item) => (
            <button
              className="dashboard-alert-item danger"
              type="button"
              key={`over-${item.project.id}`}
              onClick={() => onNavigate('projects')}
            >
              <span className="dashboard-alert-icon" aria-hidden="true">×</span>
              <span>
                <strong>예산 초과 · {item.project.name}</strong>
                <small>
                  생성 기록 기준 {formatKrw(Math.abs(item.remainingKrw))} 초과했습니다.
                </small>
              </span>
              <i aria-hidden="true">→</i>
            </button>
          ))}
          {repeatedFailureTypes.map((item) => (
            <button
              className="dashboard-alert-item danger"
              type="button"
              key={`repeat-${item.failureType}`}
              onClick={() => onNavigate('failure-log')}
            >
              <span className="dashboard-alert-icon" aria-hidden="true">↻</span>
              <span>
                <strong>반복 실패 유형 · {item.failureType}</strong>
                <small>{item.count}회 기록되었습니다. 개선 내용을 확인하세요.</small>
              </span>
              <i aria-hidden="true">→</i>
            </button>
          ))}
          {metrics.recentFailures.map((item) => (
            <button
              className="dashboard-alert-item recent"
              type="button"
              key={item.failure.id}
              onClick={() => onNavigate('failure-log')}
            >
              <span className="dashboard-alert-icon" aria-hidden="true">↗</span>
              <span>
                <strong>
                  최근 실패 · {item.failure.failureType} · {item.projectName}
                </strong>
                <small>
                  {formatDate(item.createdAt)} ·{' '}
                  {item.failure.cause || '실패 원인을 확인해 주세요.'}
                </small>
              </span>
              <i aria-hidden="true">→</i>
            </button>
          ))}
          <button
            className="dashboard-alert-item info"
            type="button"
            onClick={() => onNavigate('prompt-check')}
          >
            <span className="dashboard-alert-icon" aria-hidden="true">✓</span>
            <span>
              <strong>생성 전 프롬프트 사전 검사</strong>
              <small>생성 전에 조건 누락과 잠재적 위험 표현을 확인하세요.</small>
            </span>
            <i aria-hidden="true">→</i>
          </button>
          {highUsageProjects.length === 0 &&
            overBudgetProjects.length === 0 &&
            repeatedFailureTypes.length === 0 &&
            metrics.recentFailures.length === 0 && (
              <p className="dashboard-no-risk">
                현재 범위에서 반복 실패 또는 예산 위험 기록이 없습니다.
              </p>
            )}
        </div>
      </section>

      <section className="panel activity-panel dashboard-activity-panel">
        <div className="panel-heading activity-heading">
          <div>
            <h2>최근 생성 기록</h2>
            <p>생성 기록에 저장된 비용과 적용 단가를 사용합니다.</p>
          </div>
          <button
            className="text-button"
            type="button"
            onClick={() => onNavigate('projects')}
          >
            프로젝트 관리 <span aria-hidden="true">→</span>
          </button>
        </div>
        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                <th>장면 / 프로젝트</th>
                <th>모델</th>
                <th>사용 비용</th>
                <th>결과</th>
                <th>기록일</th>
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
                      <td>
                        <span className="table-title">
                          {scene?.name ?? '장면 정보 없음'}
                        </span>
                        <small>
                          {project?.name ?? '프로젝트 정보 없음'} ·{' '}
                          {getOriginLabel(record.dataOrigin, data.dataOrigin)}
                        </small>
                      </td>
                      <td>
                        <span className="model-pill">
                          {model?.modelName ?? '모델 정보 없음'}
                        </span>
                      </td>
                      <td className="amount-cell">{formatKrw(record.costKrw)}</td>
                      <td>
                        <span
                          className={`result-pill ${
                            success ? 'result-success' : 'result-warning'
                          }`}
                        >
                          <i />
                          {success ? '성공' : '실패'}
                        </span>
                      </td>
                      <td className="date-cell">{formatDate(record.createdAt)}</td>
                    </tr>
                  )
                })
              ) : (
                <tr>
                  <td className="empty-table-cell" colSpan={5}>
                    선택 범위에 생성 기록이 없습니다.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  )
}

export default DashboardPage
