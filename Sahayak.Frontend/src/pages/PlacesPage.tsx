import { useLanguage } from '../contexts/LanguageContext'

interface PlacesPageProps {
  selectedLocation: string
}

const destinations = [
  { name: 'Om Beach', area: 'Gokarna', type: 'Beach', description: 'A scenic coast known for its distinctive Om-shaped shoreline.' },
  { name: 'Kudle Beach', area: 'Gokarna', type: 'Beach', description: 'A relaxed beach setting with coastal views and cafés nearby.' },
  { name: 'Yana Caves', area: 'Yana', type: 'Nature & Trek', description: 'Striking black rock formations surrounded by forest trails.' },
  { name: 'Mirjan Fort', area: 'Mirjan', type: 'Heritage', description: 'A historic fort with laterite walls and green surroundings.' },
  { name: 'Apsarakonda Falls', area: 'Apsarakonda, Honnavar', type: 'Waterfall', description: 'A waterfall and viewpoint close to the Arabian Sea.' },
  { name: 'Vibhooti Falls', area: ' near Yana', type: 'Waterfall', description: 'A forest waterfall reached by a short nature walk.' },
  { name: 'Murudeshwar Temple & Beach', area: 'Murudeshwar', type: 'Temple & Beach', description: 'A coastal landmark with temple architecture and sea views.' },
  { name: 'Eco Beach', area: 'Kumta', type: 'Beach', description: 'A quiet stretch of coast popular for its natural setting.' }
]

export default function PlacesPage({ selectedLocation }: PlacesPageProps) {
  const { lang } = useLanguage()
  const kn = lang === 'kn'
  return (
    <div className="sy-places-page">
      <section className="sy-places-hero">
        <span className="new-eyebrow"><i />{kn ? 'ಉತ್ತರ ಕನ್ನಡವನ್ನು ಅನ್ವೇಷಿಸಿ' : 'EXPLORE UTTARA KANNADA'}</span>
        <h1>{kn ? 'ಭೇಟಿ ನೀಡಲು ಸುಂದರ ಸ್ಥಳಗಳು' : 'Places worth discovering'}</h1>
        <p>{kn ? 'ಬೀಚ್‌ಗಳು, ಜಲಪಾತಗಳು, ಪ್ರಕೃತಿ ತಾಣಗಳು ಮತ್ತು ಸ್ಥಳೀಯ ಪರಂಪರೆಯನ್ನು ಕಂಡುಕೊಳ್ಳಿ.' : 'Discover beaches, waterfalls, nature spots and local heritage around the coast.'}</p>
        <small>{kn ? 'ನಿಮ್ಮ ಆಯ್ಕೆ ಮಾಡಿದ ಸ್ಥಳ' : 'Your selected location'}: <strong>{selectedLocation}</strong></small>
      </section>
      <section className="sy-places-grid" aria-label="Tourist destinations">
        {destinations.map(place => {
          const query = encodeURIComponent(`${place.name}, ${place.area}, Karnataka, India`)
          return <article className="sy-place-card" key={place.name}>
            <div className="sy-place-card-top"><span>{place.type}</span><span aria-hidden="true">📍</span></div>
            <h2>{place.name}</h2>
            <small>{place.area}</small>
            <p>{place.description}</p>
            <a href={`https://www.google.com/maps/search/?api=1&query=${query}`} target="_blank" rel="noreferrer">View on map <span aria-hidden="true">↗</span></a>
          </article>
        })}
      </section>
    </div>
  )
}
