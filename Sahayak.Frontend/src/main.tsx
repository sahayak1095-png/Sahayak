import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App'
import './styles.css'
import './styles/form-validation.css'
import './new-experience.css'
import './admin-section-design.css'
import './motion-enhancements.css'

// Establish CDN connections early so remote photography avoids repeated DNS/TLS setup.
for (const origin of ['https://images.unsplash.com', 'https://images.pexels.com']) {
  if (!document.head.querySelector(`link[rel="preconnect"][href="${origin}"]`)) {
    const link = document.createElement('link')
    link.rel = 'preconnect'
    link.href = origin
    document.head.appendChild(link)
  }
}

// Apply native browser loading hints to images added by any page after navigation.
const addImageLoadingHints = (node: Node) => {
  if (!(node instanceof Element)) return
  const images = node.matches('img') ? [node as HTMLImageElement] : Array.from(node.querySelectorAll('img'))
  images.forEach(image => {
    if (!image.hasAttribute('data-image-priority') && !image.hasAttribute('loading')) {
      const bounds = image.getBoundingClientRect()
      const nearViewport = bounds.top < window.innerHeight + 300 && bounds.bottom > -300
      image.loading = nearViewport ? 'eager' : 'lazy'
    }
    if (!image.hasAttribute('decoding')) image.decoding = 'async'
  })
}
const imageHintObserver = new MutationObserver(records => {
  records.forEach(record => record.addedNodes.forEach(addImageLoadingHints))
})
imageHintObserver.observe(document.documentElement, { childList: true, subtree: true })
document.querySelectorAll('img').forEach(addImageLoadingHints)
import './styles/visitor-checkin.css'
import './mobile-layout-fixes.css'
import './styles/visual-audit.css'
import './premium-theme.css'
import './skeleton-loading.css'
import './navigation-motion-timeline.css'
import './app-wide-responsive.css'
import './homepage-redesign.css' // Keep responsive overrides last so all pages share the same mobile rules

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(() => undefined)
  })
}

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
)
