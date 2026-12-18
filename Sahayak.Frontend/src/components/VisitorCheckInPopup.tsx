import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { visitorCheckInsAPI } from '../services/api'

export default function VisitorCheckInPopup() {
  const [visible, setVisible] = useState(false)
  const [name, setName] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    const timer = window.setTimeout(() => setVisible(true), 900)
    return () => window.clearTimeout(timer)
  }, [])

  const finish = () => {
    setVisible(false)
  }

  const saveCheckIn = async (permission: 'Granted' | 'Denied' | 'Skipped', position?: GeolocationPosition) => {
    const cleanName = name.trim()
    setBusy(true)
    setError('')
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
      // Visitor check-in is optional; never block access to the app if it fails.
      finish()
    } finally {
      setBusy(false)
    }
  }

  const shareLocation = () => {
    if (!navigator.geolocation) {
      void saveCheckIn('Skipped')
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

  return createPortal(<div className="visitor-checkin-backdrop" role="presentation" onMouseDown={event => { if (event.target === event.currentTarget && !busy) finish() }}>
    <section className="visitor-checkin-dialog" role="dialog" aria-modal="true" aria-labelledby="visitor-checkin-title">
      <button className="visitor-checkin-close" type="button" aria-label="Close visitor check-in" onClick={finish} disabled={busy}>×</button>
      <div className="visitor-checkin-mark" aria-hidden="true">✦</div>
      <span className="visitor-checkin-eyebrow">WELCOME TO SAHA-YAK</span>
      <h2 id="visitor-checkin-title">Let’s make your visit more useful.</h2>
      <p className="visitor-checkin-copy">You’re welcome to share your name and location, but both are optional. You can continue browsing without providing either.</p>
      <label className="visitor-checkin-label" htmlFor="visitor-checkin-name">Your name</label>
      <input id="visitor-checkin-name" className="visitor-checkin-input" value={name} maxLength={80} autoComplete="name" placeholder="Enter your name" onChange={event => { setName(event.target.value); setError('') }} />
      <div className="visitor-checkin-location-note"><span aria-hidden="true">⌖</span><span>Your location is only collected if you choose to share it. You can skip both fields.</span></div>
      {error && <p className="visitor-checkin-error" role="alert">{error}</p>}
      <button className="visitor-checkin-primary" type="button" onClick={shareLocation} disabled={busy}>{busy ? 'Saving your visit…' : 'Share location & continue'}</button>
      <button className="visitor-checkin-secondary" type="button" onClick={() => void saveCheckIn('Skipped')} disabled={busy}>Continue to Saha-yak</button>
      <small className="visitor-checkin-privacy">Your check-in is visible only to Saha-yak administrators.</small>
    </section>
  </div>, document.body)
}
