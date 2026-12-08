export type ToastKind = 'success' | 'error' | 'info'
export function showToast(message: string, kind: ToastKind = 'success') {
  window.dispatchEvent(new CustomEvent('sahayak:toast', { detail: { message, kind } }))
}
