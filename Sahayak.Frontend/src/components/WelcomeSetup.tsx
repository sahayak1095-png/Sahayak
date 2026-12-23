import { useEffect, useState, type FormEvent } from 'react'
import { createPortal } from 'react-dom'
import { useLanguage } from '../contexts/LanguageContext'
import { visitorCheckInsAPI } from '../services/api'

type Props = { selectedLocation: string; onLocationChange: (location: string) => void }

export default function WelcomeSetup({ selectedLocation, onLocationChange }: Props) {
  const { lang, setLang } = useLanguage()
  const [name, setName] = useState(() => localStorage.getItem('sahayak-guest-name') || '')
  const [location, setLocation] = useState(selectedLocation)
  const [open, setOpen] = useState(() => sessionStorage.getItem('sahayak-welcome-session-complete') !== 'true')
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  const [success, setSuccess] = useState(false)

  useEffect(() => { setLocation(selectedLocation) }, [selectedLocation])

  useEffect(() => {
    if (!open) return
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => { document.body.style.overflow = previousOverflow }
  }, [open])
  if (!open) return null

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (saving) return
    const cleanName = name.trim()
    const cleanLocation = location.trim()
    if (cleanName.length < 2 || cleanName.length > 80) {
      setError(lang === 'kn' ? 'ದಯವಿಟ್ಟು ನಿಮ್ಮ ಹೆಸರನ್ನು ನಮೂದಿಸಿ.' : 'Please enter your name (2–80 characters).')
      return
    }
    if (!cleanLocation) {
      setError(lang === 'kn' ? 'ನಿಮ್ಮ ಸ್ಥಳವನ್ನು ನಮೂದಿಸಿ.' : 'Please enter your location.')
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
      window.setTimeout(() => setOpen(false), 1500)
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : 'We could not save your visit. Please try again.')
    } finally {
      setSaving(false)
    }
  }

  return createPortal(<div className="sahayak-welcome-backdrop">
    <section className="sahayak-welcome-card" role="dialog" aria-modal="true" aria-labelledby="sahayak-welcome-title">
      <div className="sahayak-welcome-brand"><span className="sahayak-welcome-mark">ಸ</span><span><strong>Saha-yak</strong><small>Discover · Connect · Grow</small></span></div>
      <div className="sahayak-welcome-intro"><span className="sahayak-welcome-eyebrow">YOUR LOCAL MARKETPLACE</span><h1 id="sahayak-welcome-title">{success ? 'Welcome to Saha-yak! 🎉' : (lang === 'kn' ? 'ಸಹಾಯಕಕ್ಕೆ ಸ್ವಾಗತ!' : 'Welcome to Saha-yak!')}</h1><p>{success ? 'You’re now part of our community. Discover local services, explore beautiful places, find properties and connect with people around you.' : (lang === 'kn' ? 'ನಿಮ್ಮ ಸ್ಥಳೀಯ ಸೇವೆಗಳು, ಆಸ್ತಿಗಳು ಮತ್ತು ಅನುಭವಗಳನ್ನು ಅನ್ವೇಷಿಸಿ.' : 'Discover services, properties and experiences near you.')}</p></div>
      {success ? <div className="sahayak-welcome-success" role="status">✓ Saved successfully. Getting things ready…</div> : <form onSubmit={submit}>
        <label className="sahayak-welcome-field"><span>{lang === 'kn' ? 'ನಿಮ್ಮ ಹೆಸರು' : 'What should we call you?'}</span><input autoFocus autoComplete="given-name" maxLength={80} value={name} onChange={event => setName(event.target.value)} placeholder={lang === 'kn' ? 'ನಿಮ್ಮ ಹೆಸರು ನಮೂದಿಸಿ' : 'Enter your name'} /></label>
        <div className="sahayak-welcome-field">
          <span>{lang === 'kn' ? 'ನಿಮ್ಮ ಸ್ಥಳ' : 'Choose your location'}</span>
          <input list="sahayak-welcome-locations" value={location} onChange={event => setLocation(event.target.value)} placeholder={lang === 'kn' ? 'ನಗರ ಅಥವಾ ಪಟ್ಟಣವನ್ನು ನಮೂದಿಸಿ' : 'Or enter your city or town'} />
          <datalist id="sahayak-welcome-locations"><option value="Bengaluru"/><option value="Honnavar"/><option value="Kumta"/><option value="Bhatkal"/><option value="Gokarna"/><option value="Karwar"/><option value="Mangaluru"/><option value="Udupi"/></datalist>
          <small>{lang === 'kn' ? 'ದಯವಿಟ್ಟು ನಿಮ್ಮ ನಗರ ಅಥವಾ ಪಟ್ಟಣವನ್ನು ನಮೂದಿಸಿ.' : 'Enter your city or town. You can change it anytime.'}</small>
        </div>
        <div className="sahayak-welcome-language"><span>{lang === 'kn' ? 'ಭಾಷೆ' : 'Language'}</span><div role="group" aria-label="Choose language"><button type="button" className={lang === 'en' ? 'active' : ''} aria-pressed={lang === 'en'} onClick={() => setLang('en')}>English</button><button type="button" className={lang === 'kn' ? 'active' : ''} aria-pressed={lang === 'kn'} onClick={() => setLang('kn')}>ಕನ್ನಡ</button></div></div>
        {error && <p className="sahayak-welcome-error" role="alert">{error}</p>}
        <button type="submit" className="sahayak-welcome-submit" disabled={saving}>{saving ? 'Saving your visit…' : (lang === 'kn' ? 'ಪ್ರಾರಂಭಿಸಿ' : 'Get Started')} <span aria-hidden="true">→</span></button>
        <p className="sahayak-welcome-note">{lang === 'kn' ? 'ನಂತರವೂ ನಿಮ್ಮ ಆಯ್ಕೆಗಳನ್ನು ಬದಲಾಯಿಸಬಹುದು.' : 'You can change these preferences anytime.'}</p>
      </form>}
    </section>
  </div>, document.body)
}
