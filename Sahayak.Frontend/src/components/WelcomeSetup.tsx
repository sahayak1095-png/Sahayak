import { useEffect, useState, type FormEvent } from 'react'
import { createPortal } from 'react-dom'
import { useLanguage } from '../contexts/LanguageContext'

type Props = { selectedLocation: string; onLocationChange: (location: string) => void }

export default function WelcomeSetup({ selectedLocation, onLocationChange }: Props) {
  const { lang, setLang } = useLanguage()
  const [name, setName] = useState(() => localStorage.getItem('sahayak-guest-name') || '')
  const [location, setLocation] = useState(selectedLocation)
  const [open, setOpen] = useState(() => localStorage.getItem('sahayak-welcome-complete') !== 'true')
  const [error, setError] = useState('')
  const [detecting, setDetecting] = useState(false)
  const [locationMessage, setLocationMessage] = useState('')

  useEffect(() => { setLocation(selectedLocation) }, [selectedLocation])

  useEffect(() => {
    if (!open) return
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => { document.body.style.overflow = previousOverflow }
  }, [open])
  if (!open) return null

  const detectLocation = () => {
    if (!navigator.geolocation) {
      setLocationMessage(lang === 'kn' ? 'ಈ ಸಾಧನದಲ್ಲಿ ಸ್ಥಳ ಪತ್ತೆ ಲಭ್ಯವಿಲ್ಲ. ದಯವಿಟ್ಟು ಸ್ಥಳವನ್ನು ನಮೂದಿಸಿ.' : 'Location detection is unavailable. Please enter your city or town.')
      return
    }
    setDetecting(true)
    setError('')
    setLocationMessage(lang === 'kn' ? 'ನಿಮ್ಮ ಸ್ಥಳವನ್ನು ಪತ್ತೆಹಚ್ಚಲಾಗುತ್ತಿದೆ…' : 'Finding your location…')
    navigator.geolocation.getCurrentPosition(async position => {
      try {
        const { latitude, longitude } = position.coords
        const response = await fetch(`https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${latitude}&lon=${longitude}&zoom=10&addressdetails=1`, {
          headers: { Accept: 'application/json' }
        })
        if (!response.ok) throw new Error('Location lookup failed')
        const result = await response.json()
        const address = result.address || {}
        const detectedCity = address.city || address.town || address.village || address.municipality || address.suburb || address.county || address.state_district
        if (!detectedCity) throw new Error('Could not identify city')
        setLocation(detectedCity)
        setLocationMessage(lang === 'kn' ? `ಪತ್ತೆಯಾದ ಸ್ಥಳ: ${detectedCity}` : `Detected: ${detectedCity}`)
      } catch {
        setLocationMessage(lang === 'kn' ? 'ಸ್ಥಳ ಪತ್ತೆಯಾಗಲಿಲ್ಲ. ದಯವಿಟ್ಟು ನಿಮ್ಮ ನಗರವನ್ನು ನಮೂದಿಸಿ.' : 'Could not identify your city. Please enter it manually.')
      } finally {
        setDetecting(false)
      }
    }, geoError => {
      setDetecting(false)
      const message = geoError.code === geoError.PERMISSION_DENIED
        ? (lang === 'kn' ? 'ಸ್ಥಳ ಅನುಮತಿ ನೀಡಲಾಗಿಲ್ಲ. ಕೆಳಗೆ ನಿಮ್ಮ ನಗರವನ್ನು ನಮೂದಿಸಿ.' : 'Location permission was denied. Enter your city below instead.')
        : (lang === 'kn' ? 'ಸ್ಥಳ ಪತ್ತೆಯಾಗಲಿಲ್ಲ. ಕೆಳಗೆ ನಿಮ್ಮ ನಗರವನ್ನು ನಮೂದಿಸಿ.' : 'Could not detect your location. Enter your city below instead.')
      setLocationMessage(message)
    }, { enableHighAccuracy: false, timeout: 10000, maximumAge: 300000 })
  }

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const cleanName = name.trim()
    const cleanLocation = location.trim()
    if (cleanName.length < 2 || cleanName.length > 80) {
      setError(lang === 'kn' ? 'ದಯವಿಟ್ಟು ನಿಮ್ಮ ಹೆಸರನ್ನು ನಮೂದಿಸಿ.' : 'Please enter your name (2–80 characters).')
      return
    }
    if (!cleanLocation) {
      setError(lang === 'kn' ? 'ನಿಮ್ಮ ಸ್ಥಳವನ್ನು ಆಯ್ಕೆಮಾಡಿ.' : 'Please enter your city or town.')
      return
    }
    localStorage.setItem('sahayak-guest-name', cleanName)
    localStorage.setItem('sahayak-location', cleanLocation)
    localStorage.setItem('sahayak-welcome-complete', 'true')
    window.dispatchEvent(new Event('sahayak-welcome-complete'))
    onLocationChange(cleanLocation)
    setOpen(false)
  }

  return createPortal(<div className="sahayak-welcome-backdrop">
    <section className="sahayak-welcome-card" role="dialog" aria-modal="true" aria-labelledby="sahayak-welcome-title">
      <div className="sahayak-welcome-brand"><span className="sahayak-welcome-mark">ಸ</span><span><strong>Saha-yak</strong><small>Discover · Connect · Grow</small></span></div>
      <div className="sahayak-welcome-intro"><span className="sahayak-welcome-eyebrow">YOUR LOCAL MARKETPLACE</span><h1 id="sahayak-welcome-title">{lang === 'kn' ? 'ಸಹಾಯಕಕ್ಕೆ ಸ್ವಾಗತ!' : 'Welcome to Saha-yak!'}</h1><p>{lang === 'kn' ? 'ನಿಮ್ಮ ಸ್ಥಳೀಯ ಸೇವೆಗಳು, ಆಸ್ತಿಗಳು ಮತ್ತು ಅನುಭವಗಳನ್ನು ಅನ್ವೇಷಿಸಿ.' : 'Discover services, properties and experiences near you.'}</p></div>
      <form onSubmit={submit}>
        <label className="sahayak-welcome-field"><span>{lang === 'kn' ? 'ನಿಮ್ಮ ಹೆಸರು' : 'What should we call you?'}</span><input autoFocus autoComplete="given-name" maxLength={80} value={name} onChange={event => setName(event.target.value)} placeholder={lang === 'kn' ? 'ನಿಮ್ಮ ಹೆಸರು ನಮೂದಿಸಿ' : 'Enter your name'} /></label>
        <div className="sahayak-welcome-field">
          <span>{lang === 'kn' ? 'ನಿಮ್ಮ ಸ್ಥಳ' : 'Choose your location'}</span>
          <button type="button" className="sahayak-welcome-location-detect" onClick={detectLocation} disabled={detecting} aria-busy={detecting}>
            <span aria-hidden="true">⌖</span>{detecting ? (lang === 'kn' ? 'ಪತ್ತೆಹಚ್ಚಲಾಗುತ್ತಿದೆ…' : 'Detecting location…') : (lang === 'kn' ? 'ನನ್ನ ಪ್ರಸ್ತುತ ಸ್ಥಳ ಬಳಸಿ' : 'Use my current location')}
          </button>
          <input list="sahayak-welcome-locations" value={location} onChange={event => { setLocation(event.target.value); setLocationMessage('') }} placeholder={lang === 'kn' ? 'ನಗರ ಅಥವಾ ಪಟ್ಟಣವನ್ನು ನಮೂದಿಸಿ' : 'Or enter your city or town'} />
          <datalist id="sahayak-welcome-locations"><option value="Bengaluru"/><option value="Honnavar"/><option value="Kumta"/><option value="Bhatkal"/><option value="Gokarna"/><option value="Karwar"/><option value="Mangaluru"/><option value="Udupi"/></datalist>
          <small>{locationMessage || (lang === 'kn' ? 'ಸ್ವಯಂಚಾಲಿತವಾಗಿ ಪತ್ತೆಹಚ್ಚಿ ಅಥವಾ ಸ್ಥಳವನ್ನು ಕೈಯಾರೆ ನಮೂದಿಸಿ.' : 'Allow location access to fill this automatically, or type your city or town.')}</small>
        </div>
        <div className="sahayak-welcome-language"><span>{lang === 'kn' ? 'ಭಾಷೆ' : 'Language'}</span><div role="group" aria-label="Choose language"><button type="button" className={lang === 'en' ? 'active' : ''} aria-pressed={lang === 'en'} onClick={() => setLang('en')}>English</button><button type="button" className={lang === 'kn' ? 'active' : ''} aria-pressed={lang === 'kn'} onClick={() => setLang('kn')}>ಕನ್ನಡ</button></div></div>
        {error && <p className="sahayak-welcome-error" role="alert">{error}</p>}
        <button type="submit" className="sahayak-welcome-submit">{lang === 'kn' ? 'ಪ್ರಾರಂಭಿಸಿ' : 'Get Started'} <span aria-hidden="true">→</span></button>
        <p className="sahayak-welcome-note">{lang === 'kn' ? 'ನಂತರವೂ ನಿಮ್ಮ ಆಯ್ಕೆಗಳನ್ನು ಬದಲಾಯಿಸಬಹುದು.' : 'You can change these preferences anytime.'}</p>
      </form>
    </section>
  </div>, document.body)
}
