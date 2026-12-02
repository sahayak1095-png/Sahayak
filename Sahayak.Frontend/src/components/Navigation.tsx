import { useEffect, useState } from 'react'
import { useLanguage } from '../contexts/LanguageContext'
import { getCurrentFirebaseUser } from '../services/firebaseAuth'

interface NavigationProps {
  currentPage: string
  onPageChange: (page: string) => void
  selectedLocation: string
  onLocationChange: (location: string) => void
}

const MENU_OPTIONS = [
  { page: 'home', labelKey: 'nav.home' },
  { page: 'services', labelKey: 'nav.services' },
  { page: 'request', labelKey: 'nav.bookService' },
  { page: 'property', labelKey: 'nav.property' },
  { page: 'onboarding', labelKey: 'nav.getStarted' }
]

type GeoStatus = 'idle' | 'locating' | 'success' | 'error'

export default function Navigation({ currentPage, onPageChange, selectedLocation, onLocationChange }: NavigationProps) {
  const { lang, setLang, t } = useLanguage()
  const [navOpen, setNavOpen] = useState(false)
  const [locationOpen, setLocationOpen] = useState(false)
  const [locationSearch, setLocationSearch] = useState('')
  const [geoStatus, setGeoStatus] = useState<GeoStatus>('idle')
  const [geoMessage, setGeoMessage] = useState('')
  const locationOptions = ['Bengaluru', 'Kumta', 'Honnavar', 'Bhatkal', 'Gokarna', 'Ankola']
  const filteredLocations = locationOptions.filter(item => item.toLowerCase().includes(locationSearch.toLowerCase()))

  useEffect(() => {
    if (!navOpen) return
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setNavOpen(false)
    }
    window.addEventListener('keydown', closeOnEscape)
    return () => window.removeEventListener('keydown', closeOnEscape)
  }, [navOpen])

  const handleNavigate = (page: string) => {
    onPageChange(page)
    setNavOpen(false)
  }

  const detectCurrentLocation = () => {
    setGeoMessage('')
    if (!('geolocation' in navigator)) {
      setGeoStatus('error')
      setGeoMessage(lang === 'kn' ? 'ಈ ಸಾಧನದಲ್ಲಿ ಸ್ಥಳ ಪತ್ತೆ ಲಭ್ಯವಿಲ್ಲ.' : 'Location detection is not available in this browser.')
      return
    }
    if (!window.isSecureContext) {
      setGeoStatus('error')
      setGeoMessage(lang === 'kn' ? 'GPS ಬಳಸಲು ಸುರಕ್ಷಿತ HTTPS ಸಂಪರ್ಕ ಅಗತ್ಯ.' : 'GPS requires a secure HTTPS connection.')
      return
    }

    setGeoStatus('locating')
    navigator.geolocation.getCurrentPosition(async position => {
      try {
        const { latitude, longitude } = position.coords
        const response = await fetch(
          `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${latitude}&lon=${longitude}&zoom=10&addressdetails=1`,
          { headers: { Accept: 'application/json' } }
        )
        if (!response.ok) throw new Error('reverse-geocode-failed')
        const data = await response.json()
        const address = data.address || {}
        const detectedPlace = address.city || address.town || address.village || address.municipality || address.suburb || address.county || address.state_district
        if (!detectedPlace || typeof detectedPlace !== 'string') throw new Error('place-not-found')
        const cleanPlace = detectedPlace.trim()
        onLocationChange(cleanPlace)
        setLocationSearch('')
        setGeoStatus('success')
        setGeoMessage(lang === 'kn' ? `ನಿಮ್ಮ ಸ್ಥಳ: ${cleanPlace}` : `Location detected: ${cleanPlace}`)
      } catch {
        setGeoStatus('error')
        setGeoMessage(lang === 'kn' ? 'ಸ್ಥಳದ ಹೆಸರನ್ನು ಪಡೆಯಲಾಗಲಿಲ್ಲ. ಪಟ್ಟಿಯಿಂದ ಆಯ್ಕೆಮಾಡಿ.' : 'Could not identify your town. Please choose it from the list.')
      }
    }, error => {
      setGeoStatus('error')
      if (error.code === error.PERMISSION_DENIED) {
        setGeoMessage(lang === 'kn' ? 'ಸ್ಥಳ ಅನುಮತಿ ನಿರಾಕರಿಸಲಾಗಿದೆ. ಬ್ರೌಸರ್ ಸೆಟ್ಟಿಂಗ್‌ಗಳಲ್ಲಿ ಅನುಮತಿಸಿ.' : 'Location permission was denied. Allow it in your browser settings and try again.')
      } else if (error.code === error.TIMEOUT) {
        setGeoMessage(lang === 'kn' ? 'ಸ್ಥಳ ಪತ್ತೆ ಸಮಯ ಮೀರಿದೆ. ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ.' : 'Location request timed out. Please try again.')
      } else {
        setGeoMessage(lang === 'kn' ? 'ನಿಮ್ಮ ಸ್ಥಳವನ್ನು ಪಡೆಯಲಾಗಲಿಲ್ಲ. GPS ಆನ್ ಮಾಡಿ ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ.' : 'Could not get your location. Turn on device location and try again.')
      }
    }, { enableHighAccuracy: false, timeout: 12000, maximumAge: 300000 })
  }

  return (
    <div className="nav">
      <button className="brand" onClick={() => handleNavigate('home')} aria-label="Sahayak home">
        <div className="brand-mark">ಸ</div>
        <div className="brand-copy">
          <span className="brand-name">{t('brand.name')}</span>
          <span className="brand-sub">{t('brand.sub')}</span>
        </div>
      </button>

      <div className="controls">
        <button
          className={`hamburger ${navOpen ? 'open' : ''}`}
          aria-label={t('nav.menu')}
          aria-expanded={navOpen}
          aria-controls="main-nav"
          onClick={() => setNavOpen(open => !open)}
        >
          <span className="menu-icon" aria-hidden="true">{navOpen ? '×' : '☰'}</span>
          <span className="menu-label">{t('nav.menu')}</span>
        </button>

        <nav className={`nav-links ${navOpen ? 'open' : ''}`} id="main-nav" aria-label={lang === 'kn' ? 'ಮುಖ್ಯ ನ್ಯಾವಿಗೇಶನ್' : 'Main navigation'}>
          {[...MENU_OPTIONS, ...(getCurrentFirebaseUser() ? [{ page: 'dashboard', labelKey: '' }] : [])].map(option => (
            <button
              key={option.page}
              className={`navlink ${currentPage === option.page ? 'on' : ''}`}
              aria-current={currentPage === option.page ? 'page' : undefined}
              onClick={() => handleNavigate(option.page)}
            >
              {option.page === 'dashboard' ? (lang === 'kn' ? 'ನನ್ನ ಡ್ಯಾಶ್‌ಬೋರ್ಡ್' : 'My dashboard') : t(option.labelKey)}
            </button>
          ))}
        </nav>

        <button className="nav-cta" onClick={() => handleNavigate('onboarding')}>
          {t('nav.getStarted')}
        </button>

        <div className="location-picker">
          <button type="button" className="location-trigger" aria-expanded={locationOpen} aria-controls="location-panel" onClick={() => { setLocationOpen(open => !open); setLocationSearch(''); setGeoMessage(''); setGeoStatus('idle') }}>
            <span className="location-pin">⌖</span><span className="location-trigger-copy"><small>{lang === 'kn' ? 'ನಿಮ್ಮ ಸ್ಥಳ' : 'YOUR LOCATION'}</small><strong>{selectedLocation}</strong></span><span aria-hidden="true">⌄</span>
          </button>
          {locationOpen && <div className="location-panel" id="location-panel">
            <div className="location-panel-heading"><strong>{lang === 'kn' ? 'ಸ್ಥಳ ಆಯ್ಕೆಮಾಡಿ' : 'Choose your location'}</strong><button type="button" aria-label="Close location selector" onClick={() => setLocationOpen(false)}>×</button></div>
            <p>{lang === 'kn' ? 'ನಿಮ್ಮ ಹತ್ತಿರದ ಸೇವೆಗಳು ಮತ್ತು ಆಸ್ತಿ ಪಟ್ಟಿಗಳನ್ನು ತೋರಿಸುತ್ತೇವೆ.' : 'We’ll show services and property listings around your selected area.'}</p>
            <button type="button" className="location-gps-button" onClick={detectCurrentLocation} disabled={geoStatus === 'locating'}>
              <span aria-hidden="true">{geoStatus === 'locating' ? '◌' : '◎'}</span>
              {geoStatus === 'locating'
                ? (lang === 'kn' ? 'ನಿಮ್ಮ ಸ್ಥಳ ಪತ್ತೆ ಮಾಡಲಾಗುತ್ತಿದೆ…' : 'Detecting your location…')
                : (lang === 'kn' ? 'ನನ್ನ ಪ್ರಸ್ತುತ ಸ್ಥಳ ಬಳಸಿ' : 'Use my current location')}
            </button>
            {geoMessage && <p className={`location-gps-message ${geoStatus}`} role="status">{geoMessage}</p>}
            <input className="location-search" value={locationSearch} onChange={event => setLocationSearch(event.target.value)} placeholder={lang === 'kn' ? 'ನಗರ ಅಥವಾ ಊರನ್ನು ಹುಡುಕಿ' : 'Search city or town'} autoFocus />
            <div className="location-options">
              {filteredLocations.map(item => <button type="button" key={item} className={selectedLocation === item ? 'selected' : ''} onClick={() => { onLocationChange(item); setLocationOpen(false) }}><span>⌖</span>{item}<b>{selectedLocation === item ? '✓' : '→'}</b></button>)}
              {filteredLocations.length === 0 && locationSearch.trim() && <button type="button" className="location-custom" onClick={() => { onLocationChange(locationSearch.trim()); setLocationOpen(false) }}>{lang === 'kn' ? 'ಈ ಸ್ಥಳ ಬಳಸಿ' : 'Use'} “{locationSearch}”</button>}
            </div>
            <small className="location-coverage">{lang === 'kn' ? 'ಪ್ರಸ್ತುತ ವ್ಯಾಪ್ತಿ: ಬೆಂಗಳೂರು ಮತ್ತು ಉತ್ತರ ಕನ್ನಡ' : 'Current coverage: Bengaluru & Uttara Kannada'}</small>
            <small className="location-attribution">Location names by OpenStreetMap contributors</small>
          </div>}
        </div>
        <div className="language-picker">
          <select value={lang} onChange={event => setLang(event.target.value as 'en' | 'kn')} aria-label="Select language">
            <option value="en">English</option>
            <option value="kn">ಕನ್ನಡ</option>
          </select>
        </div>
      </div>
    </div>
  )
}
