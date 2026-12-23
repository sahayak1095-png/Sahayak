import { useEffect, useState } from 'react'
import { useLanguage } from '../contexts/LanguageContext'
import { famousPlacesAPI, type FamousPlace } from '../services/api'
import '../places-page.css'

interface PlacesPageProps {
  selectedLocation: string
}

const destinations = [
  {
    name: 'Om Beach',
    area: 'Gokarna',
    type: 'Beach',
    description: 'A beautiful twin-cove shoreline known for its natural Om-like shape, rocky headlands and sunset views.',
    famousFor: 'Its naturally Om-shaped coastline, beach walks, boat rides and spectacular sunsets.',
    knDescription: 'ಓಂ ಆಕಾರದ ಕರಾವಳಿ, ಕಲ್ಲಿನ ತೀರಗಳು ಮತ್ತು ಸುಂದರ ಸೂರ್ಯಾಸ್ತಕ್ಕೆ ಪ್ರಸಿದ್ಧವಾದ ಕಡಲತೀರ.',
    knFamousFor: 'ಓಂ ಆಕಾರದ ಕಡಲತೀರ, ಬೋಟ್ ರೈಡ್ ಮತ್ತು ಸೂರ್ಯಾಸ್ತ.',
    image: 'https://commons.wikimedia.org/wiki/Special:FilePath/Om_Beach,_Gokarna_(Sunset).jpg?width=1200',
    credit: 'Photo: Wikimedia Commons'
  },
  {
    name: 'Kudle Beach',
    area: 'Gokarna',
    type: 'Beach',
    description: 'A wide, laid-back sandy beach framed by green hills, with a relaxed coastal atmosphere.',
    famousFor: 'Long beach walks, cafés, swimming conditions when safe, and peaceful sunset views.',
    knDescription: 'ಹಸಿರು ಬೆಟ್ಟಗಳಿಂದ ಸುತ್ತುವರಿದ ವಿಶಾಲವಾದ ಮರಳಿನ ಕಡಲತೀರ.',
    knFamousFor: 'ಬೀಚ್ ವಾಕ್, ಕೆಫೆಗಳು ಮತ್ತು ಸುಂದರ ಸೂರ್ಯಾಸ್ತ.',
    image: 'https://commons.wikimedia.org/wiki/Special:FilePath/Kudle_beach_gokarna.jpg?width=1200',
    credit: 'Photo: Wikimedia Commons'
  },
  {
    name: 'Yana Caves',
    area: 'Yana',
    type: 'Nature & Trek',
    description: 'Dramatic dark limestone monoliths rise from the evergreen forests of the Western Ghats.',
    famousFor: 'Bhairaveshwara and Mohini rock formations, the cave shrine and forest trekking.',
    knDescription: 'ಪಶ್ಚಿಮ ಘಟ್ಟದ ದಟ್ಟ ಕಾಡಿನ ಮಧ್ಯೆ ಎತ್ತರವಾಗಿ ಕಾಣುವ ಕಪ್ಪು ಸುಣ್ಣದ ಕಲ್ಲಿನ ಶಿಲಾರಚನೆಗಳು.',
    knFamousFor: 'ಭೈರವೇಶ್ವರ ಮತ್ತು ಮೋಹಿನಿ ಶಿಖರಗಳು, ಗುಹಾ ದೇವಾಲಯ ಮತ್ತು ಟ್ರೆಕ್ಕಿಂಗ್.',
    image: 'https://commons.wikimedia.org/wiki/Special:FilePath/Yana_Rocks_Karnataka_India.jpg?width=1200',
    credit: 'Photo: Photos Worldwide / Wikimedia Commons (CC0)'
  },
  {
    name: 'Mirjan Fort',
    area: 'Mirjan, Kumta',
    type: 'Heritage',
    description: 'A historic laterite fort surrounded by greenery, with gateways, bastions and old water structures.',
    famousFor: 'Its 16th-century heritage, impressive laterite walls and association with Queen Chennabhairadevi.',
    knDescription: 'ಹಸಿರಿನಿಂದ ಆವೃತವಾದ ಪುರಾತನ ಕೆಂಪು ಮಣ್ಣಿನ ಕೋಟೆ; ಸುಂದರ ಕೋಟೆಗೋಡೆಗಳು ಮತ್ತು ಬಾಗಿಲುಗಳಿಗೆ ಪ್ರಸಿದ್ಧ.',
    knFamousFor: '16ನೇ ಶತಮಾನದ ಇತಿಹಾಸ ಮತ್ತು ರಾಣಿ ಚೆನ್ನಭೈರಾದೇವಿಯ ಸಂಬಂಧ.',
    image: 'https://commons.wikimedia.org/wiki/Special:FilePath/Mirjan_fort_1.jpg?width=1200',
    credit: 'Photo: Wikimedia Commons'
  },
  {
    name: 'Apsarakonda Falls',
    area: 'Apsarakonda, Honnavar',
    type: 'Waterfall',
    description: 'A scenic waterfall tucked into a green hillside close to the Arabian Sea.',
    famousFor: 'The seasonal waterfall, viewpoint, nearby beach and lush monsoon scenery.',
    knDescription: 'ಅರಬ್ಬೀ ಸಮುದ್ರದ ಸಮೀಪ ಹಸಿರು ಬೆಟ್ಟದ ನಡುವೆ ಇರುವ ಸುಂದರ ಜಲಪಾತ.',
    knFamousFor: 'ಜಲಪಾತ, ವೀಕ್ಷಣಾ ಸ್ಥಳ, ಹತ್ತಿರದ ಕಡಲತೀರ ಮತ್ತು ಮಳೆಗಾಲದ ಹಸಿರು.',
    image: 'https://commons.wikimedia.org/wiki/Special:FilePath/Apsarakonda%20Falls.jpg?width=1200',
    credit: 'Photo: Tiruka.yatrika / Wikimedia Commons (CC BY-SA 3.0)'
  },
  {
    name: 'Vibhooti Falls',
    area: ' near Yana, Ankola',
    type: 'Waterfall',
    description: 'A beautiful cascade set among the forested Western Ghats, reached by a short walk from the access area.',
    famousFor: 'Clear flowing water, natural rock pools and a refreshing forest setting.',
    knDescription: 'ಪಶ್ಚಿಮ ಘಟ್ಟದ ಕಾಡಿನ ನಡುವೆ ಹರಿಯುವ ಸುಂದರ ಜಲಪಾತ.',
    knFamousFor: 'ಸ್ವಚ್ಛ ನೀರು, ನೈಸರ್ಗಿಕ ಬಂಡೆಗಳು ಮತ್ತು ಕಾಡಿನ ವಾತಾವರಣ.',
    image: 'https://commons.wikimedia.org/wiki/Special:FilePath/Vibhooti_Falls_-_Ankola.jpg?width=1200',
    credit: 'Photo: Rohan Dhule / Wikimedia Commons (CC BY-SA)'
  },
  {
    name: 'Murudeshwar Temple & Beach',
    area: 'Murudeshwar',
    type: 'Temple & Beach',
    description: 'A striking seaside temple complex overlooking the Arabian Sea, with a long beach beside it.',
    famousFor: 'The towering Shiva statue, Raja Gopura viewpoint, temple and coastal sunsets.',
    knDescription: 'ಅರಬ್ಬೀ ಸಮುದ್ರದ ತೀರದಲ್ಲಿರುವ ಪ್ರಸಿದ್ಧ ದೇವಾಲಯ ಮತ್ತು ಕಡಲತೀರ.',
    knFamousFor: 'ಎತ್ತರದ ಶಿವನ ಮೂರ್ತಿ, ರಾಜಗೋಪುರದ ನೋಟ ಮತ್ತು ಸಮುದ್ರ ತೀರ.',
    image: 'https://commons.wikimedia.org/wiki/Special:FilePath/Drone_view_of_Murudeshwara_Temple.jpg?width=1200',
    credit: 'Photo: Wikimedia Commons'
  },
  {
    name: 'Eco Beach',
    area: 'Kasarkod, Honnavar',
    type: 'Beach',
    description: 'A peaceful, well-known coastal stretch with a natural setting and wide sandy shoreline.',
    famousFor: 'Its clean beach environment, coastal walks and relaxed family outings.',
    knDescription: 'ನೈಸರ್ಗಿಕ ವಾತಾವರಣ ಮತ್ತು ವಿಶಾಲ ಮರಳಿನ ತೀರ ಹೊಂದಿರುವ ಶಾಂತ ಕಡಲತೀರ.',
    knFamousFor: 'ಸ್ವಚ್ಛ ಪರಿಸರ, ಕಡಲತೀರದ ನಡಿಗೆ ಮತ್ತು ಕುಟುಂಬದ ವಿಹಾರ.',
    image: 'https://commons.wikimedia.org/wiki/Special:FilePath/Eco_beach,_Honavara.jpg?width=1200',
    credit: 'Photo: Gunvante / Wikimedia Commons'
  }
]

export default function PlacesPage({ selectedLocation }: PlacesPageProps) {
  const { lang } = useLanguage()
  const kn = lang === 'kn'
  const [places, setPlaces] = useState<FamousPlace[]>([])
  const [categoryFilter, setCategoryFilter] = useState('All')
  const [areaFilter, setAreaFilter] = useState('All')
  const [expandedPlace, setExpandedPlace] = useState<number | null>(null)
  useEffect(() => { let active = true; famousPlacesAPI.browse().then(rows => { if (active) setPlaces(rows) }).catch(() => { /* Keep the built-in legacy directory available if the API is temporarily unavailable. */ }); return () => { active = false } }, [])
  const displayDestinations = places.length ? places.map(place => { let images: string[] = []; try { images = JSON.parse(place.imagesJson || '[]') } catch { images = [] }; const image = place.coverImageUrl || images[0] || ''; return { id: place.id, name: place.name, area: place.area, type: place.category, description: place.description, famousFor: place.famousFor, detailedDescription: place.detailedDescription, detailedKannada: place.kannadaDetailedDescription, isVeryFamous: place.isVeryFamous, knDescription: place.kannadaDescription, knFamousFor: place.kannadaFamousFor, image, images, credit: '', googleMapsUrl: place.googleMapsUrl } }) : destinations.map((place, index) => ({ ...place, id: index + 1, images: [place.image], googleMapsUrl: '', detailedDescription: '', detailedKannada: '', isVeryFamous: false }))
  const categories = ['All', ...Array.from(new Set(displayDestinations.map(place => place.type))).sort()]
  const areas = ['All', ...Array.from(new Set(displayDestinations.map(place => place.area))).sort()]
  const visiblePlaces = displayDestinations.filter(place => (categoryFilter === 'All' || place.type === categoryFilter) && (areaFilter === 'All' || place.area === areaFilter)).sort((a, b) => Number(!!b.isVeryFamous) - Number(!!a.isVeryFamous))
  return (
    <div className="sy-places-page">
      <section className="sy-places-hero">
        <span className="new-eyebrow"><i />{kn ? 'ಉತ್ತರ ಕನ್ನಡವನ್ನು ಅನ್ವೇಷಿಸಿ' : 'EXPLORE UTTARA KANNADA'}</span>
        <h1>{kn ? 'ಭೇಟಿ ನೀಡಲು ಸುಂದರ ಸ್ಥಳಗಳು' : 'Places worth discovering'}</h1>
        <p>{kn ? 'ಬೀಚ್‌ಗಳು, ಜಲಪಾತಗಳು, ಪ್ರಕೃತಿ ತಾಣಗಳು ಮತ್ತು ಸ್ಥಳೀಯ ಪರಂಪರೆಯನ್ನು ಕಂಡುಕೊಳ್ಳಿ.' : 'Discover beaches, waterfalls, nature spots and local heritage around the coast.'}</p>
        <small>{kn ? 'ನಿಮ್ಮ ಆಯ್ಕೆ ಮಾಡಿದ ಸ್ಥಳ' : 'Your selected location'}: <strong>{selectedLocation}</strong></small>
      </section>
      <section className="sy-places-filters" aria-label="Filter tourist places">
        <label>{kn ? 'ವರ್ಗ' : 'Category'}<select value={categoryFilter} onChange={event => setCategoryFilter(event.target.value)}>{categories.map(value => <option key={value}>{value}</option>)}</select></label>
        <label>{kn ? 'ಸ್ಥಳ' : 'Destination'}<select value={areaFilter} onChange={event => setAreaFilter(event.target.value)}>{areas.map(value => <option key={value}>{value}</option>)}</select></label>
        <span>{visiblePlaces.length} {kn ? 'ಸ್ಥಳಗಳು' : 'places'}</span>
      </section>
      <section className="sy-places-grid" aria-label="Tourist destinations">
        {visiblePlaces.map(place => {
          const query = encodeURIComponent(`${place.name}, ${place.area}, Karnataka, India`)
          const mapUrl = place.googleMapsUrl || `https://www.google.com/maps/search/?api=1&query=${query}`
          return <article className="sy-place-card" key={place.name}>
            <div className="sy-place-photo-wrap">
              <img
                className="sy-place-photo"
                src={place.image}
                alt={`${place.name}, ${place.area}, Uttara Kannada`}
                loading="lazy"
                decoding="async"
                referrerPolicy="no-referrer"
                onError={event => {
                  event.currentTarget.style.display = 'none'
                  event.currentTarget.parentElement?.classList.add('is-image-fallback')
                }}
              />
              <span className="sy-place-photo-type">{place.type}</span>
              {place.isVeryFamous && <span className="sy-place-featured">★ {kn ? "ಬಹಳ ಪ್ರಸಿದ್ಧ" : "Very famous"}</span>}
            </div>
            <div className="sy-place-card-content">
              <h2>{place.name}</h2>
              <small>{place.area}</small>
              <p>{kn ? place.knDescription : place.description}</p>
              <div className="sy-place-famous">
                <strong>{kn ? 'ಪ್ರಸಿದ್ಧಿ' : 'Famous for'}</strong>
                <p>{kn ? place.knFamousFor : place.famousFor}</p>
              </div>
              {place.images.length > 1 && <div className="sy-place-gallery-thumbs" aria-label={`${place.name} photo gallery`}>{place.images.slice(0, 5).map((image, index) => <img key={`${image}-${index}`} src={image} alt={`${place.name} photo ${index + 1}`} loading="lazy" onError={event => { event.currentTarget.style.display = 'none' }} />)}</div>}
              {place.credit && <small className="sy-place-photo-credit">{place.credit}</small>}
              {place.detailedDescription && <button type="button" className="sy-place-expand" onClick={() => setExpandedPlace(expandedPlace === place.id ? null : place.id)}>{expandedPlace === place.id ? (kn ? 'ಕಡಿಮೆ ತೋರಿಸಿ' : 'Show less') : (kn ? 'ಹೆಚ್ಚಿನ ವಿವರ' : 'Explore full details')}</button>}
              {expandedPlace === place.id && <div className="sy-place-expanded"><p>{kn && place.detailedKannada ? place.detailedKannada : place.detailedDescription}</p></div>}
              <a href={mapUrl} target="_blank" rel="noreferrer">{kn ? 'ನಕ್ಷೆಯಲ್ಲಿ ನೋಡಿ' : 'View on map'} <span aria-hidden="true">↗</span></a>
            </div>
          </article>
        })}
      </section>
    </div>
  )
}
