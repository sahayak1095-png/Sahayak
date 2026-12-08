import { useEffect, useState } from 'react'
import type { ToastKind } from '../services/uiFeedback'
type Toast = { id: number; message: string; kind: ToastKind }
export default function ToastHost() {
  const [items, setItems] = useState<Toast[]>([])
  useEffect(() => {
    const receive = (event: Event) => {
      const detail = (event as CustomEvent<{message:string;kind:ToastKind}>).detail
      if (!detail?.message) return
      const id = Date.now() + Math.random()
      setItems(current => [...current, { id, ...detail }].slice(-3))
      window.setTimeout(() => setItems(current => current.filter(item => item.id !== id)), 3600)
    }
    window.addEventListener('sahayak:toast', receive)
    return () => window.removeEventListener('sahayak:toast', receive)
  }, [])
  return <div className="toast-host" aria-live="polite" aria-atomic="false">{items.map(item => <div className={`app-toast app-toast-${item.kind}`} key={item.id} role={item.kind === 'error' ? 'alert' : 'status'}><span>{item.kind === 'success' ? '✓' : item.kind === 'error' ? '!' : 'i'}</span>{item.message}<button type="button" onClick={() => setItems(current => current.filter(x => x.id !== item.id))} aria-label="Dismiss">×</button></div>)}</div>
}
