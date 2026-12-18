import { useEffect, useState } from 'react'
import { visitorCheckInsAPI } from '../services/api'

const completedKey = 'sahayak-visitor-checkin-v1'

export default function VisitorCheckInPopup() {
  const [visible, setVisible] = useState(false)
  const [name, setName] = useState(() => localStorage.getItem('sahayak-visitor-name') || '')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    if (localStorage.getItem(completedKey)) return
    const timer = window.setTimeout(() => setVisible(true), 900)
    return () => window.clearTimeout(timer)
  }, [])

  const finish = () => {
    localStorage.setItem(completedKey, '1')
    setVisible(false)
  }

  const saveCheckIn = async (permission: 'Granted' | 'Denied' | 'Skipped', position?: GeolocationPosition) => {
    const cleanName = name.trim()
    if (!cleanName) {
      setError('Please enter your name to continue.')
      return
    }
    setBusy(true)
    setError('')
    localStorage.setItem('sahayak-visitor-name', cleanName)
    try {
      await visitorCheckInsAPI.create({
        name: cleanName,
        locationPermissionStatus: permission,
        latitude: position?.coords.latitude,
        longitude: position?.coords.longitude,
        accuracyMeters: position?.coords.accuracy
      })
      finish()
    } catch {
      setError('We could not save your check-in right now. You can retry or continue browsing.')
    } finally {
      setBusy(false)
    }
  }

  const shareLocation = () => {
    if (!name.trim()) {
      setError('Please enter your name first.')
      return
    }
    if (!navigator.geolocation) {
      void saveCheckIn('Granted')
      return
    }
    setBusy(true)
    setError('')
    navigator.geolocation.getCurrentPosition(
      position => { void saveCheckIn('Granted', position) },
      error => { void saveCheckIn(error.code === error.PERMISSION_DENIED ? 'Denied' : 'Granted') },
      { enableHighAccuracy: false, timeout: 10000, maximumAge: 60000 }
    )
  }

  if (!visible) return null

  return <div className="visitor-checkin-backdrop" role="presentation" onMouseDown={event => {
    if (event.target === event.currentTarget && !busy) finish()
  }}>
    <section className="visitor-checkin-dialog" role="dialog" aria-modal="true" aria-labelledby="visitor-checkin-title">
      <button className="visitor-checkin-close" type="button" aria-label="Close visitor check-in" onClick={finish} disabled={busy}>×</button>
      <div className="visitor-checkin-mark" aria-hidden="true">✦</div>
      <span className="visitor-checkin-eyebrow">WELCOME TO SAHA-YAK</span>
      <h2 id="visitor-checkin-title">Let’s make your visit more useful.</h2>
      <p className="visitor-checkin-copy">Tell us your name and, if you’re comfortable, share your location to help us understand where visitors are exploring from.</p>
      <label className="visitor-checkin-label" htmlFor="visitor-checkin-name">Your name</label>
      <input id="visitor-checkin-name" className="visitor-checkin-input" value={name} maxLength={80} autoComplete="name" placeholder="Enter your name" onChange={event => { setName(event.target.value); setError('') }} />
      <div className="visitor-checkin-location-note"><span aria-hidden="true">⌖</span><span>Your location is only collected after you tap the button below. You can continue without sharing it.</span></div>
      {error && <p className="visitor-checkin-error" role="alert">{error}</p>}
      <button className="visitor-checkin-primary" type="button" onClick={shareLocation} disabled={busy}>{busy ? 'Saving your visit…' : 'Share location & continue'}</button>
      <button className="visitor-checkin-secondary" type="button" onClick={() => void saveCheckIn('Skipped')} disabled={busy}>Continue without location</button>
      <small className="visitor-checkin-privacy">Your check-in is visible only to Saha-yak administrators.</small>
    </section>
  </div>
}
