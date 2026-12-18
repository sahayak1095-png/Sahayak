import { useEffect, useRef, useState, type FormEvent } from 'react'
import { createPortal } from 'react-dom'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import { useLanguage } from '../contexts/LanguageContext'
import { getCurrentFirebaseUser, signOutCurrentUser, subscribeToAuthState } from '../services/firebaseAuth'
import type { User } from 'firebase/auth'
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
type LocationSearchResult = { place_id: number; display_name: string; lat: string; lon: string; address?: ReverseGeocodeAddress }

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
  const [accountMenuOpen, setAccountMenuOpen] = useState(false)
  const accountMenuRef = useRef<HTMLDivElement>(null)
  const hamburgerRef = useRef<HTMLButtonElement>(null)
  const navMenuRef = useRef<HTMLElement>(null)
  const locationPickerRef = useRef<HTMLDivElement>(null)
  const locationPanelRef = useRef<HTMLDivElement>(null)
  const [signedInUser, setSignedInUser] = useState<User | null>(() => getCurrentFirebaseUser())
  const [accountRoles, setAccountRoles] = useState<string[]>([])
  const [adminAccount, setAdminAccount] = useState(false)
  const [locationOpen, setLocationOpen] = useState(false)
  const [isMobileViewport, setIsMobileViewport] = useState(() => typeof window !== 'undefined' && window.matchMedia('(max-width: 640px)').matches)

  useEffect(() => {
    const media = window.matchMedia('(max-width: 640px)')
    const updateViewport = () => setIsMobileViewport(media.matches)
    const updateHeaderOffset = () => {
      const navElement = document.querySelector('.nav')
      if (navElement) {
        const bottom = Math.ceil(navElement.getBoundingClientRect().bottom)
        document.documentElement.style.setProperty('--sahayak-header-bottom', `${bottom}px`)
      }
    }
    updateViewport()
    updateHeaderOffset()
    media.addEventListener('change', updateViewport)
    window.addEventListener('resize', updateHeaderOffset)
    window.addEventListener('scroll', updateHeaderOffset, true)
    const navElement = document.querySelector('.nav')
    const observer = navElement && typeof ResizeObserver !== 'undefined' ? new ResizeObserver(updateHeaderOffset) : null
    if (navElement && observer) observer.observe(navElement)
    return () => {
      media.removeEventListener('change', updateViewport)
      window.removeEventListener('resize', updateHeaderOffset)
      window.removeEventListener('scroll', updateHeaderOffset, true)
      observer?.disconnect()
    }
  }, [])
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
  const pendingMapGeocodeSequence = useRef(0)
  const [savedAddress, setSavedAddress] = useState(() => {
    try { return JSON.parse(localStorage.getItem('sahayak-location-details') || 'null')?.formattedAddress || '' } catch { return '' }
  })
  const [locationSearchQuery, setLocationSearchQuery] = useState('')
  const [locationSearchResults, setLocationSearchResults] = useState<LocationSearchResult[]>([])
  const [locationSearchBusy, setLocationSearchBusy] = useState(false)
  const [locationSearchError, setLocationSearchError] = useState('')

  useEffect(() => {
    let active = true
    const unsubscribe = subscribeToAuthState(user => {
      setSignedInUser(user)
      setAccountRoles([])
      setAdminAccount(false)
      if (!user) return
      void (async () => {
        try {
          const token = await user.getIdTokenResult(true)
          if (!active) return
          if (token.claims.admin === true) { setAdminAccount(true); return }
          const profile = await marketplaceAPI.getMyProfile()
          if (active) setAccountRoles(profile.roles || [])
        } catch {
          if (active) setAccountRoles([])
        }
      })()
    })
    return () => { active = false; unsubscribe() }
  }, [])

  useEffect(() => {
    if (!accountMenuOpen) return
    const closeOnOutside = (event: MouseEvent) => { if (accountMenuRef.current && !accountMenuRef.current.contains(event.target as Node)) setAccountMenuOpen(false) }
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setAccountMenuOpen(false)
    }
    document.addEventListener('mousedown', closeOnOutside)
    window.addEventListener('keydown', closeOnEscape)
    return () => { document.removeEventListener('mousedown', closeOnOutside); window.removeEventListener('keydown', closeOnEscape) }
  }, [accountMenuOpen])

  const openWorkspace = (role?: string) => {
    if (role) localStorage.setItem('sahayak-active-role', role)
    setAccountMenuOpen(false)
    handleNavigate('dashboard')
  }

  const handleAccountSignOut = async () => {
    try {
      await signOutCurrentUser()
      setAccountMenuOpen(false)
      setAccountRoles([])
      setAdminAccount(false)
      handleNavigate('home')
    } catch {
      setAccountMenuOpen(false)
    }
  }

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
          // Restore the visible selected locality from the same saved coordinates/address as the map pin.
          onLocationChange(getPreferredLocation(cached))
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
    if (!navOpen && !locationOpen) return
    const closeOnOutside = (event: PointerEvent) => {
      const target = event.target as Node
      if (locationOpen && !locationPickerRef.current?.contains(target) && !locationPanelRef.current?.contains(target)) setLocationOpen(false)
      if (navOpen && !hamburgerRef.current?.contains(target) && !navMenuRef.current?.contains(target)) setNavOpen(false)
    }
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return
      setNavOpen(false)
      setLocationOpen(false)
      setAccountMenuOpen(false)
    }
    document.addEventListener('pointerdown', closeOnOutside)
    window.addEventListener('keydown', closeOnEscape)
    return () => {
      document.removeEventListener('pointerdown', closeOnOutside)
      window.removeEventListener('keydown', closeOnEscape)
    }
  }, [navOpen, locationOpen])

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
    // Use getCurrentPosition first because several mobile browsers do not reliably
    // deliver an initial watchPosition update. If its fix is coarse or times out,
    // continue with a short high-accuracy watch and keep the best fresh reading.
    const getBestFreshPosition = () => new Promise<GeolocationPosition>((resolve, reject) => {
      let best: GeolocationPosition | null = null
      let readings = 0
      let watchId: number | null = null
      let settled = false
      let timer = 0
      const finish = (position?: GeolocationPosition, error?: GeolocationPositionError | Error) => {
        if (settled) return
        settled = true
        window.clearTimeout(timer)
        if (watchId !== null) navigator.geolocation.clearWatch(watchId)
        if (position) resolve(position)
        else reject(error || new Error('location-unavailable'))
      }
      const refineWithWatch = () => {
        if (settled || watchId !== null) return
        timer = window.setTimeout(() => {
          // A coarse fix is still useful as a starting point: let the user
          // review and correct the pin instead of rejecting a working GPS fix.
          if (best && Number.isFinite(best.coords.latitude) && Number.isFinite(best.coords.longitude)) finish(best)
          else finish(undefined, new Error('location-no-fix'))
        }, 12000)
        watchId = navigator.geolocation.watchPosition(position => {
          readings += 1
          if (!best || position.coords.accuracy < best.coords.accuracy) best = position
          if (position.coords.accuracy <= 25 && readings >= 2) finish(position)
        }, error => {
          if (best && Number.isFinite(best.coords.latitude) && Number.isFinite(best.coords.longitude)) finish(best)
          else finish(undefined, error)
        }, { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 })
      }
      navigator.geolocation.getCurrentPosition(position => {
        best = position
        if (position.coords.accuracy <= 50) finish(position)
        else refineWithWatch()
      }, error => {
        if (error.code === 1) finish(undefined, error)
        else refineWithWatch()
      }, { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 })
    })

    void (async () => {
      try {
        const position = await getBestFreshPosition()
        const { latitude, longitude, accuracy } = position.coords
        const result = await reverseGeocode(latitude, longitude)
        const a = result.address
        const city = a.city || a.town || a.village || a.municipality || a.county || a.state_district || ''
        const details: AddressDetails = {
          formattedAddress: result.formattedAddress,
          houseNumber: a.house_number || '',
          road: a.road || a.pedestrian || a.residential || '',
          neighbourhood: a.neighbourhood || a.quarter || a.residential || '',
          suburb: a.suburb || a.city_district || '',
          city,
          district: a.state_district || a.county || '',
          state: a.state || '',
          postcode: a.postcode || '',
          country: a.country || '',
          latitude,
          longitude,
          accuracyMeters: Math.round(accuracy)
        }
        if (!details.formattedAddress || !city) throw new Error('address-not-found')
        setManualMapPoint({ latitude, longitude })
        setPendingAddress(details)
        setManualMapOpen(false)
        setGeoStatus('success')
        setGeoMessage(accuracy > 50
          ? (lang === 'kn' ? `ಸ್ಥಳದ ಅಂದಾಜು ನಿಖರತೆ ±${Math.round(accuracy)} ಮೀ. ಪಿನ್ ಪರಿಶೀಲಿಸಿ ಅಥವಾ ನಕ್ಷೆಯಲ್ಲಿ ಸರಿಪಡಿಸಿ.` : `Location accuracy is approximately ±${Math.round(accuracy)} m. Check the pin and adjust it on the map if needed.`)
          : (lang === 'kn' ? 'ನಿಮ್ಮ ಪೂರ್ಣ ವಿಳಾಸ ಕೆಳಗೆ ತೋರಿಸಲಾಗಿದೆ. ಪಿನ್ ಪರಿಶೀಲಿಸಿ ದೃಢೀಕರಿಸಿ.' : 'Your full address is shown below. Review the pin and confirm your location.'))
      } catch (error) {
        setGeoStatus('error')
        if (error instanceof Error && error.message === 'location-no-fix') {
          setGeoMessage(lang === 'kn' ? 'GPS ಸ್ಥಳ ಸಿಗಲಿಲ್ಲ. ಸ್ಥಳ ಅನುಮತಿಯನ್ನು ಪರಿಶೀಲಿಸಿ ಅಥವಾ ನಕ್ಷೆಯಲ್ಲಿ ಪಿನ್ ಆಯ್ಕೆಮಾಡಿ.' : 'Your device did not return a GPS position. Check browser location permission or choose a pin on the map.')
        } else if (error && typeof error === 'object' && 'code' in error && error.code === 1) {
          setGeoMessage(lang === 'kn' ? 'ಸ್ಥಳ ಅನುಮತಿ ನಿರಾಕರಿಸಲಾಗಿದೆ. ಬ್ರೌಸರ್ ಸೆಟ್ಟಿಂಗ್‌ಗಳಲ್ಲಿ ಅನುಮತಿಸಿ.' : 'Location permission was denied. Allow it in your browser settings and try again.')
        } else if (error && typeof error === 'object' && 'code' in error && error.code === 3) {
          setGeoMessage(lang === 'kn' ? 'ಸ್ಥಳ ಪತ್ತೆ ಸಮಯ ಮೀರಿದೆ. ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ.' : 'Location request timed out. Please try again.')
        } else {
          setGeoMessage(lang === 'kn' ? 'ನಿಮ್ಮ ನಿಖರ ಸ್ಥಳವನ್ನು ಪಡೆಯಲಾಗಲಿಲ್ಲ. GPS ಆನ್ ಮಾಡಿ ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ ಅಥವಾ ನಕ್ಷೆಯಲ್ಲಿ ಪಿನ್ ಆಯ್ಕೆಮಾಡಿ.' : 'Could not get your accurate location. Turn on device location and try again, or choose the pin manually.')
        }
      }
    })()
  }

  const searchLocations = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const query = locationSearchQuery.trim()
    if (query.length < 3) {
      setLocationSearchError(lang === 'kn' ? 'ದಯವಿಟ್ಟು ಕನಿಷ್ಠ 3 ಅಕ್ಷರಗಳನ್ನು ನಮೂದಿಸಿ.' : 'Enter at least 3 characters to search.')
      setLocationSearchResults([])
      return
    }
    setLocationSearchBusy(true)
    setLocationSearchError('')
    setLocationSearchResults([])
    try {
      const response = await fetch(`https://nominatim.openstreetmap.org/search?format=jsonv2&addressdetails=1&limit=6&q=${encodeURIComponent(query)}`, {
        headers: { Accept: 'application/json' }
      })
      if (!response.ok) throw new Error('Location search is temporarily unavailable.')
      const results = await response.json() as LocationSearchResult[]
      setLocationSearchResults(results)
      if (!results.length) setLocationSearchError(lang === 'kn' ? 'ಯಾವುದೇ ಸ್ಥಳ ಕಂಡುಬಂದಿಲ್ಲ. ಬೇರೆ ಹೆಸರು ಪ್ರಯತ್ನಿಸಿ.' : 'No matching places found. Try another area or place name.')
    } catch (error) {
      setLocationSearchError(error instanceof Error ? error.message : 'Unable to search locations right now.')
    } finally {
      setLocationSearchBusy(false)
    }
  }

  const chooseSearchResult = (result: LocationSearchResult) => {
    const latitude = Number(result.lat)
    const longitude = Number(result.lon)
    if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) return
    const a = result.address || {}
    const city = a.city || a.town || a.village || a.municipality || a.county || a.state_district || ''
    const details: AddressDetails = {
      formattedAddress: result.display_name,
      houseNumber: a.house_number || '',
      road: a.road || a.pedestrian || a.residential || '',
      neighbourhood: a.neighbourhood || a.quarter || a.residential || '',
      suburb: a.suburb || a.city_district || '',
      city,
      district: a.state_district || a.county || '',
      state: a.state || '',
      postcode: a.postcode || '',
      country: a.country || '',
      latitude,
      longitude,
      accuracyMeters: 0
    }
    setManualMapPoint({ latitude, longitude })
    setPendingAddress(details)
    setManualMapOpen(false)
    setGeoStatus('success')
    setGeoMessage(lang === 'kn' ? 'ಆಯ್ಕೆ ಮಾಡಿದ ಸ್ಥಳವನ್ನು ಪರಿಶೀಲಿಸಿ ದೃಢೀಕರಿಸಿ.' : 'Review the selected place and confirm it on the map.')
    setLocationSearchResults([])
  }

  const confirmManualMapPoint = async () => {
    setGeoStatus('locating')
    setGeoMessage(lang === 'kn' ? 'ಆಯ್ಕೆ ಮಾಡಿದ ಸ್ಥಳದ ವಿಳಾಸ ಪಡೆಯಲಾಗುತ್ತಿದೆ…' : 'Getting the address for your selected map point…')
    try {
      const result = await reverseGeocode(manualMapPoint.latitude, manualMapPoint.longitude)
      const a = result.address
      const city = a.city || a.town || a.village || a.municipality || a.county || a.state_district || ''
      const details: AddressDetails = { formattedAddress: result.formattedAddress, houseNumber: a.house_number || '', road: a.road || a.pedestrian || '', neighbourhood: a.neighbourhood || a.quarter || a.residential || '', suburb: a.suburb || a.city_district || '', city, district: a.state_district || a.county || '', state: a.state || '', postcode: a.postcode || '', country: a.country || 'India', latitude: manualMapPoint.latitude, longitude: manualMapPoint.longitude, accuracyMeters: 0 }
      setPendingAddress(details); setManualMapOpen(false); setGeoStatus('success')
      setGeoMessage(lang === 'kn' ? 'ನಕ್ಷೆಯಲ್ಲಿನ ಸ್ಥಳ ಪರಿಶೀಲಿಸಿ ದೃಢೀಕರಿಸಿ.' : 'Review the selected map location and confirm it.')
    } catch { setGeoStatus('error'); setGeoMessage(lang === 'kn' ? 'ಈ ಸ್ಥಳದ ವಿಳಾಸ ಪಡೆಯಲಾಗಲಿಲ್ಲ. ಪಿನ್ ಬೇರೆ ಸ್ಥಳಕ್ಕೆ ಸರಿಸಿ.' : 'Could not find an address for this point. Move the pin to another nearby spot and try again.') }
  }
  const updatePendingAddressFromMap = async (latitude: number, longitude: number) => {
    const requestId = ++pendingMapGeocodeSequence.current
    setPendingAddress(current => current ? {
      ...current,
      latitude,
      longitude,
      formattedAddress: lang === 'kn' ? 'ಆಯ್ಕೆ ಮಾಡಿದ ಪಿನ್ ವಿಳಾಸಕ್ಕೆ ಹೊಂದಿಸಲಾಗುತ್ತಿದೆ…' : 'Updating address for selected pin…'
    } : current)
    try {
      const result = await reverseGeocode(latitude, longitude)
      if (requestId !== pendingMapGeocodeSequence.current) return
      const a = result.address
      const city = a.city || a.town || a.village || a.municipality || a.county || a.state_district || ''
      setPendingAddress(current => current ? {
        ...current,
        formattedAddress: result.formattedAddress,
        houseNumber: a.house_number || '',
        road: a.road || a.pedestrian || a.residential || '',
        neighbourhood: a.neighbourhood || a.quarter || a.residential || '',
        suburb: a.suburb || a.city_district || '',
        city: city || current.city,
        district: a.state_district || a.county || '',
        state: a.state || '',
        postcode: a.postcode || '',
        country: a.country || current.country,
        latitude,
        longitude
      } : current)
    } catch {
      if (requestId !== pendingMapGeocodeSequence.current) return
      setPendingAddress(current => current ? {
        ...current,
        formattedAddress: lang === 'kn'
          ? `ಆಯ್ಕೆ ಮಾಡಿದ ಪಿನ್: ${latitude.toFixed(6)}, ${longitude.toFixed(6)}`
          : `Selected map pin: ${latitude.toFixed(6)}, ${longitude.toFixed(6)}`
      } : current)
    }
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

  const locationSearchControls = <>
    <form className="location-search-form" onSubmit={searchLocations}>
      <label htmlFor="sahayak-location-search">{lang === 'kn' ? 'ಪ್ರದೇಶ ಅಥವಾ ಸ್ಥಳದ ಹೆಸರಿನಿಂದ ಹುಡುಕಿ' : 'Search by area or place name'}</label>
      <div className="location-search-row">
        <input
          id="sahayak-location-search"
          type="search"
          value={locationSearchQuery}
          onChange={event => { setLocationSearchQuery(event.target.value); setLocationSearchError(''); setLocationSearchResults([]) }}
          placeholder={lang === 'kn' ? 'ಉದಾ: ಕುಮಟಾ, ಇಂದಿರಾನಗರ, ಗೋಕರ್ಣ' : 'e.g. Kumta, Indiranagar, Gokarna'}
          autoComplete="off"
        />
        <button type="submit" disabled={locationSearchBusy}>{locationSearchBusy ? '…' : (lang === 'kn' ? 'ಹುಡುಕಿ' : 'Search')}</button>
      </div>
    </form>
    {locationSearchError && <p className="location-search-message" role="status">{locationSearchError}</p>}
    {locationSearchResults.length > 0 && <div className="location-search-results" role="listbox" aria-label={lang === 'kn' ? 'ಹುಡುಕಾಟ ಫಲಿತಾಂಶಗಳು' : 'Location search results'}>
      {locationSearchResults.map(result => <button type="button" role="option" aria-selected="false" key={result.place_id} onClick={() => chooseSearchResult(result)}>
        <span aria-hidden="true">⌖</span><span>{result.display_name}</span>
      </button>)}
    </div>}
  </>;

  const locationPanel = locationOpen ? <div ref={locationPanelRef} className="location-panel location-panel-portal" id="location-panel">
            <div className="location-panel-heading"><strong>{lang === 'kn' ? 'ಸ್ಥಳ ಆಯ್ಕೆಮಾಡಿ' : 'Choose your location'}</strong><button type="button" aria-label="Close location selector" onClick={() => setLocationOpen(false)}>×</button></div>
            <p>{lang === 'kn' ? 'GPS ಬಳಸಿ ಯಾವುದೇ ಸ್ಥಳವನ್ನು ಆಯ್ಕೆಮಾಡಿ. ಸೇವೆಗಳು ಮತ್ತು ಆಸ್ತಿ ಲಭ್ಯತೆ ಸ್ಥಳವನ್ನು ಅವಲಂಬಿಸಿರುತ್ತದೆ.' : 'Use GPS to choose a location anywhere. Service and property availability may vary by area.'}</p>
            {locationSearchControls}
            {savedAddress && !pendingAddress && !manualMapOpen && <div className="location-address-review location-saved-address" aria-live="polite">
              <strong>{lang === 'kn' ? 'ಪ್ರಸ್ತುತ ಆಯ್ಕೆ ಮಾಡಿದ ಪೂರ್ಣ ವಿಳಾಸ' : 'Currently selected full address'}</strong>
              <p>{savedAddress}</p>
              <small>{lang === 'kn' ? 'ಈ ಸ್ಥಳವನ್ನು ಈಗಾಗಲೇ ಉಳಿಸಲಾಗಿದೆ.' : 'This location is already saved and selected.'}</small>
            </div>}
            <button type="button" className="location-gps-button" onClick={detectCurrentLocation} disabled={geoStatus === 'locating'}>
              <span aria-hidden="true">{geoStatus === 'locating' ? '◌' : '◎'}</span>
              {geoStatus === 'locating'
                ? (lang === 'kn' ? 'ನಿಮ್ಮ ಸ್ಥಳ ಪತ್ತೆ ಮಾಡಲಾಗುತ್ತಿದೆ…' : 'Detecting your location…')
                : (lang === 'kn' ? 'ನನ್ನ ಪ್ರಸ್ತುತ ಸ್ಥಳ ಬಳಸಿ' : 'Use my current location')}
            </button>
            <button type="button" className="location-gps-button location-map-choice-button" onClick={() => {
              setPendingAddress(null)
              setGeoMessage('')
              setGeoStatus('idle')
              setManualMapOpen(open => !open)
            }}>
              <span aria-hidden="true">⌖</span>
              {manualMapOpen
                ? (lang === 'kn' ? 'ನಕ್ಷೆ ಮುಚ್ಚಿ' : 'Close map')
                : (lang === 'kn' ? 'ನಕ್ಷೆಯಲ್ಲಿ ಸ್ಥಳ ಆಯ್ಕೆಮಾಡಿ' : 'Choose location on map')}
            </button>
            {geoMessage && <p className={`location-gps-message ${geoStatus}`} role="status">{geoMessage}</p>}
            {manualMapOpen && <div className="location-address-review"><strong>{lang === 'kn' ? 'ನಕ್ಷೆಯಲ್ಲಿ ನಿಮ್ಮ ಸ್ಥಳವನ್ನು ದೃಢೀಕರಿಸಿ' : 'Confirm your location on the map'}</strong><ConfirmLocationMap latitude={manualMapPoint.latitude} longitude={manualMapPoint.longitude} initialZoom={manualMapPoint.latitude === 20.5937 && manualMapPoint.longitude === 78.9629 ? 5 : 16} lang={lang} onMove={(latitude, longitude) => setManualMapPoint({ latitude, longitude })} /><button type="button" className="location-gps-button" onClick={confirmManualMapPoint} disabled={geoStatus === 'locating'}>{lang === 'kn' ? 'ಈ ಸ್ಥಳ ದೃಢೀಕರಿಸಿ' : 'Confirm this location'}</button></div>}
            {pendingAddress && <div className="location-address-review" aria-live="polite">
              <strong>{lang === 'kn' ? 'ಪತ್ತೆಯಾದ ಪೂರ್ಣ ವಿಳಾಸ' : 'Detected full address'}</strong>
              <p>{pendingAddress.formattedAddress}</p>
              <small>{pendingAddress.latitude.toFixed(6)}, {pendingAddress.longitude.toFixed(6)} · {lang === 'kn' ? `ನಿಖರತೆ ±${pendingAddress.accuracyMeters} ಮೀ` : `±${pendingAddress.accuracyMeters} m accuracy`}</small>
              <ConfirmLocationMap latitude={pendingAddress.latitude} longitude={pendingAddress.longitude} lang={lang} onMove={updatePendingAddressFromMap} />
              <button type="button" className="location-gps-button" onClick={confirmDetectedAddress}>{lang === 'kn' ? 'ಈ ಸ್ಥಳ ದೃಢೀಕರಿಸಿ' : 'Confirm this location'}</button>
            </div>}
            <small className="location-coverage">{lang === 'kn' ? 'ನಿಮ್ಮ ಸ್ಥಳವನ್ನು ಎಲ್ಲಿಂದಲಾದರೂ ಆಯ್ಕೆಮಾಡಬಹುದು. ಸೇವೆ ಮತ್ತು ಆಸ್ತಿ ಲಭ್ಯತೆ ಪ್ರದೇಶವನ್ನು ಅವಲಂಬಿಸಿರುತ್ತದೆ.' : 'You can select a location anywhere. Service and property availability depends on the area.'}</small>
          </div> : null

  return (
    <>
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
          ref={hamburgerRef}
          className={`hamburger ${navOpen ? 'open' : ''}`}
          aria-label={t('nav.menu')}
          aria-expanded={navOpen}
          aria-controls="main-nav"
          onClick={() => setNavOpen(open => !open)}
        >
          <span className="menu-icon" aria-hidden="true">{navOpen ? '×' : '☰'}</span>
          <span className="menu-label">{t('nav.menu')}</span>
        </button>

        <nav ref={navMenuRef} className={`nav-links ${navOpen ? 'open' : ''}`} id="main-nav" aria-label={lang === 'kn' ? 'ಮುಖ್ಯ ನ್ಯಾವಿಗೇಶನ್' : 'Main navigation'}>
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

        <div className="account-menu-wrap nav-profile-wrap" ref={accountMenuRef}>
          <button type="button" className={`account-menu-trigger ${accountMenuOpen ? 'is-open' : ''}`} aria-expanded={accountMenuOpen} aria-haspopup="menu" onClick={() => setAccountMenuOpen(open => !open)}>
            <span className="account-menu-avatar">{(signedInUser?.displayName || signedInUser?.phoneNumber || 'S').replace(/[^a-z0-9]/gi, '').slice(0, 1).toUpperCase()}</span>
            <span className="account-menu-trigger-copy"><strong>{lang === 'kn' ? 'ಪ್ರೊಫೈಲ್' : 'Profile'}</strong></span>
            <span className="account-menu-chevron" aria-hidden="true">⌄</span>
          </button>
          {accountMenuOpen && <div className="account-dropdown" role="menu" aria-label={lang === 'kn' ? 'ಖಾತೆ ಮೆನು' : 'Account menu'}>
            <div className="account-dropdown-topbar"><strong>{lang === 'kn' ? 'ಪ್ರೊಫೈಲ್' : 'Profile'}</strong><button type="button" aria-label={lang === 'kn' ? 'ಮುಚ್ಚಿ' : 'Close account menu'} onClick={() => setAccountMenuOpen(false)}>×</button></div>
            {signedInUser ? <>
              <div className="account-dropdown-identity"><span className="account-menu-avatar large">{(signedInUser.displayName || signedInUser.phoneNumber || 'S').replace(/[^a-z0-9]/gi, '').slice(-1).toUpperCase()}</span><span><strong>{signedInUser.displayName || (lang === 'kn' ? 'ಸಹಾಯಕ ಬಳಕೆದಾರ' : 'Saha-yak member')}</strong><small>{signedInUser.phoneNumber || signedInUser.email || ''}</small></span></div>
              <button role="menuitem" className="account-dropdown-item" onClick={() => handleNavigate('profile')}><span>◉</span><span><strong>{lang === 'kn' ? 'ನನ್ನ ಪ್ರೊಫೈಲ್' : 'My profile'}</strong><small>{lang === 'kn' ? 'ವಿವರಗಳು ಮತ್ತು ಪಾತ್ರಗಳನ್ನು ನಿರ್ವಹಿಸಿ' : 'Personal details and account roles'}</small></span></button>
              <div className="account-dropdown-section">{lang === 'kn' ? 'ನಿಮ್ಮ ಡ್ಯಾಶ್‌ಬೋರ್ಡ್‌ಗಳು' : 'YOUR WORKSPACES'}</div>
              {adminAccount ? <button role="menuitem" className="account-dropdown-item" onClick={() => openWorkspace()}><span>▦</span><span><strong>{lang === 'kn' ? 'ನಿರ್ವಾಹಕ ಡ್ಯಾಶ್‌ಬೋರ್ಡ್' : 'Admin dashboard'}</strong><small>{lang === 'kn' ? 'ನಿರ್ವಹಣೆ ಮತ್ತು ನಿಯಂತ್ರಣಗಳು' : 'Manage Saha-yak operations'}</small></span><b>→</b></button> : accountRoles.map(role => {
                const details: Record<string, { label: string; icon: string; description: string }> = {
                  Customer: { label: lang === 'kn' ? 'ಗ್ರಾಹಕ' : 'Customer', icon: '⌂', description: lang === 'kn' ? 'ಸೇವಾ ಬುಕ್ಕಿಂಗ್‌ಗಳು' : 'Service bookings and requests' },
                  Provider: { label: lang === 'kn' ? 'ಸೇವಾ ಪಾಲುದಾರ' : 'Service provider', icon: '⚒', description: lang === 'kn' ? 'ಕೆಲಸ ಮತ್ತು ಸೇವಾ ಪ್ರೊಫೈಲ್' : 'Jobs and provider profile' },
                  Buyer: { label: lang === 'kn' ? 'ಆಸ್ತಿ ಖರೀದಿದಾರ' : 'Property buyer', icon: '⌕', description: lang === 'kn' ? 'ಆಸ್ತಿ ವಿಚಾರಣೆಗಳು ಮತ್ತು ಭೇಟಿಗಳು' : 'Property enquiries and visits' },
                  Seller: { label: lang === 'kn' ? 'ಆಸ್ತಿ ಮಾರಾಟಗಾರ' : 'Property seller', icon: '⌂', description: lang === 'kn' ? 'ಪಟ್ಟಿಗಳು ಮತ್ತು ವಿಚಾರಣೆಗಳು' : 'Listings and buyer enquiries' },
                  Agent: { label: lang === 'kn' ? 'ಆಸ್ತಿ ಏಜೆಂಟ್' : 'Property agent', icon: '♧', description: lang === 'kn' ? 'ಗ್ರಾಹಕರ ಆಸ್ತಿ ಚಟುವಟಿಕೆ' : 'Client property activity' }
                }
                const item = details[role]
                return item ? <button role="menuitem" key={role} className="account-dropdown-item" onClick={() => openWorkspace(role)}><span>{item.icon}</span><span><strong>{item.label}</strong><small>{item.description}</small></span><b>→</b></button> : null
              })}
              <div className="account-dropdown-divider" />
              <button role="menuitem" className="account-dropdown-item" onClick={() => handleNavigate('profile')}><span>＋</span><span><strong>{lang === 'kn' ? 'ಖಾತೆ ಆಯ್ಕೆಗಳು' : 'Account settings'}</strong><small>{lang === 'kn' ? 'ಪಾತ್ರ ಸೇರಿಸಿ ಅಥವಾ ವಿವರ ಬದಲಿಸಿ' : 'Add roles or update your details'}</small></span></button>
              <button role="menuitem" className="account-dropdown-item danger" onClick={handleAccountSignOut}><span>↪</span><span><strong>{lang === 'kn' ? 'ಲಾಗ್ ಔಟ್' : 'Sign out'}</strong><small>{lang === 'kn' ? 'ಈ ಸಾಧನದಿಂದ ನಿರ್ಗಮಿಸಿ' : 'Sign out of this device'}</small></span></button>
            </> : <>
              <div className="account-dropdown-welcome"><strong>{lang === 'kn' ? 'ಸಹಾಯಕಕ್ಕೆ ಸುಸ್ವಾಗತ' : 'Welcome to Saha-yak'}</strong><p>{lang === 'kn' ? 'ನಿಮ್ಮ ಖಾತೆಗೆ ಸೈನ್ ಇನ್ ಮಾಡಿ ಮತ್ತು ನಿಮ್ಮ ಸೇವೆಗಳನ್ನು ನಿರ್ವಹಿಸಿ.' : 'Sign in to manage bookings, properties and your account.'}</p></div>
              <button role="menuitem" className="account-dropdown-login" onClick={() => handleNavigate('onboarding')}>{lang === 'kn' ? 'ಲಾಗಿನ್ / ಖಾತೆ ರಚಿಸಿ' : 'Login / Create account'} <span>→</span></button>
            </>}
          </div>}
        </div>

        <div className="location-picker" ref={locationPickerRef}>
          <button type="button" className="location-trigger" title={savedAddress || selectedLocation} aria-label={`${lang === 'kn' ? 'ನಿಮ್ಮ ಸ್ಥಳ' : 'Your location'}: ${selectedLocation}${savedAddress ? `. ${savedAddress}` : ''}`} aria-expanded={locationOpen} aria-controls="location-panel" onClick={() => { setLocationOpen(open => !open); setGeoMessage(''); setGeoStatus('idle') }}>
            <span className="location-pin">⌖</span><span className="location-trigger-copy"><small>{lang === 'kn' ? 'ನಿಮ್ಮ ಸ್ಥಳ' : 'YOUR LOCATION'}</small><strong>{selectedLocation}</strong></span><span className="location-chevron" aria-hidden="true">⌄</span>
          </button>
          {!isMobileViewport && locationOpen && <div ref={locationPanelRef} className="location-panel" id="location-panel">
            <div className="location-panel-heading"><strong>{lang === 'kn' ? 'ಸ್ಥಳ ಆಯ್ಕೆಮಾಡಿ' : 'Choose your location'}</strong><button type="button" aria-label="Close location selector" onClick={() => setLocationOpen(false)}>×</button></div>
            <p>{lang === 'kn' ? 'GPS ಬಳಸಿ ಯಾವುದೇ ಸ್ಥಳವನ್ನು ಆಯ್ಕೆಮಾಡಿ. ಸೇವೆಗಳು ಮತ್ತು ಆಸ್ತಿ ಲಭ್ಯತೆ ಸ್ಥಳವನ್ನು ಅವಲಂಬಿಸಿರುತ್ತದೆ.' : 'Use GPS to choose a location anywhere. Service and property availability may vary by area.'}</p>
            {locationSearchControls}
            {savedAddress && !pendingAddress && !manualMapOpen && <div className="location-address-review location-saved-address" aria-live="polite">
              <strong>{lang === 'kn' ? 'ಪ್ರಸ್ತುತ ಆಯ್ಕೆ ಮಾಡಿದ ಪೂರ್ಣ ವಿಳಾಸ' : 'Currently selected full address'}</strong>
              <p>{savedAddress}</p>
              <small>{lang === 'kn' ? 'ಈ ಸ್ಥಳವನ್ನು ಈಗಾಗಲೇ ಉಳಿಸಲಾಗಿದೆ.' : 'This location is already saved and selected.'}</small>
            </div>}
            <button type="button" className="location-gps-button" onClick={detectCurrentLocation} disabled={geoStatus === 'locating'}>
              <span aria-hidden="true">{geoStatus === 'locating' ? '◌' : '◎'}</span>
              {geoStatus === 'locating'
                ? (lang === 'kn' ? 'ನಿಮ್ಮ ಸ್ಥಳ ಪತ್ತೆ ಮಾಡಲಾಗುತ್ತಿದೆ…' : 'Detecting your location…')
                : (lang === 'kn' ? 'ನನ್ನ ಪ್ರಸ್ತುತ ಸ್ಥಳ ಬಳಸಿ' : 'Use my current location')}
            </button>
            <button type="button" className="location-gps-button location-map-choice-button" onClick={() => {
              setPendingAddress(null)
              setGeoMessage('')
              setGeoStatus('idle')
              setManualMapOpen(open => !open)
            }}>
              <span aria-hidden="true">⌖</span>
              {manualMapOpen
                ? (lang === 'kn' ? 'ನಕ್ಷೆ ಮುಚ್ಚಿ' : 'Close map')
                : (lang === 'kn' ? 'ನಕ್ಷೆಯಲ್ಲಿ ಸ್ಥಳ ಆಯ್ಕೆಮಾಡಿ' : 'Choose location on map')}
            </button>
            {geoMessage && <p className={`location-gps-message ${geoStatus}`} role="status">{geoMessage}</p>}
            {manualMapOpen && <div className="location-address-review"><strong>{lang === 'kn' ? 'ನಕ್ಷೆಯಲ್ಲಿ ನಿಮ್ಮ ಸ್ಥಳವನ್ನು ದೃಢೀಕರಿಸಿ' : 'Confirm your location on the map'}</strong><ConfirmLocationMap latitude={manualMapPoint.latitude} longitude={manualMapPoint.longitude} initialZoom={manualMapPoint.latitude === 20.5937 && manualMapPoint.longitude === 78.9629 ? 5 : 16} lang={lang} onMove={(latitude, longitude) => setManualMapPoint({ latitude, longitude })} /><button type="button" className="location-gps-button" onClick={confirmManualMapPoint} disabled={geoStatus === 'locating'}>{lang === 'kn' ? 'ಈ ಸ್ಥಳ ದೃಢೀಕರಿಸಿ' : 'Confirm this location'}</button></div>}
            {pendingAddress && <div className="location-address-review" aria-live="polite">
              <strong>{lang === 'kn' ? 'ಪತ್ತೆಯಾದ ಪೂರ್ಣ ವಿಳಾಸ' : 'Detected full address'}</strong>
              <p>{pendingAddress.formattedAddress}</p>
              <small>{pendingAddress.latitude.toFixed(6)}, {pendingAddress.longitude.toFixed(6)} · {lang === 'kn' ? `ನಿಖರತೆ ±${pendingAddress.accuracyMeters} ಮೀ` : `±${pendingAddress.accuracyMeters} m accuracy`}</small>
              <ConfirmLocationMap latitude={pendingAddress.latitude} longitude={pendingAddress.longitude} lang={lang} onMove={updatePendingAddressFromMap} />
              <button type="button" className="location-gps-button" onClick={confirmDetectedAddress}>{lang === 'kn' ? 'ಈ ಸ್ಥಳ ದೃಢೀಕರಿಸಿ' : 'Confirm this location'}</button>
            </div>}
            <small className="location-coverage">{lang === 'kn' ? 'ನಿಮ್ಮ ಸ್ಥಳವನ್ನು ಎಲ್ಲಿಂದಲಾದರೂ ಆಯ್ಕೆಮಾಡಬಹುದು. ಸೇವೆ ಮತ್ತು ಆಸ್ತಿ ಲಭ್ಯತೆ ಪ್ರದೇಶವನ್ನು ಅವಲಂಬಿಸಿರುತ್ತದೆ.' : 'You can select a location anywhere. Service and property availability depends on the area.'}</small>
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
    {isMobileViewport && locationPanel && createPortal(locationPanel, document.body)}
    </>
  )
}
