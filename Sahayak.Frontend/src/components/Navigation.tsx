import { useEffect, useState } from 'react'
import { useLanguage } from '../contexts/LanguageContext'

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

export default function Navigation({ currentPage, onPageChange, selectedLocation, onLocationChange }: NavigationProps) {
  const { lang, setLang, t } = useLanguage()
  const [navOpen, setNavOpen] = useState(false)
  const [locationOpen, setLocationOpen] = useState(false)
  const [locationSearch, setLocationSearch] = useState('')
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
          {MENU_OPTIONS.map(option => (
            <button
              key={option.page}
              className={`navlink ${currentPage === option.page ? 'on' : ''}`}
              aria-current={currentPage === option.page ? 'page' : undefined}
              onClick={() => handleNavigate(option.page)}
            >
              {t(option.labelKey)}
            </button>
          ))}
        </nav>

        <button className="nav-cta" onClick={() => handleNavigate('onboarding')}>
          {t('nav.getStarted')}
        </button>

        <div className="location-picker">
          <button type="button" className="location-trigger" aria-expanded={locationOpen} aria-controls="location-panel" onClick={() => { setLocationOpen(open => !open); setLocationSearch('') }}>
            <span className="location-pin">⌖</span><span className="location-trigger-copy"><small>{lang === 'kn' ? 'ನಿಮ್ಮ ಸ್ಥಳ' : 'YOUR LOCATION'}</small><strong>{selectedLocation}</strong></span><span aria-hidden="true">⌄</span>
          </button>
          {locationOpen && <div className="location-panel" id="location-panel">
            <div className="location-panel-heading"><strong>{lang === 'kn' ? 'ಸ್ಥಳ ಆಯ್ಕೆಮಾಡಿ' : 'Choose your location'}</strong><button type="button" aria-label="Close location selector" onClick={() => setLocationOpen(false)}>×</button></div>
            <p>{lang === 'kn' ? 'ನಿಮ್ಮ ಹತ್ತಿರದ ಸೇವೆಗಳು ಮತ್ತು ಆಸ್ತಿ ಪಟ್ಟಿಗಳನ್ನು ತೋರಿಸುತ್ತೇವೆ.' : 'We’ll show services and property listings around your selected area.'}</p>
            <input className="location-search" value={locationSearch} onChange={event => setLocationSearch(event.target.value)} placeholder={lang === 'kn' ? 'ನಗರ ಅಥವಾ ಊರನ್ನು ಹುಡುಕಿ' : 'Search city or town'} autoFocus />
            <div className="location-options">
              {filteredLocations.map(item => <button type="button" key={item} className={selectedLocation === item ? 'selected' : ''} onClick={() => { onLocationChange(item); setLocationOpen(false) }}><span>⌖</span>{item}<b>{selectedLocation === item ? '✓' : '→'}</b></button>)}
              {filteredLocations.length === 0 && <button type="button" className="location-custom" onClick={() => { onLocationChange(locationSearch.trim()); setLocationOpen(false) }}>{lang === 'kn' ? 'ಈ ಸ್ಥಳ ಬಳಸಿ' : 'Use'} “{locationSearch}”</button>}
            </div>
            <small className="location-coverage">{lang === 'kn' ? 'ಪ್ರಸ್ತುತ ವ್ಯಾಪ್ತಿ: ಬೆಂಗಳೂರು ಮತ್ತು ಉತ್ತರ ಕನ್ನಡ' : 'Current coverage: Bengaluru & Uttara Kannada'}</small>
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
