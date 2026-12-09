interface LoadingSkeletonProps {
  rows?: number
  card?: boolean
  variant?: 'lines' | 'workspace' | 'profile' | 'properties' | 'admin'
  label?: string
}

function SkeletonLine({ width = '100%', height = 12 }: { width?: string; height?: number }) {
  return <span className="loading-skeleton-line" style={{ width, height }} aria-hidden="true" />
}

function SkeletonCard({ lines = 3 }: { lines?: number }) {
  return <div className="loading-skeleton-card" aria-hidden="true">
    <SkeletonLine width="38%" height={16} />
    <SkeletonLine width="76%" />
    <SkeletonLine width="92%" />
    {lines > 3 && <SkeletonLine width="54%" />}
  </div>
}

export default function LoadingSkeleton({ rows = 3, card = false, variant = 'lines', label = 'Loading content' }: LoadingSkeletonProps) {
  if (variant === 'workspace') {
    return <div className="loading-skeleton-layout" role="status" aria-label={label}>
      <div className="loading-skeleton-metrics">{[1, 2, 3].map(item => <SkeletonCard key={item} lines={2} />)}</div>
      <SkeletonCard lines={4} />
      <SkeletonCard lines={4} />
      <span className="sr-only">Loading workspace…</span>
    </div>
  }

  if (variant === 'admin') {
    return <div className="loading-skeleton-layout" role="status" aria-label={label}>
      <div className="loading-skeleton-metrics">{[1, 2, 3, 4].map(item => <SkeletonCard key={item} lines={2} />)}</div>
      <SkeletonCard lines={4} />
      <div className="loading-skeleton-card">{[1, 2, 3, 4].map(item => <div className="loading-skeleton-row" key={item}><SkeletonLine width="24%" /><SkeletonLine width="32%" /><SkeletonLine width="18%" /></div>)}</div>
      <span className="sr-only">Loading admin records…</span>
    </div>
  }

  if (variant === 'properties') {
    return <div className="loading-skeleton-layout" role="status" aria-label={label}>
      <div className="loading-skeleton-property-grid">{[1, 2, 3, 4].map(item => <div className="loading-skeleton-card loading-skeleton-property" key={item}><span className="loading-skeleton-image" /><SkeletonLine width="70%" height={15} /><SkeletonLine width="48%" /><SkeletonLine width="88%" /></div>)}</div>
      <span className="sr-only">Loading properties…</span>
    </div>
  }

  if (variant === 'profile') {
    return <div className="loading-skeleton-card loading-skeleton-profile" role="status" aria-label={label}>
      <div className="loading-skeleton-avatar" />
      <SkeletonLine width="42%" height={18} />
      <SkeletonLine width="72%" />
      <SkeletonLine width="100%" height={42} />
      <SkeletonLine width="100%" height={42} />
      <span className="sr-only">Loading profile…</span>
    </div>
  }

  return <div className={card ? 'loading-skeleton-card' : 'loading-skeleton-list'} role="status" aria-label={label}>
    {Array.from({ length: rows }, (_, index) => <SkeletonLine key={index} width={index === 1 ? '82%' : index === 2 ? '58%' : '100%'} />)}
    <span className="sr-only">Loading…</span>
  </div>
}
