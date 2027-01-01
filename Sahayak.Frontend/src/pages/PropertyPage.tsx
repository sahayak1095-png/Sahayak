import { useEffect, useRef, useState } from 'react'
import { adminAPI, marketplaceAPI, formatPropertyArea, type PropertyListing, type PropertyPaymentSettings } from '../services/api'
import { getCurrentFirebaseUser } from '../services/firebaseAuth'
import { useLanguage } from '../contexts/LanguageContext'
import PropertyListingForm from '../components/PropertyListingForm'
import LandBuyerRequirement from '../components/LandBuyerRequirement'
import VisualIcon, { type VisualIconName } from '../components/VisualIcon'
import LoadingSkeleton from '../components/LoadingSkeleton'
import MediaImage from '../components/MediaImage'
import { showToast } from '../services/uiFeedback'

interface PropertyPageProps { onNavigate: (page: string) => void; selectedLocation: string }

interface PropertyVideoItem { url: string; thumbnailUrl?: string }

function listingVideos(value?: string): PropertyVideoItem[] {
  try {
    const parsed: unknown = JSON.parse(value || '[]')
    if (!Array.isArray(parsed)) return []
    return parsed.flatMap(item => {
      const record = typeof item === 'string' ? { url: item } : item && typeof item === 'object' ? item as Record<string, unknown> : null
      if (!record) return []
      const url = typeof record.url === 'string' ? record.url : typeof record.videoUrl === 'string' ? record.videoUrl : ''
      const thumbnailUrl = typeof record.thumbnailUrl === 'string' ? record.thumbnailUrl : typeof record.thumbnail === 'string' ? record.thumbnail : undefined
      if (!/^https?:\/\//i.test(url)) return []
      return [{ url, thumbnailUrl: thumbnailUrl && /^https?:\/\//i.test(thumbnailUrl) ? thumbnailUrl : undefined }]
    }).slice(0, 4)
  } catch { return [] }
}

function listingImages(value: string): string[] {
  try { const parsed = JSON.parse(value || '[]'); return Array.isArray(parsed) ? parsed.filter((url): url is string => typeof url === 'string' && (url.startsWith('https://') || url.startsWith('http://'))) : [] } catch { return [] }
}

function descriptionPoints(value?: string | null): string[] {
  return (value || '')
    .split(/\r?\n|[•·▪]\s*/)
    .map(point => point.trim())
    .filter(Boolean)
}


function trapDialogFocus(dialog: HTMLElement | null): () => void {
  if (!dialog) return () => {}
  const previous = document.activeElement instanceof HTMLElement ? document.activeElement : null
  const selector = 'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
  if (!dialog.hasAttribute('tabindex')) dialog.setAttribute('tabindex', '-1')
  const focusables = () => Array.from(dialog.querySelectorAll<HTMLElement>(selector)).filter(element => element.offsetParent !== null)
  ;(focusables()[0] || dialog).focus()
  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key !== 'Tab') return
    const items = focusables()
    if (!items.length) { event.preventDefault(); dialog.focus(); return }
    const first = items[0], last = items[items.length - 1]
    if (event.shiftKey && (document.activeElement === first || !dialog.contains(document.activeElement))) { event.preventDefault(); last.focus() }
    else if (!event.shiftKey && (document.activeElement === last || !dialog.contains(document.activeElement))) { event.preventDefault(); first.focus() }
  }
  dialog.addEventListener('keydown', onKeyDown)
  return () => { dialog.removeEventListener('keydown', onKeyDown); previous?.focus() }
}

const propertyTypes = ['All properties', 'Residential plots', 'Agricultural land', 'Houses', 'Commercial']
const propertyCards: { icon: VisualIconName; title: string; sub: string; filter: string }[] = [
  { icon: 'land', title: 'Agricultural land', sub: 'Farmland, plantations & investment land', filter: 'Agricultural land' },
  { icon: 'building', title: 'Residential plots', sub: 'Sites and NA residential layouts', filter: 'Residential plots' },
  { icon: 'home', title: 'Houses & villas', sub: 'Independent homes and family properties', filter: 'Houses' },
  { icon: 'building', title: 'Commercial property', sub: 'Shops, offices and business spaces', filter: 'Commercial' }
]

export default function PropertyPage({ onNavigate, selectedLocation }: PropertyPageProps) {
  const { lang } = useLanguage()
  const kn = lang === 'kn'
  const adminView = adminAPI.isSignedIn()
  const [type, setType] = useState(propertyTypes[0])
  // Show published listings across all locations by default; visitors can narrow results with the location filter.
  const [location, setLocation] = useState('All locations')
  const [availableLocations, setAvailableLocations] = useState<string[]>([])
  const [searchTerm, setSearchTerm] = useState('')
  const [listingTypeFilter, setListingTypeFilter] = useState('All')
  const [sortBy, setSortBy] = useState<'newest' | 'title' | 'area'>('newest')
  const [intent, setIntent] = useState<'buy' | 'sell'>('buy')
  useEffect(() => {
    if (intent !== 'sell') return
    const frame = window.requestAnimationFrame(() => {
      document.getElementById('property-listing')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
    })
    return () => window.cancelAnimationFrame(frame)
  }, [intent])
  const [listings, setListings] = useState<PropertyListing[]>([])
  const [showingAllLocations, setShowingAllLocations] = useState(false)
  const [loading, setLoading] = useState(true)
  const [reloadKey, setReloadKey] = useState(0)
  const [loadError, setLoadError] = useState('')
  const [selectedListing, setSelectedListing] = useState<PropertyListing | null>(null)
  const [interestMode, setInterestMode] = useState<'visit' | 'unlock'>('unlock')
  const [interestName, setInterestName] = useState(getCurrentFirebaseUser()?.displayName || '')
  const [interestPhone, setInterestPhone] = useState(getCurrentFirebaseUser()?.phoneNumber?.replace(/\D/g, '').slice(-10) || '')
  const [visitDate, setVisitDate] = useState('')
  const [visitTime, setVisitTime] = useState('')
  const [interestBusy, setInterestBusy] = useState(false)
  const interestRequestKey = useRef('')
  const interestRequestScope = useRef('')
  const interestBusyRef = useRef(false)
  const [interestNotice, setInterestNotice] = useState('')
  const [paymentSettings, setPaymentSettings] = useState<PropertyPaymentSettings | null>(null)
  const [interestPaymentReference, setInterestPaymentReference] = useState('')
  const [interestPaymentScreenshot, setInterestPaymentScreenshot] = useState<File | null>(null)
  const [favorites, setFavorites] = useState<number[]>(() => { try { const saved: unknown = JSON.parse(localStorage.getItem('sahayak-favorite-properties') || '[]'); return Array.isArray(saved) ? saved.filter((id): id is number => typeof id === 'number') : [] } catch { return [] } })
  // Sync saved properties with the signed-in account so favourites follow the user across devices.
  useEffect(() => {
    let active = true
    if (!getCurrentFirebaseUser()) return
    marketplaceAPI.getMyPropertyFavorites().then(serverIds => {
      if (!active) return
      const localIds = favorites
      const merged = [...new Set([...serverIds, ...localIds])]
      setFavorites(merged)
      localStorage.setItem('sahayak-favorite-properties', JSON.stringify(merged))
      void Promise.all(localIds.filter(id => !serverIds.includes(id)).map(id => marketplaceAPI.setPropertyFavorite(id, true).catch(() => undefined)))
    }).catch(() => undefined)
    return () => { active = false }
  // Initial account hydration only; local favorites are merged once on page mount.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const [favoritesOnly, setFavoritesOnly] = useState(false)
  const [galleryIndex, setGalleryIndex] = useState<Record<number, number>>({})
  const galleryTouchStartX = useRef<number | null>(null)
  const [playingVideo, setPlayingVideo] = useState<PropertyVideoItem | null>(null)
  const [imageViewer, setImageViewer] = useState<{ images: string[]; index: number; title: string } | null>(null)
  const imageViewerOpen = imageViewer !== null
  const [videoPlaybackError, setVideoPlaybackError] = useState(false)
  const [failedImageUrls, setFailedImageUrls] = useState<string[]>([])
  useEffect(() => {
    if (!selectedListing) return
    const owner = crypto.randomUUID()
    window.history.pushState({ ...(window.history.state || {}), propertyInterestModal: owner }, '', window.location.href)
    const closeOnBack = () => setSelectedListing(null)
    const closeOnEscape = (event: KeyboardEvent) => { if (event.key === 'Escape' && !interestBusyRef.current) { if (window.history.state?.propertyInterestModal === owner) window.history.back(); else setSelectedListing(null) } }
    window.addEventListener('popstate', closeOnBack)
    window.addEventListener('keydown', closeOnEscape)
    return () => {
      window.removeEventListener('popstate', closeOnBack)
      window.removeEventListener('keydown', closeOnEscape)
      if (window.history.state?.propertyInterestModal === owner) window.history.back()
    }
  }, [selectedListing])
  useEffect(() => {
    if (!selectedListing) return
    return trapDialogFocus(document.querySelector('.property-interest-modal form'))
  }, [selectedListing])

  useEffect(() => {
    if (!imageViewerOpen) return
    const owner = crypto.randomUUID()
    window.history.pushState({ ...(window.history.state || {}), propertyImageViewer: owner }, '', window.location.href)
    const closeOnBack = () => setImageViewer(null)
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        if (window.history.state?.propertyImageViewer === owner) window.history.back()
        else setImageViewer(null)
      }
      if (event.key === 'ArrowRight') setImageViewer(current => current ? { ...current, index: (current.index + 1) % current.images.length } : current)
      if (event.key === 'ArrowLeft') setImageViewer(current => current ? { ...current, index: (current.index + current.images.length - 1) % current.images.length } : current)
    }
    window.addEventListener('popstate', closeOnBack)
    window.addEventListener('keydown', closeOnEscape)
    return () => {
      window.removeEventListener('popstate', closeOnBack)
      window.removeEventListener('keydown', closeOnEscape)
      if (window.history.state?.propertyImageViewer === owner) window.history.back()
    }
  }, [imageViewerOpen])
  useEffect(() => {
    if (!playingVideo) return
    const owner = crypto.randomUUID()
    window.history.pushState({ ...(window.history.state || {}), propertyVideoModal: owner }, '', window.location.href)
    const closeOnBack = () => setPlayingVideo(null)
    const closeOnEscape = (event: KeyboardEvent) => { if (event.key === 'Escape') { if (window.history.state?.propertyVideoModal === owner) window.history.back(); else setPlayingVideo(null) } }
    window.addEventListener('popstate', closeOnBack)
    window.addEventListener('keydown', closeOnEscape)
    return () => {
      window.removeEventListener('popstate', closeOnBack)
      window.removeEventListener('keydown', closeOnEscape)
      if (window.history.state?.propertyVideoModal === owner) window.history.back()
    }
  }, [playingVideo])
  useEffect(() => {
    if (!playingVideo) return
    return trapDialogFocus(document.querySelector('.property-video-modal-content'))
  }, [playingVideo])

  useEffect(() => {
    if (!selectedListing) { setPaymentSettings(null); return }
    let active = true
    marketplaceAPI.getPropertyPaymentSettings().then(value => { if (active) setPaymentSettings(value) }).catch(() => { if (active) setPaymentSettings(null) })
    return () => { active = false }
  }, [selectedListing, interestMode])
  const visibleListings = (favoritesOnly ? listings.filter(item => favorites.includes(item.id)) : listings)
    .filter(item => listingTypeFilter === 'All' || (item.listingType || 'Sale').toLowerCase() === listingTypeFilter.toLowerCase())
    .filter(item => { const q = searchTerm.trim().toLowerCase(); return !q || [item.title, item.referenceId, item.city, item.locality, item.propertyType].some(value => (value || '').toLowerCase().includes(q)) })
    .sort((a, b) => sortBy === 'title' ? a.title.localeCompare(b.title) : sortBy === 'area' ? (Number(b.landArea) || 0) - (Number(a.landArea) || 0) : new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
  const toggleFavorite = (id: number) => setFavorites(current => { const isFavorite = current.includes(id); const next = isFavorite ? current.filter(value => value !== id) : [...current, id]; localStorage.setItem('sahayak-favorite-properties', JSON.stringify(next)); if (getCurrentFirebaseUser()) void marketplaceAPI.setPropertyFavorite(id, !isFavorite).catch(() => showToast('Saved on this device. Could not sync across devices; please retry.', 'error')); showToast(isFavorite ? 'Removed from saved properties' : 'Property saved to your favourites', 'success'); return next })

  useEffect(() => {
    let active = true
    setLoading(true)
    setLoadError('')
    setShowingAllLocations(false)
    const filters = {
      city: location,
      type,
    }
    marketplaceAPI.getProperties(filters)
      .then(async items => {
        if (!active) return
        if (items.length === 0 && location !== 'All locations') {
          // Preserve the property type, but don't hide verified listings solely
          // because the selected city currently has no matching properties.
          const availableElsewhere = await marketplaceAPI.getProperties({ ...filters, city: 'All locations' })
          if (!active) return
          if (availableElsewhere.length > 0) {
            setListings(availableElsewhere)
            setShowingAllLocations(true)
            return
          }
        }
        setListings(items)
        if (location === 'All locations') setAvailableLocations([...new Set(items.map(item => item.city).filter(Boolean))].sort((a, b) => a.localeCompare(b)))
      })
      .catch(() => { if (active) setLoadError(kn ? 'ಆಸ್ತಿ ಪಟ್ಟಿಗಳನ್ನು ಲೋಡ್ ಮಾಡಲು ಸಾಧ್ಯವಾಗಲಿಲ್ಲ.' : 'Unable to load property listings right now.') })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [location, type, kn, reloadKey])

  return (
    <div className="new-inner-page property-page">
      {intent === 'sell' && <div id="property-listing" className="property-listing-target"><PropertyListingForm onNavigate={onNavigate} defaultCity={selectedLocation} /></div>}
      <section className="property-page-intro" aria-labelledby="property-page-intro-title">
        <span className="new-eyebrow"><i />SAHA-YAK PROPERTY MARKETPLACE</span>
        <h1 id="property-page-intro-title">Find a place to call your own</h1>
        <p>Explore verified property opportunities across land, plots and homes. Browse available listings or tell us what you are looking for — our team will help you find the right match.</p>
        <button type="button" className="new-btn new-btn-secondary property-list-property-button" onClick={() => setIntent('sell')}>List Your Property <VisualIcon name="arrow" size={16} /></button>
      </section>
      <LandBuyerRequirement />
      <section className="new-inner-section" id="property-results">
        <div className="new-results-heading"><div><span className="new-eyebrow"><i />{kn ? 'ಆಸ್ತಿ ವಿಭಾಗಗಳು' : 'EXPLORE PROPERTY'}</span><h2>{kn ? 'ನಿಮ್ಮ ಅಗತ್ಯಕ್ಕೆ ತಕ್ಕ ಆಸ್ತಿ' : 'Explore by property type.'}</h2></div></div>
        <div className="property-type-grid property-category-grid">
          {propertyCards.map(item => <button type="button" className="property-type-card" key={item.title} aria-label={`Explore ${item.title}`} onClick={() => { setType(item.filter); setFavoritesOnly(false); window.requestAnimationFrame(() => document.getElementById('property-listings-anchor')?.scrollIntoView({ behavior: 'smooth', block: 'start' })) }}><span className="property-type-icon"><VisualIcon name={item.icon} size={25} /></span><b>{kn ? (item.title === 'Agricultural land' ? 'ಕೃಷಿ ಭೂಮಿ' : item.title === 'Residential plots' ? 'ವಸತಿ ನಿವೇಶನ' : item.title === 'Houses & villas' ? 'ಮನೆಗಳು ಮತ್ತು ವಿಲ್ಲಾಗಳು' : 'ವಾಣಿಜ್ಯ ಆಸ್ತಿ') : item.title}</b><small>{item.sub}</small><em>{kn ? 'ಅನ್ವೇಷಿಸಿ' : 'Explore'} →</em></button>)}
        </div>
        <div id="property-listings-anchor" />
        {loading && <LoadingSkeleton variant="cards" count={4} className="property-type-grid property-listings-grid" />}
        {!loading && loadError && <div className="property-empty" role="alert"><h3>{loadError}</h3><button className="new-text-link" onClick={() => setReloadKey(current => current + 1)}>{kn ? 'ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ' : 'Try again'} →</button></div>}
        {!loading && !loadError && showingAllLocations && listings.length > 0 && <div className="property-empty property-location-fallback" role="status">
          <h3>{kn ? 'ಆಯ್ಕೆ ಮಾಡಿದ ಸ್ಥಳದಲ್ಲಿ ಪಟ್ಟಿಗಳಿಲ್ಲ' : `No listings in ${location} yet`}</h3>
          <p>{kn ? 'ಇತರ ಸ್ಥಳಗಳಲ್ಲಿರುವ ಪರಿಶೀಲಿಸಿದ ಆಸ್ತಿಗಳನ್ನು ತೋರಿಸಲಾಗುತ್ತಿದೆ.' : 'To make sure you don’t miss available properties, we’re showing verified listings from other locations too.'}</p>
          <button type="button" className="new-btn new-btn-secondary" onClick={() => { setLocation('All locations'); setShowingAllLocations(false) }}>{kn ? 'ಎಲ್ಲಾ ಸ್ಥಳಗಳನ್ನು ನೋಡಿ' : 'Browse all locations'}</button>
        </div>}
        {!loading && !loadError && listings.length > 0 && <>
          <div className="property-favourites-toolbar property-discovery-toolbar">
            <label className="property-search-control"><span className="sr-only">Search properties</span><input type="search" value={searchTerm} onChange={event => setSearchTerm(event.target.value)} placeholder="Search by property, locality or reference" /></label>
            <label><span className="sr-only">Property location</span><select value={location} onChange={event => setLocation(event.target.value)}><option value="All locations">All locations</option>{availableLocations.map(city => <option key={city} value={city}>{city}</option>)}</select></label>
            <label><span className="sr-only">Listing type</span><select value={listingTypeFilter} onChange={event => setListingTypeFilter(event.target.value)}><option value="All">Buy &amp; Rent</option><option value="Sale">For sale</option><option value="Rent">For rent / lease</option></select></label>
            <label><span className="sr-only">Sort properties</span><select value={sortBy} onChange={event => setSortBy(event.target.value as typeof sortBy)}><option value="newest">Newest first</option><option value="title">Name A–Z</option><option value="area">Largest area</option></select></label>
            <button type="button" className={favoritesOnly ? 'active' : ''} onClick={() => setFavoritesOnly(value => !value)}>♥ {favoritesOnly ? 'Show all properties' : `Saved properties (${favorites.length})`}</button>
          </div>
          {visibleListings.length === 0 ? <div className="property-empty"><h3>No saved properties yet</h3><p>Tap the heart on a listing to save it here.</p></div> : <div className="property-type-grid property-listings-grid">
          {visibleListings.map(item => {
            const canViewDetails = adminView || item.isUnlocked
            // Never use original listing media for a locked customer, even if a stale or older API response contains it.
            const photos = canViewDetails ? listingImages(item.imagesJson).filter(url => !failedImageUrls.includes(url)) : []
            const aiVisualizations = canViewDetails ? [] : listingImages(item.aiVisualizationImagesJson || "[]")
            const videos = canViewDetails ? listingVideos(item.videosJson) : []
            const activePhoto = photos.length ? (galleryIndex[item.id] || 0) % photos.length : 0
            return <article className="property-type-card property-listing-card" key={item.id}>
              <div className="property-card-main">
                <div className="property-card-media">
              <div className={`property-gallery ${!canViewDetails ? 'property-gallery-locked' : ''} ${!canViewDetails && aiVisualizations.length > 0 ? 'property-gallery-ai-preview' : ''}`} onTouchStart={event => { galleryTouchStartX.current = event.changedTouches[0]?.clientX ?? null }} onTouchEnd={event => { const start = galleryTouchStartX.current; const end = event.changedTouches[0]?.clientX; galleryTouchStartX.current = null; if (canViewDetails && photos.length > 1 && start != null && end != null && Math.abs(end - start) > 40) setGalleryIndex(current => ({ ...current, [item.id]: ((current[item.id] || 0) + (end < start ? 1 : photos.length - 1)) % photos.length })) }}>
                {!canViewDetails && aiVisualizations.length > 0 ? <div className="property-ai-visualization-gallery"><button type="button" className="property-image-open" aria-label={"Open AI visualization for " + item.title} onClick={() => setImageViewer({ images: aiVisualizations, index: 0, title: item.title })}><img src={aiVisualizations[0]} alt={"AI visualization of " + item.title} loading="lazy" /></button></div> : canViewDetails && photos.length > 0 ? <><button type="button" className="property-image-open property-main-image-open" aria-label={"Open property photos for " + item.title} onClick={() => setImageViewer({ images: photos, index: activePhoto, title: item.title })}><MediaImage src={photos[activePhoto]} alt={item.title} fallbackLabel="Property photo unavailable" onError={() => setFailedImageUrls(current => current.includes(photos[activePhoto]) ? current : [...current, photos[activePhoto]])} /></button>{photos.length > 1 && <div className="property-gallery-controls"><button type="button" aria-label="Previous photo" onClick={() => setGalleryIndex(current => ({ ...current, [item.id]: (activePhoto + photos.length - 1) % photos.length }))}>‹</button><span>{activePhoto + 1}/{photos.length}</span><button type="button" aria-label="Next photo" onClick={() => setGalleryIndex(current => ({ ...current, [item.id]: (activePhoto + 1) % photos.length }))}>›</button></div>}</> : !canViewDetails ? <div className="property-gallery-placeholder property-locked-preview"><VisualIcon name="shield" size={34} /><b>Property photos are locked</b><span>Unlock for ₹49 to view photos and videos</span></div> : <div className="property-gallery-placeholder" aria-label="Property image unavailable"><VisualIcon name="home" size={34} /><span>Property photo unavailable</span></div>}
                <button type="button" className={`property-favourite-button ${favorites.includes(item.id) ? 'saved' : ''}`} aria-label={favorites.includes(item.id) ? 'Remove saved property' : 'Save property'} onClick={() => toggleFavorite(item.id)}>{favorites.includes(item.id) ? '♥' : '♡'}</button>
              </div>
              {!canViewDetails && aiVisualizations.length > 0 && <span className="property-ai-visualization-label">AI Visualization · Illustrative image</span>}
              {canViewDetails && videos.length > 0 && <div className="property-video-gallery" aria-label={item.title + ' property videos'}>
                {videos.map((video, index) => <button type="button" className="property-video-thumbnail" key={video.url} onClick={() => { setVideoPlaybackError(false); setPlayingVideo(video) }} aria-label={`Play property video ${index + 1}`}>
                  {video.thumbnailUrl ? <img src={video.thumbnailUrl} alt={`Property video thumbnail ${index + 1}`} loading="lazy" /> : <span className="property-video-thumbnail-fallback" aria-hidden="true">▶</span>}
                  <span aria-hidden="true">▶</span><small>Video {index + 1}</small>
                </button>)}
              </div>}
              {canViewDetails && photos.length > 1 && <div className="property-gallery-thumbnails" aria-label={item.title + ' photo thumbnails'}>{photos.slice(0, 5).map((photo, index) => <button type="button" key={photo + index} className={index === activePhoto ? 'active' : ''} aria-label={'Show property photo ' + (index + 1)} aria-pressed={index === activePhoto} onClick={() => setGalleryIndex(current => ({ ...current, [item.id]: index }))}><MediaImage src={photo} alt="" fallbackLabel="Photo unavailable" /></button>)}{photos.length > 5 && <span>+{photos.length - 5}</span>}</div>}
                </div>
                <div className="property-card-summary">
              <div className="property-card-heading">
                <b>{item.title}</b>
                <span className={'property-listed-by-tag property-listed-by-' + (item.listedByType || 'Owner').toLowerCase()}>{item.listedByType === 'Admin' ? 'Listed by Elite Properties' : item.listedByType === 'Agent' ? 'Listed by Agent' : 'Listed by Owner'}</span>
              </div>
              {(item.locality?.trim() || item.city?.trim()) && <div className="property-location-badge" aria-label="Property location"><VisualIcon name="pin" size={12} /><span>{[item.locality?.trim(), item.city?.trim()].filter(Boolean).join(" · ")}</span></div>}
              <div className="property-key-facts" aria-label="Property details">
                <span><VisualIcon name={/land|farm|agri/i.test(item.propertyType) ? 'land' : /plot|commercial/i.test(item.propertyType) ? 'building' : 'home'} size={13} /><b>{item.propertyType}</b></span>
                
                {canViewDetails && item.landArea ? <span><VisualIcon name="land" size={13} /><b>{formatPropertyArea(item.landArea, item.landAreaUnit)}</b></span> : null}
                </div>
                </div>
              </div>
              {canViewDetails && item.price != null && <strong className="property-listing-price"><span className="property-price-caption">Asking price</span><span className="property-price-value">₹{Number(item.price).toLocaleString('en-IN')}</span></strong>}
              {canViewDetails && <div className="property-card-meta"><span>{item.listingType === 'Rent' ? `For rent · ${item.rentPeriod || 'period to be confirmed'}` : 'For sale'}</span><small>Ref: {item.referenceId}</small></div>}
              {item.unlockStatus === 'Pending' && <div className="property-unlock-pending-tag" role="status"><span aria-hidden="true">◷</span><span><b>Unlock payment submitted</b><small>Pending for Admin approval</small></span></div>}{canViewDetails ? <><div className="property-description-badges" style={{ display: "grid", gridTemplateColumns: "repeat(2, minmax(0, 1fr))", gap: "5px" }} aria-label="Property description highlights">{(descriptionPoints(item.description).length ? descriptionPoints(item.description) : ['The seller has not added a detailed description yet.']).slice(0, 4).map((detail, index) => <span className="property-description-badge" key={index} style={{ gridColumn: detail.length > 26 ? "1 / -1" : "auto", minWidth: 0, fontSize: "12px", padding: "5px 8px", overflowWrap: "anywhere" }}>{detail}</span>)}</div><details className="property-card-details"><summary>Read full description</summary><div className="property-description-badges property-description-badges-full" style={{ display: "grid", gridTemplateColumns: "repeat(2, minmax(0, 1fr))", gap: "5px" }}>{(descriptionPoints(item.description).length ? descriptionPoints(item.description) : ['The seller has not added a detailed description yet.']).map((detail, index) => <span className="property-description-badge" key={index} style={{ gridColumn: detail.length > 26 ? "1 / -1" : "auto", minWidth: 0, fontSize: "12px", padding: "5px 8px", overflowWrap: "anywhere" }}>{detail}</span>)}</div></details></> : null}
              <div className="property-card-actions">
                
                {!canViewDetails && <button type="button" className="new-btn new-btn-primary" onClick={() => { if (item.unlockStatus === 'Pending') { setReloadKey(value => value + 1); return } if (!getCurrentFirebaseUser()) { localStorage.setItem('sahayak-intended-page', 'property'); onNavigate('onboarding'); return } if (interestRequestScope.current !== `${item.id}:unlock`) { interestRequestScope.current = `${item.id}:unlock`; interestRequestKey.current = crypto.randomUUID() } setSelectedListing(item); setInterestMode('unlock'); setInterestNotice(''); setInterestPaymentReference(''); setInterestPaymentScreenshot(null) }}>{item.unlockStatus === 'Pending' ? 'Check unlock status' : 'Unlock details · ₹49'}</button>}
                <button type="button" className="new-btn new-btn-secondary property-book-visit-button" disabled={!canViewDetails} title={!canViewDetails ? 'Unlock this property and wait for Admin approval first.' : 'Book a property visit'} onClick={() => { if (!getCurrentFirebaseUser()) { localStorage.setItem('sahayak-intended-page', 'property'); onNavigate('onboarding'); return } if (interestRequestScope.current !== `${item.id}:visit`) { interestRequestScope.current = `${item.id}:visit`; interestRequestKey.current = crypto.randomUUID() } setSelectedListing(item); setInterestMode('visit'); setInterestNotice(''); setInterestPaymentReference(''); setInterestPaymentScreenshot(null) }}><VisualIcon name="book" size={16} /> Book a Visit <span>₹499</span></button>
              </div>
            </article>
          })}
          </div>}
        </>}
        {selectedListing && <div className="property-interest-modal" role="dialog" aria-modal="true" aria-labelledby="property-interest-title" onClick={() => { if (!interestBusy) setSelectedListing(null) }}><form className="dashboard-panel property-interest-panel" onClick={event => event.stopPropagation()} onSubmit={async event => {
          event.preventDefault()
          const user = getCurrentFirebaseUser()
          if (!user) { localStorage.setItem('sahayak-intended-page', 'property'); onNavigate('onboarding'); return }
          if (!interestName.trim() || !/^\d{10}$/.test(interestPhone) ||
            (interestMode === 'visit' && (!visitDate || !visitTime)) ||
            !interestPaymentReference.trim() || !interestPaymentScreenshot) {
            setInterestNotice('Please enter your name, valid mobile number, UPI transaction reference and payment screenshot.')
            return
          }
          interestBusyRef.current = true
          setInterestBusy(true)
          setInterestNotice('')
          try {
            const account = await marketplaceAPI.getMyProfile()
            if (!account.roles.includes('Buyer')) {
              await marketplaceAPI.saveUser({ phone: account.phone, displayName: account.displayName, preferredLanguage: account.preferredLanguage, roles: ['Buyer'] })
            }
            const paymentScreenshotUrl = await marketplaceAPI.uploadPropertyPaymentScreenshot(interestPaymentScreenshot)
            if (interestMode === 'unlock') {
              await marketplaceAPI.submitPropertyUnlock(selectedListing.id, { idempotencyKey: interestRequestKey.current, name: interestName.trim(), phone: interestPhone, upiTransactionReference: interestPaymentReference.trim(), paymentScreenshotUrl })
              showToast('₹49 unlock payment submitted for Admin approval', 'success')
              interestRequestScope.current = ''
              interestRequestKey.current = ''
              setSelectedListing(null)
              setReloadKey(value => value + 1)
            } else {
              await marketplaceAPI.requestVisit(selectedListing.id, { idempotencyKey: interestRequestKey.current, firebaseUid: user.uid, name: interestName.trim(), phone: interestPhone, preferredDate: visitDate, preferredTime: visitTime, utcOffsetMinutes: -new Date().getTimezoneOffset(), upiTransactionReference: interestPaymentReference.trim(), paymentScreenshotUrl })
              showToast('₹499 visit payment submitted for Admin verification', 'success')
              interestRequestScope.current = ''
              interestRequestKey.current = ''
              setSelectedListing(null)
              onNavigate('dashboard')
            }
          } catch (cause) {
            setInterestNotice(cause instanceof TypeError && /fetch/i.test(cause.message)
              ? 'Could not connect to Saha-yak. Please check your internet connection and try again. Your request has not been confirmed.'
              : cause instanceof Error ? cause.message : 'Unable to submit your request. Please try again.')
          } finally {
            interestBusyRef.current = false
            setInterestBusy(false)
          }
        }}>
          <div className="dashboard-panel-heading"><div><h3 id="property-interest-title">{interestMode === 'unlock' ? 'Unlock full property details' : 'Book a property visit'}</h3><p>{selectedListing.title} · {selectedListing.referenceId}{interestMode === 'unlock' ? ' · ₹49 one-time unlock' : ' · Separate ₹499 visit fee'}</p></div><button type="button" className="new-btn new-btn-secondary" disabled={interestBusy} onClick={() => setSelectedListing(null)}>Close</button></div>
          <div className="property-interest-summary">
            <span className="property-interest-summary-label">{interestMode === 'visit' ? 'VISIT REQUEST FOR' : 'PROPERTY YOU ARE UNLOCKING'}</span>
            <strong>{selectedListing.title}</strong>
            <div><span>{selectedListing.locality || selectedListing.city || 'Location shared after approval'}</span><span>Ref: {selectedListing.referenceId}</span></div>
            {interestMode === 'visit' && <p>Choose a preferred date and time. Your visit will be confirmed after the team verifies your ₹499 payment.</p>}
          </div>
          <div className="request-fields-grid">
            <label className="request-field"><span>Your name</span><input value={interestName} onChange={e => setInterestName(e.target.value)} required /></label>
            <label className="request-field"><span>Mobile number</span><input inputMode="numeric" maxLength={10} value={interestPhone} onChange={e => setInterestPhone(e.target.value.replace(/\D/g, '').slice(0, 10))} required /></label>
            {interestMode === 'visit' && <><label className="request-field"><span>Preferred date</span><input type="date" min={new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10)} value={visitDate} onChange={e => setVisitDate(e.target.value)} required /></label><label className="request-field"><span>Preferred time</span><select value={visitTime} onChange={e => setVisitTime(e.target.value)} required><option value="">Select a time</option>{['Morning','Afternoon','Evening'].map(x => <option key={x}>{x}</option>)}</select></label></>}
              <div className="request-field request-field-wide property-payment-instructions">
                <b>Pay ₹{interestMode === 'unlock' ? '49' : '499'} by UPI</b>
                <p>{interestMode === 'unlock' ? 'One-time payment for permanent access to this property’s full details, photos and videos.' : 'This ₹499 visit fee is separate from the ₹49 property unlock fee.'} Admin will verify the payment before the next step is confirmed.</p>
                {paymentSettings?.qrImageUrl && <img className="property-payment-qr" src={paymentSettings.qrImageUrl} alt="Property payment UPI QR code" />}
                {paymentSettings?.upiId && <p><b>UPI ID:</b> {paymentSettings.upiId}{paymentSettings.payeeName ? ` · ${paymentSettings.payeeName}` : ''}</p>}
                {!paymentSettings?.upiId && !paymentSettings?.qrImageUrl && <p className="dashboard-alert">Payment QR is not configured yet. Please contact the Saha-yak team before paying.</p>}
                <label className="request-field"><span>UPI transaction reference</span><input value={interestPaymentReference} onChange={e => setInterestPaymentReference(e.target.value)} maxLength={100} required /></label>
                <label className="request-field"><span>Payment screenshot (JPG/PNG/WebP, up to 5 MB)</span><input type="file" accept="image/jpeg,image/png,image/webp" onChange={e => setInterestPaymentScreenshot(e.target.files?.[0] || null)} required /></label>
              </div>
          </div>
          {interestNotice && <div className="dashboard-alert" role="alert">{interestNotice}</div>}
          <button type="submit" className="new-btn new-btn-primary" disabled={interestBusy}>{interestBusy ? 'Submitting…' : interestMode === 'unlock' ? 'Submit ₹49 for approval' : 'Submit ₹499 visit payment'}</button>
        </form></div>}
        {!loading && !loadError && listings.length === 0 && <div className="property-empty property-no-category-results">
          <span className="property-empty-icon"><VisualIcon name="home" size={32} /></span>
          <span className="new-eyebrow">{kn ? 'ELITE PROPERTIES' : 'ELITE PROPERTIES'}</span>
          <h3>{kn ? (type === 'All properties' ? 'ಹೊಸ ಆಸ್ತಿ ಪಟ್ಟಿಗಳು ಶೀಘ್ರದಲ್ಲೇ ಬರಲಿವೆ' : `${type} ಇನ್ನೂ ಪಟ್ಟಿ ಮಾಡಲಾಗಿಲ್ಲ`) : (type === 'All properties' ? 'New properties are coming soon' : `No ${type.toLowerCase()} listed just yet`)}</h3>
          <p>{kn ? 'ಈ ವಿಭಾಗದಲ್ಲಿ ಪ್ರಸ್ತುತ ಪರಿಶೀಲಿಸಿದ ಆಸ್ತಿಗಳು ಲಭ್ಯವಿಲ್ಲ. ಮತ್ತೆ ಸ್ವಲ್ಪ ಸಮಯದ ನಂತರ ಪರಿಶೀಲಿಸಿ ಅಥವಾ ನಿಮ್ಮ ಆಸ್ತಿಯನ್ನು ಇಲ್ಲಿ ಪಟ್ಟಿ ಮಾಡಿ.' : (type === 'All properties' ? 'We’re adding verified properties. Please check back soon, or be the first to list a property with Elite Properties.' : `We don’t have any verified ${type.toLowerCase()} available right now. New listings are added as they’re verified, so check back soon or tell us about a property you’d like to list.`)}</p>
          <div className="property-empty-actions">
            {(type !== 'All properties' || location !== 'All locations') && <button type="button" className="new-btn new-btn-secondary" onClick={() => { setType('All properties'); setLocation('All locations'); setFavoritesOnly(false) }}>{kn ? 'ಎಲ್ಲಾ ಫಿಲ್ಟರ್‌ಗಳನ್ನು ತೆರವುಗೊಳಿಸಿ' : 'Clear all filters'}</button>}
            <button type="button" className="new-btn new-btn-primary" onClick={() => setIntent('sell')}>{kn ? 'ನಿಮ್ಮ ಆಸ್ತಿಯನ್ನು ಪಟ್ಟಿ ಮಾಡಿ' : 'List your property'} <VisualIcon name="arrow" size={16} /></button>
          </div>
        </div>}
      </section>
      {imageViewer && <div className="property-image-viewer" role="dialog" aria-modal="true" aria-label={imageViewer.title + ' photo viewer'} onClick={() => setImageViewer(null)}>
        <div className="property-image-viewer-content" onClick={event => event.stopPropagation()}>
          <button type="button" className="property-image-viewer-close" onClick={() => setImageViewer(null)} aria-label="Close image viewer">×</button>
          {imageViewer.images.length > 1 && <button type="button" className="property-image-viewer-nav previous" aria-label="Previous image" onClick={() => setImageViewer(current => current ? { ...current, index: (current.index + current.images.length - 1) % current.images.length } : current)}>‹</button>}
          <img src={imageViewer.images[imageViewer.index]} alt={imageViewer.title + ' photo ' + (imageViewer.index + 1)} />
          {imageViewer.images.length > 1 && <button type="button" className="property-image-viewer-nav next" aria-label="Next image" onClick={() => setImageViewer(current => current ? { ...current, index: (current.index + 1) % current.images.length } : current)}>›</button>}
          <div className="property-image-viewer-caption">{imageViewer.title}{imageViewer.images.length > 1 ? ' · ' + (imageViewer.index + 1) + ' / ' + imageViewer.images.length : ''}</div>
        </div>
      </div>}
      {playingVideo && <div className="property-video-modal" role="dialog" aria-modal="true" aria-label="Property video player" onClick={() => setPlayingVideo(null)}>
        <div className="property-video-modal-content" onClick={event => event.stopPropagation()}>
          <button type="button" className="property-video-modal-close" onClick={() => setPlayingVideo(null)} aria-label="Close video">×</button>
          <video key={playingVideo.url} src={playingVideo.url} poster={playingVideo.thumbnailUrl} controls autoPlay playsInline preload="metadata" onError={() => setVideoPlaybackError(true)} />
          {videoPlaybackError && <p className="property-video-playback-error" role="alert">This video format could not be played on this device. Please upload a standard MP4 encoded with H.264 video and AAC audio.</p>}
        </div>
      </div>}
    </div>
  )
}
