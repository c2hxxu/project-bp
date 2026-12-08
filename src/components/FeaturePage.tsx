import type { ScreenDefinition } from './screens'
import type { CreditGuardData } from '../types'

type FeaturePageProps = {
  screen: ScreenDefinition
  data: CreditGuardData
}

function FeaturePage({ screen, data }: FeaturePageProps) {
  const dataItems = [
    ...data.projects,
    ...data.scenes,
    ...data.models,
    ...data.generationRecords,
    ...data.failureRecords,
    ...data.creditPackages,
  ]
  const hasSampleData = dataItems.some(
    (item) => (item.dataOrigin ?? data.dataOrigin) === 'sample',
  )
  const hasUserData = dataItems.some(
    (item) => (item.dataOrigin ?? data.dataOrigin) === 'user',
  )
  const dataLabel =
    hasSampleData && hasUserData
      ? '샘플 및 사용자 데이터'
      : hasSampleData
        ? '샘플 데이터'
        : '브라우저 저장 데이터'

  return (
    <div className="feature-page">
      <div className="page-heading-block">
        <div className="eyebrow"><span className="eyebrow-line" /> CREDITGUARD WORKSPACE</div>
        <h1>{screen.title}</h1>
        <p className="page-lead">{screen.description}</p>
      </div>

      <section className="feature-preview panel">
        <div className="feature-preview-top">
          <div className="feature-symbol" aria-hidden="true">
            <svg viewBox="0 0 48 48" fill="none">
              <path d="M24 5 39 11v11c0 9.5-6.2 16.4-15 21-8.8-4.6-15-11.5-15-21V11l15-6Z" stroke="currentColor" strokeWidth="1.8" />
              <path d="m17 24 4.5 4.5L31 19" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </div>
          <span className="status-pill"><span />기능 준비 중</span>
        </div>
        <div className="feature-copy">
          <span className="feature-kicker">PLANNED FEATURE</span>
          <h2>{screen.title} 기능을 준비하고 있어요</h2>
          <p>현재 단계에서는 화면 구조만 제공하며 실제 입력·저장·계산은 아직 동작하지 않습니다.</p>
        </div>
        <div className="feature-scope">
          <h3>계획된 기능</h3>
          <ul>
            {screen.plannedItems?.map((item) => (
              <li key={item}><span aria-hidden="true">✓</span>{item}</li>
            ))}
          </ul>
        </div>
        {screen.featureIds && (
          <div className="feature-reference">
            <span>기획서 기능 ID</span>
            <div>
              {screen.featureIds.map((featureId) => (
                <span className="feature-id" key={featureId}>{featureId}</span>
              ))}
            </div>
          </div>
        )}
        <div className="feature-data-summary">
          <strong>{dataLabel}</strong>
          <span>
            프로젝트 {data.projects.length}개 · 모델 {data.models.length}개 · 생성 기록{' '}
            {data.generationRecords.length}개 · 실패 기록 {data.failureRecords.length}개
          </span>
        </div>
      </section>
      <p className="feature-note">
        <span aria-hidden="true">i</span>
        기능은 기획서의 우선순위에 따라 단계적으로 구현될 예정입니다.
      </p>
    </div>
  )
}

export default FeaturePage
