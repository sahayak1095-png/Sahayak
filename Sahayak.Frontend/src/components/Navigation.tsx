import { useEffect, useRef, useState, type FormEvent } from 'react'
import { createPortal } from 'react-dom'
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
  { page: 'property', labelKey: 'nav.property' },
  { page: 'activities', labelKey: 'nav.activities' }
]

type GeoStatus = 'idle' | 'locating' | 'success' | 'error'
type AddressDetails = { formattedAddress: string; houseNumber: string; road: string; neighbourhood: string; suburb: string; city: string; district: string; state: string; postcode: string; country: string; latitude: number; longitude: number; accuracyMeters: number }

type ReverseGeocodeAddress = Record<string, string>
type LocationSearchResult = { place_id: number; display_name: string; lat: string; lon: string; address?: ReverseGeocodeAddress }

type ConfirmMapProps = { latitude: number; longitude: number; onMove: (latitude: number, longitude: number) => void; lang: string; initialZoom?: number }

const loadGoogleMaps = async (): Promise<any> => {
  const existing = (window as any).google?.maps
  if (existing) return existing
  const pending = (window as any).__sahayakGoogleMapsPromise as Promise<any> | undefined
  if (pending) return pending
  const key = import.meta.env.VITE_GOOGLE_MAPS_API_KEY
  if (!key) throw new Error('Google Maps is not configured. Add VITE_GOOGLE_MAPS_API_KEY to the Vercel environment.')
  const promise = new Promise<any>((resolve, reject) => {
    const script = document.createElement('script')
    script.src = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(key)}&libraries=places`
    script.async = true
    script.defer = true
    script.onload = () => (window as any).google?.maps ? resolve((window as any).google.maps) : reject(new Error('Google Maps failed to initialize.'))
    script.onerror = () => reject(new Error('Google Maps could not be loaded. Check the API key and enabled APIs.'))
    document.head.appendChild(script)
  })
  ;(window as any).__sahayakGoogleMapsPromise = promise
  return promise
}

const googleAddressFromComponents = (components: any[] = []): ReverseGeocodeAddress => {
  const values: ReverseGeocodeAddress = {}
  const put = (key: string, types: string[]) => {
    const match = components.find(component => types.some(type => component.types?.includes(type)))
    if (match) values[key] = match.long_name || ''
  }
  put('house_number', ['street_number'])
  put('road', ['route'])
  // Prefer the most local Google component. Some Bengaluru addresses expose the
  // named apartment/layout as `premise` rather than `neighborhood`.
  put('neighbourhood', ['neighborhood', 'sublocality_level_1'])
  if (!values.neighbourhood) put('neighbourhood', ['premise'])
  put('quarter', ['sublocality_level_2'])
  put('suburb', ['sublocality', 'sublocality_level_3', 'sublocality_level_2'])
  put('city_district', ['administrative_area_level_3'])
  put('city', ['locality', 'postal_town'])
  put('town', ['postal_town'])
  put('village', ['administrative_area_level_4'])
  put('state_district', ['administrative_area_level_2'])
  put('state', ['administrative_area_level_1'])
  put('postcode', ['postal_code'])
  put('country', ['country'])
  return values
}

function ConfirmLocationMap({ latitude, longitude, onMove, lang, initialZoom = 17 }: ConfirmMapProps) {
  const mapElement = useRef<HTMLDivElement>(null)
  const mapInstance = useRef<any>(null)
  const markerInstance = useRef<any>(null)
  const accuracyCircle = useRef<any>(null)
  const onMoveRef = useRef(onMove)
  const [locating, setLocating] = useState(false)
  const [locateError, setLocateError] = useState('')
  onMoveRef.current = onMove

  const locateOnGoogleMap = () => {
    if (!navigator.geolocation) {
      setLocateError(lang === 'kn' ? 'ಈ ಸಾಧನದಲ್ಲಿ GPS ಲಭ್ಯವಿಲ್ಲ.' : 'Location is not available on this device.')
      return
    }
    setLocating(true)
    setLocateError('')
    navigator.geolocation.getCurrentPosition(position => {
      const point = { lat: position.coords.latitude, lng: position.coords.longitude }
      mapInstance.current?.panTo(point)
      mapInstance.current?.setZoom(18)
      markerInstance.current?.setPosition(point)
      if (accuracyCircle.current) accuracyCircle.current.setMap(null)
      const maps = (window as any).google?.maps
      if (maps && mapInstance.current) {
        accuracyCircle.current = new maps.Circle({
          map: mapInstance.current,
          center: point,
          radius: Math.max(position.coords.accuracy || 0, 8),
          strokeColor: '#2563eb',
          strokeOpacity: 0.7,
          strokeWeight: 1,
          fillColor: '#3b82f6',
          fillOpacity: 0.12,
          clickable: false
        })
      }
      onMoveRef.current(point.lat, point.lng)
      setLocating(false)
    }, error => {
      setLocating(false)
      setLocateError(error.code === 1
        ? (lang === 'kn' ? 'ಸ್ಥಳ ಅನುಮತಿ ನೀಡಿ ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ.' : 'Allow location permission and try again.')
        : (lang === 'kn' ? 'GPS ಸ್ಥಳ ಸಿಗಲಿಲ್ಲ. ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ.' : 'Could not get a GPS fix. Please try again.'))
    }, { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 })
  }

  useEffect(() => {
    let active = true
    let mapClickListener: any
    let markerDragListener: any
    void loadGoogleMaps().then(maps => {
      if (!active || !mapElement.current) return
      const center = { lat: latitude, lng: longitude }
      const map = new maps.Map(mapElement.current, {
        center,
        zoom: initialZoom,
        mapTypeControl: true,
        streetViewControl: true,
        fullscreenControl: true,
        zoomControl: true,
        clickableIcons: false,
        gestureHandling: 'greedy'
      })
      const marker = new maps.Marker({ map, position: center, draggable: true, title: lang === 'kn' ? 'ಆಯ್ಕೆ ಮಾಡಿದ ಸ್ಥಳ' : 'Selected location' })
      markerDragListener = marker.addListener('dragend', (event: any) => {
        if (event.latLng) onMoveRef.current(event.latLng.lat(), event.latLng.lng())
      })
      mapClickListener = map.addListener('click', (event: any) => {
        if (!event.latLng) return
        marker.setPosition(event.latLng)
        onMoveRef.current(event.latLng.lat(), event.latLng.lng())
      })
      mapInstance.current = map
      markerInstance.current = marker
    }).catch(error => {
      if (active && mapElement.current) {
        mapElement.current.textContent = error instanceof Error ? error.message : 'Google Maps could not be loaded.'
        mapElement.current.classList.add('location-map-error')
      }
    })
    return () => {
      active = false
      mapClickListener?.remove?.()
      markerDragListener?.remove?.()
      accuracyCircle.current?.setMap?.(null)
      mapInstance.current = null
      markerInstance.current = null
    }
  }, [])

  useEffect(() => {
    if (!mapInstance.current || !markerInstance.current) return
    const point = { lat: latitude, lng: longitude }
    markerInstance.current.setPosition(point)
    mapInstance.current.panTo(point)
  }, [latitude, longitude])

  return <div className="location-map-wrap" style={{ position: 'relative' }}>
    <div className="location-map" ref={mapElement} role="application" aria-label={lang === 'kn' ? 'ಗೂಗಲ್ ನಕ್ಷೆ. ಪಿನ್ ಸರಿಸಲು ಎಳೆಯಿರಿ ಅಥವಾ ನಕ್ಷೆಯನ್ನು ಒತ್ತಿರಿ.' : 'Google Map. Drag the pin or tap the map to adjust your location.'} />
    <button type="button" onClick={locateOnGoogleMap} disabled={locating} aria-label={lang === 'kn' ? 'ನನ್ನ ಪ್ರಸ್ತುತ ಸ್ಥಳ ತೋರಿಸಿ' : 'Show my current location on Google Maps'} style={{ position: 'absolute', right: 12, top: 12, zIndex: 2, border: '1px solid #dbe3ee', borderRadius: 10, background: '#fff', color: '#1d4ed8', padding: '10px 12px', boxShadow: '0 2px 8px rgba(15,23,42,.18)', fontWeight: 600, cursor: locating ? 'wait' : 'pointer' }}>
      {locating ? '◌' : '◎'} {lang === 'kn' ? 'ನನ್ನ ಸ್ಥಳ' : 'My location'}
    </button>
    {locateError && <small role="status" style={{ display: 'block', color: '#b91c1c', marginTop: 6 }}>{locateError}</small>}
    <small>{lang === 'kn' ? 'ಗೂಗಲ್ ನಕ್ಷೆಯಲ್ಲಿ ಪಿನ್ ಎಳೆಯಿರಿ ಅಥವಾ ಒತ್ತಿ ಸ್ಥಳ ಸರಿಪಡಿಸಿ. ನನ್ನ ಸ್ಥಳ ಒತ್ತಿದರೆ GPS ಸ್ಥಾನಕ್ಕೆ ಮರಳಬಹುದು.' : 'Use My location to jump to your live GPS position, then drag the pin or tap the map to fine-tune it.'}</small>
  </div>
}

const photonAddressFromProperties = (properties: any = {}): ReverseGeocodeAddress => ({
  house_number: properties.housenumber || '',
  road: properties.street || '',
  neighbourhood: properties.neighbourhood || properties.locality || '',
  suburb: properties.suburb || properties.district || '',
  city: properties.city || properties.town || properties.village || '',
  town: properties.town || '',
  village: properties.village || '',
  state_district: properties.district || properties.county || '',
  state: properties.state || '',
  postcode: properties.postcode || '',
  country: properties.country || ''
})

const photonFormattedAddress = (properties: any = {}): string => {
  const parts = [properties.name, properties.housenumber, properties.street, properties.neighbourhood, properties.suburb, properties.city || properties.town || properties.village, properties.district, properties.state, properties.postcode, properties.country]
    .filter((part): part is string => typeof part === 'string' && Boolean(part.trim()))
  return [...new Set(parts)].join(', ')
}

const photonReverseGeocode = async (latitude: number, longitude: number): Promise<{ address: ReverseGeocodeAddress; formattedAddress: string }> => {
  const url = 'https://photon.komoot.io/reverse?lat=' + encodeURIComponent(latitude) + '&lon=' + encodeURIComponent(longitude) + '&lang=en'
  const response = await fetch(url)
  if (!response.ok) throw new Error('Location lookup is temporarily unavailable.')
  const data = await response.json()
  const feature = data.features?.[0]
  if (!feature?.properties) throw new Error('address-not-found')
  const formattedAddress = photonFormattedAddress(feature.properties)
  if (!formattedAddress) throw new Error('address-not-found')
  return { address: photonAddressFromProperties(feature.properties), formattedAddress }
}

const reverseGeocode = async (latitude: number, longitude: number): Promise<{ address: ReverseGeocodeAddress; formattedAddress: string }> => {
  try {
    const maps = await loadGoogleMaps()
    const geocoder = new maps.Geocoder()
    const response = await geocoder.geocode({ location: { lat: latitude, lng: longitude } })
    const results = response.results || []
    // Reverse geocoding returns several progressively broader matches. Do not
    // jump straight to a result containing only locality/district: that can
    // label a Bengaluru pin with a neighbouring layout. Prefer the closest
    // named premise/neighbourhood/sublocality, then fall back to locality.
    const hasLocalDetail = (item: any) => item.address_components?.some((component: any) =>
      component.types?.some((type: string) =>
        ['premise', 'neighborhood', 'sublocality', 'sublocality_level_1', 'sublocality_level_2', 'sublocality_level_3'].includes(type)
      )
    )
    const hasLocality = (item: any) => item.address_components?.some((component: any) =>
      component.types?.some((type: string) => ['locality', 'postal_town'].includes(type))
    )
    const result = results.find(hasLocalDetail) || results.find(hasLocality) || results[0]
    if (!result?.formatted_address) throw new Error('address-not-found')
    return { address: googleAddressFromComponents(result.address_components || []), formattedAddress: result.formatted_address }
  } catch {
    // Google Geocoding can be unavailable when its API key restrictions are incomplete.
    // Keep GPS and manual map selection usable through the independent Photon geocoder.
    return photonReverseGeocode(latitude, longitude)
  }
}

export default function Navigation({ currentPage, onPageChange, selectedLocation, onLocationChange }: NavigationProps) {
  const { lang, setLang, t } = useLanguage()
  const [contactOpen, setContactOpen] = useState(false)
  const [feedbackName, setFeedbackName] = useState('')
  const [feedbackPhone, setFeedbackPhone] = useState('')
  const [feedbackTopic, setFeedbackTopic] = useState('General feedback')
  const [feedbackMessage, setFeedbackMessage] = useState('')
  const [navOpen, setNavOpen] = useState(false)
  const [exploreMenuOpen, setExploreMenuOpen] = useState(false)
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
  const locationSearchRequestId = useRef(0)

  // Treat each open of the location picker as a fresh search session.
  // Clear both the text and previous results when it opens or closes so stale
  // building/shop searches never reappear in a later session.
  useEffect(() => {
    locationSearchRequestId.current += 1
    setLocationSearchQuery('')
    setLocationSearchResults([])
    setLocationSearchBusy(false)
    setLocationSearchError('')
  }, [locationOpen])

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

  const openMyBookings = () => {
    localStorage.setItem('sahayak-focus-resort-bookings', '1')
    window.dispatchEvent(new Event('sahayak-focus-resort-bookings'))
    openWorkspace('Customer')
  }

  const handleAccountSignOut = async () => {
    try {
      await signOutCurrentUser()
      localStorage.removeItem('sahayak-guest-name')
      window.dispatchEvent(new Event('sahayak-guest-name-cleared'))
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
        if (cached?.formattedAddress) {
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
    // Request fresh high-accuracy readings only. A cached network/Wi-Fi fix can
    // be far from the phone's actual position even when its reported radius looks small.
    // Keep the best of up to three independent GPS readings.
    const getBestFreshPosition = async (): Promise<GeolocationPosition> => {
      const requestPosition = () => new Promise<GeolocationPosition>((resolve, reject) => {
        navigator.geolocation.getCurrentPosition(resolve, reject, {
          enableHighAccuracy: true,
          timeout: 15000,
          maximumAge: 0
        })
      })
      let bestPosition: GeolocationPosition | null = null
      for (let attempt = 0; attempt < 3; attempt += 1) {
        try {
          const position = await requestPosition()
          if (!bestPosition || position.coords.accuracy < bestPosition.coords.accuracy) bestPosition = position
          // A fresh reading within 20 metres is a useful stopping point.
          if (bestPosition.coords.accuracy <= 20) break
        } catch (error) {
          if (error && typeof error === 'object' && 'code' in error && error.code === 1) throw error
          if (!bestPosition) throw error
          break
        }
      }
      if (!bestPosition) throw new Error('location-no-fix')
      return bestPosition
    }

    void (async () => {
      try {
        const position = await getBestFreshPosition()
        const { latitude, longitude, accuracy } = position.coords
        let result: { address: ReverseGeocodeAddress; formattedAddress: string } | null = null
        try {
          result = await reverseGeocode(latitude, longitude)
        } catch {
          // GPS coordinates are still valid even if the address provider is down.
          // Keep the coordinates and let the user confirm/refine the map pin.
        }
        const a = result?.address || {}
        const city = a.city || a.town || a.village || a.municipality || ''
        const details: AddressDetails = {
          formattedAddress: result?.formattedAddress || (lang === 'kn'
            ? 'GPS ಸ್ಥಳ ಪತ್ತೆಯಾಗಿದೆ. ನಕ್ಷೆಯಲ್ಲಿ ಪಿನ್ ಪರಿಶೀಲಿಸಿ.'
            : 'GPS position detected. Review the pin on the map.'),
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
        setManualMapPoint({ latitude, longitude })
        setPendingAddress(details)
        setManualMapOpen(false)
        setGeoStatus('success')
        setGeoMessage(!result
          ? (lang === 'kn' ? 'GPS ಸ್ಥಳ ಸಿಕ್ಕಿದೆ, ಆದರೆ ವಿಳಾಸ ಪಡೆಯಲಾಗಲಿಲ್ಲ. ನಕ್ಷೆಯ ಪಿನ್ ಪರಿಶೀಲಿಸಿ ದೃಢೀಕರಿಸಿ.' : 'GPS coordinates were detected, but the address lookup is unavailable. Review the map pin and confirm it.')
          : accuracy > 25
            ? (lang === 'kn' ? `GPS ನಿಖರತೆ ಇನ್ನೂ ಕಡಿಮೆ (±${Math.round(accuracy)} ಮೀ). ಉತ್ತಮ ಸ್ಥಳಕ್ಕಾಗಿ ಹೊರಗೆ ಪ್ರಯತ್ನಿಸಿ ಅಥವಾ ನಕ್ಷೆಯಲ್ಲಿ ಪಿನ್ ಸರಿಪಡಿಸಿ.` : `GPS accuracy is ±${Math.round(accuracy)} m. For a tighter location, try outdoors or fine-tune the pin on the map.`)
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
    const requestId = ++locationSearchRequestId.current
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
      let results: LocationSearchResult[] = []
      try {
        const maps = await loadGoogleMaps()
        // Use the same Google Places Autocomplete prediction engine users see in Google Maps.
        // Resolve each prediction by its real Place ID so the pin and displayed name come
        // from the selected Google place rather than a broad text-search approximation.
        try {
          const savedPoint = (() => {
            try {
              const saved = JSON.parse(localStorage.getItem('sahayak-location-details') || 'null')
              if (Number.isFinite(saved?.latitude) && Number.isFinite(saved?.longitude)) {
                return new maps.LatLng(saved.latitude, saved.longitude)
              }
            } catch { /* Use country-wide India autocomplete. */ }
            return null
          })()
          const autocomplete = new maps.places.AutocompleteService()
          const predictions = await new Promise<any[]>((resolve, reject) => {
            autocomplete.getPlacePredictions({
              input: query,
              componentRestrictions: { country: 'in' },
              ...(savedPoint ? { locationBias: { center: savedPoint, radius: 50000 } } : {})
            }, (items: any[], status: string) => {
              if (status === maps.places.PlacesServiceStatus.OK || status === maps.places.PlacesServiceStatus.ZERO_RESULTS) resolve(items || [])
              else reject(new Error('Google Places autocomplete unavailable: ' + status))
            })
          })
          const detailsService = new maps.places.PlacesService(document.createElement('div'))
          const resolved = await Promise.all(predictions.slice(0, 6).map((prediction: any) =>
            new Promise<any | null>(resolve => {
              detailsService.getDetails({
                placeId: prediction.place_id,
                fields: ['place_id', 'name', 'formatted_address', 'geometry', 'address_components']
              }, (place: any, status: string) => {
                if (status !== maps.places.PlacesServiceStatus.OK || !place?.geometry?.location) {
                  resolve(null)
                  return
                }
                resolve(place)
              })
            })
          ))
          results = resolved.filter(Boolean).map((place: any, index: number) => {
            const point = place.geometry.location
            return {
              place_id: index + 1,
              display_name: [place.name, place.formatted_address].filter(Boolean).join(', '),
              lat: String(point.lat()),
              lon: String(point.lng()),
              address: googleAddressFromComponents(place.address_components || [])
            } as LocationSearchResult
          })
        } catch {
          // Keep geocoding and Photon as fallbacks when Places Autocomplete is unavailable.
        }
        if (!results.length) {
          const geocoder = new maps.Geocoder()
          const response = await geocoder.geocode({ address: query, componentRestrictions: { country: 'IN' }, region: 'in' })
          results = (response.results || []).slice(0, 6).map((item: any, index: number) => {
            const point = item.geometry.location
            return {
              place_id: index + 1,
              display_name: item.formatted_address,
              lat: String(point.lat()),
              lon: String(point.lng()),
              address: googleAddressFromComponents(item.address_components || [])
            } as LocationSearchResult
          })
        }
      } catch {
        // Fall back below when Google Places/Geocoding is denied by key/API restrictions.
      }
      if (!results.length) {
        // Bias the fallback search to India and explicitly reject results outside India.
        // Adding the country to the query improves matching for common building/locality names.
        const savedPoint = (() => {
          try {
            const saved = JSON.parse(localStorage.getItem('sahayak-location-details') || 'null')
            if (Number.isFinite(saved?.latitude) && Number.isFinite(saved?.longitude)) {
              return { latitude: saved.latitude, longitude: saved.longitude }
            }
          } catch { /* Use the India-wide search centre. */ }
          return { latitude: 20.5937, longitude: 78.9629 }
        })()
        const searchText = /\b(india|भारत)\b/i.test(query) ? query : query + ', India'
        const url = 'https://photon.komoot.io/api/?q=' + encodeURIComponent(searchText) + '&lat=' + encodeURIComponent(savedPoint.latitude) + '&lon=' + encodeURIComponent(savedPoint.longitude) + '&limit=20&lang=en'
        const response = await fetch(url)
        if (!response.ok) throw new Error('Location search is temporarily unavailable. Please try again.')
        const data = await response.json()
        results = (data.features || []).filter((feature: any) => {
          const properties = feature.properties || {}
          const country = String(properties.country || '').trim().toLowerCase()
          const countryCode = String(properties.countrycode || '').trim().toLowerCase()
          return country === 'india' || country === 'भारत' || countryCode === 'in'
        }).slice(0, 6).map((feature: any, index: number) => {
          const coordinates = feature.geometry?.coordinates || []
          const properties = feature.properties || {}
          return {
            place_id: Number(properties.osm_id) || index + 1,
            display_name: photonFormattedAddress(properties) || query,
            lat: String(coordinates[1]),
            lon: String(coordinates[0]),
            address: photonAddressFromProperties(properties)
          } as LocationSearchResult
        }).filter((item: LocationSearchResult) => Number.isFinite(Number(item.lat)) && Number.isFinite(Number(item.lon)))
      }
      if (requestId !== locationSearchRequestId.current) return
      setLocationSearchResults(results)
      if (!results.length) setLocationSearchError(lang === 'kn' ? 'ಯಾವುದೇ ಸ್ಥಳ ಕಂಡುಬಂದಿಲ್ಲ. ಬೇರೆ ಹೆಸರು ಪ್ರಯತ್ನಿಸಿ.' : 'No matching places found. Try another area or place name.')
    } catch {
      if (requestId !== locationSearchRequestId.current) return
      setLocationSearchError(lang === 'kn' ? 'ಸ್ಥಳ ಹುಡುಕಲು ಸಾಧ್ಯವಾಗಲಿಲ್ಲ. ಸ್ವಲ್ಪ ಸಮಯದ ನಂತರ ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ.' : 'Could not search this place right now. Please try again in a moment.')
    } finally {
      if (requestId === locationSearchRequestId.current) setLocationSearchBusy(false)
    }
  }

  const chooseSearchResult = (result: LocationSearchResult) => {
    const latitude = Number(result.lat)
    const longitude = Number(result.lon)
    if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) return
    const a = result.address || {}
    const city = a.city || a.town || a.village || a.municipality || ''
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
      const city = a.city || a.town || a.village || a.municipality || ''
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
      const city = a.city || a.town || a.village || a.municipality || ''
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
            <div hidden>{locationSearchControls}</div>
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

  const submitFeedback = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const message = [
      'Saha-yak feedback',
      'Name: ' + feedbackName.trim(),
      feedbackPhone.trim() ? 'Phone: ' + feedbackPhone.trim() : '',
      'Topic: ' + feedbackTopic,
      'Message: ' + feedbackMessage.trim()
    ].filter(Boolean).join('\n')
    window.open('https://wa.me/918884721366?text=' + encodeURIComponent(message), '_blank', 'noopener,noreferrer')
    setContactOpen(false)
    setFeedbackMessage('')
  }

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
        <div className="nav-menu-language-group">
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
        <div className="language-picker">
          <select value={lang} onChange={event => setLang(event.target.value as 'en' | 'kn')} aria-label="Select language">
            <option value="en">English</option>
            <option value="kn">ಕನ್ನಡ</option>
          </select>
        </div>
        </div>

        <nav ref={navMenuRef} className={`nav-links ${navOpen ? 'open' : ''}`} id="main-nav" aria-label={lang === 'kn' ? 'ಮುಖ್ಯ ನ್ಯಾವಿಗೇಶನ್' : 'Main navigation'}>
          {MENU_OPTIONS.map(option => (
            <button
              key={option.page}
              className={`navlink ${currentPage === option.page ? 'on' : ''}`}
              aria-current={currentPage === option.page ? 'page' : undefined}
              onClick={() => handleNavigate(option.page)}
            >
              {option.page === 'activities' ? (lang === 'kn' ? 'ಚಟುವಟಿಕೆಗಳು' : 'Activities') : t(option.labelKey)}
            </button>
          ))}
                  <div className="account-menu-wrap nav-profile-wrap" ref={accountMenuRef}>
                    <button type="button" className={`account-menu-trigger ${accountMenuOpen ? 'is-open' : ''}`} aria-expanded={accountMenuOpen} aria-haspopup="menu" onClick={() => setAccountMenuOpen(open => !open)}>
                      <span className="account-menu-avatar">{(signedInUser?.displayName?.trim().charAt(0) || 'S').toUpperCase()}</span>
                      <span className="account-menu-trigger-copy"><strong>{lang === 'kn' ? 'ಪ್ರೊಫೈಲ್' : 'Profile'}</strong></span>
                      <span className="account-menu-chevron" aria-hidden="true">⌄</span>
                    </button>
                    {accountMenuOpen && <div className="account-dropdown" role="menu" aria-label={lang === 'kn' ? 'ಖಾತೆ ಮೆನು' : 'Account menu'}>
                      <div className="account-dropdown-topbar"><strong>{lang === 'kn' ? 'ಪ್ರೊಫೈಲ್' : 'Profile'}</strong><button type="button" aria-label={lang === 'kn' ? 'ಮುಚ್ಚಿ' : 'Close account menu'} onClick={() => setAccountMenuOpen(false)}>×</button></div>
                      {signedInUser ? <>
                        <div className="account-dropdown-identity"><span className="account-menu-avatar large">{(signedInUser.displayName?.trim().charAt(0) || 'S').toUpperCase()}</span><span><strong>{signedInUser.displayName || (lang === 'kn' ? 'ಸಹಾಯಕ ಬಳಕೆದಾರ' : 'Saha-yak member')}</strong><small>{signedInUser.phoneNumber || signedInUser.email || ''}</small></span></div>
                        <button role="menuitem" className="account-dropdown-item" onClick={() => handleNavigate('profile')}><span>◉</span><span><strong>{lang === 'kn' ? 'ನನ್ನ ಪ್ರೊಫೈಲ್' : 'My profile'}</strong><small>{lang === 'kn' ? 'ವಿವರಗಳು ಮತ್ತು ಪಾತ್ರಗಳನ್ನು ನಿರ್ವಹಿಸಿ' : 'Personal details and account roles'}</small></span></button>
                        {accountRoles.includes('Customer') && <button role="menuitem" className="account-dropdown-item" onClick={openMyBookings}><span>▤</span><span><strong>{lang === 'kn' ? 'ನನ್ನ ಬುಕ್ಕಿಂಗ್‌ಗಳು' : 'My bookings'}</strong><small>{lang === 'kn' ? 'ವಾಸ್ತವ್ಯ ವಿವರಗಳು ಮತ್ತು ಪಾವತಿ ಸ್ಥಿತಿ' : 'Stay details and payment confirmation'}</small></span></button>}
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
        </nav>

        <div className="location-picker" ref={locationPickerRef}>
          <button type="button" className="location-trigger" title={savedAddress || selectedLocation} aria-label={`${lang === 'kn' ? 'ನಿಮ್ಮ ಸ್ಥಳ' : 'Your location'}: ${selectedLocation}${savedAddress ? `. ${savedAddress}` : ''}`} aria-expanded={locationOpen} aria-controls="location-panel" onClick={() => {
            const opening = !locationOpen
            setLocationOpen(opening)
            setGeoMessage('')
            setGeoStatus('idle')
            if (opening) {
              setPendingAddress(null)
              setManualMapOpen(true)
              void detectCurrentLocation()
            }
          }}>
            <span className="location-pin">⌖</span><span className="location-trigger-copy"><small>{lang === 'kn' ? 'ನಿಮ್ಮ ಸ್ಥಳ' : 'YOUR LOCATION'}</small><strong>{selectedLocation}</strong></span><span className="location-chevron" aria-hidden="true">⌄</span>
          </button>
          {!isMobileViewport && locationOpen && <div ref={locationPanelRef} className="location-panel" id="location-panel">
            <div className="location-panel-heading"><strong>{lang === 'kn' ? 'ಸ್ಥಳ ಆಯ್ಕೆಮಾಡಿ' : 'Choose your location'}</strong><button type="button" aria-label="Close location selector" onClick={() => setLocationOpen(false)}>×</button></div>
            <p>{lang === 'kn' ? 'GPS ಬಳಸಿ ಯಾವುದೇ ಸ್ಥಳವನ್ನು ಆಯ್ಕೆಮಾಡಿ. ಸೇವೆಗಳು ಮತ್ತು ಆಸ್ತಿ ಲಭ್ಯತೆ ಸ್ಥಳವನ್ನು ಅವಲಂಬಿಸಿರುತ್ತದೆ.' : 'Use GPS to choose a location anywhere. Service and property availability may vary by area.'}</p>
            <div hidden>{locationSearchControls}</div>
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
        <button type="button" className="nav-contact-button" onClick={() => setContactOpen(true)}>
          <span aria-hidden="true">✉</span><span>{lang === 'kn' ? 'ಸಂಪರ್ಕಿಸಿ' : 'Contact Us'}</span>
        </button>
      </div>
    </div>
    {contactOpen && createPortal(
      <div className="sahayak-contact-overlay" role="presentation" onMouseDown={event => { if (event.target === event.currentTarget) setContactOpen(false) }}>
        <section className="sahayak-contact-dialog" role="dialog" aria-modal="true" aria-labelledby="sahayak-contact-title">
          <button type="button" className="sahayak-contact-close" aria-label={lang === 'kn' ? 'ಮುಚ್ಚಿ' : 'Close'} onClick={() => setContactOpen(false)}>×</button>
          <p className="sahayak-contact-eyebrow">{lang === 'kn' ? 'ನಾವು ಸಹಾಯ ಮಾಡಲು ಇಲ್ಲಿದ್ದೇವೆ' : 'WE ARE HERE TO HELP'}</p>
          <h2 id="sahayak-contact-title">{lang === 'kn' ? 'Saha-yak ಅನ್ನು ಸಂಪರ್ಕಿಸಿ' : 'Contact Saha-yak'}</h2>
          <p className="sahayak-contact-intro">{lang === 'kn' ? 'ಸೇವೆಗಳು, ಆಸ್ತಿ, ರೆಸಾರ್ಟ್ ಬುಕ್ಕಿಂಗ್‌ಗಳು ಅಥವಾ ಚಟುವಟಿಕೆಗಳ ಕುರಿತು ಸಹಾಯ ಬೇಕೇ? ನಮ್ಮನ್ನು ಸಂಪರ್ಕಿಸಿ ಅಥವಾ ನಿಮ್ಮ ಅಭಿಪ್ರಾಯ ಹಂಚಿಕೊಳ್ಳಿ.' : 'Need help with services, properties, resort bookings or activities? Reach our team or share your feedback.'}</p>
          <div className="sahayak-contact-methods">
            <a href="tel:+918884721366"><span aria-hidden="true">☎</span><span><small>{lang === 'kn' ? 'ಕರೆ ಮಾಡಿ' : 'Call us'}</small><strong>8884721366</strong></span></a>
            <a href="https://wa.me/918884721366" target="_blank" rel="noreferrer"><span aria-hidden="true">◉</span><span><small>WhatsApp</small><strong>{lang === 'kn' ? 'ಚಾಟ್ ಪ್ರಾರಂಭಿಸಿ' : 'Start a chat'}</strong></span></a>
          </div>
          <div className="sahayak-contact-divider"><span>{lang === 'kn' ? 'ಅಥವಾ ಪ್ರತಿಕ್ರಿಯೆ ಕಳುಹಿಸಿ' : 'OR SEND FEEDBACK'}</span></div>
          <form className="sahayak-feedback-form" onSubmit={submitFeedback}>
            <label>{lang === 'kn' ? 'ನಿಮ್ಮ ಹೆಸರು' : 'Your name'}<input value={feedbackName} onChange={event => setFeedbackName(event.target.value)} placeholder={lang === 'kn' ? 'ಹೆಸರು' : 'Enter your name'} required maxLength={80} /></label>
            <label>{lang === 'kn' ? 'ಮೊಬೈಲ್ ಸಂಖ್ಯೆ (ಐಚ್ಛಿಕ)' : 'Mobile number (optional)'}<input type="tel" value={feedbackPhone} onChange={event => setFeedbackPhone(event.target.value)} placeholder="Your phone number" maxLength={20} /></label>
            <label>{lang === 'kn' ? 'ವಿಷಯ' : 'Feedback topic'}<select value={feedbackTopic} onChange={event => setFeedbackTopic(event.target.value)}><option>General feedback</option><option>Booking support</option><option>Property enquiry</option><option>Resort or activity</option><option>Website issue</option><option>Suggestion</option></select></label>
            <label>{lang === 'kn' ? 'ನಿಮ್ಮ ಸಂದೇಶ' : 'Your feedback'}<textarea value={feedbackMessage} onChange={event => setFeedbackMessage(event.target.value)} placeholder={lang === 'kn' ? 'ನಿಮ್ಮ ಅಭಿಪ್ರಾಯವನ್ನು ಇಲ್ಲಿ ಬರೆಯಿರಿ…' : 'Tell us how we can improve…'} rows={4} required maxLength={1500} /></label>
            <button type="submit" className="sahayak-feedback-submit">{lang === 'kn' ? 'WhatsApp ಮೂಲಕ ಕಳುಹಿಸಿ' : 'Send feedback on WhatsApp'} <span aria-hidden="true">→</span></button>
          </form>
          <small className="sahayak-contact-note">{lang === 'kn' ? 'ನಿಮ್ಮ ಸಂದೇಶವನ್ನು WhatsApp ನಲ್ಲಿ ತೆರೆಯಲಾಗುತ್ತದೆ; ಕಳುಹಿಸುವ ಮೊದಲು ಪರಿಶೀಲಿಸಬಹುದು.' : 'Your feedback opens in WhatsApp so you can review it before sending.'}</small>
        </section>
      </div>,
      document.body
    )}
    {isMobileViewport && locationPanel && createPortal(locationPanel, document.body)}
    {isMobileViewport && createPortal(
      <>
        {exploreMenuOpen && <div className="sy-mobile-explore-backdrop" onClick={() => setExploreMenuOpen(false)}>
          <div className="sy-mobile-explore-menu" role="menu" aria-label={lang === 'kn' ? 'ಅನ್ವೇಷಣೆ ವಿಭಾಗಗಳು' : 'Explore sections'} onClick={event => event.stopPropagation()}>
            <div className="sy-mobile-explore-menu-heading">{lang === 'kn' ? 'ಅನ್ವೇಷಿಸಿ' : 'Explore'}</div>
            <button type="button" role="menuitem" onClick={() => { setExploreMenuOpen(false); handleNavigate('places') }}><span>🏞️</span><span>{lang === 'kn' ? 'ಭೇಟಿ ನೀಡುವ ಸ್ಥಳಗಳು' : 'Places to Visit'}</span><b>→</b></button>
            <button type="button" role="menuitem" onClick={() => { setExploreMenuOpen(false); handleNavigate('activities') }}><span>🌊</span><span>{lang === 'kn' ? 'ಜಲ ಚಟುವಟಿಕೆಗಳು' : 'Water Activities'}</span><b>→</b></button>
            <button type="button" role="menuitem" onClick={() => { setExploreMenuOpen(false); handleNavigate('resorts') }}><span>🏡</span><span>{lang === 'kn' ? 'ರೆಸಾರ್ಟ್‌ಗಳು ಮತ್ತು ವಾಸ್ತವ್ಯಗಳು' : 'Resorts & Stays'}</span><b>→</b></button>
            <button type="button" role="menuitem" onClick={() => { setExploreMenuOpen(false); handleNavigate('events') }}><span>🎉</span><span>{lang === 'kn' ? 'ಕಾರ್ಯಕ್ರಮಗಳು ಮತ್ತು ಅನುಭವಗಳು' : 'Events & Experiences'}</span><b>→</b></button>
          </div>
        </div>}
        <nav className="sy-mobile-tabbar" aria-label={lang === 'kn' ? 'ಕೆಳಗಿನ ನ್ಯಾವಿಗೇಶನ್' : 'Quick navigation'}>
          <button type="button" className={currentPage === 'home' ? 'active' : ''} aria-current={currentPage === 'home' ? 'page' : undefined} onClick={() => { setExploreMenuOpen(false); handleNavigate('home') }}><span aria-hidden="true">⌂</span><small>{lang === 'kn' ? 'ಮುಖಪುಟ' : 'Home'}</small></button>
          <button type="button" className={['places','services','property','resorts','events','activities'].includes(currentPage) || exploreMenuOpen ? 'active' : ''} aria-expanded={exploreMenuOpen} aria-haspopup="menu" onClick={() => setExploreMenuOpen(open => !open)}><span aria-hidden="true">⌕</span><small>{lang === 'kn' ? 'ಅನ್ವೇಷಿಸಿ' : 'Explore'} <span aria-hidden="true">⌄</span></small></button>
          <button type="button" className={['dashboard','request'].includes(currentPage) ? 'active' : ''} aria-current={['dashboard','request'].includes(currentPage) ? 'page' : undefined} onClick={() => { setExploreMenuOpen(false); signedInUser ? openMyBookings() : handleNavigate('onboarding') }}><span aria-hidden="true">▤</span><small>{lang === 'kn' ? 'ಬುಕಿಂಗ್' : 'Bookings'}</small></button>
          <button type="button" className={currentPage === 'profile' ? 'active' : ''} aria-current={currentPage === 'profile' ? 'page' : undefined} onClick={() => { setExploreMenuOpen(false); handleNavigate(signedInUser ? 'profile' : 'onboarding') }}><span aria-hidden="true">◉</span><small>{lang === 'kn' ? 'ಪ್ರೊಫೈಲ್' : 'Profile'}</small></button>
        </nav>
      </>,
      document.body
    )}
    </>
  )
}
