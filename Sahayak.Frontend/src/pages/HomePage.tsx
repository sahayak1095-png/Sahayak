import { useEffect, useState, type FormEvent } from 'react'
import { useLanguage } from '../contexts/LanguageContext'
import { landBuyerRequirementsAPI } from '../services/api'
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
  useEffect(() => {
    const root = document.querySelector('.new-home')
    if (!root || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    root.classList.add('motion-ready')
    const targets = root.querySelectorAll<HTMLElement>(':scope > .land-buyer-cta, :scope > .new-section, :scope > .new-bottom-cta')
    if (!('IntersectionObserver' in window)) {
      targets.forEach(target => target.classList.add('motion-visible'))
      return
    }
    const observer = new IntersectionObserver(entries => {
      entries.forEach(entry => {
        if (entry.isIntersecting) {
          entry.target.classList.add('motion-visible')
          observer.unobserve(entry.target)
        }
      })
    }, { threshold: 0.12, rootMargin: '0px 0px -36px 0px' })
    targets.forEach(target => observer.observe(target))
    return () => observer.disconnect()
  }, [])

  const [showLandBuyerForm, setShowLandBuyerForm] = useState(false)
  const [submittingLandRequirement, setSubmittingLandRequirement] = useState(false)
  const [landRequirementMessage, setLandRequirementMessage] = useState('')
  const [landRequirementError, setLandRequirementError] = useState('')

  const submitLandRequirement = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const form = event.currentTarget
    const data = new FormData(form)
    if (String(data.get('website') || '').trim()) return
    setSubmittingLandRequirement(true)
    setLandRequirementError('')
    try {
      const result = await landBuyerRequirementsAPI.create({
        name: String(data.get('name') || '').trim(),
        phone: String(data.get('phone') || '').trim(),
        whatsapp: String(data.get('whatsapp') || '').trim(),
        preferredLocation: String(data.get('preferredLocation') || '').trim(),
        landType: String(data.get('landType') || ''),
        landArea: String(data.get('landArea') || '').trim(),
        landAreaUnit: String(data.get('landAreaUnit') || 'Acre'),
        budget: String(data.get('budget') || '').trim(),
        purpose: String(data.get('purpose') || ''),
        notes: String(data.get('notes') || '').trim(),
        website: String(data.get('website') || '')
      })
      setLandRequirementMessage(`Requirement submitted successfully. Reference: ${result.referenceId}`)
      form.reset()
    } catch (error) {
      setLandRequirementError(error instanceof Error ? error.message : 'Unable to submit your requirement. Please try again.')
    } finally { setSubmittingLandRequirement(false) }
  }

  return (
    <div className="new-home">
      <section className="new-hero">
        <div className="new-hero-copy">
          <span className="new-eyebrow"><i />{kn ? 'ನಿಮ್ಮ ಜೀವನಕ್ಕೆ ಸರಳ ಸಹಾಯ' : 'ONE PLATFORM. EVERYDAY LIFE, MADE EASIER.'}</span>
          <h1>{kn ? 'ನಿಮ್ಮ ದೈನಂದಿನ ಅಗತ್ಯಗಳಿಗೆ ಒಂದೇ ಸಹಾಯಕ.' : 'Your everyday needs. One Sahayak.'}</h1>
          <p>{kn ? 'ಮನೆ ಸೇವೆಗಳನ್ನು ಬುಕ್ ಮಾಡಿ, ಆಸ್ತಿಗಳನ್ನು ಹುಡುಕಿ ಅಥವಾ ಮಾರಾಟ ಮಾಡಿ — ಒಂದೇ ಖಾತೆಯಿಂದ.' : 'Book trusted everyday services and discover property opportunities — all from one account.'}</p>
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
          <span className="home-location-context">⌖ {kn ? 'ನಿಮ್ಮ ಆಯ್ಕೆ ಮಾಡಿದ ಸ್ಥಳ:' : 'Your selected location:'} <strong>{selectedLocation}</strong></span>
          <div className="new-hero-actions">
            <button className="new-btn new-btn-primary" onClick={() => onNavigate('onboarding')}>{kn ? 'ಪ್ರಾರಂಭಿಸಿ' : 'Get started'} <VisualIcon name="arrow" size={17} /></button>
            <button className="new-btn new-btn-secondary" onClick={() => onNavigate('services')}>{kn ? 'ಸೇವೆಗಳನ್ನು ನೋಡಿ' : 'Explore services'}</button>
          </div>
          <div className="new-coverage"><VisualIcon name="pin" size={17} /> Bengaluru <b>·</b> Uttara Kannada <b>·</b> English & Kannada</div>
          <div className="hero-trust"><span><VisualIcon name="shield" size={15} /> {kn ? 'ವಿಶ್ವಾಸಾರ್ಹ ಸಹಾಯ' : 'Trusted local help'}</span><span><VisualIcon name="spark" size={15} /> {kn ? 'ಸರಳ ಮತ್ತು ವೇಗ' : 'Simple & convenient'}</span></div>
        </div>

      </section>

      <section className="land-buyer-cta" aria-labelledby="land-buyer-title">
        <div className="land-buyer-cta-art"><VisualIcon name="home" size={42} /><span>LAND • INVEST • GROW</span></div>
        <div className="land-buyer-cta-copy"><span className="new-eyebrow"><i />{kn ? 'ನಿಮ್ಮ ಮುಂದಿನ ಜಮೀನನ್ನು ಹುಡುಕುತ್ತಿದ್ದೀರಾ?' : 'YOUR LAND SEARCH STARTS HERE'}</span><h2 id="land-buyer-title">{kn ? 'ಜಮೀನು ಖರೀದಿಸಲು ಬಯಸುತ್ತೀರಾ?' : 'Looking to Buy Land?'}</h2><p>{kn ? 'ನಿಮ್ಮ ಅಗತ್ಯಗಳನ್ನು ತಿಳಿಸಿ. ಸೂಕ್ತ ಜಮೀನಿನ ಆಯ್ಕೆಗಳನ್ನು ಹುಡುಕಲು ನಮ್ಮ ತಂಡ ಸಂಪರ್ಕಿಸುತ್ತದೆ.' : 'Tell us what you need. Our team will help you find land that matches your requirements.'}</p><button className="new-btn new-btn-primary" onClick={() => { setShowLandBuyerForm(true); setLandRequirementMessage(''); setLandRequirementError('') }}>{kn ? 'ನಿಮ್ಮ ಅಗತ್ಯವನ್ನು ಸಲ್ಲಿಸಿ' : 'Submit Your Requirement'} <VisualIcon name="arrow" size={17} /></button></div>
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

      {showLandBuyerForm && <div className="land-buyer-modal-backdrop" role="presentation" onMouseDown={event => { if (event.target === event.currentTarget) setShowLandBuyerForm(false) }}><section className="land-buyer-modal" role="dialog" aria-modal="true" aria-labelledby="land-buyer-form-title"><div className="land-buyer-modal-head"><div><span className="new-eyebrow"><i />LAND BUYER ENQUIRY</span><h2 id="land-buyer-form-title">{kn ? 'ನಿಮ್ಮ ಜಮೀನಿನ ಅಗತ್ಯ' : 'Tell us what land you need'}</h2><p>{kn ? 'ಲಾಗಿನ್ ಅಥವಾ OTP ಅಗತ್ಯವಿಲ್ಲ.' : 'No login or OTP required. Our team will contact you.'}</p></div><button type="button" className="land-buyer-close" aria-label="Close form" onClick={() => setShowLandBuyerForm(false)}>×</button></div>
        {landRequirementMessage ? <div className="land-buyer-success" role="status"><b>✓ {kn ? 'ಧನ್ಯವಾದಗಳು!' : 'Thank you!'}</b><p>{landRequirementMessage}</p><button className="new-btn new-btn-primary" onClick={() => { setShowLandBuyerForm(false); setLandRequirementMessage('') }}>Done</button></div> : <form className="land-buyer-form" onSubmit={submitLandRequirement}>
          <label>Your name<input name="name" required maxLength={120} autoComplete="name" placeholder="Enter your full name" /></label>
          <div className="land-buyer-form-grid"><label>Mobile number<input name="phone" required inputMode="tel" autoComplete="tel" pattern="[+]?[0-9 ()-]{10,18}" maxLength={18} placeholder="10-digit mobile number" /></label><label>WhatsApp number <small>(optional)</small><input name="whatsapp" inputMode="tel" maxLength={18} placeholder="If different" /></label></div>
          <label>Preferred location<input name="preferredLocation" required maxLength={180} placeholder="Village, taluk, district or nearby landmark" /></label>
          <div className="land-buyer-form-grid"><label>Land type<select name="landType" required defaultValue=""><option value="" disabled>Select land type</option><option>Agricultural</option><option>Residential plot</option><option>NA converted</option><option>Commercial</option><option>Any suitable land</option></select></label><label>Required area<input name="landArea" maxLength={60} placeholder="e.g. 2" /><select name="landAreaUnit" defaultValue="Acre"><option>Acre</option><option>Gunta</option><option>Sq. ft.</option><option>Sq. m.</option></select></label></div>
          <div className="land-buyer-form-grid"><label>Budget range<input name="budget" maxLength={100} placeholder="e.g. ₹20–30 lakh" /></label><label>Purpose<select name="purpose" defaultValue="Investment"><option>Investment</option><option>Farming</option><option>House construction</option><option>Commercial use</option><option>Other</option></select></label></div>
          <label>Additional requirements<textarea name="notes" rows={3} maxLength={1500} placeholder="Road access, water, conversion potential, preferred surroundings…" /></label>
          <label className="land-buyer-honeypot" aria-hidden="true">Leave this field empty<input name="website" tabIndex={-1} autoComplete="off" /></label>
          {landRequirementError && <p className="land-buyer-error" role="alert">{landRequirementError}</p>}
          <button className="new-btn new-btn-primary land-buyer-submit" type="submit" disabled={submittingLandRequirement}>{submittingLandRequirement ? 'Submitting…' : 'Submit requirement'} <VisualIcon name="arrow" size={17} /></button>
          <p className="land-buyer-privacy">Your contact details are shared only with the Saha-yak team to respond to this enquiry.</p>
        </form>}</section></div>}

      <section className="new-bottom-cta">
        <div><span className="new-eyebrow"><i />{kn ? 'ಒಂದೇ ಖಾತೆ. ಹಲವು ಸಾಧ್ಯತೆಗಳು.' : 'ONE ACCOUNT, MULTIPLE ROLES'}</span><h2>{kn ? 'ಸಹಾಯಕದೊಂದಿಗೆ ಪ್ರಾರಂಭಿಸಲು ಸಿದ್ಧರಿದ್ದೀರಾ?' : 'Ready to make Sahayak yours?'}</h2><p>{kn ? 'ಗ್ರಾಹಕ, ಸೇವಾ ಪಾಲುದಾರ, ಖರೀದಿದಾರ, ಮಾಲೀಕ ಅಥವಾ ಏಜೆಂಟ್ — ನಿಮ್ಮ ಪಾತ್ರಗಳನ್ನು ಆಯ್ಕೆಮಾಡಿ.' : 'Choose your modules and roles. You can be a customer, service partner, buyer, owner or agent.'}</p></div>
        <button className="new-btn new-btn-primary" onClick={() => onNavigate('onboarding')}>{kn ? 'ಖಾತೆ ರಚಿಸಿ' : 'Create your account'} <VisualIcon name="arrow" size={17} /></button>
      </section>
    </div>
  )
}
