import { useEffect, useState } from 'react'

interface MediaImageProps {
  src: string
  alt: string
  className?: string
  fallbackLabel?: string
  loading?: 'eager' | 'lazy'
  onError?: () => void
  draggable?: boolean
}

/** Image with an in-place shimmer, a short reveal transition and a useful fallback. */
export default function MediaImage({
  src, alt, className = '', fallbackLabel = 'Image unavailable',
  loading = 'lazy', onError, draggable
}: MediaImageProps) {
  const [loaded, setLoaded] = useState(false)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    setLoaded(false)
    setFailed(false)
  }, [src])

  if (!src || failed) {
    return <div className={`sy-media-fallback ${className}`.trim()} role="img" aria-label={alt || fallbackLabel}>
      <span className="sy-media-fallback-mark" aria-hidden="true">✦</span>
      <span>{fallbackLabel}</span>
    </div>
  }

  return <img
    className={`sy-media-image ${loaded ? 'is-loaded' : 'is-loading'} ${className}`.trim()}
    src={src}
    alt={alt}
    loading={loading}
    decoding="async"
    draggable={draggable}
    onLoad={() => setLoaded(true)}
    onError={() => { setFailed(true); onError?.() }}
  />
}
