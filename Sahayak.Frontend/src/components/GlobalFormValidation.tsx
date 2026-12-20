import { useEffect } from 'react'

const ERROR_CLASS = 'sahayak-validation-error'
const SUMMARY_CLASS = 'sahayak-validation-summary'

function clearFieldError(field: HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement) {
  const id = field.dataset.validationErrorId
  if (id) document.getElementById(id)?.remove()
  delete field.dataset.validationErrorId
  field.removeAttribute('aria-invalid')
  const describedBy = (field.getAttribute('aria-describedby') || '').split(/\\s+/).filter(Boolean).filter(value => value !== id)
  if (describedBy.length) field.setAttribute('aria-describedby', describedBy.join(' '))
  else field.removeAttribute('aria-describedby')
}

function clearFormFeedback(form: HTMLFormElement) {
  form.querySelectorAll<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>('[data-validation-error-id]').forEach(clearFieldError)
  form.querySelector(`. ${SUMMARY_CLASS}`)?.remove()
}

export default function GlobalFormValidation() {
  useEffect(() => {
    let nextId = 0

    const onInvalid = (event: Event) => {
      const field = event.target
      if (!(field instanceof HTMLInputElement || field instanceof HTMLSelectElement || field instanceof HTMLTextAreaElement)) return
      const form = field.form
      if (!form) return

      // Replace the browser tooltip with a consistent, visible inline message.
      event.preventDefault()
      clearFieldError(field)
      const id = `sahayak-validation-${++nextId}`
      const error = document.createElement('span')
      error.id = id
      error.className = ERROR_CLASS
      error.setAttribute('role', 'alert')
      error.textContent = field.validationMessage || 'Please check this field.'
      field.dataset.validationErrorId = id
      field.setAttribute('aria-invalid', 'true')
      const describedBy = (field.getAttribute('aria-describedby') || '').split(/\\s+/).filter(Boolean)
      field.setAttribute('aria-describedby', [...describedBy, id].join(' '))
      field.insertAdjacentElement('afterend', error)

      if (!form.querySelector(`.${SUMMARY_CLASS}`)) {
        const summary = document.createElement('div')
        summary.className = SUMMARY_CLASS
        summary.setAttribute('role', 'alert')
        summary.textContent = 'Please correct the highlighted fields before submitting.'
        form.insertBefore(summary, form.firstChild)
      }

      window.requestAnimationFrame(() => {
        const firstInvalid = form.querySelector<HTMLElement>(':invalid')
        firstInvalid?.focus({ preventScroll: true })
        firstInvalid?.scrollIntoView({ behavior: 'smooth', block: 'center' })
      })
    }

    const onInput = (event: Event) => {
      const field = event.target
      if (!(field instanceof HTMLInputElement || field instanceof HTMLSelectElement || field instanceof HTMLTextAreaElement)) return
      if (field.validity.valid) {
        clearFieldError(field)
        const form = field.form
        if (form && !form.querySelector(':invalid')) form.querySelector(`.${SUMMARY_CLASS}`)?.remove()
      }
    }

    document.addEventListener('invalid', onInvalid, true)
    document.addEventListener('input', onInput, true)
    document.addEventListener('change', onInput, true)
    return () => {
      document.removeEventListener('invalid', onInvalid, true)
      document.removeEventListener('input', onInput, true)
      document.removeEventListener('change', onInput, true)
    }
  }, [])

  return null
}
