import { useEffect, useRef, useState } from 'react'
import { useLanguage } from '../contexts/LanguageContext'
import { getCurrentFirebaseUser } from '../services/firebaseAuth'
import { marketplaceAPI, type SavedAccountAddress } from '../services/api'

interface NavigationProps {
  currentPage: string
  onPageChange: (page: string) => void
  selectedLocation: string
  onLocationChange: (location: string) => void
}

const getPreferredLocation = (address: Pick<SavedAccountAddress, 'neighbourhood' | 'suburb' | 'city'>): string =>
  address.neighbourhood || address.suburb || address.city

const MENU_OPTIONS = [
  { page: 'home', labelKey: 'nav.home' },
  { page: 'services', labelKey: 'nav.services' },
  { page: 'property', labelKey: 'nav.property' }
]

type GeoStatus = 'idle' | 'locating' | 'success' | 'error'
type AddressDetails = { formattedAddress: string; houseNumber: string; road: string; neighbourhood: string; suburb: string; city: string; district: string; state: string; postcode: string; country: string; latitude: number; longitude: number }

export default function Navigation({ currentPage, onPageChange, selectedLocation, onLocationChange }: NavigationProps) {
  const { lang, setLang, t } = useLanguage()
  const [navOpen, setNavOpen] = useState(false)
  const [locationOpen, setLocationOpen] = useState(false)
  const [locationSearch, setLocationSearch] = useState('')
  const [geoStatus, setGeoStatus] = useState<GeoStatus>('idle')
  const [geoMessage, setGeoMessage] = useState('')
  const [pendingAddress, setPendingAddress] = useState<AddressDetails | null>(null)
  const accountAddressLoaded = useRef(false)
  const [savedAddress, setSavedAddress] = useState(() => {
    try { return JSON.parse(localStorage.getItem('sahayak-location-details') || 'null')?.formattedAddress || '' } catch { return '' }
  })
  const locationOptions = ['Bengaluru', 'Kumta', 'Honnavar', 'Bhatkal', 'Gokarna', 'Ankola']
  const filteredLocations = locationOptions.filter(item => item.toLowerCase().includes(locationSearch.toLowerCase()))

  useEffect(() => {
    let active = true
    const loadAccountAddress = async () => {
      if (!getCurrentFirebaseUser() || accountAddressLoaded.current) return
      accountAddressLoaded.current = true
      try {
        const cached = JSON.parse(localStorage.getItem('sahayak-location-details') || 'null') as SavedAccountAddress | null
        const profile = await marketplaceAPI.getMyProfile()
        if (!active) return
        // A location selected on this device is authoritative; never replace it during navigation.
        if (cached?.city && cached?.formattedAddress) {
          setSavedAddress(cached.formattedAddress)
          await marketplaceAPI.saveMyAddress(cached).catch(() => undefined)
          return
        }
        if (profile.savedAddress?.formattedAddress) {
          localStorage.setItem('sahayak-location-details', JSON.stringify(profile.savedAddress))
          setSavedAddress(profile.savedAddress.formattedAddress)
          onLocationChange(getPreferredLocation(profile.savedAddress))
        }
      } catch {
        // Keep the current device's selected location if the account profile is unavailable.
      }
    }
    void loadAccountAddress()
    return () => { active = false }
  }, [currentPage, onLocationChange])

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
    setPendingAddress(null)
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
        const { latitude, longitude, accuracy } = position.coords
        if (!Number.isFinite(accuracy) || accuracy > 5000) {
          setGeoStatus('error')
          setGeoMessage(lang === 'kn' ? 'GPS ಸ್ಥಳದ ನಿಖರತೆ ಸಾಕಾಗಿಲ್ಲ. Location ಸೇವೆ ಆನ್ ಮಾಡಿ ಹೊರಾಂಗಣದಲ್ಲಿ ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ.' : 'Your GPS reading is too imprecise to identify the area. Turn on device location and try again outdoors.')
          return
        }

        // Try OpenStreetMap first, then use a second reverse-geocoding source if it is unavailable.
        let a: Record<string, string> = {}
        let formattedAddress = ''
        try {
          const response = await fetch(
            `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${latitude}&lon=${longitude}&zoom=17&addressdetails=1`,
            { headers: { Accept: 'application/json' } }
          )
          if (response.ok) {
            const data = await response.json()
            a = data.address || {}
            formattedAddress = String(data.display_name || '')
          }
        } catch {
          // Continue with the fallback geocoder below.
        }

        if (!formattedAddress || !(a.neighbourhood || a.suburb || a.city || a.town || a.village || a.municipality)) {
          const fallbackResponse = await fetch(
            `https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${latitude}&longitude=${longitude}&localityLanguage=en`,
            { headers: { Accept: 'application/json' } }
          )
          if (!fallbackResponse.ok) throw new Error('reverse-geocode-failed')
          const fallback = await fallbackResponse.json()
          const locality = fallback.locality || fallback.city || fallback.localityInfo?.administrative?.[0]?.name || ''
          const subdivision = fallback.localityInfo?.administrative?.[1]?.name || ''
          a = {
            neighbourhood: fallback.locality || '',
            suburb: fallback.city || '',
            city: fallback.city || fallback.locality || '',
            state_district: subdivision,
            state: fallback.principalSubdivision || '',
            postcode: fallback.postcode || '',
            country: fallback.countryName || ''
          }
          formattedAddress = [locality, fallback.city, subdivision, fallback.principalSubdivision, fallback.countryName].filter(Boolean).filter((value, index, values) => values.indexOf(value) === index).join(', ')
        }

        const city = a.city || a.town || a.village || a.municipality || a.county || a.state_district || ''
        const details: AddressDetails = {
          formattedAddress: String(formattedAddress || [a.house_number, a.road, a.neighbourhood || a.suburb, city, a.state_district, a.state, a.postcode, a.country].filter(Boolean).join(', ')),
          houseNumber: a.house_number || '',
          road: a.road || a.pedestrian || a.residential || '',
          neighbourhood: a.neighbourhood || a.quarter || a.residential || '',
          suburb: a.suburb || a.city_district || a.hamlet || '',
          city,
          district: a.state_district || a.county || '',
          state: a.state || '',
          postcode: a.postcode || '',
          country: a.country || '',
          latitude,
          longitude
        }
        if (!details.formattedAddress || !(details.neighbourhood || details.suburb || city)) throw new Error('address-not-found')
        setPendingAddress(details)
        setGeoStatus('success')
        setGeoMessage(lang === 'kn' ? 'ಪತ್ತೆಯಾದ ವಿಳಾಸವನ್ನು ಪರಿಶೀಲಿಸಿ.' : 'Please review the detected address before confirming.')
      } catch {
        setGeoStatus('error')
        setGeoMessage(lang === 'kn' ? 'ಪೂರ್ಣ ವಿಳಾಸ ಪಡೆಯಲಾಗಲಿಲ್ಲ. ಸ್ಥಳವನ್ನು ಕೈಯಾರೆ ಆಯ್ಕೆಮಾಡಿ.' : 'Could not retrieve the full address. Please choose your area manually.')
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
    }, { enableHighAccuracy: true, timeout: 45000, maximumAge: 10000 })
  }

  const persistManualLocation = (city: string) => {
    const address: SavedAccountAddress = { formattedAddress: city, city }
    localStorage.setItem('sahayak-location-details', JSON.stringify(address))
    setSavedAddress(city)
    onLocationChange(city)
    setPendingAddress(null)
    setLocationOpen(false)
    const user = getCurrentFirebaseUser()
    if (user) {
      void marketplaceAPI.saveMyAddress(address).catch(() => {
        // Device storage remains the fallback until the account profile is available.
      })
    }
  }

  const confirmDetectedAddress = async () => {
    if (!pendingAddress) return
    const address = pendingAddress as SavedAccountAddress
    localStorage.setItem('sahayak-location-details', JSON.stringify(address))
    setSavedAddress(address.formattedAddress)
    onLocationChange(getPreferredLocation(address))
    setLocationSearch('')
    const user = getCurrentFirebaseUser()
    if (user) {
      try {
        await marketplaceAPI.saveMyAddress(address)
        setGeoMessage(lang === 'kn' ? 'ವಿಳಾಸ ನಿಮ್ಮ ಖಾತೆಗೆ ಉಳಿಸಲಾಗಿದೆ.' : 'Address saved to your account and synced across devices.')
      } catch (error) {
        setGeoStatus('error')
        setGeoMessage(error instanceof Error ? error.message : 'Address saved on this device, but account sync failed.')
        return
      }
    } else {
      setGeoMessage(lang === 'kn' ? 'ಈ ಸಾಧನದಲ್ಲಿ ಉಳಿಸಲಾಗಿದೆ. ಖಾತೆಗೆ ಉಳಿಸಲು ಸೈನ್ ಇನ್ ಮಾಡಿ.' : 'Saved on this device. Sign in to sync it to your account.')
    }
    setPendingAddress(null)
    setLocationOpen(false)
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
          <button
            className={`navlink ${['profile', 'dashboard', 'onboarding'].includes(currentPage) ? 'on' : ''}`}
            aria-current={['profile', 'dashboard', 'onboarding'].includes(currentPage) ? 'page' : undefined}
            onClick={() => handleNavigate(getCurrentFirebaseUser() ? 'profile' : 'onboarding')}
          >
            {lang === 'kn' ? 'ಪ್ರೊಫೈಲ್' : 'Profile'}
          </button>
        </nav>

        <div className="location-picker">
          <button type="button" className="location-trigger" title={savedAddress || selectedLocation} aria-label={`${lang === 'kn' ? 'ನಿಮ್ಮ ಸ್ಥಳ' : 'Your location'}: ${selectedLocation}${savedAddress ? `. ${savedAddress}` : ''}`} aria-expanded={locationOpen} aria-controls="location-panel" onClick={() => { setLocationOpen(open => !open); setLocationSearch(''); setGeoMessage(''); setGeoStatus('idle') }}>
            <span className="location-pin">⌖</span><span className="location-trigger-copy"><small>{lang === 'kn' ? 'ನಿಮ್ಮ ಸ್ಥಳ' : 'YOUR LOCATION'}</small><strong>{selectedLocation}</strong></span><span className="location-chevron" aria-hidden="true">⌄</span>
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
            {pendingAddress && <div className="location-address-review" aria-live="polite">
              <strong>{lang === 'kn' ? 'ಪತ್ತೆಯಾದ ಪೂರ್ಣ ವಿಳಾಸ' : 'Detected full address'}</strong>
              <p>{pendingAddress.formattedAddress}</p>
              <small>{pendingAddress.latitude.toFixed(6)}, {pendingAddress.longitude.toFixed(6)}</small>
              <button type="button" className="location-gps-button" onClick={confirmDetectedAddress}>{lang === 'kn' ? 'ಈ ವಿಳಾಸ ದೃಢೀಕರಿಸಿ' : 'Confirm and use this address'}</button>
            </div>}
            <input className="location-search" value={locationSearch} onChange={event => setLocationSearch(event.target.value)} placeholder={lang === 'kn' ? 'ನಗರ ಅಥವಾ ಊರನ್ನು ಹುಡುಕಿ' : 'Search city or town'} autoFocus />
            <div className="location-options">
              {filteredLocations.map(item => <button type="button" key={item} className={selectedLocation === item ? 'selected' : ''} onClick={() => persistManualLocation(item)}><span>⌖</span>{item}<b>{selectedLocation === item ? '✓' : '→'}</b></button>)}
              {filteredLocations.length === 0 && locationSearch.trim() && <button type="button" className="location-custom" onClick={() => persistManualLocation(locationSearch.trim())}>{lang === 'kn' ? 'ಈ ಸ್ಥಳ ಬಳಸಿ' : 'Use'} “{locationSearch}”</button>}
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
