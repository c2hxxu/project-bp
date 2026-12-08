import type { PlanTier } from '../types'
import type { ScreenId } from './screens'

const planFeatures = [
  { label: '프로젝트', free: '최대 1개', pro: '제한 없음' },
  { label: '크레딧 원화 환산', free: '제공', pro: '제공' },
  { label: '모델 비교', free: '기본 · 최대 3개 비교', pro: '확장 · 전체 모델 비교' },
  { label: '프롬프트 검사', free: '기본 · 핵심 5개 항목', pro: '확장 · 전체 10개 항목' },
  { label: '실패 기록', free: '최대 5개', pro: '제한 없음' },
  { label: '개인 실패 기억', free: '관련 사례 1건', pro: '관련 사례 전체' },
  { label: '장면별 예산 배분', free: '미제공', pro: '제공' },
  { label: '재생성·편집 비용 비교', free: '미제공', pro: '제공' },
  { label: '비용 절감 리포트', free: '기본 요약', pro: '상세 시뮬레이터' },
]

type PlansPageProps = {
  currentPlan: PlanTier
  onPlanChange: (plan: PlanTier) => void
  onNavigate: (screen: ScreenId) => void
}

function PlansPage({ currentPlan, onPlanChange, onNavigate }: PlansPageProps) {
  return (
    <div className="plans-page">
      <div className="page-heading-block">
        <div className="eyebrow"><span className="eyebrow-line" /> SIMPLE, TRANSPARENT PRICING</div>
        <h1>제작 규모에 맞는 요금제</h1>
        <p className="page-lead">
          현재 <strong>{currentPlan === 'Pro' ? 'Pro 체험 모드' : 'Free 모드'}</strong>입니다.
          실제 구독과 결제 없이 기능 범위를 확인할 수 있습니다.
        </p>
      </div>
      <div className="plans-grid">
        <article className="plan-card">
          <div className="plan-card-head">
            <div><span className="plan-name">Free</span><p>기본 비용 관리와 핵심 점검 기능을 사용하세요.</p></div>
            <span className="plan-card-mark free-mark">START</span>
          </div>
          <div className="plan-price">₩0 <span>/ 월</span></div>
          <button
            className={currentPlan === 'Free' ? 'button button-plan-current' : 'button button-secondary'}
            type="button"
            disabled={currentPlan === 'Free'}
            onClick={() => onPlanChange('Free')}
          >
            {currentPlan === 'Free' ? '현재 Free 모드' : 'Free 모드로 전환'}
          </button>
          <div className="plan-feature-list">
            {planFeatures.map((feature) => (
              <div className="plan-feature-row" key={feature.label}>
                <span>{feature.label}</span><strong>{feature.free}</strong>
              </div>
            ))}
          </div>
        </article>
        <article className="plan-card pro-plan-card">
          <div className="pro-ribbon">크리에이터 추천</div>
          <div className="plan-card-head">
          <div><span className="plan-name">Pro</span><p>실패 기억과 상세 비용 기능을 확장하세요.</p></div>
            <span className="plan-card-mark pro-mark">PRO</span>
          </div>
          <div className="plan-price">₩6,900 <span>/ 월</span></div>
          <button
          className={`button ${currentPlan === 'Pro' ? 'button-plan-current' : 'button-primary plan-cta'}`}
          type="button"
          disabled={currentPlan === 'Pro'}
          onClick={() => onPlanChange('Pro')}
          >
          {currentPlan === 'Pro' ? '현재 Pro 체험 모드' : 'Pro 체험 시작 · 결제 없음'}
          </button>
          <div className="plan-feature-list">
            {planFeatures.map((feature) => (
              <div className="plan-feature-row" key={feature.label}>
                <span>{feature.label}</span><strong>{feature.pro}</strong>
              </div>
            ))}
          </div>
        </article>
      </div>
      <section className="panel plans-comparison-table">
        <div className="panel-heading">
          <div>
            <h2>기능별 비교</h2>
            <p>Free와 Pro 체험 모드에서 제공되는 범위를 확인하세요.</p>
          </div>
        </div>
        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                <th scope="col">기능</th>
                <th scope="col">Free</th>
                <th scope="col">Pro 체험</th>
              </tr>
            </thead>
            <tbody>
              {planFeatures.map((feature) => (
                <tr key={feature.label}>
                  <th scope="row">{feature.label}</th>
                  <td>{feature.free}</td>
                  <td>{feature.pro}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
      <section className="plan-value-panel">
        <div>
          <span className="pro-feature-kicker">PRO 고객 가치</span>
          <h2>실패 비용을 줄일 기회를 더 체계적으로 확인</h2>
          <p>
            개인 실패 사례를 더 넓게 참고하고, 장면별 예산 배분 및 재생성·편집 비교,
            비용 절감 시뮬레이터를 사용해 제작 의사결정을 지원합니다.
          </p>
        </div>
        <button
          className="button button-secondary"
          type="button"
          onClick={() => onNavigate('optimization')}
        >
          비용 절감 시뮬레이터 보기 <span aria-hidden="true">→</span>
        </button>
      </section>
      <p className="pricing-disclaimer">
        Pro 체험 모드 전환에는 결제가 발생하지 않으며, 실제 구독·결제는 제공하지 않습니다.
        표시된 월 6,900원과 기능 범위는 사업성 검증용 가설이며 실제 판매 가격이 아닙니다.
      </p>
    </div>
  )
}

export default PlansPage
