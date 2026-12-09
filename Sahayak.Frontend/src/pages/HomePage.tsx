import { useEffect, useMemo, useState } from 'react'
import { marketplaceAPI, type PropertyListing } from '../services/api'
import { useLanguage } from '../contexts/LanguageContext'
import VisualIcon, { type VisualIconName } from '../components/VisualIcon'

interface HomePageProps {
  onNavigate: (page: string) => void
}

const serviceCategories: { icon: VisualIconName; title: string; kannada: string; subtitle: string; kannadaSubtitle: string }[] = [
  { icon: 'bolt', title: 'Electrical', kannada: 'ಎಲೆಕ್ಟ್ರಿಕಲ್', subtitle: 'Repairs, wiring & installations', kannadaSubtitle: 'ವೈರಿಂಗ್, ದುರಸ್ತಿ ಮತ್ತು ಅಳವಡಿಕೆ' },
  { icon: 'droplet', title: 'Plumbing', kannada: 'ಪ್ಲಂಬಿಂಗ್', subtitle: 'Leaks, fittings & maintenance', kannadaSubtitle: 'ಸೋರಿಕೆ, ಪೈಪ್ ಮತ್ತು ನಲ್ಲಿಗಳ ದುರಸ್ತಿ' },
  { icon: 'snow', title: 'AC & Appliance Repair', kannada: 'ಎಸಿ ಮತ್ತು ಉಪಕರಣ ರಿಪೇರಿ', subtitle: 'Service for everyday appliances', kannadaSubtitle: 'ಎಸಿ ಮತ್ತು ಗೃಹೋಪಯೋಗಿ ಉಪಕರಣಗಳ ಸೇವೆ' },
  { icon: 'clean', title: 'Home Cleaning', kannada: 'ಮನೆ ಸ್ವಚ್ಛತೆ', subtitle: 'A cleaner, more comfortable home', kannadaSubtitle: 'ಮನೆ ಸ್ವಚ್ಛತೆ ಮತ್ತು ನಿರ್ವಹಣೆ' },
  { icon: 'tools', title: 'Carpentry', kannada: 'ಮರಗೆಲಸ', subtitle: 'Furniture, doors & woodwork', kannadaSubtitle: 'ಪೀಠೋಪಕರಣ, ಬಾಗಿಲು ಮತ್ತು ಮರಗೆಲಸ' },
  { icon: 'paint', title: 'Painting & Home Maintenance', kannada: 'ಪೇಂಟಿಂಗ್ ಮತ್ತು ನಿರ್ವಹಣೆ', subtitle: 'Refresh and maintain your space', kannadaSubtitle: 'ಬಣ್ಣ ಹಚ್ಚುವುದು ಮತ್ತು ಮನೆ ನಿರ್ವಹಣೆ' },
  { icon: 'car', title: 'Vehicle Care', kannada: 'ವಾಹನ ಆರೈಕೆ', subtitle: 'Care and maintenance for vehicles', kannadaSubtitle: 'ವಾಹನಗಳ ಆರೈಕೆ ಮತ್ತು ನಿರ್ವಹಣೆ' },
  { icon: 'leaf', title: 'Gardening', kannada: 'ತೋಟಗಾರಿಕೆ', subtitle: 'Garden care and upkeep', kannadaSubtitle: 'ತೋಟ ಮತ್ತು ಸಸ್ಯಗಳ ಆರೈಕೆ' },
  { icon: 'book', title: 'Education & Personal Assistance', kannada: 'ಶಿಕ್ಷಣ ಮತ್ತು ವೈಯಕ್ತಿಕ ಸಹಾಯ', subtitle: 'Learning and everyday support', kannadaSubtitle: 'ಕಲಿಕೆ ಮತ್ತು ದೈನಂದಿನ ವೈಯಕ್ತಿಕ ಸಹಾಯ' },
  { icon: 'box', title: 'Moving & Shifting', kannada: 'ಮನೆ ಬದಲಾವಣೆ', subtitle: 'Help with moving and relocation', kannadaSubtitle: 'ಮನೆ ಸ್ಥಳಾಂತರ ಮತ್ತು ಸಾಮಾನು ಸಾಗಣೆ' }
]


type SearchSuggestion = { id: string; label: string; detail: string; kind: 'service' | 'propertyType' | 'location' | 'listing'; value: string; location?: string }

function HomepageSmartSearch({ onNavigate, kn }: { onNavigate: (page: string) => void; kn: boolean }) {
  const [query, setQuery] = useState('')
  const [active, setActive] = useState(false)
  const [listings, setListings] = useState<PropertyListing[]>([])
  const [loadingListings, setLoadingListings] = useState(true)

  useEffect(() => {
    let activeRequest = true
    marketplaceAPI.getProperties()
      .then(items => { if (activeRequest) setListings(items) })
      .catch(() => { if (activeRequest) setListings([]) })
      .finally(() => { if (activeRequest) setLoadingListings(false) })
    return () => { activeRequest = false }
  }, [])

  const suggestions = useMemo<SearchSuggestion[]>(() => {
    const services: SearchSuggestion[] = serviceCategories.map(item => ({
      id: `service-${item.title}`, label: kn ? item.kannada : item.title,
      detail: [item.subtitle, item.title === 'Plumbing' ? 'plumber water leak taps' : item.title === 'Electrical' ? 'electrician wiring lights' : item.title === 'AC & Appliance Repair' ? 'AC technician refrigerator washing machine' : ''].filter(Boolean).join(' · '), kind: 'service', value: item.title
    }))
    const propertyTypes: SearchSuggestion[] = [
      { id: 'type-land', label: kn ? 'ಕೃಷಿ ಭೂಮಿ' : 'Agricultural land', detail: kn ? 'ಆಸ್ತಿ ವಿಭಾಗ' : 'Property category', kind: 'propertyType', value: 'Agricultural land' },
      { id: 'type-plots', label: kn ? 'ವಸತಿ ನಿವೇಶನ' : 'Residential plots', detail: kn ? 'ಆಸ್ತಿ ವಿಭಾಗ' : 'Property category', kind: 'propertyType', value: 'Residential plots' },
      { id: 'type-houses', label: kn ? 'ಮನೆಗಳು ಮತ್ತು ವಿಲ್ಲಾಗಳು' : 'Houses & villas', detail: kn ? 'ಆಸ್ತಿ ವಿಭಾಗ' : 'Property category', kind: 'propertyType', value: 'Houses' },
      { id: 'type-commercial', label: kn ? 'ವಾಣಿಜ್ಯ ಆಸ್ತಿ' : 'Commercial property', detail: kn ? 'ಆಸ್ತಿ ವಿಭಾಗ' : 'Property category', kind: 'propertyType', value: 'Commercial' }
    ]
    const locations: SearchSuggestion[] = ['Bengaluru', 'Kumta', 'Honnavar', 'Bhatkal', 'Ankola', 'Gokarna', 'Karwar'].map(city => ({
      id: `location-${city}`, label: city, detail: kn ? 'ಸ್ಥಳ' : 'Location', kind: 'location', value: city
    }))
    const propertyListings: SearchSuggestion[] = listings.slice(0, 30).map(item => ({
      id: `listing-${item.id}`, label: item.title,
      detail: [item.propertyType, item.locality, item.city].filter(Boolean).join(' · '),
      kind: 'listing', value: item.title, location: item.city
    }))
    const all = [...services, ...propertyTypes, ...locations, ...propertyListings]
    const term = query.trim().toLocaleLowerCase()
    if (!term) return [
      { id: 'popular-land', label: kn ? 'ಕೃಷಿ ಭೂಮಿ' : 'Agricultural land', detail: kn ? 'ಜನಪ್ರಿಯ ಆಸ್ತಿ ಹುಡುಕಾಟ' : 'Popular property search', kind: 'propertyType', value: 'Agricultural land' },
      { id: 'popular-plumbing', label: kn ? 'ಪ್ಲಂಬಿಂಗ್' : 'Plumbing', detail: kn ? 'ಸೇವಾ ವಿಭಾಗ' : 'Popular service', kind: 'service', value: 'Plumbing' },
      { id: 'popular-kumta', label: 'Kumta', detail: kn ? 'ಸ್ಥಳ' : 'Search by location', kind: 'location', value: 'Kumta' }
    ]
    const terms = term.split(/\\s+/).filter(token => token.length > 1 && !['near', 'around', 'within'].includes(token))
    return all.filter(item => { const haystack = `${item.label} ${item.detail} ${item.value}`.toLocaleLowerCase(); return terms.some(token => haystack.includes(token)) }).slice(0, 7)
  }, [query, listings, kn])

  const choose = (item: SearchSuggestion) => {
    if (item.kind === 'service') {
      sessionStorage.setItem('sahayak-service-search', item.value)
      onNavigate('services')
    } else {
      sessionStorage.setItem('sahayak-home-search', JSON.stringify({
        query: item.kind === 'listing' ? item.value : '',
        type: item.kind === 'propertyType' ? item.value : '',
        location: item.kind === 'location' ? item.value : item.location || ''
      }))
      onNavigate('property')
    }
    setActive(false)
  }

  const submit = () => {
    const first = suggestions[0]
    if (first) choose(first)
    else if (query.trim()) {
      sessionStorage.setItem('sahayak-home-search', JSON.stringify({ query: query.trim(), type: '', location: '' }))
      onNavigate('property')
      setActive(false)
    }
  }

  return (
    <div className="home-smart-search">
      <div className="home-smart-search-box">
        <VisualIcon name="search" size={21} />
        <input
          value={query}
          onChange={event => setQuery(event.target.value)}
          onFocus={() => setActive(true)}
          onBlur={() => window.setTimeout(() => setActive(false), 120)}
          onKeyDown={event => { if (event.key === 'Enter') { event.preventDefault(); submit() } if (event.key === 'Escape') setActive(false) }}
          placeholder={kn ? 'ಸೇವೆಗಳು, ಆಸ್ತಿ, ವಿಭಾಗ ಅಥವಾ ಸ್ಥಳ ಹುಡುಕಿ...' : 'Search services, properties, categories or locations...'}
          aria-label={kn ? 'ಸೇವೆಗಳು, ಆಸ್ತಿ ಮತ್ತು ಸ್ಥಳ ಹುಡುಕಿ' : 'Search services, properties, categories and locations'}
          aria-expanded={active}
          aria-controls="home-smart-search-results"
        />
        {query && <button type="button" className="home-search-clear" onClick={() => setQuery('')} aria-label="Clear search">×</button>}
        <button type="button" className="home-smart-search-submit" onClick={submit}>{kn ? 'ಹುಡುಕಿ' : 'Search'} <VisualIcon name="arrow" size={17} /></button>
      </div>
      {active && <div className="home-smart-search-popover" id="home-smart-search-results">
        <div className="home-search-popover-heading">{query ? (kn ? 'ಹುಡುಕಾಟದ ಫಲಿತಾಂಶಗಳು' : 'SUGGESTED RESULTS') : (kn ? 'ಜನಪ್ರಿಯ ಹುಡುಕಾಟಗಳು' : 'POPULAR SEARCHES')}</div>
        {suggestions.length > 0 ? suggestions.map(item => (
          <button type="button" className="home-search-suggestion" key={item.id} onMouseDown={event => event.preventDefault()} onClick={() => choose(item)}>
            <span className="home-search-suggestion-icon"><VisualIcon name={item.kind === 'service' ? 'tools' : item.kind === 'location' ? 'pin' : item.kind === 'listing' ? 'home' : 'land'} size={18} /></span>
            <span><b>{item.label}</b><small>{item.detail}</small></span>
            <span className="home-search-suggestion-arrow">↗</span>
          </button>
        )) : <div className="home-search-no-results">{kn ? 'ಹೊಂದಾಣಿಕೆಯ ಫಲಿತಾಂಶಗಳಿಲ್ಲ. ಬೇರೆ ಪದ ಬಳಸಿ.' : 'No matches yet. Try a service, property type or city.'}</div>}
        {loadingListings && <div className="home-search-loading">{kn ? 'ಆಸ್ತಿ ಹುಡುಕಾಟ ಸಿದ್ಧವಾಗುತ್ತಿದೆ…' : 'Loading property suggestions…'}</div>}
      </div>}
      <div className="home-search-hints">{kn ? 'ಉದಾ: ಪ್ಲಂಬಿಂಗ್ · ಕೃಷಿ ಭೂಮಿ · ಕುಮಟಾ' : 'Try “Plumbing”, “Agricultural land” or “Kumta”'}</div>
    </div>
  )
}



function propertyPhotos(value: string): string[] {
  try {
    const parsed: unknown = JSON.parse(value || '[]')
    return Array.isArray(parsed) ? parsed.filter((url): url is string => typeof url === 'string' && /^https?:\/\//i.test(url)) : []
  } catch { return [] }
}

function FeaturedProperties({ onNavigate, kn }: { onNavigate: (page: string) => void; kn: boolean }) {
  const [properties, setProperties] = useState<PropertyListing[]>([])
  const [loading, setLoading] = useState(true)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    let active = true
    marketplaceAPI.getProperties()
      .then(items => {
        if (!active) return
        const latest = [...items]
          .filter(item => item.status.toLowerCase() === 'published')
          .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
          .slice(0, 4)
        setProperties(latest)
      })
      .catch(() => { if (active) setFailed(true) })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [])

  const openProperty = (item?: PropertyListing) => {
    if (item) sessionStorage.setItem('sahayak-home-search', JSON.stringify({ query: item.title, type: '', location: '' }))
    onNavigate('property')
  }

  return (
    <section className="new-section featured-properties-section">
      <div className="featured-properties-heading">
        <div className="new-section-heading compact-heading">
          <span className="new-eyebrow"><i />{kn ? 'ಹೊಸ ಆಸ್ತಿ ಅವಕಾಶಗಳು' : 'LATEST PROPERTY OPPORTUNITIES'}</span>
          <h2>{kn ? 'ಆಯ್ದ ಆಸ್ತಿಗಳನ್ನು ಅನ್ವೇಷಿಸಿ' : 'Featured properties.'}</h2>
          <p>{kn ? 'ನಿಮ್ಮ ಮುಂದಿನ ಹೂಡಿಕೆ ಅಥವಾ ಮನೆಯ ಅವಕಾಶವನ್ನು ಕಂಡುಕೊಳ್ಳಿ.' : 'Explore recently published properties across our marketplace.'}</p>
        </div>
        <button type="button" className="new-text-link featured-view-all" onClick={() => openProperty()}>
          {kn ? 'ಎಲ್ಲಾ ಆಸ್ತಿಗಳನ್ನು ನೋಡಿ' : 'View all properties'} <span>→</span>
        </button>
      </div>

      {loading && <div className="featured-property-grid" aria-label={kn ? 'ಆಸ್ತಿಗಳನ್ನು ಲೋಡ್ ಮಾಡಲಾಗುತ್ತಿದೆ' : 'Loading featured properties'}>
        {Array.from({ length: 4 }, (_, index) => <div className="featured-property-skeleton" key={index}><span /><div><i /><i /><i /></div></div>)}
      </div>}

      {!loading && failed && <div className="featured-property-empty" role="status">
        <p>{kn ? 'ಆಸ್ತಿ ಪಟ್ಟಿಗಳನ್ನು ಈಗ ಲೋಡ್ ಮಾಡಲು ಸಾಧ್ಯವಾಗಲಿಲ್ಲ.' : 'Featured properties are temporarily unavailable.'}</p>
        <button type="button" className="new-text-link" onClick={() => openProperty()}>{kn ? 'ಆಸ್ತಿ ವಿಭಾಗ ತೆರೆಯಿರಿ' : 'Explore properties'} →</button>
      </div>}

      {!loading && !failed && properties.length > 0 && <div className="featured-property-grid">
        {properties.map(item => {
          const photo = propertyPhotos(item.imagesJson)[0]
          return <button type="button" className="featured-property-card" key={item.id} onClick={() => openProperty(item)}>
            <span className="featured-property-photo">
              {photo ? <img src={photo} alt={item.title} loading="lazy" /> : <span className="featured-property-photo-placeholder"><VisualIcon name="home" size={34} /></span>}
              <span className="featured-property-tag">{item.listingType === 'Rent' ? (kn ? 'ಬಾಡಿಗೆ' : 'For rent') : (kn ? 'ಮಾರಾಟಕ್ಕೆ' : 'For sale')}</span>
            </span>
            <span className="featured-property-copy">
              <span className="featured-property-type">{item.propertyType}</span>
              <b className="featured-property-title">{item.title}</b>
              <span className="featured-property-location"><VisualIcon name="pin" size={14} />{[item.locality, item.city].filter(Boolean).join(', ')}</span>
              <strong className="featured-property-price">₹{Number(item.price).toLocaleString('en-IN')}</strong>
              <span className="featured-property-meta">
                {item.landArea ? <span>{item.landArea} {item.landAreaUnit || ''}</span> : <span>{item.referenceId}</span>}
                <span>{kn ? 'ವಿವರಗಳನ್ನು ನೋಡಿ' : 'View details'} <b>→</b></span>
              </span>
            </span>
          </button>
        })}
      </div>}

      {!loading && !failed && properties.length === 0 && <div className="featured-property-empty">
        <span><VisualIcon name="home" size={27} /></span>
        <b>{kn ? 'ಹೊಸ ಆಸ್ತಿ ಪಟ್ಟಿಗಳು ಶೀಘ್ರದಲ್ಲೇ' : 'New properties coming soon'}</b>
        <p>{kn ? 'ಹೊಸ ಪ್ರಕಟಿತ ಆಸ್ತಿಗಳು ಇಲ್ಲಿ ಕಾಣಿಸುತ್ತವೆ.' : 'Recently approved property listings will appear here.'}</p>
        <button type="button" className="new-text-link" onClick={() => openProperty()}>{kn ? 'ಎಲ್ಲಾ ಆಸ್ತಿಗಳನ್ನು ನೋಡಿ' : 'Explore all properties'} →</button>
      </div>}
    </section>
  )
}

export default function HomePage({ onNavigate }: HomePageProps) {
  const { lang } = useLanguage()
  const kn = lang === 'kn'

  return (
    <div className="new-home">
      <section className="new-hero">
        <div className="new-hero-copy">
          <span className="new-eyebrow"><i />{kn ? 'ನಿಮ್ಮ ಜೀವನಕ್ಕೆ ಸರಳ ಸಹಾಯ' : 'ONE PLATFORM. EVERYDAY LIFE, MADE EASIER.'}</span>
          <h1>{kn ? 'ನಿಮ್ಮ ದೈನಂದಿನ ಅಗತ್ಯಗಳಿಗೆ ಒಂದೇ ಸಹಾಯಕ.' : 'Your everyday needs. One Sahayak.'}</h1>
          <p>{kn ? 'ಮನೆ ಸೇವೆಗಳನ್ನು ಬುಕ್ ಮಾಡಿ, ಆಸ್ತಿಗಳನ್ನು ಹುಡುಕಿ ಅಥವಾ ಮಾರಾಟ ಮಾಡಿ — ಒಂದೇ ಖಾತೆಯಿಂದ.' : 'Book trusted everyday services and discover property opportunities — all from one account.'}</p>
          <div className="new-hero-actions">
            <button className="new-btn new-btn-primary" onClick={() => onNavigate('onboarding')}>{kn ? 'ಪ್ರಾರಂಭಿಸಿ' : 'Get started'} <VisualIcon name="arrow" size={17} /></button>
            <button className="new-btn new-btn-secondary" onClick={() => onNavigate('services')}>{kn ? 'ಸೇವೆಗಳನ್ನು ನೋಡಿ' : 'Explore services'}</button>
          </div>
          <HomepageSmartSearch onNavigate={onNavigate} kn={kn} />
          <div className="new-coverage"><VisualIcon name="pin" size={17} /> Bengaluru <b>·</b> Uttara Kannada <b>·</b> English & Kannada</div>
          <div className="hero-trust"><span><VisualIcon name="shield" size={15} /> {kn ? 'ವಿಶ್ವಾಸಾರ್ಹ ಸಹಾಯ' : 'Trusted local help'}</span><span><VisualIcon name="spark" size={15} /> {kn ? 'ಸರಳ ಮತ್ತು ವೇಗ' : 'Simple & convenient'}</span></div>
        </div>
        <div className="new-hero-art" aria-hidden="true">
          <div className="hero-photo-panel" />
          <div className="hero-art-shade" />
          <div className="hero-orbit orbit-one" />
          <div className="hero-orbit orbit-two" />
          <div className="hero-main-symbol">ಸ</div>
          <div className="hero-float-card float-service"><span className="float-icon"><VisualIcon name="tools" size={21} /></span><div><b>{kn ? 'ದೈನಂದಿನ ಸೇವೆಗಳು' : 'Everyday Services'}</b><small>{kn ? 'ಮನೆಗೆ ವಿಶ್ವಾಸಾರ್ಹ ಸಹಾಯ' : 'Trusted help at home'}</small></div></div>
          <div className="hero-float-card float-property"><span className="float-icon"><VisualIcon name="home" size={21} /></span><div><b>{kn ? 'ಆಸ್ತಿ' : 'Property'}</b><small>{kn ? 'ಖರೀದಿ · ಮಾರಾಟ · ಹೂಡಿಕೆ' : 'Buy · Sell · Invest'}</small></div></div>
          <div className="hero-art-caption"><span /> {kn ? 'ನಿಮ್ಮ ಸ್ಥಳೀಯ ಸಹಾಯಕ' : 'YOUR LOCAL EVERYDAY PARTNER'}</div>
        </div>
      </section>

      <section className="new-section">
        <div className="new-section-heading">
          <span className="new-eyebrow"><i />{kn ? 'ಸಹಾಯಕದಲ್ಲಿ ಏನು ಮಾಡಬಹುದು?' : 'WHAT WOULD YOU LIKE TO DO?'}</span>
          <h2>{kn ? 'ನಿಮಗೆ ಬೇಕಾದ ವಿಭಾಗವನ್ನು ಆಯ್ಕೆಮಾಡಿ' : 'Choose what you need today.'}</h2>
          <p>{kn ? 'ಒಂದೇ ಖಾತೆ. ನಿಮಗೆ ಬೇಕಾದಷ್ಟು ವಿಭಾಗಗಳು.' : 'One account for both parts of everyday life. Choose one or use both.'}</p>
        </div>
        <div className="module-grid">
          <button className="module-card module-services" onClick={() => onNavigate('services')}>
            <div className="module-card-top"><span className="module-icon"><VisualIcon name="tools" size={27} /></span><span className="module-arrow"><VisualIcon name="arrow" size={21} /></span></div>
            <span className="module-kicker">{kn ? 'ಮನೆ ಮತ್ತು ಜೀವನ' : 'HOME & EVERYDAY LIFE'}</span>
            <h3>{kn ? 'ದೈನಂದಿನ ಸೇವೆಗಳು' : 'Everyday Services'}</h3>
            <p>{kn ? 'ಎಲೆಕ್ಟ್ರಿಷಿಯನ್, ಪ್ಲಂಬರ್, ಕ್ಲೀನಿಂಗ್, ರಿಪೇರಿ ಮತ್ತು ಇನ್ನಷ್ಟು.' : 'Find help for repairs, cleaning, maintenance, moving and more.'}</p>
            <span className="module-link">{kn ? 'ಸೇವೆಗಳನ್ನು ಅನ್ವೇಷಿಸಿ' : 'Explore services'} <b>→</b></span>
          </button>
          <button className="module-card module-property" onClick={() => onNavigate('property')}>
            <div className="module-card-top"><span className="module-icon"><VisualIcon name="home" size={27} /></span><span className="module-arrow"><VisualIcon name="arrow" size={21} /></span></div>
            <span className="module-kicker">{kn ? 'ಆಸ್ತಿ ಮತ್ತು ಹೂಡಿಕೆ' : 'REAL ESTATE & INVESTMENT'}</span>
            <h3>{kn ? 'ಆಸ್ತಿ ಖರೀದಿ ಮತ್ತು ಮಾರಾಟ' : 'Property Buy & Sell'}</h3>
            <p>{kn ? 'ನಿವೇಶನ, ಕೃಷಿ ಭೂಮಿ, ಮನೆ ಮತ್ತು ವಾಣಿಜ್ಯ ಆಸ್ತಿಗಳನ್ನು ಹುಡುಕಿ ಅಥವಾ ಪಟ್ಟಿ ಮಾಡಿ.' : 'Discover or list residential plots, agricultural land, homes and commercial properties.'}</p>
            <span className="module-link">{kn ? 'ಆಸ್ತಿಗಳನ್ನು ಅನ್ವೇಷಿಸಿ' : 'Explore property'} <b>→</b></span>
          </button>
        </div>
      </section>

      <FeaturedProperties onNavigate={onNavigate} kn={kn} />

      <section className="new-section new-category-section">
        <div className="service-category-heading">
          <div className="new-section-heading compact-heading">
            <span className="new-eyebrow"><i />{kn ? 'ದೈನಂದಿನ ಸೇವೆಗಳು' : 'SERVICES FOR EVERYDAY LIFE'}</span>
            <h2>{kn ? 'ನಿಮಗೆ ಬೇಕಾದ ಸೇವೆಯನ್ನು ಕಂಡುಕೊಳ್ಳಿ' : 'What can we help you with?'}</h2>
            <p>{kn ? 'ವಿಶ್ವಾಸಾರ್ಹ ಸ್ಥಳೀಯ ಸಹಾಯಕ್ಕಾಗಿ ವಿಭಾಗವನ್ನು ಆಯ್ಕೆಮಾಡಿ.' : 'Browse by category and find the right local help for the job.'}</p>
          </div>
          <span className="service-category-count">{kn ? '10 ಸೇವಾ ವಿಭಾಗಗಳು' : '10 service categories'}</span>
        </div>
        <div className="new-category-grid service-category-grid">
          {serviceCategories.map(category => (
            <button className="new-category-card service-category-card" key={category.title} onClick={() => { sessionStorage.setItem('sahayak-service-search', category.title); onNavigate('services') }}>
              <span className="new-category-icon service-category-icon"><VisualIcon name={category.icon} size={23} /></span>
              <span className="service-category-copy"><b>{kn ? category.kannada : category.title}</b><small>{kn ? category.kannadaSubtitle : category.subtitle}</small></span>
              <span className="category-chevron"><VisualIcon name="arrow" size={17} /></span>
            </button>
          ))}
        </div>
        <div className="service-category-footer">
          <span>{kn ? 'ನಿಮಗೆ ಬೇಕಾದ ಸೇವೆ ಕಾಣುತ್ತಿಲ್ಲವೇ?' : 'Can’t find the service you need?'}</span>
          <button className="new-text-link" onClick={() => onNavigate('services')}>{kn ? 'ಎಲ್ಲಾ ಸೇವೆಗಳನ್ನು ಅನ್ವೇಷಿಸಿ' : 'Explore all services'} <span>→</span></button>
        </div>
      </section>

      <section className="new-section homepage-how-section" aria-labelledby="homepage-how-title">
        <div className="homepage-how-heading">
          <span className="new-eyebrow"><i />{kn ? 'ಸಹಾಯಕ ಹೇಗೆ ಕೆಲಸ ಮಾಡುತ್ತದೆ' : 'GET STARTED WITH SAHAYAK'}</span>
          <h2 id="homepage-how-title">{kn ? 'ನಿಮ್ಮ ಮುಂದಿನ ಹೆಜ್ಜೆ ಕೇವಲ ಮೂರು ಸರಳ ಹಂತಗಳು.' : 'A simpler way forward, in three easy steps.'}</h2>
          <p>{kn ? 'ನಿಮಗೆ ಬೇಕಾದ ಸಹಾಯವನ್ನು ಹುಡುಕುತ್ತಿರಲಿ ಅಥವಾ ನಿಮ್ಮ ಸೇವೆ ಮತ್ತು ಆಸ್ತಿಯನ್ನು ಹಂಚಿಕೊಳ್ಳುತ್ತಿರಲಿ — ಪ್ರಾರಂಭಿಸುವುದು ಸುಲಭ.' : 'Whether you need local help or want to offer a service or property, getting started is straightforward.'}</p>
        </div>
        <div className="homepage-how-grid">
          <article className="homepage-how-card">
            <div className="homepage-how-top"><span className="homepage-how-icon"><VisualIcon name="tools" size={23} /></span><span className="homepage-how-number">01</span></div>
            <span className="homepage-how-kicker">{kn ? 'ಗ್ರಾಹಕರಿಗಾಗಿ · ಸೇವೆಗಳು' : 'FOR CUSTOMERS · SERVICES'}</span>
            <h3>{kn ? 'ಸೇವೆಯನ್ನು ಬುಕ್ ಮಾಡಿ' : 'Book a service'}</h3>
            <ol>
              <li>{kn ? 'ನಿಮಗೆ ಬೇಕಾದ ಸೇವೆಯನ್ನು ಆಯ್ಕೆಮಾಡಿ.' : 'Choose the service you need.'}</li>
              <li>{kn ? 'ಲಭ್ಯವಿರುವ ಸೇವಾ ಪಾಲುದಾರರ ವಿವರಗಳನ್ನು ಪರಿಶೀಲಿಸಿ.' : 'Review available service partner details.'}</li>
              <li>{kn ? 'ನಿಮ್ಮ ವಿನಂತಿಯನ್ನು ಕಳುಹಿಸಿ ಮತ್ತು ಅಪ್‌ಡೇಟ್‌ಗಳನ್ನು ಗಮನಿಸಿ.' : 'Send your request and follow its updates.'}</li>
            </ol>
            <button type="button" className="homepage-how-link" onClick={() => onNavigate('services')}>{kn ? 'ಸೇವೆಗಳನ್ನು ಅನ್ವೇಷಿಸಿ' : 'Explore services'} <span>→</span></button>
          </article>
          <article className="homepage-how-card">
            <div className="homepage-how-top"><span className="homepage-how-icon"><VisualIcon name="home" size={23} /></span><span className="homepage-how-number">02</span></div>
            <span className="homepage-how-kicker">{kn ? 'ಖರೀದಿದಾರರು · ಆಸ್ತಿ' : 'FOR BUYERS · PROPERTY'}</span>
            <h3>{kn ? 'ಆಸ್ತಿಯನ್ನು ಹುಡುಕಿ' : 'Find a property'}</h3>
            <ol>
              <li>{kn ? 'ವಿಭಾಗ ಮತ್ತು ಸ್ಥಳದ ಮೂಲಕ ಆಸ್ತಿಗಳನ್ನು ಹುಡುಕಿ.' : 'Search properties by category and location.'}</li>
              <li>{kn ? 'ಫೋಟೋಗಳು ಮತ್ತು ಪಟ್ಟಿಯ ವಿವರಗಳನ್ನು ಪರಿಶೀಲಿಸಿ.' : 'Review photos and listing details.'}</li>
              <li>{kn ? 'ಆಸ್ತಿ ಭೇಟಿಗಾಗಿ ವಿನಂತಿಸಿ ಮತ್ತು ದೃಢೀಕರಣಕ್ಕಾಗಿ ಕಾಯಿರಿ.' : 'Request a property visit and wait for confirmation.'}</li>
            </ol>
            <button type="button" className="homepage-how-link" onClick={() => onNavigate('property')}>{kn ? 'ಆಸ್ತಿಗಳನ್ನು ಅನ್ವೇಷಿಸಿ' : 'Explore properties'} <span>→</span></button>
          </article>
          <article className="homepage-how-card">
            <div className="homepage-how-top"><span className="homepage-how-icon"><VisualIcon name="spark" size={23} /></span><span className="homepage-how-number">03</span></div>
            <span className="homepage-how-kicker">{kn ? 'ಪಾಲುದಾರರು · ಮಾಲೀಕರು' : 'FOR PARTNERS · OWNERS'}</span>
            <h3>{kn ? 'ಸಹಾಯಕದೊಂದಿಗೆ ಬೆಳೆಯಿರಿ' : 'Grow with Sahayak'}</h3>
            <ol>
              <li>{kn ? 'ನಿಮ್ಮ ಖಾತೆಯನ್ನು ರಚಿಸಿ.' : 'Create your Sahayak account.'}</li>
              <li>{kn ? 'ಸೇವಾ ಪಾಲುದಾರ ಅಥವಾ ಆಸ್ತಿ ಮಾಲೀಕರ ಪಾತ್ರವನ್ನು ಆಯ್ಕೆಮಾಡಿ.' : 'Choose a service partner or property owner role.'}</li>
              <li>{kn ? 'ನಿಮ್ಮ ವಿವರಗಳನ್ನು ಸೇರಿಸಿ ಮತ್ತು ವಿನಂತಿಗಳು ಅಥವಾ ಪಟ್ಟಿಗಳನ್ನು ನಿರ್ವಹಿಸಿ.' : 'Add your details and manage requests or listings.'}</li>
            </ol>
            <button type="button" className="homepage-how-link" onClick={() => onNavigate('onboarding')}>{kn ? 'ಪ್ರಾರಂಭಿಸಿ' : 'Get started'} <span>→</span></button>
          </article>
        </div>
      </section>

      <section className="new-section homepage-trust-section" aria-labelledby="homepage-trust-title">
        <div className="homepage-trust-heading">
          <span className="new-eyebrow"><i />{kn ? 'ವಿಶ್ವಾಸದೊಂದಿಗೆ ಆಯ್ಕೆಮಾಡಿ' : 'A MORE CONFIDENT WAY TO CHOOSE'}</span>
          <h2 id="homepage-trust-title">{kn ? 'ಪ್ರತಿ ಹಂತದಲ್ಲೂ ಸ್ಪಷ್ಟತೆ ಮತ್ತು ವಿಶ್ವಾಸ.' : 'Clarity and confidence at every step.'}</h2>
          <p>{kn ? 'ಸೇವೆ ಬುಕ್ ಮಾಡುವಾಗ ಅಥವಾ ಆಸ್ತಿ ಅನ್ವೇಷಿಸುವಾಗ, ನಿಮಗೆ ಬೇಕಾದ ಮಾಹಿತಿಯನ್ನು ಸುಲಭವಾಗಿ ತಿಳಿದುಕೊಳ್ಳಿ.' : 'Whether you are booking a service or exploring a property, know what to expect before you take the next step.'}</p>
        </div>
        <div className="homepage-trust-grid">
          <article className="homepage-trust-card">
            <span className="homepage-trust-icon"><VisualIcon name="shield" size={23} /></span>
            <h3>{kn ? 'ವಿವರಗಳನ್ನು ಪರಿಶೀಲಿಸಿ' : 'Review the details'}</h3>
            <p>{kn ? 'ಬುಕ್ ಮಾಡುವ ಮೊದಲು ಲಭ್ಯವಿರುವ ಸೇವಾ ಪಾಲುದಾರರ ಪ್ರೊಫೈಲ್ ಮತ್ತು ಮಾಹಿತಿಯನ್ನು ನೋಡಿ.' : 'Check available service partner profiles and service information before you book.'}</p>
          </article>
          <article className="homepage-trust-card">
            <span className="homepage-trust-icon"><VisualIcon name="building" size={23} /></span>
            <h3>{kn ? 'ಆಸ್ತಿ ಪರಿಶೀಲನಾ ಪ್ರಕ್ರಿಯೆ' : 'Property review process'}</h3>
            <p>{kn ? 'ಪ್ರಕಟಿಸುವ ಮೊದಲು ಆಸ್ತಿ ಪಟ್ಟಿಗಳು ನಿರ್ವಹಣಾ ಅನುಮೋದನಾ ಪ್ರಕ್ರಿಯೆಯ ಮೂಲಕ ಸಾಗುತ್ತವೆ.' : 'Property listings go through an admin approval process before they are published.'}</p>
          </article>
          <article className="homepage-trust-card">
            <span className="homepage-trust-icon"><VisualIcon name="spark" size={23} /></span>
            <h3>{kn ? 'ರೇಟಿಂಗ್ ಮತ್ತು ಪ್ರತಿಕ್ರಿಯೆ' : 'Ratings and feedback'}</h3>
            <p>{kn ? 'ಲಭ್ಯವಿದ್ದಲ್ಲಿ ಗ್ರಾಹಕರ ರೇಟಿಂಗ್ ಮತ್ತು ವಿಮರ್ಶೆಗಳನ್ನು ನೋಡಿ ನಿರ್ಧಾರ ತೆಗೆದುಕೊಳ್ಳಿ.' : 'Use customer ratings and reviews, where available, to help make your decision.'}</p>
          </article>
          <article className="homepage-trust-card">
            <span className="homepage-trust-icon"><VisualIcon name="pin" size={23} /></span>
            <h3>{kn ? 'ಸ್ಪಷ್ಟ ಬುಕ್ಕಿಂಗ್ ಅಪ್‌ಡೇಟ್‌ಗಳು' : 'Clear booking updates'}</h3>
            <p>{kn ? 'ಸೇವೆ ಮತ್ತು ಆಸ್ತಿ ಭೇಟಿಗಳ ವಿನಂತಿ, ದೃಢೀಕರಣ ಹಾಗೂ ಮುಂದಿನ ಹಂತಗಳ ಸ್ಥಿತಿಯನ್ನು ತಿಳಿದುಕೊಳ್ಳಿ.' : 'Keep track of service and property visit requests, confirmations and next steps.'}</p>
          </article>
        </div>
      </section>

      <section className="new-section homepage-stories-section" aria-labelledby="homepage-stories-title">
        <div className="homepage-stories-heading">
          <div>
            <span className="new-eyebrow"><i />{kn ? 'ಸಹಾಯಕ ಸಮುದಾಯ' : 'THE SAHAYAK COMMUNITY'}</span>
            <h2 id="homepage-stories-title">{kn ? 'ಪ್ರತಿ ಉತ್ತಮ ಅನುಭವವೂ ಒಂದು ಕಥೆ.' : 'Every good experience has a story.'}</h2>
            <p>{kn ? 'ಸೇವೆ ಹುಡುಕುವುದರಿಂದ ಆಸ್ತಿ ಭೇಟಿವರೆಗೆ — ಸಹಾಯಕದಲ್ಲಿ ನಿಮ್ಮ ಮುಂದಿನ ಹೆಜ್ಜೆ ಸುಲಭವಾಗಲಿ.' : 'From finding local help to exploring a property, make your next step with more clarity.'}</p>
          </div>
          <span className="homepage-stories-note">{kn ? 'ಗ್ರಾಹಕರ ನೈಜ ಪ್ರತಿಕ್ರಿಯೆಗಳು ಶೀಘ್ರದಲ್ಲೇ' : 'Customer feedback coming soon'}</span>
        </div>
        <div className="homepage-story-grid">
          <article className="homepage-story-card story-service">
            <div className="homepage-story-top"><span className="homepage-story-icon"><VisualIcon name="tools" size={22} /></span><span className="homepage-story-label">{kn ? 'ಸೇವಾ ಪ್ರಯಾಣ' : 'SERVICE JOURNEY'}</span></div>
            <h3>{kn ? 'ಸ್ಥಳೀಯ ಸಹಾಯವನ್ನು ಸುಲಭವಾಗಿ ಕಂಡುಕೊಳ್ಳಿ' : 'Find the right local help'}</h3>
            <p>{kn ? 'ವಿಭಾಗವನ್ನು ಆಯ್ಕೆಮಾಡಿ, ಲಭ್ಯವಿರುವ ಸೇವಾ ಪಾಲುದಾರರನ್ನು ಪರಿಶೀಲಿಸಿ ಮತ್ತು ನಿಮ್ಮ ವಿನಂತಿಯನ್ನು ಕಳುಹಿಸಿ.' : 'Choose a category, review available service partners and send a request for the help you need.'}</p>
            <span className="homepage-story-foot">{kn ? 'ಹುಡುಕಿ → ಪರಿಶೀಲಿಸಿ → ವಿನಂತಿಸಿ' : 'Discover → Review → Request'}</span>
          </article>
          <article className="homepage-story-card story-property">
            <div className="homepage-story-top"><span className="homepage-story-icon"><VisualIcon name="home" size={22} /></span><span className="homepage-story-label">{kn ? 'ಆಸ್ತಿ ಪ್ರಯಾಣ' : 'PROPERTY JOURNEY'}</span></div>
            <h3>{kn ? 'ನಿಮ್ಮ ಮುಂದಿನ ಆಸ್ತಿಯನ್ನು ಅನ್ವೇಷಿಸಿ' : 'Explore your next property'}</h3>
            <p>{kn ? 'ವಿಭಾಗ ಮತ್ತು ಸ್ಥಳದ ಆಧಾರದ ಮೇಲೆ ಆಸ್ತಿಗಳನ್ನು ಹುಡುಕಿ, ವಿವರಗಳನ್ನು ನೋಡಿ ಮತ್ತು ಭೇಟಿಗಾಗಿ ವಿನಂತಿಸಿ.' : 'Search by category and location, review listing details and request a property visit.'}</p>
            <span className="homepage-story-foot">{kn ? 'ಹುಡುಕಿ → ವಿವರಗಳನ್ನು ನೋಡಿ → ಭೇಟಿ ವಿನಂತಿಸಿ' : 'Search → Compare details → Request a visit'}</span>
          </article>
          <article className="homepage-story-card story-feedback">
            <div className="homepage-story-top"><span className="homepage-story-icon"><VisualIcon name="spark" size={22} /></span><span className="homepage-story-label">{kn ? 'ನಿಮ್ಮ ಧ್ವನಿ' : 'YOUR VOICE'}</span></div>
            <h3>{kn ? 'ನಿಮ್ಮ ಅನುಭವವನ್ನು ಹಂಚಿಕೊಳ್ಳಿ' : 'Your experience matters'}</h3>
            <p>{kn ? 'ಸೇವೆ ಪೂರ್ಣಗೊಂಡ ನಂತರ ನಿಮ್ಮ ಪ್ರಾಮಾಣಿಕ ಪ್ರತಿಕ್ರಿಯೆ ಮತ್ತು ರೇಟಿಂಗ್ ಹಂಚಿಕೊಳ್ಳಿ. ಅದು ಇತರರಿಗೆ ಉತ್ತಮ ನಿರ್ಧಾರಕ್ಕೆ ಸಹಾಯ ಮಾಡುತ್ತದೆ.' : 'After a service is completed, share an honest rating and review to help other customers make informed choices.'}</p>
            <span className="homepage-story-foot">{kn ? 'ನೈಜ ಪ್ರತಿಕ್ರಿಯೆ. ಉತ್ತಮ ಆಯ್ಕೆಗಳು.' : 'Real feedback. Better-informed choices.'}</span>
          </article>
        </div>
        <div className="homepage-testimonial-empty">
          <span className="homepage-testimonial-quote"><VisualIcon name="spark" size={23} /></span>
          <div><b>{kn ? 'ಗ್ರಾಹಕರ ಕಥೆಗಳನ್ನು ಇಲ್ಲಿ ಶೀಘ್ರದಲ್ಲೇ ನೋಡಬಹುದು' : 'Customer testimonials are coming soon'}</b><p>{kn ? 'ನೈಜ ಗ್ರಾಹಕರ ಅನುಭವಗಳು ಲಭ್ಯವಾದಾಗ, ಅವರ ಅನುಮತಿಯೊಂದಿಗೆ ಇಲ್ಲಿ ಪ್ರಕಟಿಸುತ್ತೇವೆ.' : 'We’ll feature genuine customer experiences here as they become available, with the customers’ permission.'}</p></div>
        </div>
      </section>

      <section className="new-bottom-cta">
        <div><span className="new-eyebrow"><i />{kn ? 'ಒಂದೇ ಖಾತೆ. ಹಲವು ಸಾಧ್ಯತೆಗಳು.' : 'ONE ACCOUNT, MULTIPLE ROLES'}</span><h2>{kn ? 'ಸಹಾಯಕದೊಂದಿಗೆ ಪ್ರಾರಂಭಿಸಲು ಸಿದ್ಧರಿದ್ದೀರಾ?' : 'Ready to make Sahayak yours?'}</h2><p>{kn ? 'ಗ್ರಾಹಕ, ಸೇವಾ ಪಾಲುದಾರ, ಖರೀದಿದಾರ, ಮಾಲೀಕ ಅಥವಾ ಏಜೆಂಟ್ — ನಿಮ್ಮ ಪಾತ್ರಗಳನ್ನು ಆಯ್ಕೆಮಾಡಿ.' : 'Choose your modules and roles. You can be a customer, service partner, buyer, owner or agent.'}</p></div>
        <button className="new-btn new-btn-primary" onClick={() => onNavigate('onboarding')}>{kn ? 'ಖಾತೆ ರಚಿಸಿ' : 'Create your account'} <VisualIcon name="arrow" size={17} /></button>
      </section>
    </div>
  )
}
