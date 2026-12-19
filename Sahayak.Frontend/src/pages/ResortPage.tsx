import { useEffect, useState, type FormEvent } from 'react'
import { useLanguage } from '../contexts/LanguageContext'
import VisualIcon from '../components/VisualIcon'
import EmptyState from '../components/EmptyState'
import ResortBookingForm from '../components/ResortBookingForm'
import { eventEnquiriesAPI, resortsAPI, type ResortListing } from '../services/api'

interface ResortPageProps { selectedLocation: string }

const accommodationTypes = [
  { value: '', label: 'All stays' },
  { value: 'Resort', label: 'Resorts' },
  { value: 'Homestay', label: 'Homestays' },
  { value: 'Beach Stay', label: 'Beach Stays' },
  { value: 'Cottage', label: 'Cottages' },
  { value: 'Tent', label: 'Tents' },
  { value: 'Villa', label: 'Villas' }
]


function ResortEnquiryForm({ item }: { item: ResortListing }) {
  const [form, setForm] = useState({ name: '', phone: '', checkIn: '', checkOut: '', adults: 2, children: 0, rooms: 1, roomPreference: 'Any', budget: '', message: '' })
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [reference, setReference] = useState('')
  const update = (key: keyof typeof form, value: string | number) => setForm(current => ({ ...current, [key]: value } as typeof form))
  const submit = async (event: FormEvent) => {
    event.preventDefault()
    setBusy(true); setError('')
    try {
      const result = await resortEnquiriesAPI.create({ ...form, resortListingId: item.id })
      setReference(result.referenceId)
      setForm({ name: '', phone: '', checkIn: '', checkOut: '', adults: 2, children: 0, rooms: 1, roomPreference: 'Any', budget: '', message: '' })
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Unable to submit your enquiry. Please try again.') }
    finally { setBusy(false) }
  }
  return <div className="resort-enquiry-panel">
    <h4>Enquire about this stay</h4>
    <p>Share your trip details. Our team will check availability and contact you.</p>
    {reference ? <div className="resort-enquiry-success" role="status"><b>Enquiry submitted successfully!</b><span>Reference: {reference}</span><small>This is an enquiry, not a confirmed booking. Our team will contact you after checking availability.</small><button type="button" onClick={() => setReference('')}>Submit another enquiry</button></div> : <form onSubmit={submit}>
      <div className="resort-enquiry-grid">
        <label>Your name<input required maxLength={100} value={form.name} onChange={e => update('name', e.target.value)} /></label>
        <label>Mobile number<input required type="tel" inputMode="tel" maxLength={20} value={form.phone} onChange={e => update('phone', e.target.value)} /></label>
        <label>Check-in<input required type="date" value={form.checkIn} onChange={e => update('checkIn', e.target.value)} /></label>
        <label>Check-out<input required type="date" min={form.checkIn || undefined} value={form.checkOut} onChange={e => update('checkOut', e.target.value)} /></label>
        <label>Adults<input required type="number" min="1" max="50" value={form.adults} onChange={e => update('adults', Number(e.target.value))} /></label>
        <label>Children<input type="number" min="0" max="50" value={form.children} onChange={e => update('children', Number(e.target.value))} /></label>
        <label>Rooms<input required type="number" min="1" max="30" value={form.rooms} onChange={e => update('rooms', Number(e.target.value))} /></label>
        <label>Room preference<select value={form.roomPreference} onChange={e => update('roomPreference', e.target.value)}><option value="Any">Any</option><option value="AC">AC</option><option value="Non-AC">Non-AC</option></select></label>
        <label className="resort-enquiry-wide">Budget (optional)<input maxLength={120} value={form.budget} onChange={e => update('budget', e.target.value)} placeholder="e.g. ₹8,000–₹12,000" /></label>
        <label className="resort-enquiry-wide">Additional message (optional)<textarea rows={2} maxLength={1500} value={form.message} onChange={e => update('message', e.target.value)} /></label>
      </div>
      {error && <div className="resort-error" role="alert">{error}</div>}
      <button className="new-btn new-btn-primary" type="submit" disabled={busy}>{busy ? 'Submitting…' : 'Submit enquiry'}</button>
    </form>}
  </div>
}

export default function ResortPage({ selectedLocation }: ResortPageProps) {
  const { lang } = useLanguage()
  const kn = lang === 'kn'
  const [searchInput, setSearchInput] = useState('')
  const [search, setSearch] = useState('')
  const [type, setType] = useState('')
  const [waterActivitiesOnly, setWaterActivitiesOnly] = useState(false)
  const [items, setItems] = useState<ResortListing[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [bookingResortId, setBookingResortId] = useState<number | null>(null)
  const [bookingOpenRequest, setBookingOpenRequest] = useState(0)
  const [generalEnquiryOpen, setGeneralEnquiryOpen] = useState(false)
  const [generalEnquiryBusy, setGeneralEnquiryBusy] = useState(false)
  const [generalEnquiryMessage, setGeneralEnquiryMessage] = useState('')
  const [generalEnquiryError, setGeneralEnquiryError] = useState('')

  const openResortBooking = (id: number) => {
    setBookingResortId(id)
    setBookingOpenRequest(value => value + 1)
  }

  useEffect(() => {
    let active = true
    setLoading(true)
    setError('')
    // Show every admin-published stay by default; location is used only when the customer searches.
    resortsAPI.browse({ type, search })
      .then(rows => { if (active) setItems(rows) })
      .catch(err => { if (active) setError(err instanceof Error ? err.message : 'Unable to load stays right now.') })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [type, search])

  const visibleItems = waterActivitiesOnly ? items.filter(item => {
    try {
      const amenities = JSON.parse(item.amenitiesJson)
      return Array.isArray(amenities) && amenities.some(value => /water|kayak|boating|jet.?ski|surf|snorkel|scuba|banana boat|paddle.?board|rafting|water.?sport|swimming/i.test(String(value)))
    } catch { return false }
  }) : items

  const submitSearch = (event: FormEvent) => {
    event.preventDefault()
    setSearch(searchInput.trim())
  }

  return (
    <div className="new-inner-page resort-page">
      <section className="new-page-hero resort-page-hero">
        <div className="page-hero-content">
          <span className="new-eyebrow"><i />{kn ? 'ವಾಸ್ತವ್ಯ ಮತ್ತು ರಜೆ' : 'STAYS, GETAWAYS & EXPERIENCES'}</span>
          <h1>{kn ? 'ನಿಮ್ಮ ಮುಂದಿನ ವಾಸ್ತವ್ಯವನ್ನು ಹುಡುಕಿ.' : 'Find your next place to stay.'}</h1>
          <p>{kn ? 'ರೆಸಾರ್ಟ್‌ಗಳು, ಹೋಂಸ್ಟೇಗಳು, ಬೀಚ್ ಸ್ಟೇಗಳು, ಕಾಟೇಜ್‌ಗಳು, ಟೆಂಟ್ ಸ್ಟೇಗಳು, ವಿಲ್ಲಾಗಳು ಮತ್ತು ಜಲ ಚಟುವಟಿಕೆಗಳನ್ನು ಅನ್ವೇಷಿಸಿ.' : 'Discover resorts, homestays, beach stays, cottages, tent stays and villas, with water experiences and outdoor activities where available.'}</p>
          <form className="resort-search-form" onSubmit={submitSearch}>
            <label className="new-search"><VisualIcon name="search" size={20} /><input value={searchInput} onChange={event => setSearchInput(event.target.value)} placeholder={kn ? 'ಸ್ಥಳ ಅಥವಾ ವಾಸ್ತವ್ಯದ ಹೆಸರನ್ನು ಹುಡುಕಿ' : 'Search a place or stay name'} /></label>
            <button className="new-btn new-btn-primary" type="submit">{kn ? 'ಹುಡುಕಿ' : 'Search'} <VisualIcon name="arrow" size={17} /></button>
          </form>
          <div className="services-trust-line">⌖ {kn ? 'ಆಯ್ಕೆ ಮಾಡಿದ ಸ್ಥಳ:' : 'Selected location:'} <strong>{selectedLocation}</strong></div>
        </div>
        <div className="resort-hero-art" aria-hidden="true"><span>STAY A LITTLE LONGER</span></div>
      </section>

      <section className="new-inner-section resort-results-section">
        <div className="new-results-heading">
          <div><span className="new-eyebrow"><i />{kn ? 'ನಿಮ್ಮ ವಾಸ್ತವ್ಯವನ್ನು ಆರಿಸಿ' : 'EXPLORE ACCOMMODATION'}</span><h2>{kn ? 'ನಿಮ್ಮ ಪ್ರಯಾಣಕ್ಕೆ ಸರಿಯಾದ ಸ್ಥಳ' : 'A stay that fits your trip.'}</h2></div>
          <span className="new-result-count">{visibleItems.length} {kn ? 'ಸ್ಥಳಗಳು' : 'stays'}</span>
        </div>
        <button type="button" className="general-enquiry-banner" aria-expanded={generalEnquiryOpen} onClick={() => setGeneralEnquiryOpen(value => !value)}><span><strong>Looking for any kind of stay?</strong><small>Tell us your destination, dates and budget. We'll help find a suitable resort, homestay, beach stay, cottage, tent or villa.</small></span><b>{generalEnquiryOpen ? 'Close enquiry −' : 'Send a stay enquiry →'}</b></button>
        {generalEnquiryOpen && <section className="resort-enquiry-panel general-stay-enquiry"><h3>Find a stay that suits your trip</h3><p>This enquiry is for any stay on Saha-yak, not a specific property.</p>
          {generalEnquiryMessage && <div className="resort-enquiry-success" role="status">{generalEnquiryMessage}</div>}
          {generalEnquiryError && <div className="resort-error" role="alert">{generalEnquiryError}</div>}
          <form className="resort-enquiry-grid" onSubmit={async event => { event.preventDefault(); const form=event.currentTarget; const data=new FormData(form); setGeneralEnquiryBusy(true); setGeneralEnquiryError(''); setGeneralEnquiryMessage(''); try { const result=await eventEnquiriesAPI.create({name:String(data.get('name')||'').trim(),phone:String(data.get('phone')||'').trim(),eventCategory:'Stay / Accommodation',eventType:String(data.get('stayType')||'Any stay'),eventDate:String(data.get('checkIn')||''),eventTime:'Flexible',location:String(data.get('location')||'').trim(),guestCount:Number(data.get('guests'))||undefined,budget:Number(data.get('budget'))||undefined,details:'Stay enquiry. Check-out: '+String(data.get('checkOut')||'')+'. Rooms: '+String(data.get('rooms')||'1')+'. Requirements: '+String(data.get('details')||'')}); setGeneralEnquiryMessage('Your stay enquiry was submitted. Our team will contact you. Reference: '+result.referenceId); form.reset(); } catch(cause) { setGeneralEnquiryError(cause instanceof Error?cause.message:'Unable to submit enquiry.'); } finally { setGeneralEnquiryBusy(false); } }}>
            <label>Your name<input name="name" required maxLength={100}/></label><label>Mobile number<input name="phone" required type="tel" inputMode="tel" maxLength={20}/></label>
            <label>Stay type<select name="stayType"><option>Any stay</option><option>Resort</option><option>Homestay</option><option>Beach Stay</option><option>Cottage</option><option>Tent</option><option>Villa</option></select></label><label>Preferred location<input name="location" required defaultValue={selectedLocation} maxLength={180}/></label>
            <label>Check-in<input name="checkIn" type="date" required/></label><label>Check-out<input name="checkOut" type="date" required/></label><label>Guests<input name="guests" type="number" min="1" max="100" defaultValue="2"/></label><label>Rooms<input name="rooms" type="number" min="1" max="30" defaultValue="1"/></label><label>Budget (₹, optional)<input name="budget" type="number" min="1"/></label><label className="resort-enquiry-wide">Additional requirements<textarea name="details" rows={3} maxLength={1500}/></label>
            <div className="resort-enquiry-wide"><button className="new-btn new-btn-primary" type="submit" disabled={generalEnquiryBusy}>{generalEnquiryBusy?'Submitting…':'Submit stay enquiry →'}</button></div>
          </form></section>}
        <div className="resort-type-filters" aria-label="Accommodation type">
          {accommodationTypes.map(option => <button key={option.value} type="button" className={type === option.value ? 'active' : ''} onClick={() => setType(option.value)}>{kn && option.value === '' ? 'ಎಲ್ಲಾ ವಾಸ್ತವ್ಯಗಳು' : option.label}</button>)}
        </div>
        <div className="resort-experience-strip">
          <div className="resort-experience-copy"><span className="resort-experience-icon"><VisualIcon name="droplet" size={22} /></span><div><strong>{kn ? 'ಜಲ ಚಟುವಟಿಕೆಗಳಿರುವ ವಾಸ್ತವ್ಯಗಳು' : 'Stays with water activities'}</strong><p>{kn ? 'ಕಯಾಕಿಂಗ್, ಬೋಟಿಂಗ್, ಜೆಟ್ ಸ್ಕೀ, ಸರ್ಫಿಂಗ್, ಸ್ನಾರ್ಕೆಲಿಂಗ್ ಮತ್ತು ಇತರೆ ಅನುಭವಗಳು — ಲಭ್ಯತೆ ಸ್ಥಳದ ಮೇಲೆ ಅವಲಂಬಿತ.' : 'Explore kayaking, boating, jet skiing, surfing, snorkelling, scuba diving and more — where offered by the property.'}</p></div></div>
          <button type="button" className={waterActivitiesOnly ? 'active' : ''} aria-pressed={waterActivitiesOnly} onClick={() => setWaterActivitiesOnly(value => !value)}>{waterActivitiesOnly ? (kn ? 'ಎಲ್ಲಾ ವಾಸ್ತವ್ಯಗಳನ್ನು ತೋರಿಸಿ' : 'Show all stays') : (kn ? 'ಜಲ ಚಟುವಟಿಕೆಗಳನ್ನು ಫಿಲ್ಟರ್ ಮಾಡಿ' : 'Explore water activities')}</button>
        </div>
        {loading && <div className="resort-loading" role="status">Finding available stays…</div>}
        {!loading && error && <div className="resort-error" role="alert">{error}</div>}
        {!loading && !error && visibleItems.length > 0 && <div className="resort-listing-grid">
          {visibleItems.map(item => {
            let images: string[] = []; let videos: string[] = []
            try { const parsed = JSON.parse(item.imagesJson); images = Array.isArray(parsed) ? parsed : [] } catch {}
            try { const parsed = JSON.parse(item.videosJson || '[]'); videos = Array.isArray(parsed) ? parsed : [] } catch {}
            const image = images[0] || null
            let amenities: string[] = []
            try { const parsed = JSON.parse(item.amenitiesJson); amenities = Array.isArray(parsed) ? parsed.slice(0, 5) : [] } catch { amenities = [] }
            return <article className="resort-listing-card" key={item.id} tabIndex={0} style={{ cursor: 'pointer' }} aria-label={`${item.name}. Click to open booking options.`} onClick={event => { if ((event.target as HTMLElement).closest('a, button, input, select, textarea, video, form, label')) return; openResortBooking(item.id) }} onKeyDown={event => { if ((event.key === 'Enter' || event.key === ' ') && event.target === event.currentTarget) { event.preventDefault(); openResortBooking(item.id) } }}>
              <div className="resort-listing-image">{image ? <img src={image} alt={item.name} loading="lazy" /> : <div className="resort-image-placeholder"><VisualIcon name="building" size={38} /><span>SAHA-YAK STAYS</span></div>}<span className="resort-type-pill">{item.accommodationType}</span></div>{images.length > 1 && <div className="resort-listing-gallery">{images.slice(1, 5).map((url, index) => <img key={url} src={url} alt={item.name + " photo " + (index + 2)} loading="lazy" />)}</div>}{videos[0] && <video className="resort-listing-video" src={videos[0]} controls preload="metadata" aria-label={item.name + " resort video"} /> }
              <div className="resort-listing-copy"><div className="resort-listing-location"><VisualIcon name="pin" size={14} /> {item.locality}, {item.city}</div><h3>{item.name}</h3>{item.googleRating != null && <div className="resort-google-rating" aria-label={'Google rating ' + item.googleRating + ' out of 5'}>★ {item.googleRating.toFixed(1)} <span>Google · {item.googleReviewCount ?? 0} reviews</span></div>}<p>{item.description || 'A comfortable place to stay for your next getaway.'}</p>{amenities.length > 0 && <div className="resort-amenities">{amenities.map(amenity => <span key={amenity}>{amenity}</span>)}</div>}<div className="resort-unit-summary">{item.units.length} accommodation {item.units.length === 1 ? 'option' : 'options'}</div><div className="resort-card-links">{(item.latitude != null && item.longitude != null) || item.googlePlaceId ? <a href={item.googlePlaceId ? 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(item.name) + '&query_place_id=' + encodeURIComponent(item.googlePlaceId) : 'https://www.google.com/maps/search/?api=1&query=' + item.latitude + ',' + item.longitude} target="_blank" rel="noreferrer">View on Google Maps</a> : null}</div></div>
              <div className="resort-card-actions"><ResortBookingForm item={item} autoOpenKey={bookingResortId === item.id ? bookingOpenRequest : 0} /></div>
            </article>
          })}
        </div>}
        {!loading && !error && visibleItems.length === 0 && <EmptyState title={waterActivitiesOnly ? (kn ? 'ಜಲ ಚಟುವಟಿಕೆಗಳಿರುವ ವಾಸ್ತವ್ಯಗಳು ಕಂಡುಬಂದಿಲ್ಲ' : 'No stays with listed water activities found') : (kn ? 'ಇನ್ನೂ ವಾಸ್ತವ್ಯಗಳು ಲಭ್ಯವಿಲ್ಲ' : 'No stays listed here yet')} description={waterActivitiesOnly ? (kn ? 'ಬೇರೆ ಸ್ಥಳವನ್ನು ಆಯ್ಕೆಮಾಡಿ ಅಥವಾ ಎಲ್ಲಾ ವಾಸ್ತವ್ಯಗಳನ್ನು ನೋಡಿ.' : 'Try another location or show all stays. Activities appear only when a property lists them.') : (kn ? 'ಬೇರೆ ಸ್ಥಳ ಅಥವಾ ವಿಭಾಗವನ್ನು ಆಯ್ಕೆಮಾಡಿ.' : 'Try another location or accommodation type. New resort and homestay listings will appear here after approval.')} actionLabel={waterActivitiesOnly ? (kn ? 'ಎಲ್ಲಾ ವಾಸ್ತವ್ಯಗಳನ್ನು ತೋರಿಸಿ' : 'Show all stays') : (kn ? 'ಫಿಲ್ಟರ್ ತೆರವುಗೊಳಿಸಿ' : 'Clear filters')} onAction={() => { setSearch(''); setSearchInput(''); setType(''); setWaterActivitiesOnly(false) }} />}
      </section>
    </div>
  )
}
