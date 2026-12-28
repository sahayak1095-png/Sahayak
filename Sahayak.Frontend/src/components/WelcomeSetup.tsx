import { useEffect, useRef, useState, type FormEvent } from 'react'
import { createPortal } from 'react-dom'
import { useLanguage } from '../contexts/LanguageContext'
import { visitorCheckInsAPI } from '../services/api'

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

  useEffect(() => {
    if (!localStorage.getItem('sahayak-location')) { const area = getInitialArea(selectedLocation); setRegion(area.region as 'bengaluru' | 'uttara-kannada'); setTaluk(area.taluk) }
  }, [selectedLocation])

  useEffect(() => {
    if (!open) return
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.body.style.overflow = previousOverflow
      if (closeTimer.current !== null) window.clearTimeout(closeTimer.current)
    }
  }, [open])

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
      setError(submitError instanceof Error ? submitError.message : 'We could not save your visit. Please try again.')
    } finally {
      setSaving(false)
    }
  }

  const dismiss = () => {
    if (saving || closing) return
    sessionStorage.setItem('sahayak-welcome-session-complete', 'true')
    setClosing(true)
    closeTimer.current = window.setTimeout(() => setOpen(false), 320)
  }

  return createPortal(
    <div className={`sahayak-welcome-backdrop${closing ? ' is-closing' : ''}`} onAnimationEnd={event => {
      if (event.target === event.currentTarget && closing) setOpen(false)
    }}>
      <section className={`sahayak-welcome-card${success ? ' is-success' : ''}`} role="dialog" aria-modal="true" aria-labelledby="sahayak-welcome-title" aria-describedby="sahayak-welcome-description">
        {!success && <button type="button" className="sahayak-welcome-dismiss" onClick={dismiss} aria-label="Close welcome popup">×</button>}
        <div className="sahayak-welcome-brand">
          <span className="sahayak-welcome-mark" aria-hidden="true">ಸ</span>
          <span><strong>Saha-yak</strong><small>Discover · Connect · Grow</small></span>
        </div>
        <div className="sahayak-welcome-intro">
          <span className="sahayak-welcome-eyebrow">YOUR LOCAL MARKETPLACE</span>
          <h1 id="sahayak-welcome-title">{success ? `You're In, ${name.trim().split(/\s+/)[0]}! 🎉` : (lang === 'kn' ? 'ಸಹಾಯಕಕ್ಕೆ ಸ್ವಾಗತ!' : 'Welcome to Saha-yak!')}</h1>
          <p id="sahayak-welcome-description">{success
            ? 'Welcome to Saha-yak. Your local discoveries, services and property connections start here.'
            : (lang === 'kn' ? 'ನಿಮ್ಮ ಸ್ಥಳೀಯ ಸೇವೆಗಳು, ಆಸ್ತಿಗಳು ಮತ್ತು ಅನುಭವಗಳನ್ನು ಅನ್ವೇಷಿಸಿ.' : 'Discover services, properties and experiences near you.')}</p>
        </div>
        {success ? (
          <div className="sahayak-welcome-success-wrap">
            <div className="sahayak-welcome-confetti" aria-hidden="true"><i /><i /><i /><i /><i /><i /><i /><i /></div>
            <div className="sahayak-welcome-success" role="status">
              <span className="sahayak-welcome-success-check" aria-hidden="true">✓</span>
              <span className="sahayak-welcome-success-copy"><strong>You're all set!</strong><small>Let's explore Saha-yak together.</small></span>
            </div>
            <div className="sahayak-welcome-location-chip"><span aria-hidden="true">⌖</span><span>Exploring from <strong>{location.trim()}</strong></span></div>
          </div>
        ) : (
          <form onSubmit={submit} noValidate>
            <label className="sahayak-welcome-field" htmlFor="sahayak-welcome-name">
              <span>{lang === 'kn' ? 'ನಿಮ್ಮ ಹೆಸರು' : 'Your name'}</span>
              <input id="sahayak-welcome-name" autoFocus autoComplete="name" minLength={2} maxLength={80} required value={name} onChange={event => { setName(event.target.value); setError('') }} placeholder={lang === 'kn' ? 'ನಿಮ್ಮ ಹೆಸರು ನಮೂದಿಸಿ' : 'Enter your full name'} />
            </label>
            <label className="sahayak-welcome-field" htmlFor="sahayak-welcome-region">
              <span>{lang === 'kn' ? 'ನಿಮ್ಮ ಜಿಲ್ಲೆ / ಪ್ರದೇಶ' : 'Your city or district'}</span>
              <select id="sahayak-welcome-region" autoComplete="address-level2" required value={region} onChange={event => { setRegion(event.target.value as 'bengaluru' | 'uttara-kannada'); setTaluk(''); setError('') }}>
                <option value="bengaluru">{lang === 'kn' ? 'ಬೆಂಗಳೂರು' : 'Bangalore'}</option>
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
            {error && <p className="sahayak-welcome-error" role="alert">{error}</p>}
            <button type="submit" className="sahayak-welcome-submit" disabled={saving}>
              {saving ? 'Saving your details…' : (lang === 'kn' ? 'ಪ್ರಾರಂಭಿಸಿ' : 'Let’s Explore')}
              <span aria-hidden="true">{saving ? '…' : '→'}</span>
            </button>
            <p className="sahayak-welcome-note">Just two details. No phone number, email or GPS permission needed.</p>
            <button type="button" className="sahayak-welcome-skip" onClick={dismiss} disabled={saving}>Maybe later</button>
          </form>
        )}
      </section>
    </div>,
    document.body
  )
}
