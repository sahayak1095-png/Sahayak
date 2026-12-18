import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { visitorCheckInsAPI } from '../services/api'

export default function VisitorCheckInPopup() {
  const [visible, setVisible] = useState(false)
  const [name, setName] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    const timer = window.setTimeout(() => setVisible(true), 900)
    return () => window.clearTimeout(timer)
  }, [])

  const finish = () => setVisible(false)

  const saveCheckIn = async (permission: 'Granted' | 'Denied' | 'Skipped', position?: GeolocationPosition) => {
    setBusy(true)
    try {
      await visitorCheckInsAPI.create({
        name: name.trim(),
        locationPermissionStatus: permission,
        latitude: position?.coords.latitude,
        longitude: position?.coords.longitude,
        accuracyMeters: position?.coords.accuracy
      })
    } catch {
      // Check-in is optional. Never prevent visitors from browsing if it fails.
    } finally {
      finish()
      setBusy(false)
    }
  }

  const shareLocation = () => {
    if (!navigator.geolocation) {
      void saveCheckIn('Skipped')
      return
    }
    setBusy(true)
    navigator.geolocation.getCurrentPosition(
      position => { void saveCheckIn('Granted', position) },
      error => { void saveCheckIn(error.code === error.PERMISSION_DENIED ? 'Denied' : 'Skipped') },
      { enableHighAccuracy: false, timeout: 10000, maximumAge: 60000 }
    )
  }

  if (!visible) return null

  return createPortal(
    <div className="visitor-checkin-backdrop" role="presentation" onMouseDown={event => { if (event.target === event.currentTarget && !busy) finish() }}>
      <section className="visitor-checkin-dialog" role="dialog" aria-modal="true" aria-labelledby="visitor-checkin-title">
        <button className="visitor-checkin-close" type="button" aria-label="Close welcome popup" onClick={finish} disabled={busy}>×</button>
        <div className="visitor-checkin-art" aria-hidden="true">
          <span className="visitor-checkin-art-orbit orbit-one" />
          <span className="visitor-checkin-art-orbit orbit-two" />
          <span className="visitor-checkin-art-symbol">ಸ</span>
          <span className="visitor-checkin-art-spark spark-one">✦</span>
          <span className="visitor-checkin-art-spark spark-two">✧</span>
        </div>
        <span className="visitor-checkin-eyebrow">WELCOME TO SAHA-YAK</span>
        <h2 id="visitor-checkin-title">Make your local experience better.</h2>
        <p className="visitor-checkin-copy">Add your name and share your location if you wish. Both are completely optional — you can continue without sharing anything.</p>
        <label className="visitor-checkin-label" htmlFor="visitor-checkin-name">Your name <span>Optional</span></label>
        <input id="visitor-checkin-name" className="visitor-checkin-input" value={name} maxLength={80} autoComplete="name" placeholder="Enter your name (optional)" onChange={event => setName(event.target.value)} />
        <div className="visitor-checkin-location-card">
          <span className="visitor-checkin-location-icon" aria-hidden="true">⌖</span>
          <span><strong>Share your location</strong><small>Helps us understand which areas visitors are exploring. Your choice is optional.</small></span>
        </div>
        <button className="visitor-checkin-primary" type="button" onClick={shareLocation} disabled={busy}>{busy ? 'Continuing…' : 'Share location & continue'}</button>
        <button className="visitor-checkin-secondary" type="button" onClick={() => void saveCheckIn('Skipped')} disabled={busy}>Continue without sharing</button>
        <small className="visitor-checkin-privacy">You can browse Saha-yak either way. No sign-in is required.</small>
      </section>
    </div>,
    document.body
  )
}
