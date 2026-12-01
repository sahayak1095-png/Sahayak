import { useMemo, useState } from 'react'
import { useLanguage } from '../contexts/LanguageContext'

interface ServicesPageProps { onNavigate: (page: string) => void }

const categories = [
  { icon: '⚡', name: 'Electrical', items: ['Electrical repairs', 'Wiring & installation', 'Lighting & fans'] },
  { icon: '🚰', name: 'Plumbing', items: ['Leak repairs', 'Tap & fitting installation', 'Bathroom plumbing'] },
  { icon: '❄️', name: 'AC & Appliance Repair', items: ['AC service', 'Refrigerator repair', 'Washing machine repair'] },
  { icon: '🧹', name: 'Home Cleaning', items: ['Deep cleaning', 'Kitchen cleaning', 'Bathroom cleaning'] },
  { icon: '🪚', name: 'Carpentry', items: ['Furniture repair', 'Door & lock work', 'Custom woodwork'] },
  { icon: '🎨', name: 'Painting & Home Maintenance', items: ['Interior painting', 'Exterior painting', 'General maintenance'] },
  { icon: '🚗', name: 'Vehicle Care', items: ['Car wash', 'Two-wheeler care', 'Basic vehicle maintenance'] },
  { icon: '🌱', name: 'Gardening', items: ['Garden maintenance', 'Plant care', 'Lawn care'] },
  { icon: '📚', name: 'Education & Personal Assistance', items: ['Home tutoring', 'Personal assistance', 'Everyday errands'] },
  { icon: '📦', name: 'Moving & Shifting', items: ['House shifting', 'Packing assistance', 'Loading & unloading'] }
]

export default function ServicesPage({ onNavigate }: ServicesPageProps) {
  const { lang } = useLanguage()
  const kn = lang === 'kn'
  const [search, setSearch] = useState('')
  const [selected, setSelected] = useState<string | null>(null)
  const visible = useMemo(() => categories.filter(category => (category.name + ' ' + category.items.join(' ')).toLowerCase().includes(search.toLowerCase())), [search])

  return (
    <div className="new-inner-page">
      <section className="new-page-hero">
        <span className="new-eyebrow"><i />{kn ? 'ದೈನಂದಿನ ಸೇವೆಗಳು' : 'EVERYDAY SERVICES'}</span>
        <h1>{kn ? 'ನಿಮ್ಮ ದಿನನಿತ್ಯದ ಕೆಲಸಗಳಿಗೆ ವಿಶ್ವಾಸಾರ್ಹ ಸಹಾಯ.' : 'Trusted help for your everyday tasks.'}</h1>
        <p>{kn ? 'ನಿಮಗೆ ಬೇಕಾದ ಸೇವೆಯನ್ನು ಹುಡುಕಿ ಮತ್ತು ನಿಮ್ಮ ಅಗತ್ಯವನ್ನು ಪ್ರಾರಂಭಿಸಿ.' : 'Explore service categories and find the right kind of help for your home and routine.'}</p>
        <label className="new-search"><span>⌕</span><input value={search} onChange={event => setSearch(event.target.value)} placeholder={kn ? 'ಸೇವೆಯನ್ನು ಹುಡುಕಿ...' : 'Search services or categories...'} /></label>
      </section>
      <section className="new-inner-section">
        <div className="new-results-heading"><div><span className="new-eyebrow"><i />{kn ? 'ಸೇವಾ ವಿಭಾಗಗಳು' : 'SERVICE CATEGORIES'}</span><h2>{kn ? 'ನಿಮಗೆ ಬೇಕಾದುದನ್ನು ಆಯ್ಕೆಮಾಡಿ' : 'What can we help you with?'}</h2></div><span className="new-result-count">{visible.length} {kn ? 'ವಿಭಾಗಗಳು' : 'categories'}</span></div>
        <div className="new-service-grid">
          {visible.map(category => <button key={category.name} className={`new-service-card ${selected === category.name ? 'selected' : ''}`} onClick={() => setSelected(selected === category.name ? null : category.name)}>
            <span className="new-category-icon">{category.icon}</span><span className="new-service-copy"><b>{category.name}</b><small>{category.items.join(' · ')}</small></span><span className="category-chevron">{selected === category.name ? '−' : '+'}</span>
            {selected === category.name && <span className="new-service-detail">{category.items.map(item => <span key={item}>✓ {item}</span>)}<span className="new-detail-action" onClick={event => { event.stopPropagation(); onNavigate('request') }}>{kn ? 'ಸೇವೆ ಬುಕ್ ಮಾಡಿ' : 'Book this service'} →</span></span>}
          </button>)}
        </div>
        {visible.length === 0 && <div className="new-empty-state"><span>⌕</span><h3>{kn ? 'ಯಾವುದೇ ಸೇವೆ ಕಂಡುಬಂದಿಲ್ಲ' : 'No matching services'}</h3><p>{kn ? 'ಬೇರೆ ಪದ ಬಳಸಿ ಹುಡುಕಿ.' : 'Try another keyword or browse all categories.'}</p></div>}
      </section>
      <section className="new-bottom-cta"><div><span className="new-eyebrow"><i />{kn ? 'ನಿಮ್ಮ ಸೇವೆಯನ್ನು ಪ್ರಾರಂಭಿಸಿ' : 'GET THE HELP YOU NEED'}</span><h2>{kn ? 'ಸಹಾಯ ಬೇಕೇ? ಸಹಾಯಕದೊಂದಿಗೆ ಪ್ರಾರಂಭಿಸಿ.' : 'Need a hand? Start with Sahayak.'}</h2><p>{kn ? 'ನಿಮ್ಮ ಅಗತ್ಯವನ್ನು ತಿಳಿಸಿ. ನಮ್ಮ ತಂಡವು ನಿಮ್ಮನ್ನು ಸಂಪರ್ಕಿಸುತ್ತದೆ.' : 'Tell us what you need and our team will coordinate your request.'}</p></div><button className="new-btn new-btn-primary" onClick={() => onNavigate('onboarding')}>{kn ? 'ಸೇವೆ ಬುಕ್ ಮಾಡಿ' : 'Book a service'} →</button></section>
    </div>
  )
}
