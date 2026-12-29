import { useEffect, useState, type FormEvent } from 'react'
import { useLanguage } from '../contexts/LanguageContext'
import VisualIcon from '../components/VisualIcon'
import EmptyState from '../components/EmptyState'
import ResortBookingForm from '../components/ResortBookingForm'
import Dialog from '../components/Dialog'
import LoadingSkeleton from '../components/LoadingSkeleton'
import MediaImage from '../components/MediaImage'
import ResortOwnerSubmission from '../components/ResortOwnerSubmission'
import { eventEnquiriesAPI, resortsAPI, type ResortListing } from '../services/api'
import { isValidIndianMobile, isValidDateRange, isPositiveNumber, getLocalDateString } from '../services/formValidation'

interface ResortPageProps { selectedLocation: string; onNavigate: (page: string) => void }

const accommodationTypes = [
  { value: '', label: 'All stays' },
  { value: 'Resort', label: 'Resorts' },
  { value: 'Homestay', label: 'Homestays' },
  { value: 'Beach Stay', label: 'Beach Stays' },
  { value: 'Cottage', label: 'Cottages' },
  { value: 'Tent', label: 'Tents' },
  { value: 'Villa', label: 'Villas' }
]


export default function ResortPage({ selectedLocation, onNavigate }: ResortPageProps) {
  const { lang } = useLanguage()
  const kn = lang === 'kn'
  const [searchInput, setSearchInput] = useState('')
  const [search, setSearch] = useState('')
  const [type, setType] = useState('')
  const [items, setItems] = useState<ResortListing[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [reloadKey, setReloadKey] = useState(0)
  const [bookingResortId, setBookingResortId] = useState<number | null>(null)
  const [bookingOpenRequest, setBookingOpenRequest] = useState(0)
  const [gallery, setGallery] = useState<{ name: string; images: string[]; index: number } | null>(null)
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
    resortsAPI.browse({ city: selectedLocation && selectedLocation !== 'All' ? selectedLocation : undefined, type, search })
      .then(rows => { if (active) setItems(rows) })
      .catch(err => { if (active) setError(err instanceof Error ? err.message : 'Unable to load stays right now.') })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [type, search, selectedLocation, reloadKey])

  const visibleItems = items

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
          <p>{kn ? 'ರೆಸಾರ್ಟ್‌ಗಳು, ಹೋಂಸ್ಟೇಗಳು, ಬೀಚ್ ಸ್ಟೇಗಳು, ಕಾಟೇಜ್‌ಗಳು, ಟೆಂಟ್ ಸ್ಟೇಗಳು ಮತ್ತು ವಿಲ್ಲಾಗಳನ್ನು ಅನ್ವೇಷಿಸಿ.' : 'Discover resorts, homestays, beach stays, cottages, tent stays and villas for your next getaway.'}</p>
          <form className="resort-search-form" onSubmit={submitSearch}>
            <label className="new-search"><VisualIcon name="search" size={20} /><input value={searchInput} onChange={event => setSearchInput(event.target.value)} placeholder={kn ? 'ಸ್ಥಳ ಅಥವಾ ವಾಸ್ತವ್ಯದ ಹೆಸರನ್ನು ಹುಡುಕಿ' : 'Search a place or stay name'} /></label>
            <button className="new-btn new-btn-primary" type="submit">{kn ? 'ಹುಡುಕಿ' : 'Search'} <VisualIcon name="arrow" size={17} /></button>
          </form>
          <div className="services-trust-line">⌖ {kn ? 'ಆಯ್ಕೆ ಮಾಡಿದ ಸ್ಥಳ:' : 'Selected location:'} <strong>{selectedLocation}</strong></div>
        </div>
        <div className="resort-hero-art" aria-hidden="true"><span>STAY A LITTLE LONGER</span></div>
      </section>

      <ResortOwnerSubmission onNavigate={onNavigate} />

      <section aria-label="Resorts and stays" style={{width:'min(1180px, calc(100% - 28px))',margin:'20px auto 8px'}}>
        <button type="button" className="resort-experience-strip" onClick={() => document.getElementById('resort-stays-listings')?.scrollIntoView({ behavior: 'smooth', block: 'start' })} style={{display:'flex',alignItems:'center',gap:12,minWidth:0,width:'100%',textAlign:'left',cursor:'pointer'}}>
          <span className="resort-experience-icon"><VisualIcon name="building" size={24} /></span>
          <span style={{display:'grid',gap:4,minWidth:0,flex:1}}><strong>{kn ? 'ರೆಸಾರ್ಟ್‌ಗಳು ಮತ್ತು ವಾಸ್ತವ್ಯಗಳು' : 'Resorts & Stays'}</strong><small>{kn ? 'ರೆಸಾರ್ಟ್, ಹೋಂಸ್ಟೇ, ಕಾಟೇಜ್ ಮತ್ತು ವಿಲ್ಲಾಗಳು' : 'Resorts, homestays, cottages and villas'}</small></span>
          <b aria-hidden="true">↓</b>
        </button>
      </section>

      <section id="resort-stays-listings" className="new-inner-section resort-results-section" style={{scrollMarginTop:100}}>
        <div className="new-results-heading">
          <div><span className="new-eyebrow"><i />{kn ? 'ರೆಸಾರ್ಟ್‌ಗಳು ಮತ್ತು ವಾಸ್ತವ್ಯಗಳು' : 'RESORTS & STAYS'}</span><h2>{kn ? 'ನಿಮ್ಮ ಪ್ರಯಾಣಕ್ಕೆ ಸರಿಯಾದ ಸ್ಥಳ' : 'Find your perfect stay.'}</h2></div>
          <span className="new-result-count">{visibleItems.length} {kn ? 'ಸ್ಥಳಗಳು' : 'stays'}</span>
        </div>
        <button type="button" className="general-enquiry-banner" aria-expanded={generalEnquiryOpen} onClick={() => setGeneralEnquiryOpen(value => !value)}><span><strong>Looking for any kind of stay?</strong><small>Tell us your destination, dates and budget. We'll help find a suitable resort, homestay, beach stay, cottage, tent or villa.</small></span><b>{generalEnquiryOpen ? 'Close enquiry −' : 'Send a stay enquiry →'}</b></button>
        <Dialog open={generalEnquiryOpen} title="Find a stay that suits your trip" onClose={() => setGeneralEnquiryOpen(false)} className="resort-enquiry-panel general-stay-enquiry">
          <section><h3>Find a stay that suits your trip</h3><p>This enquiry is for any stay on Saha-yak, not a specific property.</p>
          {generalEnquiryMessage && <div className="resort-enquiry-success" role="status">{generalEnquiryMessage}</div>}
          {generalEnquiryError && <div className="resort-error" role="alert">{generalEnquiryError}</div>}
          <form className="resort-enquiry-grid" onSubmit={async event => {
            event.preventDefault()
            const form = event.currentTarget
            const data = new FormData(form)
            const name = String(data.get('name') || '').trim()
            const phone = String(data.get('phone') || '').trim()
            const location = String(data.get('location') || '').trim()
            const checkIn = String(data.get('checkIn') || '')
            const checkOut = String(data.get('checkOut') || '')
            const guests = String(data.get('guests') || '2')
            const rooms = String(data.get('rooms') || '1')
            const budget = String(data.get('budget') || '')
            const details = String(data.get('details') || '').trim()
            if (name.length < 2) { setGeneralEnquiryError('Enter your full name (at least 2 characters).'); return }
            if (!isValidIndianMobile(phone)) { setGeneralEnquiryError('Enter a valid 10-digit Indian mobile number.'); return }
            if (location.length < 2) { setGeneralEnquiryError('Enter your preferred stay location.'); return }
            if (!isValidDateRange(checkIn, checkOut)) { setGeneralEnquiryError('Choose a valid check-in date and a check-out date after check-in.'); return }
            if (!Number.isInteger(Number(guests)) || Number(guests) < 1 || Number(guests) > 100) { setGeneralEnquiryError('Guests must be between 1 and 100.'); return }
            if (!Number.isInteger(Number(rooms)) || Number(rooms) < 1 || Number(rooms) > 30) { setGeneralEnquiryError('Rooms must be between 1 and 30.'); return }
            if (budget && (!isPositiveNumber(budget) || Number(budget) > 100000000)) { setGeneralEnquiryError('Enter a valid budget up to ₹10 crore.'); return }
            if (details.length > 1500) { setGeneralEnquiryError('Additional requirements must be 1,500 characters or fewer.'); return }
            setGeneralEnquiryBusy(true)
            setGeneralEnquiryError('')
            setGeneralEnquiryMessage('')
            try {
              const result = await eventEnquiriesAPI.create({
                name, phone, eventCategory: 'Stay / Accommodation',
                eventType: String(data.get('stayType') || 'Any stay'),
                eventDate: checkIn, eventTime: 'Flexible', location,
                guestCount: Number(guests), budget: budget ? Number(budget) : undefined,
                utcOffsetMinutes: -new Date().getTimezoneOffset(),
                details: 'Stay enquiry. Check-out: ' + checkOut + '. Rooms: ' + rooms + '. Requirements: ' + details
              })
              setGeneralEnquiryMessage('Your stay enquiry was submitted. Our team will contact you. Reference: ' + result.referenceId)
              form.reset()
            } catch (cause) {
              setGeneralEnquiryError(cause instanceof Error ? cause.message : 'Unable to submit enquiry. Please check your details and try again.')
            } finally { setGeneralEnquiryBusy(false) }
          }}>
            <label>Your name<input name="name" required minLength={2} maxLength={100} autoComplete="name"/></label>
            <label>Mobile number<input name="phone" required type="tel" inputMode="numeric" pattern="[6-9][0-9]{9}" minLength={10} maxLength={10} autoComplete="tel"/></label>
            <label>Stay type<select name="stayType"><option>Any stay</option><option>Resort</option><option>Homestay</option><option>Beach Stay</option><option>Cottage</option><option>Tent</option><option>Villa</option></select></label>
            <label>Preferred location<input name="location" required minLength={2} defaultValue={selectedLocation} maxLength={180}/></label>
            <label>Check-in<input name="checkIn" type="date" required min={getLocalDateString()}/></label>
            <label>Check-out<input name="checkOut" type="date" required min={getLocalDateString()}/></label>
            <label>Guests<input name="guests" type="number" min="1" max="100" step="1" defaultValue="2"/></label>
            <label>Rooms<input name="rooms" type="number" min="1" max="30" step="1" defaultValue="1"/></label>
            <label>Budget (₹, optional)<input name="budget" type="number" min="1" max="100000000" step="1"/></label>
            <label className="resort-enquiry-wide">Additional requirements<textarea name="details" rows={3} maxLength={1500}/></label>
            <div className="resort-enquiry-wide"><button className="new-btn new-btn-primary" type="submit" disabled={generalEnquiryBusy}>{generalEnquiryBusy?'Submitting…':'Submit stay enquiry →'}</button></div>
          </form></section>
        </Dialog>
        <div className="resort-type-filters" aria-label="Accommodation type">
          {accommodationTypes.map(option => <button key={option.value} type="button" className={type === option.value ? 'active' : ''} onClick={() => setType(option.value)}>{kn && option.value === '' ? 'ಎಲ್ಲಾ ವಾಸ್ತವ್ಯಗಳು' : option.label}</button>)}
        </div>

        {loading && <LoadingSkeleton variant="cards" count={6} className="resort-listing-grid resort-loading-grid" />}
        {!loading && error && <div className="resort-error resort-load-error" role="alert"><span>{error}</span><button type="button" className="new-btn new-btn-secondary" onClick={() => setReloadKey(value => value + 1)}>Try again</button></div>}
        {!loading && !error && visibleItems.length > 0 && <div className="resort-listing-grid">
          {visibleItems.map(item => {
            let images: string[] = []; let videos: string[] = []
            try { const parsed = JSON.parse(item.imagesJson); images = Array.isArray(parsed) ? parsed : [] } catch {}
            try { const parsed = JSON.parse(item.videosJson || '[]'); videos = Array.isArray(parsed) ? parsed : [] } catch {}
            let visibleFields: string[] = []
            try { const parsed = JSON.parse(item.customerVisibleFieldsJson || '[]'); visibleFields = Array.isArray(parsed) ? parsed : [] } catch {}
            const showPhotos = visibleFields.includes('photos')
            const showVideos = visibleFields.includes('videos')
            const showLocation = visibleFields.includes('location')
            const showDescription = visibleFields.includes('description')
            const showAmenities = visibleFields.includes('amenities')
            const showRating = visibleFields.includes('googleRating')
            const showRoomTypes = visibleFields.includes('roomTypes')
            const showPricing = visibleFields.includes('pricing')
            const showAdvancePolicy = visibleFields.includes('advancePolicy')
            const image = showPhotos ? images[0] || null : null
            const phoneMatch = item.description.match(/(?:Contact|Phone|Call)\s*:\s*([^\.]+)/i)
            const phone = phoneMatch?.[1]?.match(/[+]?[0-9][0-9\s()-]{8,}/)?.[0]?.replace(/[^0-9+]/g, '') || ''
            const websiteMatch = item.description.match(/Website\s*:\s*(https?:\/\/[^\s]+)/i)
            const website = websiteMatch?.[1]?.replace(/[),.]+$/, '') || ''
            const googleReviewsUrl = 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(item.name + ', ' + item.locality + ', ' + item.city)
            let amenities: string[] = []
            try { const parsed = JSON.parse(item.amenitiesJson); amenities = Array.isArray(parsed) ? parsed.slice(0, 5) : [] } catch { amenities = [] }
            return <article className="resort-listing-card" key={item.id} tabIndex={0} style={{ cursor: 'pointer' }} aria-label={`${item.name}. Click to open booking options.`} onClick={event => { if ((event.target as HTMLElement).closest('a, button, input, select, textarea, video, form, label')) return; openResortBooking(item.id) }} onKeyDown={event => { if ((event.key === 'Enter' || event.key === ' ') && event.target === event.currentTarget) { event.preventDefault(); openResortBooking(item.id) } }}>
              <div className="resort-listing-image">{image ? <button type="button" className="resort-gallery-main" onClick={() => setGallery({ name: item.name, images, index: 0 })} aria-label={"View photos of " + item.name}><MediaImage src={image} alt={item.name} fallbackLabel="SAHA-YAK STAYS" /><span className="resort-gallery-count">View all {images.length} photos</span></button> : <div className="resort-image-placeholder"><VisualIcon name="building" size={38} /><span>SAHA-YAK STAYS</span></div>}<span className="resort-type-pill">{item.accommodationType}</span></div>{showPhotos && images.length > 1 && <div className="resort-listing-gallery" aria-label={item.name + " photos"}>{images.map((url, index) => <button type="button" key={url + index} className={index === 0 ? "active" : ""} onClick={() => setGallery({ name: item.name, images, index })} aria-label={"View photo " + (index + 1) + " of " + images.length}><MediaImage src={url} alt={item.name + " photo " + (index + 1)} fallbackLabel="Photo unavailable" /></button>)}</div>}{showVideos && videos[0] && <video className="resort-listing-video" src={videos[0]} controls preload="metadata" aria-label={item.name + " resort video"} /> }
              <div className="resort-listing-copy">{showLocation && <div className="resort-listing-location"><VisualIcon name="pin" size={14} /> {item.locality}, {item.city}</div>}<h3>{item.name}</h3>{showRating && item.googleRating != null && <div className="resort-google-rating" aria-label={'Google rating ' + item.googleRating + ' out of 5'}>★ {item.googleRating.toFixed(1)} <span>Google · {item.googleReviewCount ?? 0} reviews</span></div>}{showDescription && <p>{item.description || 'A comfortable place to stay for your next getaway.'}</p>}{showAmenities && amenities.length > 0 && <div className="resort-amenities">{amenities.map(amenity => <span key={amenity}>{amenity}</span>)}</div>}{showRoomTypes && <div className="resort-unit-summary">{item.units.length} accommodation {item.units.length === 1 ? 'option' : 'options'}</div>}<div className="resort-card-links">{phone && <><a href={'tel:' + phone}>Call to book</a><a href={'https://wa.me/' + phone.replace(/\D/g, '') + '?text=' + encodeURIComponent('Hello, I would like to enquire about booking ' + item.name + '.')} target="_blank" rel="noreferrer">WhatsApp</a></>}{website && <a href={website} target="_blank" rel="noreferrer">Official website / booking</a>}<a href={googleReviewsUrl} target="_blank" rel="noreferrer">Google ratings & reviews</a>{showLocation && ((item.latitude != null && item.longitude != null) || item.googlePlaceId) ? <a href={item.googlePlaceId ? 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(item.name) + '&query_place_id=' + encodeURIComponent(item.googlePlaceId) : 'https://www.google.com/maps/search/?api=1&query=' + item.latitude + ',' + item.longitude} target="_blank" rel="noreferrer">View on Google Maps</a> : null}</div></div>
              {showRoomTypes && showPricing && showAdvancePolicy && <div className="resort-card-actions"><ResortBookingForm item={item} autoOpenKey={bookingResortId === item.id ? bookingOpenRequest : 0} /></div>}
            </article>
          })}
        </div>}
        {!loading && !error && visibleItems.length === 0 && <EmptyState title={kn ? 'ಇನ್ನೂ ವಾಸ್ತವ್ಯಗಳು ಲಭ್ಯವಿಲ್ಲ' : 'No stays listed here yet'} description={kn ? 'ಬೇರೆ ಸ್ಥಳ ಅಥವಾ ವಿಭಾಗವನ್ನು ಆಯ್ಕೆಮಾಡಿ.' : 'Try another location or accommodation type. New resort and homestay listings will appear here after approval.'} actionLabel={kn ? 'ಫಿಲ್ಟರ್ ತೆರವುಗೊಳಿಸಿ' : 'Clear filters'} onAction={() => { setSearch(''); setSearchInput(''); setType('') }} />}
      </section>
      {gallery && <Dialog open={!!gallery} title={`Photo gallery: ${gallery.name}`} onClose={() => setGallery(null)} className="resort-gallery-dialog-shell">
        <div className="resort-gallery-dialog">
          <div className="resort-gallery-toolbar"><strong>{gallery.name}</strong><span>{gallery.index + 1} / {gallery.images.length}</span></div>
          <div className="resort-gallery-viewer"><button type="button" aria-label="Previous photo" disabled={gallery.index === 0} onClick={() => setGallery(value => value ? { ...value, index: Math.max(0, value.index - 1) } : value)}>‹</button><MediaImage src={gallery.images[gallery.index]} alt={gallery.name + " photo " + (gallery.index + 1)} fallbackLabel="Photo unavailable" loading="eager" draggable={false} /><button type="button" aria-label="Next photo" disabled={gallery.index >= gallery.images.length - 1} onClick={() => setGallery(value => value ? { ...value, index: Math.min(value.images.length - 1, value.index + 1) } : value)}>›</button></div>
          <div className="resort-gallery-filmstrip">{gallery.images.map((url, index) => <button type="button" key={url + index} className={index === gallery.index ? "active" : ""} onClick={() => setGallery(value => value ? { ...value, index } : value)} aria-label={"Show photo " + (index + 1)}><MediaImage src={url} alt="" fallbackLabel="Photo unavailable" draggable={false} /></button>)}</div>
        </div>
      </Dialog>}
    </div>
  )
}
