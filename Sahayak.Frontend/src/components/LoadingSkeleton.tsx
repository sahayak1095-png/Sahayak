interface LoadingSkeletonProps { rows?: number; card?: boolean }
export default function LoadingSkeleton({ rows = 3, card = false }: LoadingSkeletonProps) {
  return <div className={card ? 'loading-skeleton-card' : 'loading-skeleton-list'} role="status" aria-label="Loading content">{Array.from({ length: rows }, (_, index) => <span key={index} className="loading-skeleton-line" />)}<span className="sr-only">Loading…</span></div>
}
