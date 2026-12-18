import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
// @ts-ignore Leaflet runtime is installed; its declarations are not included in this project.\nimport * as L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import { visitorCheckInsAPI } from '../services/api'

type Coordinates = { latitude: number; longitude: number }
const DEFAULT_MAP_CENTER = [20.5937, 78.9629] as [number, number]

export default function VisitorCheckInPopup() {
  const [visible, setVisible] = useState(false)
  const [name, setName] = useState('')
  const [busy, setBusy] = useState(false)
  const [mapOpen, setMapOpen] = useState(false)
  const [selectedLocation, setSelectedLocation] = useState<Coordinates | null>(null)
  const [mapMessage, setMapMessage] = useState('')
  const mapElementRef = useRef<HTMLDivElement | null>(null)
  const mapRef = useRef<any>(null)
  const markerRef = useRef<any>(null)

  useEffect(() => {
    const timer = window.setTimeout(() => setVisible(true), 900)
    return () => window.clearTimeout(timer)
  }, [])

  useEffect(() => {
    if (!mapOpen || !mapElementRef.current || mapRef.current) return
    const map = L.map(mapElementRef.current, { zoomControl: true }).setView(DEFAULT_MAP_CENTER, 5)
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors', maxZoom: 19
    }).addTo(map)
    map.on('click', (event: { latlng: { lat: number; lng: number } }) => {
      const coordinates = { latitude: event.latlng.lat, longitude: event.latlng.lng }
      setSelectedLocation(coordinates)
      setMapMessage('Location selected. Confirm to share this pin.')
      if (markerRef.current) markerRef.current.setLatLng(event.latlng)
      else markerRef.current = L.circleMarker(event.latlng, {
        radius: 9, color: '#ffffff', weight: 3, fillColor: '#07865c', fillOpacity: 1
      }).addTo(map)
    })
    mapRef.current = map
    window.setTimeout(() => map.invalidateSize(), 80)
    return () => { map.remove(); mapRef.current = null; markerRef.current = null }
  }, [mapOpen])

  const finish = () => { setVisible(false); setMapOpen(false) }

  const saveCheckIn = async (permission: 'Granted' | 'Denied' | 'Skipped', position?: Coordinates) => {
    if (busy) return
    setBusy(true)
    try {
      await visitorCheckInsAPI.create({
        name: name.trim(), locationPermissionStatus: permission,
        latitude: position?.latitude, longitude: position?.longitude
      })
    } catch {
      // Check-in is optional. Never prevent visitors from browsing if it fails.
    } finally { finish(); setBusy(false) }
  }

  const openMap = () => {
    if (busy) return
    setSelectedLocation(null)
    setMapMessage('Tap anywhere on the map to place your location pin.')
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
      const map = mapRef.current
      if (map) {
        const point = L.latLng(coordinates.latitude, coordinates.longitude)
        map.setView(point, 16)
        if (markerRef.current) markerRef.current.setLatLng(point)
        else markerRef.current = L.circleMarker(point, {
          radius: 9, color: '#ffffff', weight: 3, fillColor: '#07865c', fillOpacity: 1
        }).addTo(map)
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
        <button className="visitor-checkin-close" type="button" aria-label="Close welcome popup" onClick={finish} disabled={busy}>×</button>
        {mapOpen ? <>
          <span className="visitor-checkin-eyebrow">SAHA-YAK LOCATION</span>
          <h2 id="visitor-checkin-title">Choose your location</h2>
          <p className="visitor-checkin-copy">Tap the map to place a pin, or use your current location and adjust it if needed.</p>
          <div className="visitor-checkin-map" ref={mapElementRef} aria-label="Interactive location map" />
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
            <span><strong>Share your location</strong><small>Choose a pin on the map. You can also skip this step.</small></span>
          </div>
          <button className="visitor-checkin-primary" type="button" onClick={openMap} disabled={busy}>Choose location on map</button>
          <button className="visitor-checkin-secondary" type="button" onClick={() => { if (!busy) void saveCheckIn('Skipped') }} disabled={busy}>Continue without sharing</button>
          <small className="visitor-checkin-privacy">Your name and location are optional. You can browse Saha-yak either way.</small>
        </>}
      </section>
    </div>, document.body
  )
}
