import type { ScreenId } from './screens'

type ProFeatureNoticeProps = {
  title: string
  description: string
  onNavigate: (screen: ScreenId) => void
  compact?: boolean
}

function ProFeatureNotice({
  title,
  description,
  onNavigate,
  compact = false,
}: ProFeatureNoticeProps) {
  return (
    <aside
      className={`pro-feature-notice${compact ? ' compact' : ''}`}
      aria-label="Pro 체험 기능 안내"
    >
      <div>
        <span className="pro-feature-kicker">PRO 체험 기능</span>
        <strong>{title}</strong>
        <p>{description}</p>
      </div>
      <button
        className="button button-secondary"
        type="button"
        onClick={() => onNavigate('plans')}
      >
        Pro 체험 보기 <span aria-hidden="true">→</span>
      </button>
    </aside>
  )
}

export default ProFeatureNotice
