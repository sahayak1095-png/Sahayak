import { useEffect } from 'react'

const TEXT_INPUT_TYPES = new Set(['text', 'email', 'tel', 'url', 'search', 'number', 'password'])

function getFormFields(form: HTMLFormElement) {
  return Array.from(form.querySelectorAll<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>(
    'input:not([type="hidden"]):not([type="button"]):not([type="submit"]):not([type="reset"]):not([disabled]), textarea:not([disabled]), select:not([disabled])'
  )).filter(field => field.type !== 'checkbox' && field.type !== 'radio' && field.getAttribute('aria-hidden') !== 'true' && field.tabIndex !== -1)
}

export default function GlobalKeyboardSupport() {
  useEffect(() => {
    const updateHints = (root: ParentNode) => {
      root.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>('input, textarea').forEach(field => {
        if (field instanceof HTMLTextAreaElement || field.type === 'search') {
          field.enterKeyHint = field.type === 'search' ? 'search' : 'enter'
          return
        }
        if (!TEXT_INPUT_TYPES.has(field.type)) return
        const form = field.form
        if (!form) {
          field.enterKeyHint = field.type === 'search' ? 'search' : 'done'
          return
        }
        const fields = getFormFields(form)
        field.enterKeyHint = fields[fields.length - 1] === field ? 'done' : 'next'
      })
    }

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        const openDialog = document.querySelector<HTMLDialogElement>('dialog[open]')
        if (openDialog) {
          openDialog.close()
          event.preventDefault()
          return
        }
        const openModal = document.querySelector<HTMLElement>('[role="dialog"][aria-modal="true"]')
        const closeButton = openModal?.querySelector<HTMLElement>(
          '[aria-label*="close" i], [data-close-modal], button'
        )
        if (closeButton) {
          closeButton.click()
          event.preventDefault()
        }
        return
      }

      if (event.key !== 'Enter' || event.defaultPrevented || event.isComposing || event.shiftKey || event.altKey || event.ctrlKey || event.metaKey) return
      const field = event.target
      if (!(field instanceof HTMLInputElement) || !TEXT_INPUT_TYPES.has(field.type) || !field.form || field.dataset.enterBehavior === 'native') return

      const form = field.form
      const fields = getFormFields(form)
      const currentIndex = fields.indexOf(field)
      const nextField = fields.slice(currentIndex + 1).find(candidate => !candidate.disabled && candidate.offsetParent !== null)
      event.preventDefault()
      if (nextField) {
        nextField.focus()
        nextField.scrollIntoView({ behavior: 'smooth', block: 'center' })
      } else if (form.requestSubmit) {
        form.requestSubmit()
      }
    }

    updateHints(document)
    document.addEventListener('keydown', onKeyDown)
    const observer = new MutationObserver(records => {
      records.forEach(record => record.addedNodes.forEach(node => {
        if (node instanceof HTMLElement) {
          updateHints(node)
          if (node.matches('input, textarea')) updateHints(node.parentNode || document)
        }
      }))
    })
    observer.observe(document.body, { childList: true, subtree: true })

    return () => {
      document.removeEventListener('keydown', onKeyDown)
      observer.disconnect()
    }
  }, [])

  return null
}
