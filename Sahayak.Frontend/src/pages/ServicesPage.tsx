import { useCallback, useEffect, useMemo, useState } from 'react'
import { useLanguage } from '../contexts/LanguageContext'
import VisualIcon, { type VisualIconName } from '../components/VisualIcon'
import EmptyState from '../components/EmptyState'
import { categoriesAPI, type ServiceCategory } from '../services/api'

interface ServicesPageProps { onNavigate: (page: string) => void; selectedLocation: string }

function categoryIcon(icon: string): VisualIconName {
  const value = icon.toLowerCase()
  if (value.includes('bolt') || value.includes('elect')) return 'bolt'
  if (value.includes('drop') || value.includes('plumb')) return 'droplet'
  if (value.includes('snow') || value.includes('ac')) return 'snow'
  if (value.includes('clean') || value.includes('broom')) return 'clean'
  if (value.includes('car') || value.includes('vehicle')) return 'car'
  if (value.includes('leaf') || value.includes('garden')) return 'leaf'
  if (value.includes('book') || value.includes('learn')) return 'book'
  if (value.includes('box') || value.includes('mov') || value.includes('truck')) return 'box'
  if (value.includes('camera') || value.includes('photo')) return 'tools'
  if (value.includes('home') || value.includes('property') || value.includes('house')) return 'home'
  if (value.includes('heart') || value.includes('care')) return 'spark'
  if (value.includes('party') || value.includes('event')) return 'spark'
  return 'tools'
}

export default function ServicesPage({ onNavigate, selectedLocation }: ServicesPageProps) {
  const { lang } = useLanguage()
  const kn = lang === 'kn'
  const [search, setSearch] = useState('')
  const [selected, setSelected] = useState<number | null>(null)
  const [categories, setCategories] = useState<ServiceCategory[]>([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')

  const loadCategories = useCallback(async () => {
    setLoading(true)
    setLoadError('')
    try {
      const rows = await categoriesAPI.getAll()
      setCategories(rows.filter(category => category.items?.length))
    } catch (error) {
      setLoadError(error instanceof Error ? error.message : 'Unable to load services.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { void loadCategories() }, [loadCategories])

  const visible = useMemo(() => categories.filter(category =>
    (category.name + ' ' + (category.items || []).join(' ')).toLowerCase().includes(search.toLowerCase())
  ), [categories, search])

  return (
    <div className="new-inner-page">
      <section className="new-page-hero services-page-hero">
        <div className="page-hero-content">
          <span className="new-eyebrow"><i />{kn ? 'ದೈನಂದಿನ ಸೇವೆಗಳು' : 'EVERYDAY SERVICES'}</span>
          <h1>{kn ? 'ನಿಮ್ಮ ದಿನನಿತ್ಯದ ಕೆಲಸಗಳಿಗೆ ವಿಶ್ವಾಸಾರ್ಹ ಸಹಾಯ.' : 'Trusted help for your everyday tasks.'}</h1>
          <p>{kn ? 'ನಿಮಗೆ ಬೇಕಾದ ಸೇವೆಯನ್ನು ಹುಡುಕಿ ಮತ್ತು ನಿಮ್ಮ ಅಗತ್ಯವನ್ನು ಪ್ರಾರಂಭಿಸಿ.' : 'Explore local services and find the right help for your home, work and daily routine.'}</p>
          <label className="new-search"><VisualIcon name="search" size={20} /><input value={search} onChange={event => setSearch(event.target.value)} placeholder={kn ? 'ಸೇವೆಯನ್ನು ಹುಡುಕಿ...' : 'Search services or categories...'} /></label>
          <div className="services-trust-line">⌖ {kn ? 'ನಿಮ್ಮ ಸ್ಥಳ:' : 'Your location:'} <strong>{selectedLocation}</strong></div>
          <div className="services-trust-line"><VisualIcon name="shield" size={15} /> {kn ? 'ಸ್ಥಳೀಯ ಸೇವಾ ಪಾಲುದಾರರೊಂದಿಗೆ ಸರಳ ಬುಕಿಂಗ್' : 'Simple booking with local service partners'}</div>
        </div>
        <div className="services-hero-image" aria-hidden="true"><div className="services-image-chip"><VisualIcon name="spark" size={17} /> {kn ? 'ನಿಮ್ಮ ದಿನವನ್ನು ಸುಲಭಗೊಳಿಸಿ' : 'Make your day easier'}</div></div>
      </section>
      <section className="new-inner-section">
        <div className="new-results-heading"><div><span className="new-eyebrow"><i />{kn ? 'ಸೇವಾ ವಿಭಾಗಗಳು' : 'SERVICE CATEGORIES'}</span><h2>{kn ? 'ನಿಮಗೆ ಬೇಕಾದುದನ್ನು ಆಯ್ಕೆಮಾಡಿ' : 'What can we help you with?'}</h2></div><span className="new-result-count">{visible.length} {kn ? 'ವಿಭಾಗಗಳು' : 'categories'}</span></div>
        {loading ? <div className="dashboard-empty" role="status">Loading available services…</div> : loadError ? <EmptyState title="Unable to load services" description={loadError} actionLabel="Try again" onAction={() => void loadCategories()} /> : <div className="new-service-grid">
          {visible.map(category => <button key={category.id} className={`new-service-card ${selected === category.id ? 'selected' : ''}`} onClick={() => setSelected(selected === category.id ? null : category.id)}>
            <span className="new-category-icon"><VisualIcon name={categoryIcon(category.icon)} size={22} /></span><span className="new-service-copy"><b>{category.name}</b><small>{category.items.slice(0, 4).join(' · ')}{category.items.length > 4 ? ' · …' : ''}</small></span><span className="category-chevron">{selected === category.id ? '−' : '+'}</span>
            {selected === category.id && <span className="new-service-detail">{category.items.map(item => <span key={item} role="button" tabIndex={0} className="new-detail-task" onClick={event => { event.stopPropagation(); localStorage.setItem('sahayak-selected-service', JSON.stringify({ category: category.name, selectedServices: [item] })); onNavigate('request') }} onKeyDown={event => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); event.stopPropagation(); localStorage.setItem('sahayak-selected-service', JSON.stringify({ category: category.name, selectedServices: [item] })); onNavigate('request') } }}>✓ {item} <b>→</b></span>)}<span className="new-detail-action" onClick={event => { event.stopPropagation(); localStorage.setItem('sahayak-selected-service', JSON.stringify({ category: category.name, selectedServices: [] })); onNavigate('request') }}>{kn ? 'ಸೇವೆ ಬುಕ್ ಮಾಡಿ' : 'Book this service'} →</span></span>}
          </button>)}
        </div>}
        {!loading && !loadError && visible.length === 0 && <EmptyState title={kn ? 'ಯಾವುದೇ ಸೇವೆ ಕಂಡುಬಂದಿಲ್ಲ' : 'No matching services'} description={kn ? 'ಬೇರೆ ಪದ ಬಳಸಿ ಹುಡುಕಿ.' : 'Try another keyword or browse all categories.'} actionLabel={kn ? 'ಹುಡುಕಾಟ ತೆರವುಗೊಳಿಸಿ' : 'Clear search'} onAction={() => setSearch('')} />}
      </section>
      <section className="new-bottom-cta"><div><span className="new-eyebrow"><i />{kn ? 'ನಿಮ್ಮ ಸೇವೆಯನ್ನು ಪ್ರಾರಂಭಿಸಿ' : 'GET THE HELP YOU NEED'}</span><h2>{kn ? 'ಸಹಾಯ ಬೇಕೇ? ಸಹಾಯಕದೊಂದಿಗೆ ಪ್ರಾರಂಭಿಸಿ.' : 'Need a hand? Start with Sahayak.'}</h2><p>{kn ? 'ನಿಮ್ಮ ಅಗತ್ಯವನ್ನು ತಿಳಿಸಿ. ನಮ್ಮ ತಂಡವು ನಿಮ್ಮನ್ನು ಸಂಪರ್ಕಿಸುತ್ತದೆ.' : 'Tell us what you need and our team will coordinate your request.'}</p></div><button className="new-btn new-btn-primary" onClick={() => onNavigate('onboarding')}>{kn ? 'ಸೇವೆ ಬುಕ್ ಮಾಡಿ' : 'Book a service'} <VisualIcon name="arrow" size={17} /></button></section>
    </div>
  )
}
