import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { AnimatePresence, motion } from 'framer-motion'
import { Compass, MapPin, Sparkles } from 'lucide-react'
import { visitorCheckInsAPI } from '../services/api'

export default function VisitorCheckInPopup() {
  const [visible, setVisible] = useState(false)
  const [name, setName] = useState('')
  const [location, setLocation] = useState('')
  const [busy, setBusy] = useState(false)
  const [loading, setLoading] = useState(false)
  const [saveError, setSaveError] = useState('')
  const [validationError, setValidationError] = useState('')

  useEffect(() => {
    const timer = window.setTimeout(() => setVisible(true), 900)
    return () => window.clearTimeout(timer)
  }, [])

  const continueToPlaces = async () => {
    if (busy) return
    if (!name.trim() || !location.trim()) {
      setValidationError(!name.trim() && !location.trim()
        ? 'Please enter your name and location.'
        : !name.trim() ? 'Please enter your name.' : 'Please enter your location.')
      return
    }
    setValidationError('')
    setBusy(true); setSaveError('')
    try {
      await visitorCheckInsAPI.create({ name: name.trim(), location: location.trim() })
      localStorage.setItem('sahayak-guest-name', name.trim())
      window.dispatchEvent(new Event('sahayak-guest-name-updated'))
      setLoading(true)
      window.setTimeout(() => {
        setVisible(false)
        window.dispatchEvent(new Event('sahayak-visitor-checkin-complete'))
      }, 1500)
    } catch (error) {
      setSaveError(error instanceof Error ? error.message : 'We could not save your visit. Please try again.')
      setBusy(false)
    }
  }

  if (!visible) return null
  return createPortal(<AnimatePresence mode="wait"><motion.div className="visitor-checkin-backdrop" role="presentation" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
    {loading ? <section className="visitor-checkin-dialog visitor-checkin-loading" role="status" aria-live="polite">
      <motion.div className="visitor-loading-orbit" aria-hidden="true" animate={{ rotate: 360 }} transition={{ duration: 3, repeat: Infinity, ease: "linear" }}><span><Compass size={25} /></span></motion.div>
      <span className="visitor-checkin-eyebrow">SAHA-YAK • DISCOVER LOCAL</span>
      <h2>Getting things ready!</h2>
      <p>We're taking you to the most famous places to explore around you.</p>
      <p className="visitor-loading-detail">Please wait a moment. Get ready for an amazing local experience!</p>
      <div className="visitor-live-progress" role="progressbar" aria-label="Preparing Famous Places"><span /></div>
      <small>Discover. Explore. Experience.</small>
    </section> : <section className="visitor-checkin-dialog" role="dialog" aria-modal="true" aria-labelledby="visitor-checkin-title">
      <motion.div className="visitor-checkin-brand-mark" aria-hidden="true" initial={{ scale: .7, rotate: -12 }} animate={{ scale: 1, rotate: 0 }} transition={{ type: "spring", stiffness: 240, damping: 15 }}><Sparkles size={23} /></motion.div>
      <span className="visitor-checkin-eyebrow">WELCOME TO SAHA-YAK</span>
      <h2 id="visitor-checkin-title">Help us grow our local community.</h2>
      <p className="visitor-checkin-copy">Your support helps us improve Saha-yak and make more people discover the wonderful places around us. Tell us a little about yourself before you explore.</p>
      <label className="visitor-checkin-label" htmlFor="visitor-checkin-name">Your name</label>
      <input id="visitor-checkin-name" className="visitor-checkin-input" value={name} maxLength={80} autoComplete="name" placeholder="Enter your name" onChange={event => { setName(event.target.value); if (event.target.value.trim()) setValidationError('') }} />
      <label className="visitor-checkin-label visitor-location-label" htmlFor="visitor-checkin-location"><MapPin size={14} /> Your location</label>
      <input id="visitor-checkin-location" className="visitor-checkin-input" value={location} maxLength={160} autoComplete="address-level2" placeholder="Village, town, area or city" onChange={event => { setLocation(event.target.value); if (event.target.value.trim()) setValidationError('') }} />
      {validationError && <p className="visitor-checkin-error" role="alert">{validationError}</p>}
      {saveError && <p className="visitor-checkin-error" role="alert">{saveError}</p>}
      <button className="visitor-checkin-primary" type="button" onClick={() => void continueToPlaces()} disabled={busy}>{busy ? 'Saving…' : 'Continue to explore'}</button>
      <small className="visitor-checkin-privacy">Your details help us understand where our Saha-yak community is growing.</small>
    </section>}
  </motion.div></AnimatePresence>, document.body)
}
