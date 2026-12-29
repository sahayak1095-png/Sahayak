import { useState, type FormEvent } from 'react'
import Dialog from '../components/Dialog'
import { useLanguage } from '../contexts/LanguageContext'
import { eventEnquiriesAPI } from '../services/api'
import { isValidFutureOrTodayDate, isValidIndianMobile, isPositiveNumber } from '../services/formValidation'

const eventServices = [
  { title: 'Venues & Halls', items: 'Marriage halls, convention centres, party halls and outdoor venues', icon: '🏛️', category: 'Venue / Hall' },
  { title: 'Decorations', items: 'Wedding, birthday, engagement, baby shower and themed decorations', icon: '🌸', category: 'Wedding Decoration' },
  { title: 'Photography & Videography', items: 'Pre-wedding, wedding, engagement, maternity, birthday and family shoots', icon: '📸', category: 'Wedding Photography & Videography' },
  { title: 'Event Professionals', items: 'Catering, makeup artists, DJs, sound, lighting, mehendi and event planners', icon: '✨', category: 'Multiple Services' }
]

export default function EventsPage({ selectedLocation }: { selectedLocation: string }) {
  const { lang } = useLanguage()
  const kn = lang === 'kn'
  const [busy, setBusy] = useState(false)
  const [formOpen, setFormOpen] = useState(false)
  const [selectedCategory, setSelectedCategory] = useState('')
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (busy) return
    const form = event.currentTarget
    const data = new FormData(form)
    const name = String(data.get('name') || '').trim()
    const phone = String(data.get('phone') || '').trim()
    const category = String(data.get('category') || '')
    const eventType = String(data.get('eventType') || '').trim()
    const eventDate = String(data.get('eventDate') || '')
    const location = String(data.get('location') || '').trim()
    const details = String(data.get('details') || '').trim()
    const guests = String(data.get('guestCount') || '')
    const budget = String(data.get('budget') || '')
    if (name.length < 2) { setError('Enter your full name (at least 2 characters).'); return }
    if (!isValidIndianMobile(phone)) { setError('Enter a valid 10-digit Indian mobile number.'); return }
    if (!category) { setError('Choose an event service category.'); return }
    if (eventType.length < 2) { setError('Enter the type of event, such as wedding or birthday.'); return }
    if (!isValidFutureOrTodayDate(eventDate)) { setError('Choose a valid event date today or later.'); return }
    if (location.length < 2) { setError('Enter the event location.'); return }
    if (guests && (!isPositiveNumber(guests) || Number(guests) > 10000)) { setError('Expected guests must be between 1 and 10,000.'); return }
    if (budget && (!isPositiveNumber(budget) || Number(budget) > 100000000)) { setError('Budget must be a positive amount up to ₹10 crore.'); return }
    if (details.length < 5) { setError('Add a few details about your event (at least 5 characters).'); return }
    setBusy(true); setError(''); setMessage('')
    try {
      const result = await eventEnquiriesAPI.create({
        name, phone, eventCategory: category, eventType,
        eventDate, eventTime: String(data.get('eventTime') || ''), utcOffsetMinutes: -new Date().getTimezoneOffset(),
        location, guestCount: guests ? Number(guests) : undefined,
        budget: budget ? Number(budget) : undefined, details
      })
      setMessage(`Your enquiry has been submitted successfully! Our team will check availability and contact you with the booking details. You can track your enquiry status by logging in with the same mobile number used during submission. Reference: ${result.referenceId}.`)
      form.reset()
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Unable to submit your enquiry.') }
    finally { setBusy(false) }
  }
  return <section className="new-inner-page events-page">
    <div className="new-page-hero resort-page-hero">
      <div><span className="new-eyebrow"><i />{kn ? 'ಆಚರಣೆಗಳನ್ನು ಯೋಜಿಸಿ' : 'MAKE EVERY OCCASION SPECIAL'}</span>
        <h1>{kn ? 'ಕಾರ್ಯಕ್ರಮಗಳು ಮತ್ತು ಸ್ಥಳಗಳು' : 'Events & Venues'}</h1>
        <p>{kn ? 'ನಿಮ್ಮ ಕಾರ್ಯಕ್ರಮಕ್ಕೆ ಸರಿಯಾದ ಸ್ಥಳ ಮತ್ತು ವೃತ್ತಿಪರರನ್ನು ಹುಡುಕಿ.' : 'Find venues and trusted event professionals for weddings, birthdays and every celebration.'}</p>
        <span className="home-location-context">⌖ {kn ? 'ಆಯ್ಕೆ ಮಾಡಿದ ಸ್ಥಳ:' : 'Selected location:'} <strong>{selectedLocation}</strong></span>
      </div>
      <div className="resort-hero-art events-hero-art"><span>CELEBRATE • CREATE • CAPTURE</span></div>
    </div>
    <div className="events-service-grid">{eventServices.map(service => <article className="events-service-card" key={service.title}><span aria-hidden="true">{service.icon}</span><h2>{service.title}</h2><p>{service.items}</p><button type="button" className="events-category-action" onClick={() => { setSelectedCategory(service.category); setError(''); setFormOpen(true) }}>Enquire now <span aria-hidden="true">→</span></button></article>)}</div>
    <button type="button" className="general-enquiry-banner events-general-enquiry-banner" aria-expanded={formOpen} onClick={() => setFormOpen(value => !value)}><span><strong>Planning an event?</strong><small>Tell us what you're organising. We'll help you find suitable venues and event professionals.</small></span><b>{formOpen ? 'Close enquiry −' : 'Send an event enquiry →'}</b></button>
    <Dialog open={formOpen} title="Send an event enquiry" onClose={() => setFormOpen(false)} className="events-enquiry-panel">
      <section>
      <div className="dashboard-panel-heading"><div><span className="new-eyebrow"><i />PLAN WITH SAHA-YAK</span><h2>Send an event enquiry</h2><p>Share your date and requirements. Our team will check availability with the vendor.</p></div></div>
      {error && <div className="dashboard-alert" role="alert">{error}</div>}
      <form className="events-enquiry-form" onSubmit={submit}>
        <label>Your name<input name="name" required maxLength={100} autoComplete="name" /></label>
        <label>Mobile number<input name="phone" required inputMode="numeric" pattern="[6-9][0-9]{9}" minLength={10} maxLength={10} autoComplete="tel" /></label>
        <label>Service category<select name="category" required value={selectedCategory} onChange={event => setSelectedCategory(event.target.value)}><option value="" disabled>Select a category</option><option>Venue / Hall</option><option>Wedding Decoration</option><option>Birthday Decoration</option><option>Other Event Decoration</option><option>Pre-wedding Photography</option><option>Wedding Photography & Videography</option><option>Other Photography / Videography</option><option>Catering</option><option>Makeup / Mehendi</option><option>DJ / Sound / Lighting</option><option>Event Planning</option><option>Multiple Services</option></select></label>
        <label>Event type<input name="eventType" required placeholder="Wedding, birthday, engagement…" maxLength={120} /></label>
        <label>Event date<input name="eventDate" type="date" required min={(() => { const now = new Date(); return [now.getFullYear(), String(now.getMonth() + 1).padStart(2, '0'), String(now.getDate()).padStart(2, '0')].join('-') })()} /></label>
        <label>Preferred time<select name="eventTime" defaultValue="Flexible"><option>Flexible</option><option>Morning</option><option>Afternoon</option><option>Evening</option><option>Full day</option></select></label>
        <label>Event location<input name="location" required defaultValue={selectedLocation} maxLength={180} /></label>
        <label>Expected guests<input name="guestCount" type="number" min="1" max="10000" placeholder="Optional" /></label>
        <label>Estimated budget (₹)<input name="budget" type="number" min="1" max="100000000" placeholder="Optional" /></label>
        <label className="events-form-wide">Requirements / details<textarea name="details" required rows={4} maxLength={2000} placeholder="Tell us about the venue, theme, shoot requirements, package or other details…" /></label>
        <div className="events-form-wide events-payment-note"><b>Note</b><p>Submitting this enquiry does not confirm your booking. Our team will contact you after checking availability.</p></div>
        <div className="events-form-wide"><button className="new-btn new-btn-primary" type="submit" disabled={busy} aria-busy={busy}>{busy ? 'Submitting…' : 'Submit event enquiry'} <span>→</span></button></div>
      </form>
      </section>
    </Dialog>
    <Dialog open={!!message} title="Enquiry submitted successfully" onClose={() => setMessage('')} className="event-success-modal">
      <div className="event-success-content"><span className="event-success-icon" aria-hidden="true">✓</span><h2>Enquiry submitted successfully!</h2><p>{message}</p><button type="button" className="new-btn new-btn-primary" onClick={() => setMessage('')}>Got it</button></div>
    </Dialog>
  </section>
}
