import { useEffect, useState } from 'react'
import { favoritesAPI, marketplaceAPI, type PropertyListing } from '../services/api'
import { getCurrentFirebaseUser } from '../services/firebaseAuth'
import { useLanguage } from '../contexts/LanguageContext'
import PropertyListingForm from '../components/PropertyListingForm'
import VisualIcon, { type VisualIconName } from '../components/VisualIcon'
import { showToast } from '../services/uiFeedback'
import LandBuyerRequirementForm from '../components/LandBuyerRequirementForm'
import LoadingSkeleton from '../components/LoadingSkeleton'

interface PropertyPageProps { onNavigate: (page: string) => void; selectedLocation: string }

function listingImages(value: string): string[] {
  try { const parsed = JSON.parse(value || '[]'); return Array.isArray(parsed) ? parsed.filter((url): url is string => typeof url === 'string' && (url.startsWith('https://') || url.startsWith('http://'))) : [] } catch { return [] }
}

const propertyTypes = ['All properties', 'Residential plots', 'Agricultural land', 'Houses', 'Commercial']
const locations = ['All locations', 'Bengaluru', 'Kumta', 'Honnavar', 'Bhatkal', 'Ankola']
const propertyCards: { icon: VisualIconName; title: string; sub: string; filter: string }[] = [
  { icon: 'land', title: 'Agricultural land', sub: 'Farmland, plantations & investment land', filter: 'Agricultural land' },
  { icon: 'building', title: 'Residential plots', sub: 'Sites and NA residential layouts', filter: 'Residential plots' },
  { icon: 'home', title: 'Houses & villas', sub: 'Independent homes and family properties', filter: 'Houses' },
  { icon: 'building', title: 'Commercial property', sub: 'Shops, offices and business spaces', filter: 'Commercial' }
]

export default function PropertyPage({ onNavigate, selectedLocation }: PropertyPageProps) {
  const { lang } = useLanguage()
  const kn = lang === 'kn'
  const [homepageSearch] = useState(() => { try { const saved = sessionStorage.getItem('sahayak-home-search'); if (!saved) return null; sessionStorage.removeItem('sahayak-home-search'); return JSON.parse(saved) as { query?: string; type?: string; location?: string } } catch { sessionStorage.removeItem('sahayak-home-search'); return null } })
  const [type, setType] = useState(propertyTypes[0])
  const [location, setLocation] = useState(selectedLocation)
  const [listingSearch, setListingSearch] = useState('')
  useEffect(() => { setLocation(selectedLocation) }, [selectedLocation])
  useEffect(() => {
    if (!homepageSearch) return
    if (homepageSearch.type && propertyTypes.includes(homepageSearch.type)) setType(homepageSearch.type)
    if (homepageSearch.location) setLocation(homepageSearch.location)
    if (homepageSearch.query) setListingSearch(homepageSearch.query)
  }, [homepageSearch])
  const [intent, setIntent] = useState<'buy' | 'sell'>('buy')
  const [listings, setListings] = useState<PropertyListing[]>([])
  const [loading, setLoading] = useState(true)
  const [reloadKey, setReloadKey] = useState(0)
  const [loadError, setLoadError] = useState('')
  const [selectedListing, setSelectedListing] = useState<PropertyListing | null>(null)
  const [interestMode, setInterestMode] = useState<'enquiry' | 'visit'>('enquiry')
  const [interestName, setInterestName] = useState(getCurrentFirebaseUser()?.displayName || '')
  const [interestPhone, setInterestPhone] = useState(getCurrentFirebaseUser()?.phoneNumber?.replace(/\\D/g, '').slice(-10) || '')
  const [interestMessage, setInterestMessage] = useState('')
  const [visitDate, setVisitDate] = useState('')
  const [visitTime, setVisitTime] = useState('')
  const [interestBusy, setInterestBusy] = useState(false)
  const [interestNotice, setInterestNotice] = useState('')
  const [favorites, setFavorites] = useState<number[]>(() => { try { const saved: unknown = JSON.parse(localStorage.getItem('sahayak-favorite-properties') || '[]'); return Array.isArray(saved) ? saved.filter((id): id is number => typeof id === 'number') : [] } catch { return [] } })
  const [favoritesOnly, setFavoritesOnly] = useState(false)
  const [galleryIndex, setGalleryIndex] = useState<Record<number, number>>({})
  const searchedListings = listings.filter(item => !listingSearch.trim() || [item.title, item.propertyType, item.locality, item.city, item.referenceId].filter(Boolean).join(' ').toLowerCase().includes(listingSearch.trim().toLowerCase()))
  const visibleListings = (favoritesOnly ? searchedListings.filter(item => favorites.includes(item.id)) : searchedListings)
  const toggleFavorite = async (id: number) => {
    const removing = favorites.includes(id)
    const next = removing ? favorites.filter(value => value !== id) : [...favorites, id]
    setFavorites(next)
    localStorage.setItem('sahayak-favorite-properties', JSON.stringify(next))
    try {
      if (getCurrentFirebaseUser()) {
        if (removing) await favoritesAPI.remove('Property', id)
        else await favoritesAPI.save('Property', id)
      }
      showToast(removing ? 'Removed from saved properties' : 'Property saved to your favourites', 'success')
    } catch {
      showToast('Saved on this device, but cloud sync failed. Please try again later.', 'error')
    }
  }

  useEffect(() => {
    const user = getCurrentFirebaseUser()
    if (!user) return
    let active = true
    const syncFavorites = async () => {
      try {
        const saved = await favoritesAPI.getMine()
        const cloudIds = saved.filter(item => item.itemType === 'Property').map(item => Number(item.itemId)).filter(Number.isFinite)
        const localIds = favorites
        const cloudSet = new Set(cloudIds)
        for (const id of localIds) {
          if (!cloudSet.has(id)) await favoritesAPI.save('Property', id)
        }
        const merged = Array.from(new Set([...cloudIds, ...localIds]))
        if (active) {
          setFavorites(merged)
          localStorage.setItem('sahayak-favorite-properties', JSON.stringify(merged))
        }
      } catch {
        // Keep local favourites available if the account service is temporarily unavailable.
      }
    }
    void syncFavorites()
    return () => { active = false }
  }, [])

  useEffect(() => {
    let active = true
    setLoading(true)
    setLoadError('')
    marketplaceAPI.getProperties({ city: location, type, listingType: intent === 'buy' ? 'Sale' : undefined })
      .then(items => { if (active) setListings(items) })
      .catch(() => { if (active) setLoadError(kn ? 'ಆಸ್ತಿ ಪಟ್ಟಿಗಳನ್ನು ಲೋಡ್ ಮಾಡಲು ಸಾಧ್ಯವಾಗಲಿಲ್ಲ.' : 'Unable to load property listings right now.') })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [location, type, intent, kn, reloadKey])

  return (
    <div className="new-inner-page property-page">
      <section className="property-hero">
        <div className="property-hero-copy">
          <span className="new-eyebrow"><i />{kn ? 'ಆಸ್ತಿ ಖರೀದಿ ಮತ್ತು ಮಾರಾಟ' : 'SAHAYAK PROPERTY'}</span>
          <h1>{kn ? 'ನಿಮ್ಮ ಮುಂದಿನ ಆಸ್ತಿ ಅವಕಾಶ ಇಲ್ಲಿಂದ ಪ್ರಾರಂಭವಾಗುತ್ತದೆ.' : 'Find a place. Make your next move.'}</h1>
          <p>{kn ? 'ನಿವೇಶನ, ಕೃಷಿ ಭೂಮಿ, ಮನೆ ಮತ್ತು ವಾಣಿಜ್ಯ ಆಸ್ತಿಗಳನ್ನು ಅನ್ವೇಷಿಸಿ.' : 'Explore residential plots, agricultural land, homes and commercial properties across Bengaluru and Uttara Kannada.'}</p>
          <div className="property-intent-tabs"><button className={intent === 'buy' ? 'active' : ''} onClick={() => setIntent('buy')}>{kn ? 'ಖರೀದಿಸಲು' : 'I want to buy'}</button><button className={intent === 'sell' ? 'active' : ''} onClick={() => setIntent('sell')}>{kn ? 'ಮಾರಾಟ ಮಾಡಲು' : 'I want to sell'}</button></div>
        </div>
        <div className="property-hero-visual" aria-hidden="true"><span className="property-visual-label">{kn ? 'ನಿಮ್ಮ ಮುಂದಿನ ಹೆಜ್ಜೆ ಇಲ್ಲಿಂದ' : 'FIND YOUR NEXT CHAPTER'}</span></div>
      </section>
      <section className="property-search-panel">
        <label><span>{kn ? 'ಆಸ್ತಿ ಪ್ರಕಾರ' : 'PROPERTY TYPE'}</span><select value={type} onChange={event => setType(event.target.value)}>{propertyTypes.map(value => <option key={value}>{value}</option>)}</select></label>
        <label><span>{kn ? 'ಸ್ಥಳ' : 'LOCATION'}</span><select value={location} onChange={event => setLocation(event.target.value)}>{Array.from(new Set([...locations, selectedLocation, homepageSearch?.location || ''])).map(value => <option key={value}>{value}</option>)}</select></label>
        <button className="new-btn new-btn-primary" onClick={() => document.getElementById(intent === 'sell' ? 'property-listing' : 'property-results')?.scrollIntoView({ behavior: 'smooth', block: 'start' })}>{intent === 'buy' ? (kn ? 'ಆಸ್ತಿಗಳನ್ನು ಹುಡುಕಿ' : 'Find properties') : (kn ? 'ಆಸ್ತಿ ಪಟ್ಟಿ ಮಾಡಿ' : 'List my property')} <VisualIcon name="arrow" size={17} /></button>
      </section>
      {intent === 'sell' && <div id="property-listing"><PropertyListingForm onNavigate={onNavigate} defaultCity={selectedLocation} /></div>}
      {intent === 'buy' && <LandBuyerRequirementForm />}
      <section className="new-inner-section" id="property-results">
        <div className="new-results-heading"><div><span className="new-eyebrow"><i />{kn ? 'ಆಸ್ತಿ ವಿಭಾಗಗಳು' : 'EXPLORE PROPERTY'}</span><h2>{kn ? 'ನಿಮ್ಮ ಅಗತ್ಯಕ್ಕೆ ತಕ್ಕ ಆಸ್ತಿ' : 'Explore by property type.'}</h2></div></div>
        <div className="property-type-grid">
          {propertyCards.map(item => <button className="property-type-card" key={item.title} onClick={() => { setType(item.filter); window.scrollTo({ top: 300, behavior: 'smooth' }) }}><span className="property-type-icon"><VisualIcon name={item.icon} size={25} /></span><b>{kn ? (item.title === 'Agricultural land' ? 'ಕೃಷಿ ಭೂಮಿ' : item.title === 'Residential plots' ? 'ವಸತಿ ನಿವೇಶನ' : item.title === 'Houses & villas' ? 'ಮನೆಗಳು ಮತ್ತು ವಿಲ್ಲಾಗಳು' : 'ವಾಣಿಜ್ಯ ಆಸ್ತಿ') : item.title}</b><small>{item.sub}</small><em>{kn ? 'ಅನ್ವೇಷಿಸಿ' : 'Explore'} →</em></button>)}
        </div>
        {loading && <LoadingSkeleton variant="properties" label={kn ? 'ಆಸ್ತಿಗಳನ್ನು ಲೋಡ್ ಮಾಡಲಾಗುತ್ತಿದೆ' : 'Loading property listings'} />}
        {!loading && loadError && <div className="property-empty" role="alert"><h3>{loadError}</h3><button className="new-text-link" onClick={() => setReloadKey(current => current + 1)}>{kn ? 'ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ' : 'Try again'} →</button></div>}
        {!loading && !loadError && listings.length > 0 && <>
          <div className="property-favourites-toolbar"><label className="property-listing-search"><VisualIcon name="search" size={16} /><input value={listingSearch} onChange={event => setListingSearch(event.target.value)} placeholder="Filter property listings..." /></label><button type="button" className={favoritesOnly ? 'active' : ''} onClick={() => setFavoritesOnly(value => !value)}>♥ {favoritesOnly ? 'Show all properties' : `Saved properties (${favorites.length})`}</button></div>
          {visibleListings.length === 0 ? <div className="property-empty"><h3>{favoritesOnly ? 'No saved properties yet' : 'No matching properties found'}</h3><p>{favoritesOnly ? 'Tap the heart on a listing to save it here.' : 'Try another property name, category or location.'}</p>{listingSearch && <button className="new-text-link" onClick={() => setListingSearch('')}>Clear search →</button>}</div> : <div className="property-type-grid">
          {visibleListings.map(item => {
            const photos = listingImages(item.imagesJson)
            const activePhoto = galleryIndex[item.id] || 0
            return <article className="property-type-card property-listing-card" key={item.id}>
              <div className="property-gallery">
                {photos.length > 0 ? <><img src={photos[activePhoto % photos.length]} alt={item.title} loading="lazy" onError={event => { event.currentTarget.style.display = 'none' }} />{photos.length > 1 && <div className="property-gallery-controls"><button type="button" aria-label="Previous photo" onClick={() => setGalleryIndex(current => ({ ...current, [item.id]: (activePhoto + photos.length - 1) % photos.length }))}>‹</button><span>{activePhoto + 1}/{photos.length}</span><button type="button" aria-label="Next photo" onClick={() => setGalleryIndex(current => ({ ...current, [item.id]: (activePhoto + 1) % photos.length }))}>›</button></div>}</> : <span className="property-gallery-placeholder"><VisualIcon name="home" size={34} /></span>}
                <button type="button" className={`property-favourite-button ${favorites.includes(item.id) ? 'saved' : ''}`} aria-label={favorites.includes(item.id) ? 'Remove saved property' : 'Save property'} onClick={() => toggleFavorite(item.id)}>{favorites.includes(item.id) ? '♥' : '♡'}</button>
              </div>
              <span className="property-type-icon"><VisualIcon name="home" size={24} /></span><b>{item.title}</b><small>{item.propertyType} · {item.locality}, {item.city}</small>
              <strong>₹{Number(item.price).toLocaleString('en-IN')}</strong>
              {item.landArea ? <small>{item.landArea} {item.landAreaUnit || ''}</small> : null}
              <small>{item.referenceId}</small>
              <div className="property-card-actions">
                <button type="button" className="new-btn new-btn-primary" onClick={() => { if (!getCurrentFirebaseUser()) { localStorage.setItem('sahayak-intended-page', 'property'); onNavigate('onboarding'); return } setSelectedListing(item); setInterestMode('enquiry'); setInterestNotice('') }}>Send enquiry</button>
                <button type="button" className="new-btn new-btn-secondary" onClick={() => { if (!getCurrentFirebaseUser()) { localStorage.setItem('sahayak-intended-page', 'property'); onNavigate('onboarding'); return } setSelectedListing(item); setInterestMode('visit'); setInterestNotice('') }}>Request visit</button>
              </div>
            </article>
          })}
          </div>}
        </>}
        {selectedListing && <form className="dashboard-panel property-interest-panel" onSubmit={async event => {
          event.preventDefault()
          const user = getCurrentFirebaseUser()
          if (!user) { localStorage.setItem('sahayak-intended-page', 'property'); onNavigate('onboarding'); return }
          const account = await marketplaceAPI.getMyProfile()
          if (!account.roles.includes('Buyer')) {
            await marketplaceAPI.saveUser({ phone: account.phone, displayName: account.displayName, preferredLanguage: account.preferredLanguage, roles: ['Buyer'] })
          }
          if (!interestName.trim() || !/^\\d{10}$/.test(interestPhone) || (interestMode === 'visit' && (!visitDate || !visitTime))) {
            setInterestNotice('Please enter your name, valid mobile number and the visit date/time if requesting a visit.')
            return
          }
          setInterestBusy(true); setInterestNotice('')
          try {
            if (interestMode === 'enquiry') {
              await marketplaceAPI.createEnquiry(selectedListing.id, { firebaseUid: user.uid, name: interestName.trim(), phone: interestPhone, message: interestMessage })
            } else {
              await marketplaceAPI.requestVisit(selectedListing.id, { firebaseUid: user.uid, name: interestName.trim(), phone: interestPhone, preferredDate: visitDate, preferredTime: visitTime })
            }
            setInterestNotice(interestMode === 'enquiry' ? 'Your enquiry has been sent. You can track it from your dashboard.' : 'Your visit request has been sent. You can track it from your dashboard.')
            showToast(interestMode === 'enquiry' ? 'Property enquiry sent successfully' : 'Property visit request sent successfully', 'success')
            setSelectedListing(null)
            onNavigate('dashboard')
          } catch (cause) {
            setInterestNotice(cause instanceof Error ? cause.message : 'Unable to submit your request. Please try again.')
          } finally { setInterestBusy(false) }
        }}>
          <div className="dashboard-panel-heading"><div><h3>{interestMode === 'enquiry' ? 'Enquire about this property' : 'Request a property visit'}</h3><p>{selectedListing.title} · {selectedListing.referenceId}</p></div><button type="button" className="new-btn new-btn-secondary" onClick={() => setSelectedListing(null)}>Close</button></div>
          {interestMode === 'visit' && <div className="property-visit-summary">
            <div className="property-visit-summary-photos">{listingImages(selectedListing.imagesJson).slice(0, 2).map((src, index) => <img key={src + index} src={src} alt={selectedListing.title + ' photo ' + (index + 1)} />)}</div>
            <div className="property-visit-summary-details">
              <span className="dashboard-status">{selectedListing.propertyType}</span>
              <b>{selectedListing.title}</b>
              <small>{selectedListing.locality}, {selectedListing.city} · {selectedListing.referenceId}</small>
              <strong>₹{Number(selectedListing.price).toLocaleString('en-IN')}</strong>
              {selectedListing.landArea ? <small>{selectedListing.landArea} {selectedListing.landAreaUnit || ''}</small> : null}
              {selectedListing.description ? <p>{selectedListing.description}</p> : null}
            </div>
            <div className="dashboard-alert" role="note"><b>Important – Estimated visit schedule</b><p>The date and time you select are preferences only. Your visit is not confirmed until the Saha-yak admin reviews your request and confirms the final schedule and meetup location. The admin may change the requested date or time based on availability. The ₹149 visit fee is payable after the admin shares the meetup details. Payment is checked manually; your visit is confirmed only after admin approval.</p></div>
          </div>}
          <div className="request-fields-grid">
            <label className="request-field"><span>Your name</span><input value={interestName} onChange={e => setInterestName(e.target.value)} required /></label>
            <label className="request-field"><span>Mobile number</span><input inputMode="numeric" maxLength={10} value={interestPhone} onChange={e => setInterestPhone(e.target.value.replace(/\\D/g, '').slice(0, 10))} required /></label>
            {interestMode === 'enquiry' ? <label className="request-field request-field-wide"><span>Message (optional)</span><textarea rows={3} value={interestMessage} onChange={e => setInterestMessage(e.target.value)} placeholder="I would like to know more about this property." /></label> : <>
              <label className="request-field"><span>Preferred date</span><input type="date" min={new Date().toISOString().slice(0, 10)} value={visitDate} onChange={e => setVisitDate(e.target.value)} required /></label>
              <label className="request-field"><span>Preferred time</span><select value={visitTime} onChange={e => setVisitTime(e.target.value)} required><option value="">Select a time</option>{['Morning','Afternoon','Evening'].map(x => <option key={x}>{x}</option>)}</select></label>
            </>}
          </div>
          {interestNotice && <div className="dashboard-alert" role="alert">{interestNotice}</div>}
          <button type="submit" className="new-btn new-btn-primary" disabled={interestBusy}>{interestBusy ? 'Submitting…' : interestMode === 'enquiry' ? 'Send enquiry' : 'Request visit'}</button>
        </form>}
        {!loading && !loadError && listings.length === 0 && <div className="property-empty"><span><VisualIcon name="home" size={32} /></span><h3>{kn ? 'ಹೊಸ ಆಸ್ತಿ ಪಟ್ಟಿಗಳು ಶೀಘ್ರದಲ್ಲೇ' : 'No verified listings found yet'}</h3><p>{kn ? 'ನಿಮ್ಮ ಆಯ್ಕೆಗೆ ಹೊಂದುವ ಆಸ್ತಿ ಲಭ್ಯವಿಲ್ಲ. ನಿಮ್ಮ ಆಸ್ತಿಯನ್ನು ಪಟ್ಟಿ ಮಾಡಲು ಅಥವಾ ಖರೀದಿದಾರರಾಗಿ ನೋಂದಾಯಿಸಲು ಪ್ರಾರಂಭಿಸಿ.' : 'There are no published listings matching these filters yet. Register your interest as a buyer, owner or agent.'}</p><button className="new-text-link" onClick={() => onNavigate('onboarding')}>{kn ? 'ಆರಂಭಿಸಿ' : 'Register your interest'} <span>→</span></button></div>}
      </section>
    </div>
  )
}
