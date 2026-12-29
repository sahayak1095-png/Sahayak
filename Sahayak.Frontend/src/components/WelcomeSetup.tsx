import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from 'react'
import { createPortal } from 'react-dom'
import { useLanguage } from '../contexts/LanguageContext'
import { visitorCheckInsAPI } from '../services/api'
import SahayakLoading from './SahayakLoading'

type Props = { selectedLocation: string; onLocationChange: (location: string) => void }

const UTTARA_KANNADA_TALUKS = [
  'Ankola', 'Bhatkal', 'Dandeli', 'Haliyal', 'Honnavar', 'Joida (Supa)',
  'Karwar', 'Kumta', 'Mundgod', 'Siddapur', 'Sirsi', 'Yellapur',
] as const

function getInitialArea(savedLocation: string) {
  const saved = savedLocation.trim()
  if (['uttara kannada', 'north kanara', 'north canara'].some(term => saved.toLowerCase().includes(term))) {
    const taluk = UTTARA_KANNADA_TALUKS.find(item => saved.toLowerCase().includes(item.split(' ')[0].toLowerCase()))
    return { region: 'uttara-kannada', taluk: taluk || '' }
  }
  const taluk = UTTARA_KANNADA_TALUKS.find(item => saved.toLowerCase().includes(item.split(' ')[0].toLowerCase()))
  if (taluk) return { region: 'uttara-kannada', taluk }
  return { region: 'bengaluru', taluk: '' }
}

export default function WelcomeSetup({ selectedLocation, onLocationChange }: Props) {
  const { lang } = useLanguage()
  const [name, setName] = useState(() => localStorage.getItem('sahayak-guest-name') || '')
  const initialArea = getInitialArea(localStorage.getItem('sahayak-location') || selectedLocation)
  const [region, setRegion] = useState<'bengaluru' | 'uttara-kannada'>(initialArea.region as 'bengaluru' | 'uttara-kannada')
  const [taluk, setTaluk] = useState(initialArea.taluk)
  const location = region === 'bengaluru' ? 'Bengaluru' : (taluk ? `${taluk}, Uttara Kannada` : '')
  const [open, setOpen] = useState(() => {
    const alreadyCompleted = sessionStorage.getItem('sahayak-welcome-session-complete') === 'true'
    const hasSavedVisitorDetails = Boolean(localStorage.getItem('sahayak-guest-name')?.trim() && localStorage.getItem('sahayak-location')?.trim())
    return !alreadyCompleted && !hasSavedVisitorDetails
  })
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  const [success, setSuccess] = useState(false)
  const [closing, setClosing] = useState(false)
  const closeTimer = useRef<number | null>(null)
  const cardRef = useRef<HTMLElement | null>(null)

  useEffect(() => {
    if (!localStorage.getItem('sahayak-location')) { const area = getInitialArea(selectedLocation); setRegion(area.region as 'bengaluru' | 'uttara-kannada'); setTaluk(area.taluk) }
  }, [selectedLocation])

  useEffect(() => {
    if (!open) return
    // Move focus to the dialog itself without opening the mobile keyboard automatically.
    cardRef.current?.focus({ preventScroll: true })
  }, [open])

  useEffect(() => {
    if (!open) return
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.body.style.overflow = previousOverflow
      if (closeTimer.current !== null) window.clearTimeout(closeTimer.current)
    }
  }, [open])

  const handleDialogKeyDown = (event: KeyboardEvent<HTMLElement>) => {
    if (event.key === 'Escape') {
      // Visitor details are required before entering the app; Escape must not dismiss this step.
      event.preventDefault()
      return
    }
    if (event.key !== 'Tab' || !cardRef.current) return
    const focusable = Array.from(cardRef.current.querySelectorAll<HTMLElement>(
      'input:not([disabled]), select:not([disabled]), button:not([disabled]), [tabindex]:not([tabindex="-1"])'
    ))
    if (!focusable.length) return
    const first = focusable[0]
    const last = focusable[focusable.length - 1]
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault()
      last.focus()
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault()
      first.focus()
    }
  }

  if (!open) return null

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (saving || success) return
    const cleanName = name.trim()
    const cleanLocation = location.trim()
    if (cleanName.length < 2 || cleanName.length > 80) {
      setError(lang === 'kn' ? 'ದಯವಿಟ್ಟು ನಿಮ್ಮ ಹೆಸರನ್ನು ನಮೂದಿಸಿ.' : 'Please enter your name (2–80 characters).')
      return
    }
    if (!cleanLocation || cleanLocation.length > 160) {
      setError(lang === 'kn' ? 'ನಿಮ್ಮ ಸ್ಥಳವನ್ನು ನಮೂದಿಸಿ.' : 'Please enter a valid location.')
      return
    }
    setError('')
    setSaving(true)
    try {
      await visitorCheckInsAPI.create({ name: cleanName, location: cleanLocation })
      localStorage.setItem('sahayak-guest-name', cleanName)
      localStorage.setItem('sahayak-location', cleanLocation)
      localStorage.setItem('sahayak-welcome-complete', 'true')
      sessionStorage.setItem('sahayak-welcome-session-complete', 'true')
      window.dispatchEvent(new Event('sahayak-guest-name-updated'))
      window.dispatchEvent(new Event('sahayak-welcome-complete'))
      onLocationChange(cleanLocation)
      setSuccess(true)
      closeTimer.current = window.setTimeout(() => {
        setClosing(true)
        closeTimer.current = window.setTimeout(() => setOpen(false), 320)
      }, 1250)
    } catch (submitError) {
      if (submitError instanceof Error && submitError.message === 'REQUEST_TIMEOUT') {
        setError(lang === 'kn' ? 'ವಿನಂತಿಗೆ ಹೆಚ್ಚು ಸಮಯ ಹಿಡಿಯುತ್ತಿದೆ. ದಯವಿಟ್ಟು ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ.' : 'This is taking longer than expected. Please try again.')
      } else {
        setError(submitError instanceof Error ? submitError.message : (lang === 'kn' ? 'ನಿಮ್ಮ ವಿವರಗಳನ್ನು ಉಳಿಸಲಾಗಲಿಲ್ಲ. ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ.' : 'We could not save your details. Please try again.'))
      }
    } finally {
      setSaving(false)
    }
  }


  return createPortal(
    <div className={`sahayak-welcome-backdrop${closing ? ' is-closing' : ''}`} onAnimationEnd={event => {
      if (event.target === event.currentTarget && closing) setOpen(false)
    }}>
      <section ref={cardRef} onKeyDown={handleDialogKeyDown} className={`sahayak-welcome-card${success ? ' is-success' : ''}`} role="dialog" aria-modal="true" aria-busy={saving} tabIndex={-1} aria-labelledby="sahayak-welcome-title" aria-describedby="sahayak-welcome-description">
        <div className="sahayak-welcome-brand">
          <span className="sahayak-welcome-mark" aria-hidden="true">ಸ</span>
          <span><strong>Saha-yak</strong><small>Discover · Connect · Grow</small></span>
        </div>
        <div className="sahayak-welcome-intro">
          <span className="sahayak-welcome-eyebrow">YOUR LOCAL MARKETPLACE</span>
          <h1 id="sahayak-welcome-title">{success ? (lang === 'kn' ? 'ಸಿದ್ಧವಾಗುತ್ತಿದೆ…' : 'Getting things ready…') : (lang === 'kn' ? 'ಸಹಾಯಕಕ್ಕೆ ಸ್ವಾಗತ!' : 'Welcome to Saha-yak!')}</h1>
          <p id="sahayak-welcome-description">{success
            ? 'Preparing your local Saha-yak experience.'
            : (lang === 'kn' ? 'ನಿಮ್ಮ ಸ್ಥಳೀಯ ಸೇವೆಗಳು, ಆಸ್ತಿಗಳು ಮತ್ತು ಅನುಭವಗಳನ್ನು ಅನ್ವೇಷಿಸಿ.' : 'Discover services, properties and experiences near you.')}</p>
        </div>
        {success ? (
          <div className="sahayak-welcome-loading" aria-label="Preparing Saha-yak">
            <SahayakLoading variant="inline" message={lang === 'kn' ? 'ಸಹಾಯಕಕ್ಕೆ ಸ್ವಾಗತ' : 'Welcome to Saha-yak'} detail={lang === 'kn' ? 'ನಿಮ್ಮ ಅನುಭವವನ್ನು ಸಿದ್ಧಪಡಿಸಲಾಗುತ್ತಿದೆ…' : 'Getting your experience ready…'} />
          </div>
        ) : (
          <form onSubmit={submit} noValidate>
            <label className="sahayak-welcome-field" htmlFor="sahayak-welcome-name">
              <span>{lang === 'kn' ? 'ನಿಮ್ಮ ಹೆಸರು' : 'Your name'}</span>
              <input id="sahayak-welcome-name" autoComplete="name" minLength={2} maxLength={80} required aria-invalid={Boolean(error)} aria-describedby={error ? 'sahayak-welcome-error' : undefined} value={name} onChange={event => { setName(event.target.value); setError('') }} placeholder={lang === 'kn' ? 'ನಿಮ್ಮ ಹೆಸರು ನಮೂದಿಸಿ' : 'Enter your full name'} />
            </label>
            <label className="sahayak-welcome-field" htmlFor="sahayak-welcome-region">
              <span>{lang === 'kn' ? 'ನಿಮ್ಮ ಜಿಲ್ಲೆ / ಪ್ರದೇಶ' : 'Your city or district'}</span>
              <select id="sahayak-welcome-region" autoComplete="address-level2" required value={region} onChange={event => { setRegion(event.target.value as 'bengaluru' | 'uttara-kannada'); setTaluk(''); setError('') }}>
                <option value="bengaluru">{lang === 'kn' ? 'ಬೆಂಗಳೂರು' : 'Bengaluru'}</option>
                <option value="uttara-kannada">{lang === 'kn' ? 'ಉತ್ತರ ಕನ್ನಡ ಜಿಲ್ಲೆ' : 'Uttara Kannada District'}</option>
              </select>
            </label>
            {region === 'uttara-kannada' && (
              <label className="sahayak-welcome-field" htmlFor="sahayak-welcome-taluk">
                <span>{lang === 'kn' ? 'ನಿಮ್ಮ ತಾಲೂಕು' : 'Select your taluk'}</span>
                <select id="sahayak-welcome-taluk" required value={taluk} onChange={event => { setTaluk(event.target.value); setError('') }}>
                  <option value="">{lang === 'kn' ? 'ತಾಲೂಕನ್ನು ಆಯ್ಕೆಮಾಡಿ' : 'Choose your taluk'}</option>
                  {UTTARA_KANNADA_TALUKS.map(item => <option key={item} value={item}>{item}</option>)}
                </select>
              </label>
            )}
            {error && <p id="sahayak-welcome-error" className="sahayak-welcome-error" role="alert">{error}</p>}
            <button type="submit" className="sahayak-welcome-submit" disabled={saving}>
              {saving ? (lang === 'kn' ? 'ವಿವರಗಳನ್ನು ಉಳಿಸಲಾಗುತ್ತಿದೆ…' : 'Saving your details…') : (lang === 'kn' ? 'ಪ್ರಾರಂಭಿಸಿ' : 'Let’s Explore')}
              <span aria-hidden="true">{saving ? '…' : '→'}</span>
            </button>
            <p className="sahayak-welcome-note">{lang === 'kn' ? 'ನಿಮ್ಮ ಪ್ರದೇಶಕ್ಕೆ ಸಂಬಂಧಿಸಿದ ಮಾಹಿತಿಯನ್ನು ತೋರಿಸಲು ಈ ವಿವರಗಳು ಸಹಾಯ ಮಾಡುತ್ತವೆ. ಫೋನ್ ಸಂಖ್ಯೆ, ಇಮೇಲ್ ಅಥವಾ GPS ಅನುಮತಿ ಅಗತ್ಯವಿಲ್ಲ.' : 'Your details help us show relevant local listings. No phone number, email or GPS permission needed.'}</p>
          </form>
        )}
      </section>
    </div>,
    document.body
  )
}
