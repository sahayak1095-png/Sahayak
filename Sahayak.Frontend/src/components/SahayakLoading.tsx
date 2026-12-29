import type { ReactNode } from 'react'

type LoadingVariant = 'inline' | 'overlay' | 'progress'

interface SahayakLoadingProps {
  variant?: LoadingVariant
  message?: string
  detail?: string
  className?: string
  children?: ReactNode
}

/** Reusable branded loading feedback. Progress remains indeterminate unless real progress is available. */
export default function SahayakLoading({
  variant = 'inline',
  message = 'Loading…',
  detail,
  className = '',
  children
}: SahayakLoadingProps) {
  if (variant === 'progress') {
    return <div className={`sy-loading-progress-only ${className}`.trim()} role="progressbar" aria-label={message} aria-valuetext={message} />
  }

  const content = <>
    <span className="sy-loading-mark" aria-hidden="true"><img src="/sahayak-icon.svg" alt="" /></span>
    <span className="sy-loading-message">{message}</span>
    {detail && <span className="sy-loading-detail">{detail}</span>}
    <span className="sy-loading-progress" aria-hidden="true" />
    {children}
  </>

  if (variant === 'overlay') {
    return <div className={`sy-loading-overlay ${className}`.trim()} role="status" aria-live="polite">
      <div className="sy-loading-panel">{content}</div>
    </div>
  }

  return <div className={`sy-loading-inline ${className}`.trim()} role="status" aria-live="polite">
    {content}
  </div>
}
