import { useCallback, useEffect, useMemo, useState, useRef, type FormEvent } from 'react'
import Dialog from '../components/Dialog'
import EmptyState from '../components/EmptyState'
import BookingTimeline from '../components/BookingTimeline'
import { activitiesAPI, type ActivityBooking, type ActivityListing } from '../services/api'
import { getCurrentFirebaseUser } from '../services/firebaseAuth'
import LoadingSkeleton from '../components/LoadingSkeleton'
import MediaImage from '../components/MediaImage'

type Props = { onNavigate: (page: string) => void }
const readList = (value: string): string[] => {
  try {
    const parsed = JSON.parse(value || '[]')
    return Array.isArray(parsed) ? parsed.map(item => typeof item === 'string' ? item : String(item?.url || item?.imageUrl || item?.src || item?.name || item?.label || item?.time || '')).filter(Boolean) : []
  } catch { return value ? value.split(/[\n,]/).map(item => item.trim()).filter(Boolean) : [] }
}
const parseCategories = (value: string): string[] => { try { const parsed = JSON.parse(value); if (Array.isArray(parsed)) return parsed.map(String).filter(Boolean) } catch { /* legacy comma-separated categories */ } return (value || '').split(/[,;|]/).map(x => x.trim()).filter(Boolean) }
const localDate = () => { const d = new Date(); d.setMinutes(d.getMinutes() - d.getTimezoneOffset()); return d.toISOString().slice(0, 10) }

export default function ActivitiesPage({ onNavigate }: Props) {
  const [items, setItems] = useState<ActivityListing[]>([])
  const [bookings, setBookings] = useState<ActivityBooking[]>([])
  const [loading, setLoading] = useState(true)
  const [bookingLoading, setBookingLoading] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [selected, setSelected] = useState<ActivityListing | null>(null)
  const [showMine, setShowMine] = useState(false)
  const [name, setName] = useState(getCurrentFirebaseUser()?.displayName || '')
  const [phone, setPhone] = useState(getCurrentFirebaseUser()?.phoneNumber?.replace(/^\+91/, '') || '')
  const [date, setDate] = useState('')
  const [slot, setSlot] = useState('')
  const [participants, setParticipants] = useState(1)
  const [filter, setFilter] = useState('All')
  const [galleryIndexes, setGalleryIndexes] = useState<Record<number, number>>({})
  const [expandedDescriptions, setExpandedDescriptions] = useState<number[]>([])
  const bookingInFlight = useRef(false)

  const load = useCallback(async () => {
    setLoading(true); setError('')
    try { setItems(await activitiesAPI.browse()) }
    catch (cause) { setError(cause instanceof Error ? cause.message : 'Unable to load activities.') }
    finally { setLoading(false) }
  }, [])
  useEffect(() => { void load() }, [load])

  const loadMine = async () => {
    if (!getCurrentFirebaseUser()) { localStorage.setItem('sahayak-intended-page', 'activities'); onNavigate('onboarding'); return }
    setBookingLoading(true); setError('')
    try { setBookings(await activitiesAPI.getMine()); setShowMine(true) }
    catch (cause) { setError(cause instanceof Error ? cause.message : 'Unable to load your bookings.') }
    finally { setBookingLoading(false) }
  }
  const categories = useMemo(() => ['All', ...Array.from(new Set(items.flatMap(item => parseCategories(item.category))))], [items])
  const visible = filter === 'All' ? items : items.filter(item => parseCategories(item.category).includes(filter))
  const slots = selected ? readList(selected.slotsJson) : []

  const submitBooking = async (event: FormEvent) => {
    event.preventDefault()
    if (!selected || bookingInFlight.current) return
    if (!getCurrentFirebaseUser()) { localStorage.setItem('sahayak-intended-page', 'activities'); onNavigate('onboarding'); return }
    if (name.trim().length < 2 || !/^[6-9]\d{9}$/.test(phone.replace(/\D/g, '').slice(-10))) { setError('Enter your name and a valid 10-digit Indian mobile number.'); return }
    if (!date || date < localDate()) { setError('Choose today or a future activity date.'); return }
    if (!slot) { setError('Choose an available slot.'); return }
    bookingInFlight.current = true
    setBookingLoading(true); setError(''); setNotice('')
    try {
      const result = await activitiesAPI.book({ activityListingId: selected.id, customerName: name.trim(), phone: phone.replace(/\D/g, '').slice(-10), activityDate: date, utcOffsetMinutes: -new Date().getTimezoneOffset(), slot, participants })
      setNotice('Booking request ' + result.referenceId + ' submitted. The team will confirm availability.')
      setSelected(null); setDate(''); setSlot(''); setParticipants(1)
    } catch (cause) {
      const message = cause instanceof Error ? cause.message : 'Unable to submit booking.'
      setError(/taking longer|timed out|network|reach saha-yak/i.test(message)
        ? 'We could not confirm whether the request was saved. Check “My activity bookings” before submitting again.'
        : message)
    } finally { bookingInFlight.current = false; setBookingLoading(false) }
  }

  return <section className="new-inner-page activity-page">
    <div className="new-page-hero resort-page-hero">
      <div className="page-hero-content">
        <span className="new-eyebrow"><i />LOCAL EXPERIENCES & ADVENTURES</span>
        <h1>Make room for an adventure.</h1>
        <p>Discover local activities, water sports and guided experiences. Choose a date and slot, then our team will confirm your booking.</p>
        <div className="activity-hero-actions">
          <button className="new-btn new-btn-primary" type="button" onClick={() => void loadMine()} disabled={bookingLoading} aria-busy={bookingLoading}>{bookingLoading ? 'Loading…' : 'My activity bookings'}</button>
          <span className="services-trust-line">Bookings are confirmed by the Saha-yak team.</span>
        </div>
      </div>
    </div>
    {notice && <div className="resort-enquiry-success" role="status">{notice}</div>}
    {error && <div className="resort-error" role="alert">{error}</div>}
    <section className="new-inner-section">
      <div className="new-results-heading"><div><span className="new-eyebrow"><i />PICK YOUR EXPERIENCE</span><h2>Activities near your getaway</h2></div><span className="new-result-count">{visible.length} activities</span></div>
      <div className="resort-type-filters" aria-label="Filter activities">
        {categories.map(category => <button type="button" key={category} className={filter === category ? 'active' : ''} onClick={() => setFilter(category)}>{category}</button>)}
      </div>
      {loading ? <LoadingSkeleton variant="cards" count={4} className="resort-listing-grid activity-listing-grid" /> : error && !items.length ? <EmptyState title="Unable to load activities" description={error} actionLabel="Try again" onAction={() => void load()} /> : visible.length ? <div className="resort-listing-grid activity-listing-grid">
        {visible.map(item => {
          const images = readList(item.imagesJson)
          const itemSlots = readList(item.slotsJson)
          const itemTimings = readList(item.timingsJson)
          return <article className="resort-listing-card activity-card" key={item.id}>
            <div className="activity-gallery">
              <div className="resort-listing-image activity-image">
                {images.length ? <MediaImage src={images[Math.min(galleryIndexes[item.id] || 0, images.length - 1)]} alt={`${item.name} photo ${Math.min(galleryIndexes[item.id] || 0, images.length - 1) + 1}`} className="activity-card-thumbnail" fallbackLabel="Activity photo unavailable" /> : <div className="resort-image-placeholder"><span>SAHA-YAK EXPERIENCES</span></div>}
              </div>
              {images.length > 1 && <div className="activity-gallery-thumbnails" aria-label={`${item.name} photos`}>
                {images.map((image, index) => <button type="button" key={`${image}-${index}`} className={(galleryIndexes[item.id] || 0) === index ? 'active' : ''} onClick={() => setGalleryIndexes(current => ({ ...current, [item.id]: index }))} aria-label={`Show photo ${index + 1}`} aria-pressed={(galleryIndexes[item.id] || 0) === index}>
                  <MediaImage src={image} alt={`${item.name} thumbnail ${index + 1}`} fallbackLabel="Photo unavailable" />
                </button>)}
              </div>}
            </div>
            <div className="resort-listing-copy">
              <div className="resort-listing-location">Hosted by {item.hostName}</div>
              <h3>{item.name}</h3>
              {item.rating > 0 && <div className="resort-google-rating">★ {item.rating.toFixed(1)} <span>· {item.reviewCount} reviews</span></div>}
              {item.description && <><p className={expandedDescriptions.includes(item.id) ? 'activity-description expanded' : 'activity-description'}>{item.description}</p>{item.description.length > 220 && <button type="button" className="activity-description-toggle" onClick={() => setExpandedDescriptions(current => current.includes(item.id) ? current.filter(id => id !== item.id) : [...current, item.id])}>{expandedDescriptions.includes(item.id) ? 'Show less' : 'Read full description'}</button>}</>}
              <div className="activity-detail-list">
                <span><b>Pickup</b>{item.pickupLocation || 'Shared after confirmation'}</span>
                {itemTimings.length > 0 && <div className="activity-detail-row"><b>Timings</b><div className="activity-detail-values">{itemTimings.map((value, index) => <span className="activity-detail-chip" key={`${value}-${index}`}>{value}</span>)}</div></div>}
                {itemSlots.length > 0 && <div className="activity-detail-row"><b>Slots</b><div className="activity-detail-values">{itemSlots.map((value, index) => <span className="activity-detail-chip" key={`${value}-${index}`}>{value}</span>)}</div></div>}
              </div>
              {item.videoUrl && <a href={item.videoUrl} target="_blank" rel="noreferrer" className="activity-video-link">▶ Watch activity video</a>}
              <div className="resort-unit-summary">₹{item.pricePerPerson.toLocaleString('en-IN')} / person</div>
              <button className="new-btn new-btn-primary" type="button" onClick={() => { setSelected(item); setError(''); setSlot(itemSlots[0] || '') }}>Book this activity →</button>
            </div>
          </article>
        })}
      </div> : <EmptyState title="No activities available right now" description="New activities will appear here once the Saha-yak team publishes them." actionLabel="Refresh" onAction={() => void load()} />}
    </section>
    <Dialog open={showMine} title="My activity bookings" onClose={() => setShowMine(false)} className="activity-bookings-dialog">
      {bookings.length ? <div className="activity-booking-list">{bookings.map(booking => <article className="dashboard-list-item" key={booking.id}>
        <div><b>{booking.activity?.name || 'Activity booking'}</b><small>{booking.referenceId} · {new Date(booking.activityDate).toLocaleDateString('en-IN')} · {booking.slot}</small><small>{booking.participants} participant(s) · ₹{booking.totalAmount.toLocaleString('en-IN')}</small></div>
        <span className={'dashboard-status ' + booking.status.toLowerCase()}>{booking.status}</span>
        <BookingTimeline
          steps={['Request submitted', 'Slot reviewed', 'Booking confirmed']}
          currentStep={booking.status === 'Confirmed' ? 2 : 0}
          terminal={['Rejected', 'Cancelled'].includes(booking.status) ? (booking.status === 'Rejected' ? 'rejected' : 'cancelled') : undefined}
          status={booking.status}
          note={booking.adminNote}
          label={`Progress for activity booking ${booking.referenceId}`}
        />
        {booking.adminNote && <p className="activity-booking-admin-note">Host note: {booking.adminNote}</p>}
      </article>)}</div> : <div className="dashboard-empty">You have not requested an activity booking yet.</div>}
    </Dialog>
    <Dialog open={!!selected} title={selected ? 'Book ' + selected.name : 'Book activity'} onClose={() => setSelected(null)} className="activity-booking-dialog">
      {selected && <form className="resort-enquiry-grid" onSubmit={submitBooking}>
        <p className="activity-booking-intro">Hosted by {selected.hostName}. ₹{selected.pricePerPerson.toLocaleString('en-IN')} per participant.</p>
        <label>Your name<input value={name} onChange={event => setName(event.target.value)} required minLength={2} maxLength={120}/></label>
        <label>Mobile number<input value={phone} onChange={event => setPhone(event.target.value)} required inputMode="numeric" type="tel" maxLength={15}/></label>
        <label>Activity date<input type="date" value={date} min={localDate()} onChange={event => setDate(event.target.value)} required/><small>Dates are checked using your local time zone.</small></label>
        <label>Available slot<select value={slot} onChange={event => setSlot(event.target.value)} required><option value="">Choose a slot</option>{slots.map(value => <option key={value}>{value}</option>)}</select></label>
        <label>Participants<input type="number" min={1} max={100} value={participants} onChange={event => setParticipants(Math.max(1, Math.min(100, Number(event.target.value))))} required/></label>
        <div className="resort-enquiry-wide activity-total"><b>Estimated total</b><strong>₹{(selected.pricePerPerson * participants).toLocaleString('en-IN')}</strong></div>
        <div className="resort-enquiry-wide"><button className="new-btn new-btn-primary" type="submit" disabled={bookingLoading} aria-busy={bookingLoading}>{bookingLoading ? 'Submitting…' : 'Submit booking request'}</button></div>
        <small className="resort-enquiry-wide">Your request stays pending until the Saha-yak team confirms the slot. Please submit only once.</small>
      </form>}
    </Dialog>
  </section>
}
