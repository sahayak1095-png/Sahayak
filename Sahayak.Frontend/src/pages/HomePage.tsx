import { useEffect, useState, type FormEvent } from 'react'
import { createPortal } from 'react-dom'
import { useLanguage } from '../contexts/LanguageContext'
import { landBuyerRequirementsAPI, liveUpdatesAPI, type LiveUpdate } from '../services/api'
import VisualIcon, { type VisualIconName } from '../components/VisualIcon'
import MediaImage from '../components/MediaImage'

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

function LiveUpdateImage({ src }: { src: string }) {
  return <MediaImage className="live-update-image" src={src} alt="" fallbackLabel="SAHA-YAK" />
}

export default function HomePage({ onNavigate, selectedLocation }: HomePageProps) {
  const { lang } = useLanguage()
  const kn = lang === 'kn'
  const guestName = (localStorage.getItem('sahayak-guest-name') || '').trim()
  const [animatedCategoryCount, setAnimatedCategoryCount] = useState(0)
  const [liveUpdates, setLiveUpdates] = useState<LiveUpdate[]>([])
  const [liveUpdatesLoading, setLiveUpdatesLoading] = useState(true)
  useEffect(() => { let active = true; liveUpdatesAPI.getPublished().then(rows => { if (active) setLiveUpdates(rows) }).catch(() => { if (active) setLiveUpdates([]) }).finally(() => { if (active) setLiveUpdatesLoading(false) }); return () => { active = false } }, [])
  useEffect(() => {
    const root = document.querySelector('.new-home')
    if (!root || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    root.classList.add('motion-ready')
    const targets = root.querySelectorAll<HTMLElement>(
      '.new-hero-copy, .new-hero-art, .new-section-heading, .module-card, .new-category-card, .land-buyer-cta, .land-buyer-cta-art, .land-buyer-cta-copy'
    )
    targets.forEach((target, index) => {
      target.classList.add('motion-item')
      target.style.setProperty('--motion-index', String(index % 4))
    })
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

  useEffect(() => {
    const counter = document.querySelector('.service-count-chip strong')
    if (!counter) return
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches || !('IntersectionObserver' in window)) {
      setAnimatedCategoryCount(serviceCategories.length)
      return
    }
    let frame = 0
    let startedAt = 0
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return
      const animate = (now: number) => {
        if (!startedAt) startedAt = now
        const progress = Math.min((now - startedAt) / 800, 1)
        setAnimatedCategoryCount(Math.round(serviceCategories.length * progress))
        if (progress < 1) frame = window.requestAnimationFrame(animate)
      }
      frame = window.requestAnimationFrame(animate)
      observer.disconnect()
    }, { threshold: 0.8 })
    observer.observe(counter)
    return () => {
      observer.disconnect()
      window.cancelAnimationFrame(frame)
    }
  }, [])

  const [showLandBuyerForm, setShowLandBuyerForm] = useState(false)

  // Property enquiries open only when a visitor explicitly selects the homepage CTA.
  const [submittingLandRequirement, setSubmittingLandRequirement] = useState(false)
  const [landRequirementMessage, setLandRequirementMessage] = useState('')
  const [landRequirementError, setLandRequirementError] = useState('')
  const [propertyCategory, setPropertyCategory] = useState('Agricultural land')
  const isHomeEnquiry = ['Independent house', 'Apartment', 'Villa'].includes(propertyCategory)

  // Keep the page behind the enquiry dialog stationary, including on iOS Safari.
  useEffect(() => {
    if (!showLandBuyerForm) return

    const scrollY = window.scrollY
    const body = document.body
    const html = document.documentElement
    const previousBodyStyles = {
      position: body.style.position,
      top: body.style.top,
      left: body.style.left,
      right: body.style.right,
      width: body.style.width,
      overflow: body.style.overflow,
    }
    const previousHtmlStyles = {
      overflow: html.style.overflow,
      overscrollBehavior: html.style.overscrollBehavior,
    }

    body.style.position = 'fixed'
    body.style.top = `-${scrollY}px`
    body.style.left = '0'
    body.style.right = '0'
    body.style.width = '100%'
    body.style.overflow = 'hidden'
    html.style.overflow = 'hidden'
    html.style.overscrollBehavior = 'none'

    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setShowLandBuyerForm(false)
    }
    window.addEventListener('keydown', closeOnEscape)

    return () => {
      window.removeEventListener('keydown', closeOnEscape)
      Object.assign(body.style, previousBodyStyles)
      Object.assign(html.style, previousHtmlStyles)
      window.scrollTo(0, scrollY)
    }
  }, [showLandBuyerForm])

  const submitLandRequirement = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const form = event.currentTarget
    const data = new FormData(form)
    if (String(data.get('website') || '').trim()) return
    setSubmittingLandRequirement(true)
    setLandRequirementError('')
    setLandRequirementMessage('')
    try {
      const result = await landBuyerRequirementsAPI.create({
        name: String(data.get('name') || '').trim(),
        phone: String(data.get('phone') || '').trim(),
        whatsapp: String(data.get('whatsapp') || '').trim(),
        preferredLocation: String(data.get('preferredLocation') || '').trim(),
        landType: String(data.get('propertyType') || propertyCategory),
        landArea: String(data.get('landArea') || '').trim(),
        landAreaUnit: String(data.get('landAreaUnit') || (isHomeEnquiry ? 'Sq. ft.' : 'Acre')),
        budget: String(data.get('budget') || '').trim(),
        purpose: String(data.get('purpose') || ''),
        notes: [String(data.get('notes') || '').trim(), isHomeEnquiry ? `Home details: Bedrooms: ${String(data.get('bedrooms') || 'Not specified')}; Bathrooms: ${String(data.get('bathrooms') || 'Not specified')}; Condition: ${String(data.get('propertyCondition') || 'Any')}; Built-up area: ${String(data.get('landArea') || 'Not specified')} ${String(data.get('landAreaUnit') || 'Sq. ft.')}.` : ''].filter(Boolean).join('\n'),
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
          {guestName && <div className="sahayak-personal-greeting"><span aria-hidden="true">✦</span><span>{kn ? `ನಮಸ್ಕಾರ, ${guestName}!` : `Hi, ${guestName}!`}</span><small>{kn ? 'ಸಹಾಯಕಕ್ಕೆ ಮತ್ತೆ ಸ್ವಾಗತ' : 'Welcome to your Saha-yak'}</small></div>}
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
            <div className="hero-float-card float-stays"><span className="float-icon"><VisualIcon name="building" size={21} /></span><div><b>{kn ? 'ರೆಸಾರ್ಟ್‌ಗಳು ಮತ್ತು ವಾಸ್ತವ್ಯಗಳು' : 'Resorts & Stays'}</b><small>{kn ? 'ರೆಸಾರ್ಟ್ · ಹೋಂಸ್ಟೇ · ವಿಲ್ಲಾ' : 'Resorts · Homestays · Villas'}</small></div></div>
            <div className="hero-float-card float-events"><span className="float-icon"><VisualIcon name="spark" size={21} /></span><div><b>{kn ? 'ಕಾರ್ಯಕ್ರಮಗಳು ಮತ್ತು ಸ್ಥಳಗಳು' : 'Events & Venues'}</b><small>{kn ? 'ಸ್ಥಳಗಳು · ಅಲಂಕಾರ · ಫೋಟೋಗ್ರಫಿ' : 'Venues · Decor · Photography'}</small></div></div>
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
        <div className="land-buyer-cta-copy"><span className="new-eyebrow"><i />{kn ? 'ನಿಮ್ಮ ಮುಂದಿನ ಜಮೀನನ್ನು ಹುಡುಕುತ್ತಿದ್ದೀರಾ?' : 'YOUR LAND SEARCH STARTS HERE'}</span><h2 id="land-buyer-title">{kn ? 'ಜಮೀನು ಅಥವಾ ಮನೆ ಖರೀದಿಸಲು ಬಯಸುತ್ತೀರಾ?' : 'Looking for Land or a Home?'}</h2><p>{kn ? 'ಜಮೀನು, ಮನೆ ಅಥವಾ ಅಪಾರ್ಟ್‌ಮೆಂಟ್ ಅಗತ್ಯ ತಿಳಿಸಿ. ನಮ್ಮ ತಂಡ ಸಂಪರ್ಕಿಸುತ್ತದೆ.' : 'Tell us whether you need land, a house or an apartment. Our team will help you find a match.'}</p><button className="new-btn new-btn-primary" onClick={() => { setShowLandBuyerForm(true); setLandRequirementMessage(''); setLandRequirementError(''); setPropertyCategory('Agricultural land') }}>{kn ? 'ನಿಮ್ಮ ಅಗತ್ಯವನ್ನು ಸಲ್ಲಿಸಿ' : 'Submit Your Requirement'} <VisualIcon name="arrow" size={17} /></button></div>
      </section>
      {(liveUpdatesLoading || liveUpdates.length > 0) && <section className="new-section live-updates-section" aria-labelledby="live-updates-title">
        <div className="new-section-heading">
          <span className="new-eyebrow"><i />{kn ? 'ಸಹಾಯಕದ ಇತ್ತೀಚಿನ ಸುದ್ದಿ' : 'WHAT’S HAPPENING ON SAHA-YAK'}</span>
          <h2 id="live-updates-title">{kn ? 'ಲೈವ್ ಅಪ್‌ಡೇಟ್ಸ್' : 'Live Updates'}</h2>
          <p>{kn ? 'ಹೊಸ ಪ್ರಕಟಣೆಗಳು, ಆಸ್ತಿ ಮಾಹಿತಿ ಮತ್ತು ವಿಶೇಷ ಆಫರ್‌ಗಳು.' : 'The latest announcements, property highlights and platform news.'}</p>
        </div>
        {liveUpdatesLoading ? <div className="sy-skeleton-grid sy-skeleton-grid--dashboard" role="status" aria-label="Loading live updates">{[1,2].map(value => <div className="sy-skeleton-card" key={value}><span className="sy-skeleton-block sy-skeleton-block--image"/><span className="sy-skeleton-block sy-skeleton-block--title"/><span className="sy-skeleton-block sy-skeleton-block--line"/><span className="sy-skeleton-block sy-skeleton-block--short"/></div>)}</div> : <div className="live-updates-grid">
          {liveUpdates.map(item => <article className="live-update-card" key={item.id}>
            {item.imageUrl && <LiveUpdateImage src={item.imageUrl} />}
            <div className="live-update-card-content">
              <div className="live-update-meta"><span>{item.category}</span><time>{new Date(item.publishedAt || item.createdAt).toLocaleDateString(kn ? 'kn-IN' : 'en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}</time></div>
              <h3>{item.title}</h3><p>{item.description}</p>
              {item.linkUrl && <a className="live-update-link" href={item.linkUrl} target="_blank" rel="noopener noreferrer">{kn ? 'ಇನ್ನಷ್ಟು ತಿಳಿಯಿರಿ' : 'Learn more'} <span>→</span></a>}
            </div>
          </article>)}
        </div>}
      </section>}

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
          <button className="module-card module-stays" onClick={() => onNavigate('resorts')}>
            <div className="module-card-top"><span className="module-icon"><VisualIcon name="building" size={27} /></span><span className="module-arrow"><VisualIcon name="arrow" size={21} /></span></div>
            <span className="module-kicker">{kn ? 'ಪ್ರಯಾಣ ಮತ್ತು ವಾಸ್ತವ್ಯ' : 'TRAVEL & ACCOMMODATION'}</span>
            <h3>{kn ? 'ರೆಸಾರ್ಟ್‌ಗಳು ಮತ್ತು ವಾಸ್ತವ್ಯಗಳು' : 'Resorts & Stays'}</h3>
            <p>{kn ? 'ರೆಸಾರ್ಟ್, ಹೋಂಸ್ಟೇ, ಕಾಟೇಜ್ ಮತ್ತು ವಿಲ್ಲಾಗಳನ್ನು ಹುಡುಕಿ.' : 'Explore resorts, homestays, cottages and villas for your next getaway.'}</p>
            <span className="module-link">{kn ? 'ವಾಸ್ತವ್ಯಗಳನ್ನು ಅನ್ವೇಷಿಸಿ' : 'Explore stays'} <b>→</b></span>
          </button>
          <button className="module-card module-events" onClick={() => onNavigate('events')}>
            <div className="module-card-top"><span className="module-icon"><VisualIcon name="spark" size={27} /></span><span className="module-arrow"><VisualIcon name="arrow" size={21} /></span></div>
            <span className="module-kicker">{kn ? 'ಆಚರಣೆಗಳು ಮತ್ತು ಕಾರ್ಯಕ್ರಮಗಳು' : 'CELEBRATIONS & EXPERIENCES'}</span>
            <h3>{kn ? 'ಕಾರ್ಯಕ್ರಮಗಳು ಮತ್ತು ಸ್ಥಳಗಳು' : 'Events & Venues'}</h3>
            <p>{kn ? 'ಮದುವೆ, ಹುಟ್ಟುಹಬ್ಬ, ಅಲಂಕಾರ, ಫೋಟೋಗ್ರಫಿ, ವೀಡಿಯೋಗ್ರಫಿ ಮತ್ತು ಸ್ಥಳಗಳನ್ನು ಹುಡುಕಿ.' : 'Find venues, wedding and birthday decorators, photographers, videographers and event professionals.'}</p>
            <span className="module-link">{kn ? 'ಕಾರ್ಯಕ್ರಮ ಸೇವೆಗಳನ್ನು ಅನ್ವೇಷಿಸಿ' : 'Explore event services'} <b>→</b></span>
          </button>
        </div>
      </section>



      <section className="new-section sy-explore-section" aria-labelledby="sy-explore-title">
        <div className="new-section-heading">
          <span className="new-eyebrow"><i />{kn ? 'ಉತ್ತರ ಕನ್ನಡವನ್ನು ಅನ್ವೇಷಿಸಿ' : 'DISCOVER UTTARA KANNADA'}</span>
          <h2 id="sy-explore-title">{kn ? 'Explore — ನಿಮ್ಮ ಮುಂದಿನ ಅನುಭವವನ್ನು ಆಯ್ಕೆಮಾಡಿ' : 'Explore more. Experience more.'}</h2>
          <p>{kn ? 'ಪ್ರವಾಸಿ ಸ್ಥಳಗಳು, ಜಲ ಚಟುವಟಿಕೆಗಳು, ವಾಸ್ತವ್ಯ ಮತ್ತು ಸ್ಥಳೀಯ ಕಾರ್ಯಕ್ರಮಗಳು ಒಂದೇ ಕಡೆ.' : 'Find places to visit, water adventures, stays and local experiences in one place.'}</p>
        </div>
        <div className="sy-explore-grid">
          <button type="button" className="sy-explore-card sy-explore-places" onClick={() => onNavigate('places')}>
            <span className="sy-explore-art" aria-hidden="true">🏞️</span><span className="sy-explore-copy"><small>DISCOVER</small><strong>{kn ? 'ಭೇಟಿ ನೀಡುವ ಸ್ಥಳಗಳು' : 'Places to Visit'}</strong><span>{kn ? 'ಬೀಚ್‌ಗಳು, ಜಲಪಾತಗಳು, ಕೋಟೆಗಳು ಮತ್ತು ದೇವಾಲಯಗಳು.' : 'Beaches, waterfalls, forts and temples.'}</span></span><b aria-hidden="true">↗</b>
          </button>
          <button type="button" className="sy-explore-card sy-explore-water" onClick={() => onNavigate('activities')}>
            <span className="sy-explore-art" aria-hidden="true">🌊</span><span className="sy-explore-copy"><small>ADVENTURE</small><strong>{kn ? 'ಜಲ ಚಟುವಟಿಕೆಗಳು' : 'Water Activities'}</strong><span>{kn ? 'ಡಾಲ್ಫಿನ್ ವೀಕ್ಷಣೆ, ಬೋಟಿಂಗ್, ಕಯಾಕಿಂಗ್ ಮತ್ತು ಇನ್ನಷ್ಟು.' : 'Dolphin watching, boating, kayaking and more.'}</span></span><b aria-hidden="true">↗</b>
          </button>
          <button type="button" className="sy-explore-card sy-explore-stays" onClick={() => onNavigate('resorts')}>
            <span className="sy-explore-art" aria-hidden="true">🏡</span><span className="sy-explore-copy"><small>RELAX & STAY</small><strong>{kn ? 'ರೆಸಾರ್ಟ್‌ಗಳು ಮತ್ತು ವಾಸ್ತವ್ಯಗಳು' : 'Resorts & Stays'}</strong><span>{kn ? 'ರೆಸಾರ್ಟ್‌ಗಳು, ಹೋಂಸ್ಟೇಗಳು ಮತ್ತು ಕಾಟೇಜ್‌ಗಳು.' : 'Resorts, homestays and cottages.'}</span></span><b aria-hidden="true">↗</b>
          </button>
          <button type="button" className="sy-explore-card sy-explore-events" onClick={() => onNavigate('events')}>
            <span className="sy-explore-art" aria-hidden="true">🎉</span><span className="sy-explore-copy"><small>LOCAL EXPERIENCES</small><strong>{kn ? 'ಕಾರ್ಯಕ್ರಮಗಳು ಮತ್ತು ಅನುಭವಗಳು' : 'Events & Experiences'}</strong><span>{kn ? 'ಸ್ಥಳೀಯ ಕಾರ್ಯಕ್ರಮಗಳು, ಆಚರಣೆಗಳು ಮತ್ತು ವಿಶೇಷ ಅನುಭವಗಳು.' : 'Local events, celebrations and special experiences.'}</span></span><b aria-hidden="true">↗</b>
          </button>
        </div>
      </section>

      <section className="new-section new-category-section">
        <div className="new-section-heading compact-heading">
          <span className="new-eyebrow"><i />{kn ? 'ದೈನಂದಿನ ಸೇವೆಗಳು' : 'EVERYDAY SERVICES'} <span className="service-count-chip"><strong>{animatedCategoryCount}</strong> {kn ? 'ವಿಭಾಗಗಳು' : 'categories'}</span></span>
          <h2>{kn ? 'ನಿಮ್ಮ ಕೆಲಸಕ್ಕೆ ಸರಿಯಾದ ಸಹಾಯ' : 'Help for the jobs on your list.'}</h2>
        </div>
        <div className="new-category-grid">
          {serviceCategories.map(category => (
            <button className="new-category-card" key={category.title} onClick={() => { localStorage.setItem('sahayak-selected-service', JSON.stringify({ category: category.title, selectedServices: [] })); onNavigate('request') }}>
              <span className="new-category-icon"><VisualIcon name={category.icon} size={21} /></span>
              <span><b>{kn ? category.kannada : category.title}</b><small>{category.subtitle}</small></span>
              <span className="category-chevron"><VisualIcon name="arrow" size={17} /></span>
            </button>
          ))}
        </div>
        <button className="new-text-link" onClick={() => onNavigate('services')}>{kn ? 'ಎಲ್ಲಾ ಸೇವೆಗಳನ್ನು ನೋಡಿ' : 'View all services'} <span>→</span></button>
      </section>



      {showLandBuyerForm && createPortal(<div className="land-buyer-modal-backdrop" role="presentation" onMouseDown={event => { if (event.target === event.currentTarget) setShowLandBuyerForm(false) }}><section className="land-buyer-modal" role="dialog" aria-modal="true" aria-labelledby="land-buyer-form-title"><div className="land-buyer-modal-head"><div><span className="new-eyebrow"><i />PROPERTY BUYER ENQUIRY</span><h2 id="land-buyer-form-title">{kn ? 'ನಿಮ್ಮ ಆಸ್ತಿ ಅಗತ್ಯ ತಿಳಿಸಿ' : 'Tell us what property you need'}</h2><p>{kn ? 'ಜಮೀನು ಮತ್ತು ಮನೆ ಖರೀದಿ ವಿಚಾರಣೆ. ಲಾಗಿನ್ ಅಥವಾ OTP ಬೇಡ.' : 'Land, house and apartment enquiries. No login or OTP required.'}</p></div><button type="button" className="land-buyer-close" aria-label="Close form" onClick={() => setShowLandBuyerForm(false)}>×</button></div>
        {landRequirementMessage ? <div className="land-buyer-success" role="status"><b>✓ {kn ? 'ಧನ್ಯವಾದಗಳು!' : 'Thank you!'}</b><p>{landRequirementMessage}</p><button className="new-btn new-btn-primary" onClick={() => { setShowLandBuyerForm(false); setLandRequirementMessage('') }}>Done</button></div> : <form className="land-buyer-form" onSubmit={submitLandRequirement}>
          <label>Your name<input name="name" required maxLength={120} autoComplete="name" placeholder="Enter your full name" /></label>
          <div className="land-buyer-form-grid"><label>Mobile number<input name="phone" required inputMode="tel" autoComplete="tel" pattern="[+]?[0-9 ()-]{10,18}" maxLength={18} placeholder="10-digit mobile number" /></label><label>WhatsApp number <small>(optional)</small><input name="whatsapp" inputMode="tel" maxLength={18} placeholder="If different" /></label></div>
          <label>Preferred location<input name="preferredLocation" required maxLength={180} placeholder="Village, taluk, district or nearby landmark" /></label>
          <label>What are you looking for?<select name="propertyType" required value={propertyCategory} onChange={event => setPropertyCategory(event.target.value)}><optgroup label="Land"><option>Agricultural land</option><option>Residential plot</option><option>NA converted land</option><option>Commercial land</option></optgroup><optgroup label="Homes"><option>Independent house</option><option>Apartment</option><option>Villa</option></optgroup><option>Any suitable property</option></select></label>
          {isHomeEnquiry ? <div className="land-buyer-form-grid"><label>Bedrooms<input name="bedrooms" type="number" min="1" max="20" placeholder="e.g. 2 or 3" /></label><label>Bathrooms<input name="bathrooms" type="number" min="1" max="20" placeholder="e.g. 2" /></label></div> : null}
          <div className="land-buyer-form-grid"><label>{isHomeEnquiry ? 'Built-up area (optional)' : 'Required land area'}<input name="landArea" maxLength={60} placeholder={isHomeEnquiry ? 'e.g. 1200' : 'e.g. 2'} /><select name="landAreaUnit" defaultValue={isHomeEnquiry ? 'Sq. ft.' : 'Acre'}><option>Acre</option><option>Gunta</option><option>Sq. ft.</option><option>Sq. m.</option></select></label>{isHomeEnquiry ? <label>Property condition<select name="propertyCondition" defaultValue="Any"><option>Any</option><option>New</option><option>Ready to move</option><option>Resale</option><option>Under construction</option></select></label> : <label>Purpose<select name="purpose" defaultValue="Investment"><option>Investment</option><option>Farming</option><option>House construction</option><option>Commercial use</option><option>Other</option></select></label>}</div>
          <div className="land-buyer-form-grid"><label>Budget range<input name="budget" maxLength={100} placeholder="e.g. ₹20–30 lakh" /></label>{isHomeEnquiry ? <label>Purpose<select name="purpose" defaultValue="Self use"><option>Self use</option><option>Investment</option><option>Rental income</option><option>Other</option></select></label> : <label>Preferred timing<select name="timing" defaultValue="Flexible"><option>Flexible</option><option>Immediately</option><option>Within 3 months</option><option>Within 6 months</option></select></label>}</div>
          <label>Additional requirements<textarea name="notes" rows={3} maxLength={1500} placeholder="Road access, water, conversion potential, preferred surroundings…" /></label>
          <label className="land-buyer-honeypot" aria-hidden="true">Leave this field empty<input name="website" tabIndex={-1} autoComplete="off" /></label>
          {landRequirementError && <p className="land-buyer-error" role="alert">{landRequirementError}</p>}
          <button className="new-btn new-btn-primary land-buyer-submit" type="submit" disabled={submittingLandRequirement} aria-busy={submittingLandRequirement}>{submittingLandRequirement ? 'Sending your enquiry…' : 'Submit property enquiry'} <VisualIcon name="arrow" size={17} /></button>
          <p className="land-buyer-privacy">{submittingLandRequirement ? 'Please keep this window open while we send your enquiry.' : 'Your contact details are shared only with the Saha-yak team to respond to this enquiry.'}</p>
        </form>}</section></div>, document.body)}

    </div>
  )
}
