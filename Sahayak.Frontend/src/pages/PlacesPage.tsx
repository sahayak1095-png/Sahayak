import { useEffect, useMemo, useState } from 'react'
import { useLanguage } from '../contexts/LanguageContext'
import { famousPlacesAPI, type FamousPlace } from '../services/api'
import '../places-page.css'

interface PlacesPageProps {
  selectedLocation: string
}

interface DestinationCard {
  id: number
  name: string
  area: string
  type: string
  description: string
  famousFor: string
  detailedDescription: string
  detailedKannada: string
  isVeryFamous: boolean
  knDescription: string
  knFamousFor: string
  image: string
  images: string[]
  googleMapsUrl: string
}

function toDestination(place: FamousPlace): DestinationCard {
  let images: string[] = []
  try {
    const parsed: unknown = JSON.parse(place.imagesJson || '[]')
    if (Array.isArray(parsed)) images = parsed.filter((value): value is string => typeof value === 'string' && /^https?:\/\//i.test(value))
  } catch {
    images = []
  }
  const image = place.coverImageUrl || images[0] || ''
  return {
    id: place.id,
    name: place.name,
    area: place.area,
    type: place.category,
    description: place.description,
    famousFor: place.famousFor,
    detailedDescription: place.detailedDescription || '',
    detailedKannada: place.kannadaDetailedDescription || '',
    isVeryFamous: !!place.isVeryFamous,
    knDescription: place.kannadaDescription || '',
    knFamousFor: place.kannadaFamousFor || '',
    image,
    images: image && !images.includes(image) ? [image, ...images] : images,
    googleMapsUrl: place.googleMapsUrl || ''
  }
}

function getMapUrl(place: DestinationCard) {
  const candidate = place.googleMapsUrl
  if (candidate) {
    try {
      const url = new URL(candidate)
      if (url.protocol === 'https:' && (url.hostname === 'google.com' || url.hostname.endsWith('.google.com') || url.hostname === 'maps.app.goo.gl' || url.hostname === 'goo.gl')) return url.toString()
    } catch { /* Use the generated Google Maps search link below. */ }
  }
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${place.name}, ${place.area}, Karnataka, India`)}`
}

export default function PlacesPage({ selectedLocation }: PlacesPageProps) {
  const { lang } = useLanguage()
  const kn = lang === 'kn'
  const [places, setPlaces] = useState<FamousPlace[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [search, setSearch] = useState('')
  const [categoryFilter, setCategoryFilter] = useState('All')
  const [areaFilter, setAreaFilter] = useState('All')
  const [expandedPlace, setExpandedPlace] = useState<number | null>(null)

  const loadPlaces = async () => {
    setLoading(true)
    setError('')
    try {
      const rows = await famousPlacesAPI.browse()
      setPlaces(rows)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : (kn ? 'ಸ್ಥಳಗಳನ್ನು ಲೋಡ್ ಮಾಡಲು ಸಾಧ್ಯವಾಗಲಿಲ್ಲ.' : 'Unable to load destinations.'))
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    let active = true
    setLoading(true)
    famousPlacesAPI.browse()
      .then(rows => { if (active) { setPlaces(rows); setError('') } })
      .catch(cause => { if (active) setError(cause instanceof Error ? cause.message : 'Unable to load destinations.') })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [])

  const destinations = useMemo(() => places.map(toDestination), [places])
  const categories = useMemo(() => ['All', ...Array.from(new Set(destinations.map(place => place.type).filter(Boolean))).sort()], [destinations])
  const areas = useMemo(() => ['All', ...Array.from(new Set(destinations.map(place => place.area).filter(Boolean))).sort()], [destinations])
  const visiblePlaces = useMemo(() => destinations
    .filter(place => (categoryFilter === 'All' || place.type === categoryFilter)
      && (areaFilter === 'All' || place.area === areaFilter)
      && (!search.trim() || [place.name, place.area, place.type, place.description, place.famousFor].join(' ').toLocaleLowerCase().includes(search.trim().toLocaleLowerCase())))
    .sort((a, b) => Number(b.isVeryFamous) - Number(a.isVeryFamous) || a.name.localeCompare(b.name)), [destinations, categoryFilter, areaFilter, search])

  return (
    <div className="sy-places-page">
      <section className="sy-places-hero">
        <span className="new-eyebrow"><i />{kn ? 'ಉತ್ತರ ಕನ್ನಡವನ್ನು ಅನ್ವೇಷಿಸಿ' : 'EXPLORE UTTARA KANNADA'}</span>
        <h1>{kn ? 'ಭೇಟಿ ನೀಡಲು ಸುಂದರ ಸ್ಥಳಗಳು' : 'Places worth discovering'}</h1>
        <p>{kn ? 'ಬೀಚ್‌ಗಳು, ಜಲಪಾತಗಳು, ಪ್ರಕೃತಿ ತಾಣಗಳು ಮತ್ತು ಸ್ಥಳೀಯ ಪರಂಪರೆಯನ್ನು ಕಂಡುಕೊಳ್ಳಿ.' : 'Discover beaches, waterfalls, nature spots and local heritage around the coast.'}</p>
        <small>{kn ? 'ನಿಮ್ಮ ಆಯ್ಕೆ ಮಾಡಿದ ಸ್ಥಳ' : 'Selected location'}: <strong>{selectedLocation}</strong> · {kn ? 'ಎಲ್ಲಾ ಪ್ರಕಟಿತ ಸ್ಥಳಗಳನ್ನು ತೋರಿಸಲಾಗುತ್ತಿದೆ' : 'Showing all published destinations'}</small>
      </section>

      <section className="sy-places-filters" aria-label={kn ? 'ಪ್ರವಾಸಿ ಸ್ಥಳಗಳನ್ನು ಹುಡುಕಿ ಮತ್ತು ಫಿಲ್ಟರ್ ಮಾಡಿ' : 'Search and filter destinations'}>
        <label className="sy-places-search">{kn ? 'ಹುಡುಕಿ' : 'Search destinations'}
          <input type="search" value={search} onChange={event => setSearch(event.target.value)} placeholder={kn ? 'ಸ್ಥಳ, ಊರು ಅಥವಾ ವರ್ಗವನ್ನು ಹುಡುಕಿ' : 'Search by place, town or category'} />
        </label>
        <label>{kn ? 'ವರ್ಗ' : 'Category'}
          <select value={categoryFilter} onChange={event => setCategoryFilter(event.target.value)}>{categories.map(value => <option key={value} value={value}>{value === 'All' ? (kn ? 'ಎಲ್ಲಾ ವರ್ಗಗಳು' : 'All categories') : value}</option>)}</select>
        </label>
        <label>{kn ? 'ಸ್ಥಳ' : 'Destination'}
          <select value={areaFilter} onChange={event => setAreaFilter(event.target.value)}>{areas.map(value => <option key={value} value={value}>{value === 'All' ? (kn ? 'ಎಲ್ಲಾ ಸ್ಥಳಗಳು' : 'All destinations') : value}</option>)}</select>
        </label>
        <span aria-live="polite">{visiblePlaces.length} {kn ? 'ಸ್ಥಳಗಳು' : 'places'}</span>
        {(search || categoryFilter !== 'All' || areaFilter !== 'All') && <button type="button" className="sy-places-clear" onClick={() => { setSearch(''); setCategoryFilter('All'); setAreaFilter('All') }}>{kn ? 'ಫಿಲ್ಟರ್ ತೆರವುಗೊಳಿಸಿ' : 'Clear filters'}</button>}
      </section>

      {loading && <div className="sy-places-state" role="status"><span className="sy-places-spinner" />{kn ? 'ಸ್ಥಳಗಳನ್ನು ಲೋಡ್ ಮಾಡಲಾಗುತ್ತಿದೆ…' : 'Loading destinations…'}</div>}
      {!loading && error && <div className="sy-places-state sy-places-error" role="alert"><strong>{kn ? 'ಸ್ಥಳಗಳನ್ನು ಲೋಡ್ ಮಾಡಲು ಸಾಧ್ಯವಾಗಲಿಲ್ಲ' : 'We couldn’t load destinations'}</strong><p>{error}</p><button type="button" onClick={() => void loadPlaces()}>{kn ? 'ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ' : 'Try again'}</button></div>}
      {!loading && !error && visiblePlaces.length === 0 && <div className="sy-places-state"><strong>{kn ? 'ಯಾವುದೇ ಸ್ಥಳಗಳು ಕಂಡುಬಂದಿಲ್ಲ' : 'No destinations found'}</strong><p>{kn ? 'ಬೇರೆ ಹುಡುಕಾಟ ಅಥವಾ ಫಿಲ್ಟರ್ ಪ್ರಯತ್ನಿಸಿ.' : 'Try another search or clear your filters.'}</p><button type="button" onClick={() => { setSearch(''); setCategoryFilter('All'); setAreaFilter('All') }}>{kn ? 'ಎಲ್ಲಾ ಸ್ಥಳಗಳನ್ನು ತೋರಿಸಿ' : 'Show all places'}</button></div>}

      {!loading && !error && visiblePlaces.length > 0 && <section className="sy-places-grid" aria-label={kn ? 'ಪ್ರವಾಸಿ ಸ್ಥಳಗಳು' : 'Tourist destinations'}>
        {visiblePlaces.map(place => {
          const expanded = expandedPlace === place.id
          const otherImages = place.images.filter(image => image !== place.image).slice(0, 5)
          return <article className="sy-place-card" key={place.id}>
            <div className={`sy-place-photo-wrap${place.image ? '' : ' is-image-fallback'}`}>
              {place.image && <img className="sy-place-photo" src={place.image} alt={`${place.name}, ${place.area}, Uttara Kannada`} loading="lazy" decoding="async" referrerPolicy="no-referrer" onError={event => { event.currentTarget.style.display = 'none'; event.currentTarget.parentElement?.classList.add('is-image-fallback') }} />}
              <span className="sy-place-photo-type">{place.type}</span>
              {place.isVeryFamous && <span className="sy-place-featured">★ {kn ? 'ಬಹಳ ಪ್ರಸಿದ್ಧ' : 'Featured'}</span>}
            </div>
            <div className="sy-place-card-content">
              <h2>{place.name}</h2>
              <small>{place.area}</small>
              <p>{kn ? (place.knDescription || place.description) : place.description}</p>
              {place.famousFor && <div className="sy-place-famous"><strong>{kn ? 'ಪ್ರಸಿದ್ಧಿ' : 'FAMOUS FOR'}</strong><p>{kn ? (place.knFamousFor || place.famousFor) : place.famousFor}</p></div>}
              {otherImages.length > 0 && <div className="sy-place-gallery-thumbs" aria-label={`${place.name} photo gallery`}>{otherImages.map((image, index) => <img key={image} src={image} alt={`${place.name} photo ${index + 2}`} loading="lazy" decoding="async" onError={event => { event.currentTarget.style.display = 'none' }} />)}</div>}
              {place.detailedDescription && <button type="button" className="sy-place-expand" aria-expanded={expanded} onClick={() => setExpandedPlace(expanded ? null : place.id)}>{expanded ? (kn ? 'ಕಡಿಮೆ ತೋರಿಸಿ' : 'Show less') : (kn ? 'ಹೆಚ್ಚಿನ ವಿವರ' : 'Explore details')}</button>}
              {expanded && <div className="sy-place-expanded"><p>{kn && place.detailedKannada ? place.detailedKannada : place.detailedDescription}</p></div>}
              <a href={getMapUrl(place)} target="_blank" rel="noopener noreferrer">{kn ? 'ನಕ್ಷೆಯಲ್ಲಿ ನೋಡಿ' : 'View on map'} <span aria-hidden="true">↗</span></a>
            </div>
          </article>
        })}
      </section>}
    </div>
  )
}
