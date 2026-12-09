import { useLanguage } from '../contexts/LanguageContext'
import VisualIcon, { type VisualIconName } from '../components/VisualIcon'

interface HomePageProps {
  onNavigate: (page: string) => void
  selectedLocation: string
}

const serviceCategories: { icon: VisualIconName; title: string; kannada: string; subtitle: string }[] = [
  { icon: 'bolt', title: 'Electrical', kannada: 'ಎಲೆಕ್ಟ್ರಿಕಲ್', subtitle: 'Repairs, wiring & installations' },
  { icon: 'droplet', title: 'Plumbing', kannada: 'ಪ್ಲಂಬಿಂಗ್', subtitle: 'Leaks, fittings & maintenance' },
  { icon: 'snow', title: 'AC & Appliance Repair', kannada: 'ಎಸಿ ಮತ್ತು ಉಪಕರಣ ರಿಪೇರಿ', subtitle: 'Service for everyday appliances' },
  { icon: 'clean', title: 'Home Cleaning', kannada: 'ಮನೆ ಸ್ವಚ್ಛತೆ', subtitle: 'A cleaner, more comfortable home' },
  { icon: 'tools', title: 'Carpentry', kannada: 'ಮರಗೆಲಸ', subtitle: 'Furniture, doors & woodwork' },
  { icon: 'paint', title: 'Painting & Home Maintenance', kannada: 'ಪೇಂಟಿಂಗ್ ಮತ್ತು ನಿರ್ವಹಣೆ', subtitle: 'Refresh and maintain your space' },
  { icon: 'car', title: 'Vehicle Care', kannada: 'ವಾಹನ ಆರೈಕೆ', subtitle: 'Care and maintenance for vehicles' },
  { icon: 'leaf', title: 'Gardening', kannada: 'ತೋಟಗಾರಿಕೆ', subtitle: 'Garden care and upkeep' },
  { icon: 'book', title: 'Education & Personal Assistance', kannada: 'ಶಿಕ್ಷಣ ಮತ್ತು ವೈಯಕ್ತಿಕ ಸಹಾಯ', subtitle: 'Learning and everyday support' },
  { icon: 'box', title: 'Moving & Shifting', kannada: 'ಮನೆ ಬದಲಾವಣೆ', subtitle: 'Help with moving and relocation' }
]

export default function HomePage({ onNavigate, selectedLocation }: HomePageProps) {
  const { lang } = useLanguage()
  const kn = lang === 'kn'

  return (
    <div className="new-home">
      <section className="new-hero">
        <div className="new-hero-copy">
          <span className="new-eyebrow"><i />{kn ? 'ನಿಮ್ಮ ಜೀವನಕ್ಕೆ ಸರಳ ಸಹಾಯ' : 'ONE PLATFORM. EVERYDAY LIFE, MADE EASIER.'}</span>
          <h1>{kn ? 'ನಿಮ್ಮ ದೈನಂದಿನ ಅಗತ್ಯಗಳಿಗೆ ಒಂದೇ ಸಹಾಯಕ.' : 'Your everyday needs. One Sahayak.'}</h1>
          <p>{kn ? 'ಮನೆ ಸೇವೆಗಳನ್ನು ಬುಕ್ ಮಾಡಿ, ಆಸ್ತಿಗಳನ್ನು ಹುಡುಕಿ ಅಥವಾ ಮಾರಾಟ ಮಾಡಿ — ಒಂದೇ ಖಾತೆಯಿಂದ.' : 'Book trusted everyday services and discover property opportunities — all from one account.'}</p>
          <span className="home-location-context">⌖ {kn ? 'ನಿಮ್ಮ ಆಯ್ಕೆ ಮಾಡಿದ ಸ್ಥಳ:' : 'Your selected location:'} <strong>{selectedLocation}</strong></span>
          <div className="new-hero-actions">
            <button className="new-btn new-btn-primary" onClick={() => onNavigate('onboarding')}>{kn ? 'ಪ್ರಾರಂಭಿಸಿ' : 'Get started'} <VisualIcon name="arrow" size={17} /></button>
            <button className="new-btn new-btn-secondary" onClick={() => onNavigate('services')}>{kn ? 'ಸೇವೆಗಳನ್ನು ನೋಡಿ' : 'Explore services'}</button>
          </div>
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

      <section className="new-section new-category-section">
        <div className="new-section-heading compact-heading">
          <span className="new-eyebrow"><i />{kn ? 'ದೈನಂದಿನ ಸೇವೆಗಳು' : 'EVERYDAY SERVICES'}</span>
          <h2>{kn ? 'ನಿಮ್ಮ ಕೆಲಸಕ್ಕೆ ಸರಿಯಾದ ಸಹಾಯ' : 'Help for the jobs on your list.'}</h2>
        </div>
        <div className="new-category-grid">
          {serviceCategories.map(category => (
            <button className="new-category-card" key={category.title} onClick={() => onNavigate('services')}>
              <span className="new-category-icon"><VisualIcon name={category.icon} size={21} /></span>
              <span><b>{kn ? category.kannada : category.title}</b><small>{category.subtitle}</small></span>
              <span className="category-chevron"><VisualIcon name="arrow" size={17} /></span>
            </button>
          ))}
        </div>
        <button className="new-text-link" onClick={() => onNavigate('services')}>{kn ? 'ಎಲ್ಲಾ ಸೇವೆಗಳನ್ನು ನೋಡಿ' : 'View all services'} <span>→</span></button>
      </section>

      <section className="new-bottom-cta">
        <div><span className="new-eyebrow"><i />{kn ? 'ಒಂದೇ ಖಾತೆ. ಹಲವು ಸಾಧ್ಯತೆಗಳು.' : 'ONE ACCOUNT, MULTIPLE ROLES'}</span><h2>{kn ? 'ಸಹಾಯಕದೊಂದಿಗೆ ಪ್ರಾರಂಭಿಸಲು ಸಿದ್ಧರಿದ್ದೀರಾ?' : 'Ready to make Sahayak yours?'}</h2><p>{kn ? 'ಗ್ರಾಹಕ, ಸೇವಾ ಪಾಲುದಾರ, ಖರೀದಿದಾರ, ಮಾಲೀಕ ಅಥವಾ ಏಜೆಂಟ್ — ನಿಮ್ಮ ಪಾತ್ರಗಳನ್ನು ಆಯ್ಕೆಮಾಡಿ.' : 'Choose your modules and roles. You can be a customer, service partner, buyer, owner or agent.'}</p></div>
        <button className="new-btn new-btn-primary" onClick={() => onNavigate('onboarding')}>{kn ? 'ಖಾತೆ ರಚಿಸಿ' : 'Create your account'} <VisualIcon name="arrow" size={17} /></button>
      </section>
    </div>
  )
}
