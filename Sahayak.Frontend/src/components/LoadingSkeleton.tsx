import type { CSSProperties } from 'react'

interface LoadingSkeletonProps {
  rows?: number
  card?: boolean
  variant?: 'list' | 'cards' | 'dashboard' | 'text'
  count?: number
  className?: string
}

export default function LoadingSkeleton({
  rows = 3,
  card = false,
  variant,
  count = 3,
  className = ''
}: LoadingSkeletonProps) {
  const layout = variant || (card ? 'dashboard' : 'list')
  const items = Array.from({ length: Math.max(1, count) }, (_, index) => index)

  if (layout === 'cards' || layout === 'dashboard') {
    return (
      <div className={`sy-skeleton-grid sy-skeleton-grid--${layout} ${className}`.trim()} role="status" aria-label="Loading content" aria-live="polite">
        {items.map(index => (
          <article className="sy-skeleton-card" key={index} aria-hidden="true">
            <span className="sy-skeleton-block sy-skeleton-block--image" />
            <span className="sy-skeleton-block sy-skeleton-block--title" />
            <span className="sy-skeleton-block sy-skeleton-block--line" />
            <span className="sy-skeleton-block sy-skeleton-block--short" />
          </article>
        ))}
        <span className="sr-only">Loading content…</span>
      </div>
    )
  }

  return (
    <div className={`loading-skeleton-${layout} sy-skeleton-list ${className}`.trim()} role="status" aria-label="Loading content" aria-live="polite">
      {Array.from({ length: Math.max(1, rows) }, (_, index) => (
        <span key={index} className={layout === 'text' ? 'sy-skeleton-block sy-skeleton-block--line' : 'loading-skeleton-line'} aria-hidden="true" />
      ))}
      <span className="sr-only">Loading content…</span>
    </div>
  )
}
