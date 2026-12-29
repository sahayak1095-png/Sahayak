import { useEffect, useId, useRef, type ReactNode } from 'react'
import { createPortal } from 'react-dom'

interface DialogProps {
  open: boolean
  title: string
  onClose: () => void
  children: ReactNode
  className?: string
}

export default function Dialog({ open, title, onClose, children, className = '' }: DialogProps) {
  const dialogRef = useRef<HTMLElement>(null)
  const historyId = useId()
  const historyActive = useRef(false)
  const previousFocus = useRef<HTMLElement | null>(null)
  const onCloseRef = useRef(onClose)
  onCloseRef.current = onClose
  const requestClose = () => {
    if (historyActive.current && window.history.state?.sahayakDialogId === historyId) window.history.back()
    else onCloseRef.current()
  }

  useEffect(() => {
    if (!open) return
    previousFocus.current = document.activeElement instanceof HTMLElement ? document.activeElement : null
    const currentState = window.history.state && typeof window.history.state === 'object' ? window.history.state : {}
    window.history.pushState({ ...currentState, sahayakDialogId: historyId }, '', window.location.href)
    historyActive.current = true
    const closeFromHistory = () => {
      historyActive.current = false
      onCloseRef.current()
    }
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const focusTimer = window.setTimeout(() => dialogRef.current?.focus(), 0)
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') { event.preventDefault(); if (historyActive.current && window.history.state?.sahayakDialogId === historyId) window.history.back(); else onCloseRef.current(); return }
      if (event.key !== 'Tab' || !dialogRef.current) return
      const controls = Array.from(dialogRef.current.querySelectorAll<HTMLElement>(
        'a[href],button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])'
      )).filter(node => node.getAttribute('aria-hidden') !== 'true')
      if (!controls.length) { event.preventDefault(); return }
      const first = controls[0]
      const last = controls[controls.length - 1]
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus() }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus() }
    }
    document.addEventListener('keydown', onKeyDown)
    window.addEventListener('popstate', closeFromHistory)
    return () => {
      window.clearTimeout(focusTimer)
      document.removeEventListener('keydown', onKeyDown)
      window.removeEventListener('popstate', closeFromHistory)
      if (historyActive.current && window.history.state?.sahayakDialogId === historyId) {
        historyActive.current = false
        window.history.back()
      }
      document.body.style.overflow = previousOverflow
      previousFocus.current?.focus()
    }
  }, [open])

  if (!open) return null
  return createPortal(
    <div className="sahayak-modal-backdrop" role="presentation" onMouseDown={event => { if (event.target === event.currentTarget) requestClose() }}>
      <section ref={dialogRef} className={`sahayak-modal ${className}`} role="dialog" aria-modal="true" aria-label={title} tabIndex={-1}>
        <button type="button" className="sahayak-modal-close" aria-label="Close dialog" onClick={requestClose}>×</button>
        {children}
      </section>
    </div>,
    document.body
  )
}
