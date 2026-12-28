import { useEffect, useState } from 'react'
import { useLanguage } from '../contexts/LanguageContext'
import { liveUpdatesAPI, type LiveUpdate } from '../services/api'
import VisualIcon from '../components/VisualIcon'
import MediaImage from '../components/MediaImage'

interface HomePageProps {
  onNavigate: (page: string) => void
  selectedLocation: string
}

function LiveUpdateImage({ src }: { src: string }) {
  return <MediaImage className="live-update-image" src={src} alt="" fallbackLabel="SAHA-YAK" />
}

function getLocationText(selectedLocation: string): string {
  try {
    const details = JSON.parse(localStorage.getItem('sahayak-location-details') || 'null')
    return [selectedLocation, details?.district, details?.city, details?.state, details?.formattedAddress, details?.suburb, details?.neighbourhood]
      .filter(Boolean).join(' ').toLowerCase()
  } catch {
    return selectedLocation.toLowerCase()
  }
}

function isUttaraKannadaLocation(selectedLocation: string): boolean {
  const location = getLocationText(selectedLocation)
  return ['uttara kannada', 'north kanara', 'kumta', 'honnavar', 'honavar', 'bhatkal', 'gokarna', 'ankola', 'karwar', 'sirsi', 'murudeshwar', 'murdeshwar', 'yellapur', 'siddapur', 'joida', 'dandeli', 'baad', 'baada', 'karki', 'manki', 'kasarkod']
    .some(place => location.includes(place))
}

function isBengaluruLocation(selectedLocation: string): boolean {
  const location = getLocationText(selectedLocation)
  return ['bengaluru', 'bangalore', 'bengaluru urban', 'bangalore urban', 'begur', 'bommanahalli', 'electronic city', 'whitefield', 'hebbal', 'jp nagar', 'jayanagar', 'btm', 'hsr layout', 'koramangala', 'vishwapriya', 'arekere', 'bannerghatta', 'sarjapur', 'marathahalli', 'indiranagar', 'rr nagar', 'rajarajeshwari']
    .some(place => location.includes(place))
}

export default function HomePage({ onNavigate, selectedLocation }: HomePageProps) {
  const { lang } = useLanguage()
  const kn = lang === 'kn'
  const isUttaraKannada = isUttaraKannadaLocation(selectedLocation)
  const isBengaluru = isBengaluruLocation(selectedLocation)
  const supportedLocation = isUttaraKannada || isBengaluru
  const [guestName, setGuestName] = useState(() => (localStorage.getItem('sahayak-guest-name') || '').trim())
  const [liveUpdates, setLiveUpdates] = useState<LiveUpdate[]>([])
  useEffect(() => {
    const clearGuestName = () => setGuestName('')
    const updateGuestName = () => setGuestName((localStorage.getItem('sahayak-guest-name') || '').trim())
    window.addEventListener('sahayak-guest-name-cleared', clearGuestName)
    window.addEventListener('sahayak-guest-name-updated', updateGuestName)
    return () => {
      window.removeEventListener('sahayak-guest-name-cleared', clearGuestName)
      window.removeEventListener('sahayak-guest-name-updated', updateGuestName)
    }
  }, [])
  const [liveUpdatesLoading, setLiveUpdatesLoading] = useState(true)
  useEffect(() => { let active = true; liveUpdatesAPI.getPublished().then(rows => { if (active) setLiveUpdates(rows) }).catch(() => { if (active) setLiveUpdates([]) }).finally(() => { if (active) setLiveUpdatesLoading(false) }); return () => { active = false } }, [])
  useEffect(() => {
    const root = document.querySelector('.new-home')
    if (!root || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    root.classList.add('motion-ready')
    const targets = root.querySelectorAll<HTMLElement>(
      '.new-hero-copy, .new-hero-art, .new-section-heading, .module-card, .new-category-card'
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

  return (
    <div className={`new-home ${isUttaraKannada ? 'home-location-uttara-kannada' : isBengaluru ? 'home-location-bengaluru' : 'home-location-unsupported'}`}>
      <section className="new-hero">
        <div className="new-hero-copy">
          {guestName && <div className="sahayak-personal-greeting"><span aria-hidden="true">✦</span><span>{kn ? `ನಮಸ್ಕಾರ, ${guestName}!` : `Hi, ${guestName}!`}</span><small>{kn ? 'ಸಹಾಯಕಕ್ಕೆ ಮತ್ತೆ ಸ್ವಾಗತ' : 'Welcome to your Saha-yak'}</small></div>}
          <span className="new-eyebrow"><i />{isUttaraKannada ? (kn ? 'ಉತ್ತರ ಕನ್ನಡದ ಸ್ಥಳೀಯ ಸಹಾಯಕ' : 'YOUR UTTARA KANNADA DISCOVERY PARTNER') : (kn ? 'ನಿಮ್ಮ ಜೀವನಕ್ಕೆ ಸರಳ ಸಹಾಯ' : 'EVERYDAY HELP, RIGHT WHERE YOU LIVE.')}</span>
          <h1>{isUttaraKannada ? (kn ? 'ಉತ್ತರ ಕನ್ನಡವನ್ನು ಇನ್ನಷ್ಟು ಹತ್ತಿರದಿಂದ ಅನ್ವೇಷಿಸಿ.' : 'Discover more of Uttara Kannada.') : (kn ? 'ನಿಮ್ಮ ದೈನಂದಿನ ಅಗತ್ಯಗಳಿಗೆ ವಿಶ್ವಾಸಾರ್ಹ ಸಹಾಯ.' : 'Everyday help, right where you live.')}</h1>
          <p>{isUttaraKannada ? (kn ? 'ದೈನಂದಿನ ಸೇವೆಗಳು, ಆಸ್ತಿ ಅವಕಾಶಗಳು, ವಾಸ್ತವ್ಯ ಮತ್ತು ಸ್ಥಳೀಯ ಅನುಭವಗಳು — ಒಂದೇ ಕಡೆ.' : 'Everyday services, property opportunities, stays and local experiences — all in one place.') : (kn ? 'ಮನೆ ದುರಸ್ತಿ, ಸ್ವಚ್ಛತೆ, ಸ್ಥಳಾಂತರ ಮತ್ತು ದಿನನಿತ್ಯದ ಕೆಲಸಗಳಿಗೆ ಸ್ಥಳೀಯ ಸಹಾಯವನ್ನು ಸುಲಭವಾಗಿ ಹುಡುಕಿ.' : 'Find trusted local help for repairs, cleaning, maintenance, moving and everyday tasks.')}</p>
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
          {isUttaraKannada && <button className="module-card module-property" onClick={() => onNavigate('property')}>
            <div className="module-card-top"><span className="module-icon"><VisualIcon name="home" size={27} /></span><span className="module-arrow"><VisualIcon name="arrow" size={21} /></span></div>
            <span className="module-kicker">{kn ? 'ಆಸ್ತಿ ಮತ್ತು ಹೂಡಿಕೆ' : 'REAL ESTATE & INVESTMENT'}</span>
            <h3>{kn ? 'ಆಸ್ತಿ ಖರೀದಿ ಮತ್ತು ಮಾರಾಟ' : 'Property Buy & Sell'}</h3>
            <p>{kn ? 'ನಿವೇಶನ, ಕೃಷಿ ಭೂಮಿ, ಮನೆ ಮತ್ತು ವಾಣಿಜ್ಯ ಆಸ್ತಿಗಳನ್ನು ಹುಡುಕಿ ಅಥವಾ ಪಟ್ಟಿ ಮಾಡಿ.' : 'Discover or list residential plots, agricultural land, homes and commercial properties.'}</p>
            <span className="module-link">{kn ? 'ಆಸ್ತಿಗಳನ್ನು ಅನ್ವೇಷಿಸಿ' : 'Explore property'} <b>→</b></span>
          </button>}

        </div>
      </section>



      {isUttaraKannada && <section className="new-section sy-explore-section" aria-labelledby="sy-explore-title">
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
      </section>}





      {!supportedLocation && <section className="home-coverage-notice" role="status"><span aria-hidden="true">ⓘ</span><span><strong>{kn ? 'ಈ ಪ್ರದೇಶದಲ್ಲಿ ಸೇವೆಗಳು ಇನ್ನೂ ಲಭ್ಯವಿಲ್ಲ' : 'This area is not in our current service coverage.'}</strong>{kn ? ' ದೈನಂದಿನ ಸೇವೆಗಳು ಬೆಂಗಳೂರು ಮತ್ತು ಉತ್ತರ ಕನ್ನಡದಲ್ಲಿ ಲಭ್ಯ.' : ' Everyday Services are currently available in Bengaluru and Uttara Kannada. Select a supported location to explore.'}</span></section>}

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



    </div>
  )
}
