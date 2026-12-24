import { useMemo, useState } from 'react'
import { useLanguage } from '../contexts/LanguageContext'
import VisualIcon, { type VisualIconName } from '../components/VisualIcon'
import EmptyState from '../components/EmptyState'

interface ServicesPageProps { onNavigate: (page: string) => void; selectedLocation: string }

const categories: { icon: VisualIconName; name: string; kannada: string; items: string[] }[] = [
  { icon: 'bolt', name: 'Electrical', kannada: 'ಎಲೆಕ್ಟ್ರಿಕಲ್', items: ['Electrical repairs', 'Wiring & installation', 'Lighting & fans'] },
  { icon: 'droplet', name: 'Plumbing', kannada: 'ಪ್ಲಂಬಿಂಗ್', items: ['Leak repairs', 'Tap & fitting installation', 'Bathroom plumbing'] },
  { icon: 'snow', name: 'AC & Appliance Repair', kannada: 'ಎಸಿ ಮತ್ತು ಉಪಕರಣ ರಿಪೇರಿ', items: ['AC service', 'Refrigerator repair', 'Washing machine repair'] },
  { icon: 'clean', name: 'Home Cleaning', kannada: 'ಮನೆ ಸ್ವಚ್ಛತೆ', items: ['Deep cleaning', 'Kitchen cleaning', 'Bathroom cleaning'] },
  { icon: 'tools', name: 'Carpentry', kannada: 'ಮರಗೆಲಸ', items: ['Furniture repair', 'Door & lock work', 'Custom woodwork'] },
  { icon: 'paint', name: 'Painting & Home Maintenance', kannada: 'ಪೇಂಟಿಂಗ್ ಮತ್ತು ನಿರ್ವಹಣೆ', items: ['Interior painting', 'Exterior painting', 'General maintenance'] },
  { icon: 'car', name: 'Vehicle Care', kannada: 'ವಾಹನ ಆರೈಕೆ', items: ['Car wash', 'Two-wheeler care', 'Basic vehicle maintenance'] },
  { icon: 'leaf', name: 'Gardening', kannada: 'ತೋಟಗಾರಿಕೆ', items: ['Garden maintenance', 'Plant care', 'Lawn care'] },
  { icon: 'book', name: 'Education & Personal Assistance', kannada: 'ಶಿಕ್ಷಣ ಮತ್ತು ವೈಯಕ್ತಿಕ ಸಹಾಯ', items: ['Home tutoring', 'Personal assistance', 'Everyday errands'] },
  { icon: 'box', name: 'Moving & Shifting', kannada: 'ಮನೆ ಬದಲಾವಣೆ', items: ['House shifting', 'Packing assistance', 'Loading & unloading'] }
]

export default function ServicesPage({ onNavigate, selectedLocation }: ServicesPageProps) {
  const { lang } = useLanguage()
  const kn = lang === 'kn'
  const [search, setSearch] = useState('')
  const [selected, setSelected] = useState<string | null>(null)
  const visible = useMemo(() => categories.filter(category => (category.name + ' ' + category.items.join(' ') + ' ' + category.kannada).toLowerCase().includes(search.toLowerCase())), [search])

  return (
    <div className="new-inner-page">
      <section className="new-page-hero services-page-hero">
        <div className="page-hero-content">
          <span className="new-eyebrow"><i />{kn ? 'ದೈನಂದಿನ ಸೇವೆಗಳು' : 'EVERYDAY SERVICES'}</span>
          <h1>{kn ? 'ನಿಮ್ಮ ದಿನನಿತ್ಯದ ಕೆಲಸಗಳಿಗೆ ವಿಶ್ವಾಸಾರ್ಹ ಸಹಾಯ.' : 'Trusted help for your everyday tasks.'}</h1>
          <p>{kn ? 'ನಿಮಗೆ ಬೇಕಾದ ಸೇವೆಯನ್ನು ಹುಡುಕಿ ಮತ್ತು ನಿಮ್ಮ ಅಗತ್ಯವನ್ನು ಪ್ರಾರಂಭಿಸಿ.' : 'Explore service categories and find the right kind of help for your home and routine.'}</p>
          <label className="new-search"><VisualIcon name="search" size={20} /><input value={search} onChange={event => setSearch(event.target.value)} placeholder={kn ? 'ಸೇವೆಯನ್ನು ಹುಡುಕಿ...' : 'Search services or categories...'} /></label>
          <div className="services-trust-line">⌖ {kn ? 'ನಿಮ್ಮ ಸ್ಥಳ:' : 'Your location:'} <strong>{selectedLocation}</strong></div>
          <div className="services-trust-line"><VisualIcon name="shield" size={15} /> {kn ? 'ಸ್ಥಳೀಯ ಸೇವಾ ಪಾಲುದಾರರೊಂದಿಗೆ ಸರಳ ಬುಕಿಂಗ್' : 'Simple booking with local service partners'}</div>
        </div>
        <div className="services-hero-image" aria-hidden="true"><div className="services-image-chip"><VisualIcon name="spark" size={17} /> {kn ? 'ನಿಮ್ಮ ದಿನವನ್ನು ಸುಲಭಗೊಳಿಸಿ' : 'Make your day easier'}</div></div>
      </section>
      <section className="new-inner-section">
        <div className="new-results-heading"><div><span className="new-eyebrow"><i />{kn ? 'ಸೇವಾ ವಿಭಾಗಗಳು' : 'SERVICE CATEGORIES'}</span><h2>{kn ? 'ನಿಮಗೆ ಬೇಕಾದುದನ್ನು ಆಯ್ಕೆಮಾಡಿ' : 'What can we help you with?'}</h2></div><span className="new-result-count">{visible.length} {kn ? 'ವಿಭಾಗಗಳು' : 'categories'}</span></div>
        <div className="new-service-grid">
          {visible.map(category => <button key={category.name} className={`new-service-card ${selected === category.name ? 'selected' : ''}`} onClick={() => setSelected(selected === category.name ? null : category.name)}>
            <span className="new-category-icon"><VisualIcon name={category.icon} size={22} /></span><span className="new-service-copy"><b>{kn ? category.kannada : category.name}</b><small>{category.items.join(' · ')}</small></span><span className="category-chevron">{selected === category.name ? '−' : '+'}</span>
            {selected === category.name && <span className="new-service-detail">{category.items.map(item => <button type="button" key={item} className="new-detail-task" onClick={event => { event.stopPropagation(); localStorage.setItem('sahayak-selected-service', JSON.stringify({ category: category.name, selectedServices: [item] })); onNavigate('request') }}>✓ {item} <b>→</b></button>)}<span className="new-detail-action" onClick={event => { event.stopPropagation(); localStorage.setItem('sahayak-selected-service', JSON.stringify({ category: category.name, selectedServices: [] })); onNavigate('request') }}>{kn ? 'ಸೇವೆ ಬುಕ್ ಮಾಡಿ' : 'Book this service'} →</span></span>}
          </button>)}
        </div>
        {visible.length === 0 && <EmptyState title={kn ? 'ಯಾವುದೇ ಸೇವೆ ಕಂಡುಬಂದಿಲ್ಲ' : 'No matching services'} description={kn ? 'ಬೇರೆ ಪದ ಬಳಸಿ ಹುಡುಕಿ.' : 'Try another keyword or browse all categories.'} actionLabel={kn ? 'ಹುಡುಕಾಟ ತೆರವುಗೊಳಿಸಿ' : 'Clear search'} onAction={() => setSearch('')} />}
      </section>
      <section className="new-bottom-cta"><div><span className="new-eyebrow"><i />{kn ? 'ನಿಮ್ಮ ಸೇವೆಯನ್ನು ಪ್ರಾರಂಭಿಸಿ' : 'GET THE HELP YOU NEED'}</span><h2>{kn ? 'ಸಹಾಯ ಬೇಕೇ? ಸಹಾಯಕದೊಂದಿಗೆ ಪ್ರಾರಂಭಿಸಿ.' : 'Need a hand? Start with Sahayak.'}</h2><p>{kn ? 'ನಿಮ್ಮ ಅಗತ್ಯವನ್ನು ತಿಳಿಸಿ. ನಮ್ಮ ತಂಡವು ನಿಮ್ಮನ್ನು ಸಂಪರ್ಕಿಸುತ್ತದೆ.' : 'Tell us what you need and our team will coordinate your request.'}</p></div><button className="new-btn new-btn-primary" onClick={() => onNavigate('onboarding')}>{kn ? 'ಸೇವೆ ಬುಕ್ ಮಾಡಿ' : 'Book a service'} <VisualIcon name="arrow" size={17} /></button></section>
    </div>
  )
}
