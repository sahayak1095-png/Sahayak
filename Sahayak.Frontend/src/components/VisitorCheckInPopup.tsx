import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { visitorCheckInsAPI } from '../services/api'

type Coordinates = { latitude: number; longitude: number }

const DEFAULT_MAP_CENTER: google.maps.LatLngLiteral = { lat: 20.5937, lng: 78.9629 }
let googleMapsLoader: Promise<void> | null = null

function loadGoogleMaps(apiKey: string): Promise<void> {
  if (window.google?.maps) return Promise.resolve()
  if (!googleMapsLoader) {
    googleMapsLoader = new Promise((resolve, reject) => {
      const existingScript = document.getElementById('sahayak-google-maps') as HTMLScriptElement | null
      if (existingScript) {
        existingScript.addEventListener('load', () => resolve(), { once: true })
        existingScript.addEventListener('error', () => reject(new Error('Google Maps could not be loaded.')), { once: true })
        return
      }
      const script = document.createElement('script')
      script.id = 'sahayak-google-maps'
      script.async = true
      script.defer = true
      script.src = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(apiKey)}&v=weekly`
      script.onload = () => resolve()
      script.onerror = () => reject(new Error('Google Maps could not be loaded. Check the API key and Maps JavaScript API settings.'))
      document.head.appendChild(script)
    })
  }
  return googleMapsLoader
}

export default function VisitorCheckInPopup() {
  const [visible, setVisible] = useState(false)
  const [name, setName] = useState('')
  const [busy, setBusy] = useState(false)
  const [saveError, setSaveError] = useState('')
  const [mapOpen, setMapOpen] = useState(false)
  const [selectedLocation, setSelectedLocation] = useState<Coordinates | null>(null)
  const [mapMessage, setMapMessage] = useState('')
  const [locationQuery, setLocationQuery] = useState('')
  const [searching, setSearching] = useState(false)
  const mapElementRef = useRef<HTMLDivElement | null>(null)
  const mapRef = useRef<google.maps.Map | null>(null)
  const markerRef = useRef<google.maps.Marker | null>(null)

  useEffect(() => {
    const timer = window.setTimeout(() => setVisible(true), 900)
    return () => window.clearTimeout(timer)
  }, [])

  useEffect(() => {
    if (!mapOpen || !mapElementRef.current || mapRef.current) return
    let cancelled = false
    const apiKey = import.meta.env.VITE_GOOGLE_MAPS_API_KEY as string | undefined
    if (!apiKey) {
      setMapMessage('Google Maps is not configured yet. Please contact support or continue without sharing.')
      return
    }

    void loadGoogleMaps(apiKey).then(() => {
      if (cancelled || !mapElementRef.current) return
      const map = new google.maps.Map(mapElementRef.current, {
        center: DEFAULT_MAP_CENTER,
        zoom: 5,
        mapTypeControl: true,
        streetViewControl: false,
        fullscreenControl: false,
        clickableIcons: false,
        gestureHandling: 'greedy'
      })
      const marker = new google.maps.Marker({ map, draggable: true, clickable: false })
      marker.addListener('dragend', (event: google.maps.MapMouseEvent) => {
        if (!event.latLng) return
        setSelectedLocation({ latitude: event.latLng.lat(), longitude: event.latLng.lng() })
        setMapMessage('Pin moved. Confirm to share this location.')
      })
      map.addListener('click', (event: google.maps.MapMouseEvent) => {
        if (!event.latLng) return
        const coordinates = { latitude: event.latLng.lat(), longitude: event.latLng.lng() }
        setSelectedLocation(coordinates)
        setMapMessage('Location selected. Confirm to share this pin.')
        marker.setPosition(event.latLng)
      })
      mapRef.current = map
      markerRef.current = marker
      if (selectedLocation) {
        const point = { lat: selectedLocation.latitude, lng: selectedLocation.longitude }
        map.setCenter(point); map.setZoom(16); marker.setPosition(point)
      }
      setMapMessage('Tap anywhere on the map to place your location pin.')
    }).catch(() => {
      if (!cancelled) setMapMessage('Google Maps could not load. Check the Maps API key and billing/API settings.')
    })

    return () => { cancelled = true; mapRef.current = null; markerRef.current = null }
  }, [mapOpen])

  const searchForLocation = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const query = locationQuery.trim()
    if (query.length < 2) { setMapMessage('Enter an area, village, landmark or address to search.'); return }
    if (!window.google?.maps) { setMapMessage('Google Maps is still loading. Please try again in a moment.'); return }
    setSearching(true)
    setMapMessage('Searching for this place…')
    try {
      const geocoder = new google.maps.Geocoder()
      const response = await geocoder.geocode({ address: query, componentRestrictions: { country: 'IN' }, region: 'in' })
      const result = response.results?.[0]
      if (!result) throw new Error('No matching place found. Try a nearby landmark or a more specific area.')
      const point = result.geometry.location
      setSelectedLocation({ latitude: point.lat(), longitude: point.lng() })
      if (mapRef.current && markerRef.current) {
        mapRef.current.panTo(point); mapRef.current.setZoom(16); markerRef.current.setPosition(point)
      }
      setMapMessage(`Found: ${result.formatted_address}. Adjust the pin if needed, then confirm.`)
    } catch (error) {
      setMapMessage(error instanceof Error ? error.message : 'Could not find that location. Try another search.')
    } finally { setSearching(false) }
  }

  // Closing only dismisses this popup for the current page session. It must never
  // mark a visitor as checked in; only a successful API response completes a check-in.
  const finish = () => { setVisible(false); setMapOpen(false); setSaveError('') }

  const saveCheckIn = async (permission: 'Granted' | 'Denied' | 'Skipped', position?: Coordinates) => {
    if (busy) return
    setBusy(true)
    setSaveError('')
    try {
      await visitorCheckInsAPI.create({
        name: name.trim(), locationPermissionStatus: permission,
        latitude: position?.latitude, longitude: position?.longitude
      })
      const savedName = name.trim()
      if (savedName) localStorage.setItem('sahayak-guest-name', savedName)
      else localStorage.removeItem('sahayak-guest-name')
      window.dispatchEvent(new Event('sahayak-guest-name-updated'))
      finish()
    } catch {
      // Keep the popup open so the visitor can retry; do not silently lose their name.
      setSaveError('We could not save your visit. Please try again, or close this window and continue browsing.')
    } finally { setBusy(false) }
  }

  const openMap = () => {
    if (busy) return
    setSelectedLocation(null)
    setLocationQuery('')
    setMapMessage('Loading Google Maps…')
    setMapOpen(true)
  }

  const useCurrentLocation = () => {
    if (!navigator.geolocation) {
      setMapMessage('Location is unavailable in this browser. Select a pin on the map instead.')
      return
    }
    setMapMessage('Finding your current location…')
    navigator.geolocation.getCurrentPosition(position => {
      const coordinates = { latitude: position.coords.latitude, longitude: position.coords.longitude }
      setSelectedLocation(coordinates)
      setMapMessage('Your current location is selected. Adjust the pin if needed.')
      const point = { lat: coordinates.latitude, lng: coordinates.longitude }
      if (mapRef.current && markerRef.current) {
        mapRef.current.setCenter(point)
        mapRef.current.setZoom(16)
        markerRef.current.setPosition(point)
      }
    }, () => setMapMessage('Could not access your location. Tap the map to choose a pin manually.'), {
      enableHighAccuracy: true, timeout: 12000, maximumAge: 60000
    })
  }

  if (!visible) return null
  return createPortal(
    <div className="visitor-checkin-backdrop" role="presentation" onClick={event => {
      if (event.target === event.currentTarget && !busy) finish()
    }}>
      <section className="visitor-checkin-dialog" role="dialog" aria-modal="true" aria-labelledby="visitor-checkin-title" onClick={event => event.stopPropagation()}>
        {saveError && <p className="visitor-checkin-error" role="alert">{saveError}</p>}
        <button className="visitor-checkin-close" type="button" aria-label="Close welcome popup" onClick={finish} disabled={busy}>×</button>
        {mapOpen ? <>
          <span className="visitor-checkin-eyebrow">SAHA-YAK LOCATION</span>
          <h2 id="visitor-checkin-title">Choose your location</h2>
          <p className="visitor-checkin-copy">Search for an area, village or landmark, or use your current location. You can adjust the pin before confirming.</p>
          <form className="visitor-checkin-location-search" onSubmit={searchForLocation}>
            <input aria-label="Search area or place" value={locationQuery} onChange={event => setLocationQuery(event.target.value)} placeholder="Search area, village or landmark" autoComplete="off" />
            <button type="submit" disabled={searching || !locationQuery.trim()}>{searching ? '…' : 'Search'}</button>
          </form>
          <div className="visitor-checkin-map" ref={mapElementRef} aria-label="Google Maps location picker" />
          <p className="visitor-checkin-map-message" aria-live="polite">{mapMessage}</p>
          <button className="visitor-checkin-secondary visitor-checkin-current-location" type="button" onClick={useCurrentLocation} disabled={busy}>◎ Use my current location</button>
          <button className="visitor-checkin-primary" type="button" onClick={() => selectedLocation && void saveCheckIn('Granted', selectedLocation)} disabled={busy || !selectedLocation}>
            {busy ? 'Saving…' : 'Confirm location & continue'}
          </button>
          <button className="visitor-checkin-text-button" type="button" onClick={() => setMapOpen(false)} disabled={busy}>Back</button>
        </> : <>
          <div className="visitor-checkin-art" aria-hidden="true">
            <span className="visitor-checkin-art-orbit orbit-one" /><span className="visitor-checkin-art-orbit orbit-two" />
            <span className="visitor-checkin-art-symbol">ಸ</span><span className="visitor-checkin-art-spark spark-one">✦</span>
            <span className="visitor-checkin-art-spark spark-two">✧</span>
          </div>
          <span className="visitor-checkin-eyebrow">WELCOME TO SAHA-YAK</span>
          <h2 id="visitor-checkin-title">Make your local experience better.</h2>
          <p className="visitor-checkin-copy">Add your name and share your location if you wish. Both are completely optional — you can continue without sharing anything.</p>
          <label className="visitor-checkin-label" htmlFor="visitor-checkin-name">Your name <span>Optional</span></label>
          <input id="visitor-checkin-name" className="visitor-checkin-input" value={name} maxLength={80} autoComplete="name" placeholder="Enter your name (optional)" onChange={event => setName(event.target.value)} />
          <div className="visitor-checkin-location-card">
            <span className="visitor-checkin-location-icon" aria-hidden="true">⌖</span>
            <span><strong>Share your location</strong><small>Choose a pin on Google Maps. You can also skip this step.</small></span>
          </div>
          <button className="visitor-checkin-primary" type="button" onClick={openMap} disabled={busy}>Choose location on map</button>
          <button className="visitor-checkin-secondary" type="button" onClick={() => { if (!busy) void saveCheckIn('Skipped') }} disabled={busy}>{name.trim() ? 'Continue with name only' : 'Continue without sharing'}</button>
          <small className="visitor-checkin-privacy">Your name is saved when you continue. Location is optional and is never required to check in.</small>
        </>}
      </section>
    </div>, document.body
  )
}
