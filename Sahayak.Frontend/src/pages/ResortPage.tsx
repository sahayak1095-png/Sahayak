import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { useLanguage } from '../contexts/LanguageContext'
import VisualIcon from '../components/VisualIcon'
import EmptyState from '../components/EmptyState'
import { resortsAPI, type ResortListing } from '../services/api'

interface ResortPageProps { selectedLocation: string }

const accommodationTypes = [
  { value: '', label: 'All stays' },
  { value: 'Resort', label: 'Resorts' },
  { value: 'Homestay', label: 'Homestays' },
  { value: 'Cottage', label: 'Cottages' },
  { value: 'Villa', label: 'Villas' }
]

function firstImage(imagesJson: string): string | null {
  try {
    const images = JSON.parse(imagesJson)
    return Array.isArray(images) && typeof images[0] === 'string' ? images[0] : null
  } catch { return null }
}

export default function ResortPage({ selectedLocation }: ResortPageProps) {
  const { lang } = useLanguage()
  const kn = lang === 'kn'
  const [searchInput, setSearchInput] = useState('')
  const [search, setSearch] = useState('')
  const [type, setType] = useState('')
  const [items, setItems] = useState<ResortListing[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true
    setLoading(true)
    setError('')
    resortsAPI.browse({ city: selectedLocation, type, search })
      .then(rows => { if (active) setItems(rows) })
      .catch(err => { if (active) setError(err instanceof Error ? err.message : 'Unable to load stays right now.') })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [selectedLocation, type, search])

  const visible = useMemo(() => items, [items])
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
          <p>{kn ? 'ರೆಸಾರ್ಟ್‌ಗಳು, ಹೋಂಸ್ಟೇಗಳು, ಕಾಟೇಜ್‌ಗಳು ಮತ್ತು ವಿಲ್ಲಾಗಳನ್ನು ಒಂದೇ ಕಡೆ ಅನ್ವೇಷಿಸಿ.' : 'Discover resorts, homestays, cottages and villas in the places you love.'}</p>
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
          <span className="new-result-count">{visible.length} {kn ? 'ಸ್ಥಳಗಳು' : 'stays'}</span>
        </div>
        <div className="resort-type-filters" aria-label="Accommodation type">
          {accommodationTypes.map(option => <button key={option.value} type="button" className={type === option.value ? 'active' : ''} onClick={() => setType(option.value)}>{kn && option.value === '' ? 'ಎಲ್ಲಾ ವಾಸ್ತವ್ಯಗಳು' : option.label}</button>)}
        </div>
        {loading && <div className="resort-loading" role="status">Finding available stays…</div>}
        {!loading && error && <div className="resort-error" role="alert">{error}</div>}
        {!loading && !error && visible.length > 0 && <div className="resort-listing-grid">
          {visible.map(item => {
            const image = firstImage(item.imagesJson)
            let amenities: string[] = []
            try { const parsed = JSON.parse(item.amenitiesJson); amenities = Array.isArray(parsed) ? parsed.slice(0, 4) : [] } catch { amenities = [] }
            return <article className="resort-listing-card" key={item.id}>
              <div className="resort-listing-image">{image ? <img src={image} alt={item.name} loading="lazy" /> : <div className="resort-image-placeholder"><VisualIcon name="building" size={38} /><span>SAHA-YAK STAYS</span></div>}<span className="resort-type-pill">{item.accommodationType}</span></div>
              <div className="resort-listing-copy"><div className="resort-listing-location"><VisualIcon name="pin" size={14} /> {item.locality}, {item.city}</div><h3>{item.name}</h3><p>{item.description || 'A comfortable place to stay for your next getaway.'}</p>{amenities.length > 0 && <div className="resort-amenities">{amenities.map(amenity => <span key={amenity}>{amenity}</span>)}</div>}<div className="resort-unit-summary">{item.units.length} accommodation {item.units.length === 1 ? 'option' : 'options'}</div></div>
            </article>
          })}
        </div>}
        {!loading && !error && visible.length === 0 && <EmptyState title={kn ? 'ಇನ್ನೂ ವಾಸ್ತವ್ಯಗಳು ಲಭ್ಯವಿಲ್ಲ' : 'No stays listed here yet'} description={kn ? 'ಬೇರೆ ಸ್ಥಳ ಅಥವಾ ವಿಭಾಗವನ್ನು ಆಯ್ಕೆಮಾಡಿ.' : 'Try another location or accommodation type. New resort and homestay listings will appear here after approval.'} actionLabel={kn ? 'ಫಿಲ್ಟರ್ ತೆರವುಗೊಳಿಸಿ' : 'Clear filters'} onAction={() => { setSearch(''); setSearchInput(''); setType('') }} />}
      </section>
    </div>
  )
}
