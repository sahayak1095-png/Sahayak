import { useEffect, useRef, useState } from 'react'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import { useLanguage } from '../contexts/LanguageContext'
import NotificationCenter from './NotificationCenter'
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
type AddressDetails = { formattedAddress: string; houseNumber: string; road: string; neighbourhood: string; suburb: string; city: string; district: string; state: string; postcode: string; country: string; latitude: number; longitude: number; accuracyMeters: number }

type ReverseGeocodeAddress = Record<string, string>
type LocationSearchResult = { place_id: string | number; display_name: string; lat: string; lon: string; address?: ReverseGeocodeAddress }

type ConfirmMapProps = { latitude: number; longitude: number; onMove: (latitude: number, longitude: number) => void; lang: string; initialZoom?: number }

function ConfirmLocationMap({ latitude, longitude, onMove, lang, initialZoom = 17 }: ConfirmMapProps) {
  const mapElement = useRef<HTMLDivElement>(null)
  const mapInstance = useRef<any>(null)
  const markerInstance = useRef<any>(null)
  const onMoveRef = useRef(onMove)
  onMoveRef.current = onMove

  useEffect(() => {
    if (!mapElement.current || mapInstance.current) return
    const map = L.map(mapElement.current, { zoomControl: true, scrollWheelZoom: false }).setView([latitude, longitude], initialZoom)
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
    }).addTo(map)
    const pin = L.divIcon({ className: 'sahayak-map-pin', html: '<span></span>', iconSize: [28, 36], iconAnchor: [14, 34] })
    const marker = L.marker([latitude, longitude], { icon: pin, draggable: true }).addTo(map)
    marker.on('dragend', () => {
      const point = marker.getLatLng()
      onMoveRef.current(point.lat, point.lng)
    })
    map.on('click', (event: { latlng: { lat: number; lng: number } }) => {
      marker.setLatLng(event.latlng)
      onMoveRef.current(event.latlng.lat, event.latlng.lng)
    })
    mapInstance.current = map
    markerInstance.current = marker
    window.setTimeout(() => map.invalidateSize(), 80)
    return () => { map.remove(); mapInstance.current = null; markerInstance.current = null }
  }, [])

  useEffect(() => {
    if (!mapInstance.current || !markerInstance.current) return
    markerInstance.current.setLatLng([latitude, longitude])
    mapInstance.current.setView([latitude, longitude], Math.max(mapInstance.current.getZoom(), 16))
  }, [latitude, longitude])

  return <div className="location-map-wrap">
    <div className="location-map" ref={mapElement} role="application" aria-label={lang === 'kn' ? 'ಸ್ಥಳದ ನಕ್ಷೆ. ಪಿನ್ ಸರಿಸಲು ಎಳೆಯಿರಿ ಅಥವಾ ನಕ್ಷೆಯನ್ನು ಒತ್ತಿರಿ.' : 'Location map. Drag the pin or tap the map to adjust your location.'} />
    <small>{lang === 'kn' ? 'ಸರಿಯಾದ ಸ್ಥಳಕ್ಕೆ ಪಿನ್ ಎಳೆಯಿರಿ ಅಥವಾ ನಕ್ಷೆಯಲ್ಲಿ ಒತ್ತಿರಿ.' : 'Drag the pin or tap the map to fine-tune your exact location.'}</small>
  </div>
}

const readBestLocation = (): Promise<GeolocationPosition> => new Promise((resolve, reject) => {
  if (!navigator.geolocation) { reject(new Error('geolocation-unavailable')); return }
  const readings: GeolocationPosition[] = []
  let watchId: number | undefined
  let settled = false
  const finish = (position?: GeolocationPosition, error?: GeolocationPositionError) => {
    if (settled) return
    settled = true
    if (watchId !== undefined) navigator.geolocation.clearWatch(watchId)
    window.clearTimeout(timer)
    if (position) resolve(position)
    else if (readings.length) resolve(readings.reduce((best, item) => item.coords.accuracy < best.coords.accuracy ? item : best))
    else reject(error || new Error('location-unavailable'))
  }
  const timer = window.setTimeout(() => finish(), 18000)
  watchId = navigator.geolocation.watchPosition(position => {
    if (!Number.isFinite(position.coords.accuracy)) return
    readings.push(position)
    const best = readings.reduce((current, item) => item.coords.accuracy < current.coords.accuracy ? item : current)
    // Give the device a chance to improve its fix; stop early once two good readings agree on quality.
    if ((readings.length >= 2 && best.coords.accuracy <= 120) || readings.length >= 4) finish(best)
  }, error => {
    if (error.code === error.PERMISSION_DENIED || readings.length === 0) finish(undefined, error)
    else finish()
  }, { enableHighAccuracy: true, timeout: 18000, maximumAge: 0 })
})

const reverseGeocode = async (latitude: number, longitude: number): Promise<{ address: ReverseGeocodeAddress; formattedAddress: string }> => {
  try {
    const response = await fetch(`https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${latitude}&lon=${longitude}&zoom=18&addressdetails=1`, { headers: { Accept: 'application/json' } })
    if (response.ok) {
      const data = await response.json()
      const address = (data.address || {}) as ReverseGeocodeAddress
      const city = address.city || address.town || address.village || address.municipality || ''
      if (data.display_name && (address.neighbourhood || address.suburb || address.quarter || city)) return { address, formattedAddress: String(data.display_name) }
    }
  } catch {
    // Try the independent fallback geocoder below.
  }

  const fallbackResponse = await fetch(`https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${latitude}&longitude=${longitude}&localityLanguage=en`, { headers: { Accept: 'application/json' } })
  if (!fallbackResponse.ok) throw new Error('reverse-geocode-failed')
  const fallback = await fallbackResponse.json()
  const city = String(fallback.city || '')
  const locality = String(fallback.locality || '')
  const administrative = Array.isArray(fallback.localityInfo?.administrative) ? fallback.localityInfo.administrative as Array<{ name?: string; adminLevel?: number }> : []
  const district = administrative.find(item => item.adminLevel === 6)?.name || administrative.find(item => item.adminLevel === 5)?.name || ''
  const address: ReverseGeocodeAddress = {
    neighbourhood: '',
    suburb: locality && locality !== city ? locality : '',
    city,
    state_district: String(district),
    state: String(fallback.principalSubdivision || ''),
    postcode: String(fallback.postcode || ''),
    country: String(fallback.countryName || '')
  }
  const formattedAddress = [locality, city, district, fallback.principalSubdivision, fallback.countryName].filter((value): value is string => Boolean(value)).filter((value, index, values) => values.indexOf(value) === index).join(', ')
  if (!formattedAddress || !(locality || city)) throw new Error('address-not-found')
  return { address, formattedAddress }
}

export default function Navigation({ currentPage, onPageChange, selectedLocation, onLocationChange }: NavigationProps) {
  const { lang, setLang, t } = useLanguage()
  const [navOpen, setNavOpen] = useState(false)
  const [locationOpen, setLocationOpen] = useState(false)
  const [locationSearch, setLocationSearch] = useState('')
  const [manualResults, setManualResults] = useState<LocationSearchResult[]>([])
  const [manualSearchLoading, setManualSearchLoading] = useState(false)
  const [manualSearchMessage, setManualSearchMessage] = useState('')
  const [geoStatus, setGeoStatus] = useState<GeoStatus>('idle')
  const [geoMessage, setGeoMessage] = useState('')
  const [pendingAddress, setPendingAddress] = useState<AddressDetails | null>(null)
  const [manualMapOpen, setManualMapOpen] = useState(false)
  const [manualMapPoint, setManualMapPoint] = useState(() => {
    try {
      const saved = JSON.parse(localStorage.getItem('sahayak-location-details') || 'null') as SavedAccountAddress | null
      if (Number.isFinite(saved?.latitude) && Number.isFinite(saved?.longitude)) return { latitude: saved!.latitude!, longitude: saved!.longitude! }
    } catch { /* Use the neutral India overview when no saved point exists. */ }
    return { latitude: 20.5937, longitude: 78.9629 }
  })
  const accountAddressLoaded = useRef(false)
  const [savedAddress, setSavedAddress] = useState(() => {
    try { return JSON.parse(localStorage.getItem('sahayak-location-details') || 'null')?.formattedAddress || '' } catch { return '' }
  })

  useEffect(() => {
    const loadAccountAddress = async () => {
      if (!getCurrentFirebaseUser() || accountAddressLoaded.current) return
      accountAddressLoaded.current = true
      try {
        const cached = JSON.parse(localStorage.getItem('sahayak-location-details') || 'null') as SavedAccountAddress | null
        const profile = await marketplaceAPI.getMyProfile()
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
        accountAddressLoaded.current = false
        // Keep the current device's selected location if the account profile is unavailable.
      }
    }
    void loadAccountAddress()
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

  const detectCurrentLocation = async () => {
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
    try {
      const position = await readBestLocation()
      const { latitude, longitude, accuracy } = position.coords
      if (!Number.isFinite(latitude) || !Number.isFinite(longitude) || !Number.isFinite(accuracy) || accuracy > 1500) {
        setGeoStatus('error')
        setGeoMessage(lang === 'kn' ? 'ಸ್ಥಳದ ನಿಖರತೆ ಸಾಕಾಗಿಲ್ಲ. Location ಸೇವೆ ಆನ್ ಮಾಡಿ ಹೊರಾಂಗಣದಲ್ಲಿ ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ ಅಥವಾ ಸ್ಥಳವನ್ನು ಕೈಯಾರೆ ಆಯ್ಕೆಮಾಡಿ.' : 'GPS accuracy is currently over 1.5 km. Move outdoors for a better fix, or adjust the pin on the map before confirming.')
        return
      }

      const { address: a, formattedAddress } = await reverseGeocode(latitude, longitude)
      // A county or district is not a city. Keep administrative levels separate to avoid misleading locality labels.
      const city = a.city || a.town || a.village || a.municipality || ''
      const neighbourhood = a.neighbourhood || a.quarter || a.residential || ''
      const suburb = a.suburb || a.city_district || a.hamlet || a.borough || ''
      const details: AddressDetails = {
        formattedAddress: String(formattedAddress || [a.house_number, a.road, neighbourhood || suburb, city, a.state_district || a.county, a.state, a.postcode, a.country].filter(Boolean).join(', ')),
        houseNumber: a.house_number || '',
        road: a.road || a.pedestrian || a.residential || '',
        neighbourhood,
        suburb,
        city,
        district: a.state_district || a.county || '',
        state: a.state || '',
        postcode: a.postcode || '',
        country: a.country || '',
        latitude,
        longitude,
        accuracyMeters: Math.round(accuracy)
      }
      if (!details.formattedAddress || !(details.neighbourhood || details.suburb || city)) throw new Error('address-not-found')
      setPendingAddress(details)
      setGeoStatus('success')
      setGeoMessage(lang === 'kn' ? 'ಪತ್ತೆಯಾದ ವಿಳಾಸವನ್ನು ಪರಿಶೀಲಿಸಿ.' : 'Please review the detected address before confirming.')
    } catch (error) {
      setGeoStatus('error')
      const code = typeof error === 'object' && error !== null && 'code' in error ? Number((error as GeolocationPositionError).code) : 0
      if (code === 1) {
        setGeoMessage(lang === 'kn' ? 'ಸ್ಥಳ ಅನುಮತಿ ನಿರಾಕರಿಸಲಾಗಿದೆ. ಬ್ರೌಸರ್ ಸೆಟ್ಟಿಂಗ್‌ಗಳಲ್ಲಿ ಅನುಮತಿಸಿ.' : 'Location permission was denied. Allow it in your browser settings and try again.')
      } else if (code === 3) {
        setGeoMessage(lang === 'kn' ? 'ಸ್ಥಳ ಪತ್ತೆ ಸಮಯ ಮೀರಿದೆ. ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ.' : 'Location request timed out. Please try again.')
      } else {
        setGeoMessage(lang === 'kn' ? 'ನಿಖರವಾದ ವಿಳಾಸ ಪಡೆಯಲಾಗಲಿಲ್ಲ. ಸ್ಥಳವನ್ನು ಕೈಯಾರೆ ಆಯ್ಕೆಮಾಡಿ.' : 'Could not retrieve a reliable address. Please choose your area manually.')
      }
    }
  }

  const searchManualLocation = async () => {
    const query = locationSearch.trim()
    if (query.length < 2) { setManualSearchMessage(lang === 'kn' ? 'ಕನಿಷ್ಠ 2 ಅಕ್ಷರಗಳನ್ನು ನಮೂದಿಸಿ.' : 'Enter at least 2 characters to search.'); return }
    setManualSearchLoading(true); setManualSearchMessage('')
    try {
      // Photon provides locality-aware search suggestions without requiring a client API key.
      // Nominatim remains a fallback for places Photon cannot resolve.
      const photonUrl = 'https://photon.komoot.io/api/?lang=' + (lang === 'kn' ? 'en' : 'en') + '&limit=7&lat=15.3&lon=75.7&q=' + encodeURIComponent(query)
      const photonResponse = await fetch(photonUrl, { headers: { Accept: 'application/json' }, signal: AbortSignal.timeout(9000) })
      if (!photonResponse.ok) throw new Error('photon-search-failed')
      const photon = await photonResponse.json() as { features?: Array<{ geometry?: { coordinates?: number[] }; properties?: Record<string, unknown> }> }
      const photonResults: LocationSearchResult[] = (photon.features || []).flatMap((feature, index) => {
        const coordinates = feature.geometry?.coordinates
        const p = feature.properties || {}
        if (!coordinates || coordinates.length < 2 || !Number.isFinite(coordinates[0]) || !Number.isFinite(coordinates[1])) return []
        const address: ReverseGeocodeAddress = {
          name: String(p.name || ''),
          house_number: String(p.housenumber || ''),
          road: String(p.street || ''),
          neighbourhood: String(p.neighbourhood || p.district || ''),
          suburb: String(p.suburb || ''),
          city: String(p.city || p.town || p.village || ''),
          state_district: String(p.county || ''),
          state: String(p.state || ''),
          postcode: String(p.postcode || ''),
          country: String(p.country || 'India')
        }
        const display = [p.name, p.street, p.suburb, p.city || p.town || p.village, p.state, p.country].filter((value): value is string => typeof value === 'string' && Boolean(value)).filter((value, i, all) => all.indexOf(value) === i).join(', ')
        return [{ place_id: String(p.osm_type || 'photon') + '-' + String(p.osm_id || index), display_name: display || query, lat: String(coordinates[1]), lon: String(coordinates[0]), address }]
      })
      if (photonResults.length) {
        setManualResults(photonResults)
        setManualSearchMessage('')
      } else {
        const url = 'https://nominatim.openstreetmap.org/search?format=jsonv2&addressdetails=1&countrycodes=in&limit=7&q=' + encodeURIComponent(query)
        const response = await fetch(url, { headers: { Accept: 'application/json' }, signal: AbortSignal.timeout(9000) })
        if (!response.ok) throw new Error('location-search-failed')
        const results = await response.json() as LocationSearchResult[]
        setManualResults(results)
        setManualSearchMessage(results.length ? '' : (lang === 'kn' ? 'ಯಾವುದೇ ಸ್ಥಳಗಳು ಕಂಡುಬಂದಿಲ್ಲ. ಬೇರೆ ರೀತಿಯಲ್ಲಿ ಹುಡುಕಿ.' : 'No matching places found. Try another area or spelling.'))
      }
    } catch {
      try {
        const url = 'https://nominatim.openstreetmap.org/search?format=jsonv2&addressdetails=1&countrycodes=in&limit=7&q=' + encodeURIComponent(query)
        const response = await fetch(url, { headers: { Accept: 'application/json' }, signal: AbortSignal.timeout(9000) })
        if (!response.ok) throw new Error('location-search-failed')
        const results = await response.json() as LocationSearchResult[]
        setManualResults(results)
        setManualSearchMessage(results.length ? '' : (lang === 'kn' ? 'ಯಾವುದೇ ಸ್ಥಳಗಳು ಕಂಡುಬಂದಿಲ್ಲ. ಬೇರೆ ರೀತಿಯಲ್ಲಿ ಹುಡುಕಿ.' : 'No matching places found. Try another area or spelling.'))
      } catch {
        setManualResults([])
        setManualSearchMessage(lang === 'kn' ? 'ಸ್ಥಳ ಹುಡುಕಲು ಸಾಧ್ಯವಾಗಲಿಲ್ಲ. ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ.' : 'Location search is temporarily unavailable. Try again or use the map pin.')
      }
    }
    finally { setManualSearchLoading(false) }
  }

  const persistManualLocation = (result: LocationSearchResult) => {
    const a = result.address || {}
    const city = a.city || a.town || a.village || a.municipality || a.suburb || a.county || result.display_name.split(',')[0]
    const address: SavedAccountAddress = { formattedAddress: result.display_name, houseNumber: a.house_number || '', road: a.road || '', neighbourhood: a.neighbourhood || a.quarter || '', suburb: a.suburb || '', city, district: a.state_district || a.county || '', state: a.state || '', postcode: a.postcode || '', country: a.country || 'India', latitude: Number(result.lat), longitude: Number(result.lon) }
    setPendingAddress({ formattedAddress: address.formattedAddress, houseNumber: address.houseNumber || '', road: address.road || '', neighbourhood: address.neighbourhood || '', suburb: address.suburb || '', city: address.city, district: address.district || '', state: address.state || '', postcode: address.postcode || '', country: address.country || 'India', latitude: address.latitude ?? Number(result.lat), longitude: address.longitude ?? Number(result.lon), accuracyMeters: 0 })
    setGeoStatus('success')
    setGeoMessage(lang === 'kn' ? 'ನಕ್ಷೆಯಲ್ಲಿ ಪಿನ್ ಪರಿಶೀಲಿಸಿ ದೃಢೀಕರಿಸಿ.' : 'Review the pin on the map and confirm your location.')
    return
  }

  const confirmManualMapPoint = async () => {
    setGeoStatus('locating')
    setGeoMessage(lang === 'kn' ? 'ಆಯ್ಕೆ ಮಾಡಿದ ಸ್ಥಳದ ವಿಳಾಸ ಪಡೆಯಲಾಗುತ್ತಿದೆ…' : 'Getting the address for your selected map point…')
    try {
      const result = await reverseGeocode(manualMapPoint.latitude, manualMapPoint.longitude)
      const a = result.address
      const city = a.city || a.town || a.village || a.municipality || ''
      const details: AddressDetails = { formattedAddress: result.formattedAddress, houseNumber: a.house_number || '', road: a.road || a.pedestrian || '', neighbourhood: a.neighbourhood || a.quarter || a.residential || '', suburb: a.suburb || a.city_district || '', city, district: a.state_district || a.county || '', state: a.state || '', postcode: a.postcode || '', country: a.country || 'India', latitude: manualMapPoint.latitude, longitude: manualMapPoint.longitude, accuracyMeters: 0 }
      setPendingAddress(details); setManualMapOpen(false); setGeoStatus('success')
      setGeoMessage(lang === 'kn' ? 'ನಕ್ಷೆಯಲ್ಲಿನ ಸ್ಥಳ ಪರಿಶೀಲಿಸಿ ದೃಢೀಕರಿಸಿ.' : 'Review the selected map location and confirm it.')
    } catch { setGeoStatus('error'); setGeoMessage(lang === 'kn' ? 'ಈ ಸ್ಥಳದ ವಿಳಾಸ ಪಡೆಯಲಾಗಲಿಲ್ಲ. ಪಿನ್ ಬೇರೆ ಸ್ಥಳಕ್ಕೆ ಸರಿಸಿ.' : 'Could not find an address for this point. Move the pin to another nearby spot and try again.') }
  }
  const confirmDetectedAddress = async () => {
    if (!pendingAddress) return
    let address: SavedAccountAddress = pendingAddress as SavedAccountAddress
    try {
      const refreshed = await reverseGeocode(pendingAddress.latitude, pendingAddress.longitude)
      const a = refreshed.address
      const city = a.city || a.town || a.village || a.municipality || address.city
      address = { ...address, formattedAddress: refreshed.formattedAddress, houseNumber: a.house_number || '', road: a.road || a.pedestrian || '', neighbourhood: a.neighbourhood || a.quarter || a.residential || '', suburb: a.suburb || a.city_district || '', city, district: a.state_district || a.county || '', state: a.state || '', postcode: a.postcode || '', country: a.country || address.country }
    } catch {
      // Keep the selected search/GPS address if reverse geocoding the adjusted pin is unavailable.
    }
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
            <button type="button" className="location-search-button" onClick={() => { setManualMapOpen(open => !open); setPendingAddress(null); setGeoMessage(''); setGeoStatus('idle') }}>{lang === 'kn' ? 'ನಕ್ಷೆಯಲ್ಲಿ ಸ್ಥಳ ಆಯ್ಕೆಮಾಡಿ' : 'Select location on map'}</button>
            {manualMapOpen && <div className="location-address-review"><strong>{lang === 'kn' ? 'ನಕ್ಷೆಯಲ್ಲಿ ಪಿನ್ ಆಯ್ಕೆಮಾಡಿ' : 'Choose a point on the map'}</strong><ConfirmLocationMap latitude={manualMapPoint.latitude} longitude={manualMapPoint.longitude} initialZoom={manualMapPoint.latitude === 20.5937 && manualMapPoint.longitude === 78.9629 ? 5 : 15} lang={lang} onMove={(latitude, longitude) => setManualMapPoint({ latitude, longitude })} /><button type="button" className="location-gps-button" onClick={confirmManualMapPoint} disabled={geoStatus === 'locating'}>{lang === 'kn' ? 'ಈ ಪಿನ್ ಬಳಸಿ' : 'Use this pin'}</button></div>}
            {pendingAddress && <div className="location-address-review" aria-live="polite">
              <strong>{lang === 'kn' ? 'ಪತ್ತೆಯಾದ ಪೂರ್ಣ ವಿಳಾಸ' : 'Detected full address'}</strong>
              <p>{pendingAddress.formattedAddress}</p>
              <small>{pendingAddress.latitude.toFixed(6)}, {pendingAddress.longitude.toFixed(6)} · {lang === 'kn' ? `ನಿಖರತೆ ±${pendingAddress.accuracyMeters} ಮೀ` : `±${pendingAddress.accuracyMeters} m accuracy`}</small>
              <ConfirmLocationMap latitude={pendingAddress.latitude} longitude={pendingAddress.longitude} lang={lang} onMove={(latitude, longitude) => setPendingAddress(current => current ? { ...current, latitude, longitude, accuracyMeters: current.accuracyMeters } : current)} />
              <button type="button" className="location-gps-button" onClick={confirmDetectedAddress}>{lang === 'kn' ? 'ಈ ಸ್ಥಳ ದೃಢೀಕರಿಸಿ' : 'Confirm this location'}</button>
            </div>}
            <div className="location-search-row">
              <input className="location-search" value={locationSearch} onChange={event => { setLocationSearch(event.target.value); setManualResults([]); setManualSearchMessage('') }} onKeyDown={event => { if (event.key === 'Enter') { event.preventDefault(); void searchManualLocation() } }} placeholder={lang === 'kn' ? 'ಪ್ರದೇಶ, ಗ್ರಾಮ, ಲ್ಯಾಂಡ್‌ಮಾರ್ಕ್ ಅಥವಾ PIN ಕೋಡ್' : 'Search locality, village, landmark or PIN code'} autoFocus />
              <button type="button" className="location-search-button" onClick={searchManualLocation} disabled={manualSearchLoading || locationSearch.trim().length < 2}>{manualSearchLoading ? '…' : (lang === 'kn' ? 'ಹುಡುಕಿ' : 'Search')}</button>
            </div>
            {manualSearchMessage && <p className="location-search-message" role="status">{manualSearchMessage}</p>}
            <div className="location-options">
              {manualResults.map(item => <button type="button" key={item.place_id} className="location-result" onClick={() => persistManualLocation(item)}><span aria-hidden="true">⌖</span><span className="location-result-copy">{item.display_name}</span><b>→</b></button>)}
            </div>
            <small className="location-coverage">{lang === 'kn' ? 'ಹುಡುಕಾಟದ ಫಲಿತಾಂಶಗಳಲ್ಲಿ ನಿಮ್ಮ ಪ್ರದೇಶವನ್ನು ಆಯ್ಕೆಮಾಡಿ.' : 'Choose the matching area from the search results.'}</small>
            <small className="location-attribution">Search data © OpenStreetMap contributors</small>
          </div>}
        </div>
        <NotificationCenter />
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
