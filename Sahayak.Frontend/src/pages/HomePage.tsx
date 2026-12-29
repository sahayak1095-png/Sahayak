import { useEffect, useMemo, useState } from 'react'
import { useLanguage } from '../contexts/LanguageContext'
import { liveUpdatesAPI, type LiveUpdate } from '../services/api'
import VisualIcon from '../components/VisualIcon'
import MediaImage from '../components/MediaImage'

interface HomePageProps {
  onNavigate: (page: string) => void
  selectedLocation: string
}

type CoverageRegion = 'bengaluru' | 'uttara-kannada' | 'other'

function getCoverageRegion(selectedLocation: string): CoverageRegion {
  let address: Record<string, unknown> = {}
  try {
    address = JSON.parse(localStorage.getItem('sahayak-location-details') || '{}') as Record<string, unknown>
  } catch {
    address = {}
  }

  const value = (item: unknown) => typeof item === 'string' ? item.toLowerCase() : ''
  const district = [address.district, address.stateDistrict, address.county].map(value).join(' ')
  const city = [address.city, address.town, address.village, selectedLocation].map(value).join(' ')
  const allLocationText = [selectedLocation, address.formattedAddress, address.neighbourhood, address.suburb, address.city, address.town, address.village, address.district, address.stateDistrict, address.state].map(value).join(' ')
  const state = value(address.state)

  if (/uttara\s*kannada|north\s*kanara|north\s*canara/.test(district) ||
      /uttara\s*kannada|north\s*kanara|north\s*canara/.test(allLocationText)) return 'uttara-kannada'

  const uttaraKannadaTowns = /\b(kumta|honnavar|honavar|gokarna|bhatkal|ankola|karwar|sirsi|murdeshwar|murudeshwar|yellapur|siddapur|joida|dandeli|karki|kavalakki|manki|manaki|shirali|idagunji|kasarkod|baad|bada)\b/
  if (uttaraKannadaTowns.test(city) || (state.includes('karnataka') && uttaraKannadaTowns.test(allLocationText))) return 'uttara-kannada'

  if (/bengaluru\s*urban|bangalore\s*urban|bengaluru\s*city|bangalore\s*city/.test(district) ||
      /\b(bengaluru|bangalore|bengalooru)\b/.test(city)) return 'bengaluru'

  return 'other'
}

function LiveUpdateImage({ src }: { src: string }) {
  return <MediaImage className="live-update-image" src={src} alt="" fallbackLabel="SAHA-YAK" />
}

export default function HomePage({ onNavigate, selectedLocation }: HomePageProps) {
  const { lang } = useLanguage()
  const kn = lang === 'kn'
  const [guestName, setGuestName] = useState(() => (localStorage.getItem('sahayak-guest-name') || '').trim())
  const [liveUpdates, setLiveUpdates] = useState<LiveUpdate[]>([])
  const [liveUpdatesLoading, setLiveUpdatesLoading] = useState(true)
  const [liveUpdatesError, setLiveUpdatesError] = useState(false)
  const [liveUpdatesRetry, setLiveUpdatesRetry] = useState(0)
  const coverageRegion = useMemo(() => getCoverageRegion(selectedLocation), [selectedLocation])
  const isUttaraKannada = coverageRegion === 'uttara-kannada'
  const isBengaluru = coverageRegion === 'bengaluru'
  const isSupportedLocation = isUttaraKannada || isBengaluru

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

  useEffect(() => {
    let active = true
    const controller = new AbortController()
    setLiveUpdatesLoading(true)
    setLiveUpdatesError(false)
    const timeout = window.setTimeout(() => controller.abort(), 12000)

    liveUpdatesAPI.getPublished(controller.signal)
      .then(rows => {
        if (!active) return
        setLiveUpdates(rows)
        setLiveUpdatesError(false)
      })
      .catch(() => {
        if (!active) return
        setLiveUpdates([])
        setLiveUpdatesError(true)
      })
      .finally(() => {
        window.clearTimeout(timeout)
        if (active) setLiveUpdatesLoading(false)
      })

    return () => {
      active = false
      window.clearTimeout(timeout)
      controller.abort()
    }
  }, [liveUpdatesRetry])

  useEffect(() => {
    const root = document.querySelector('.new-home')
    if (!root || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    root.classList.add('motion-ready')
    const targets = root.querySelectorAll<HTMLElement>('.new-hero-copy, .new-hero-art, .new-section-heading, .module-card, .new-category-card')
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
    <div className={`new-home sy-home-redesign ${isUttaraKannada ? 'sy-home-region-uttara' : isBengaluru ? 'sy-home-region-bengaluru' : 'sy-home-region-unavailable'}`}>
      <section className="new-hero sy-home-hero">
        <div className="sy-home-hero-layout">
          <div className="new-hero-copy sy-home-hero-copy">
            {guestName && <div className="sahayak-personal-greeting"><span aria-hidden="true">✦</span><span>{kn ? `ನಮಸ್ಕಾರ, ${guestName}!` : `Hi, ${guestName}!`}</span><small>{kn ? 'ಸಹಾಯಕಕ್ಕೆ ಮತ್ತೆ ಸ್ವಾಗತ' : 'Welcome to your Saha-yak'}</small></div>}
            <span className="new-eyebrow"><i />{kn ? 'ನಿಮ್ಮ ಸ್ಥಳೀಯ ಜೀವನಕ್ಕೆ ಸರಳ ಸಹಾಯ' : 'YOUR LOCAL EVERYDAY PARTNER'}</span>
            <h1>{isUttaraKannada
              ? (kn ? 'ಉತ್ತರ ಕನ್ನಡದ ನಿಮ್ಮ ಜೀವನಕ್ಕೆ ಒಂದೇ ಸಹಾಯಕ.' : 'Everything local, across Uttara Kannada.')
              : isBengaluru
                ? (kn ? 'ನಿಮ್ಮ ದೈನಂದಿನ ಅಗತ್ಯಗಳಿಗೆ ಒಂದೇ ಸಹಾಯಕ.' : 'Your everyday needs. One Saha-yak.')
                : (kn ? 'ಸಹಾಯಕದೊಂದಿಗೆ ನಿಮ್ಮ ಸ್ಥಳೀಯ ಅಗತ್ಯಗಳನ್ನು ಸುಲಭಗೊಳಿಸಿ.' : 'Make everyday life easier with Saha-yak.')}</h1>
            <p>{isUttaraKannada
              ? (kn ? 'ದೈನಂದಿನ ಸೇವೆಗಳು, ಆಸ್ತಿ, ವಾಸ್ತವ್ಯ, ಪ್ರವಾಸಿ ಸ್ಥಳಗಳು ಮತ್ತು ಸ್ಥಳೀಯ ಅನುಭವಗಳನ್ನು ಒಂದೇ ಕಡೆ ಅನ್ವೇಷಿಸಿ.' : 'Discover everyday services, property, stays, places to visit and local experiences across the district.')
              : isBengaluru
                ? (kn ? 'ಮನೆ ದುರಸ್ತಿ, ಸ್ವಚ್ಛತೆ, ನಿರ್ವಹಣೆ ಮತ್ತು ಇತರ ದೈನಂದಿನ ಸೇವೆಗಳಿಗೆ ವಿಶ್ವಾಸಾರ್ಹ ಸಹಾಯ ಹುಡುಕಿ.' : 'Find help for home repairs, cleaning, maintenance, moving and other everyday tasks.')
                : (kn ? 'ಪ್ರಸ್ತುತ ಬೆಂಗಳೂರು ಮತ್ತು ಉತ್ತರ ಕನ್ನಡದಲ್ಲಿ ಸೇವೆಗಳು ಲಭ್ಯವಿವೆ.' : 'Saha-yak currently serves Bengaluru and Uttara Kannada. Choose a supported location to explore what is available.')}</p>
            <div className="sy-home-location-pill"><VisualIcon name="pin" size={17} /><span>{kn ? 'ಆಯ್ಕೆ ಮಾಡಿದ ಸ್ಥಳ' : 'YOUR SELECTED LOCATION'}</span><strong>{selectedLocation}</strong></div>
            <div className="new-hero-actions">
              {isSupportedLocation && <button className="new-btn new-btn-primary" onClick={() => onNavigate('services')}>{kn ? 'ಸೇವೆಗಳನ್ನು ಅನ್ವೇಷಿಸಿ' : 'Explore services'} <VisualIcon name="arrow" size={17} /></button>}
              {isUttaraKannada && <button className="new-btn new-btn-secondary" onClick={() => onNavigate('places')}>{kn ? 'ಉತ್ತರ ಕನ್ನಡ ಅನ್ವೇಷಿಸಿ' : 'Explore the district'}</button>}
            </div>
            <div className="new-coverage"><VisualIcon name="shield" size={16} /> {isUttaraKannada ? (kn ? 'ಉತ್ತರ ಕನ್ನಡ ಜಿಲ್ಲೆಯಾದ್ಯಂತ ಲಭ್ಯ' : 'District-wide discovery across Uttara Kannada') : isBengaluru ? (kn ? 'ಬೆಂಗಳೂರು ವ್ಯಾಪ್ತಿಯಲ್ಲಿ ದೈನಂದಿನ ಸೇವೆಗಳು' : 'Everyday services in Bengaluru') : (kn ? 'ಬೆಂಗಳೂರು ಮತ್ತು ಉತ್ತರ ಕನ್ನಡದಲ್ಲಿ ಲಭ್ಯ' : 'Available in Bengaluru and Uttara Kannada')}</div>
            <div className="hero-trust"><span><VisualIcon name="shield" size={15} /> {kn ? 'ಸ್ಥಳೀಯ ಸಹಾಯ' : 'Local support'}</span><span><VisualIcon name="spark" size={15} /> {kn ? 'ಸರಳ ಮತ್ತು ಅನುಕೂಲಕರ' : 'Simple & convenient'}</span></div>
          </div>

          <div className="new-hero-art sy-home-hero-art" aria-label={kn ? 'ಸಹಾಯಕ ಸೇವೆಗಳ ಪರಿಚಯ' : 'Saha-yak local services and experiences'}>
            <div className="hero-photo-panel" />
            <div className="hero-art-shade" />
            <div className="hero-orbit orbit-one" />
            <div className="hero-orbit orbit-two" />
            <div className="hero-main-symbol">ಸ</div>
            {isSupportedLocation && <div className="hero-float-card float-service"><span className="float-icon"><VisualIcon name="tools" size={21} /></span><div><b>{kn ? 'ದೈನಂದಿನ ಸೇವೆಗಳು' : 'Everyday Services'}</b><small>{kn ? 'ಮನೆಗೆ ವಿಶ್ವಾಸಾರ್ಹ ಸಹಾಯ' : 'Trusted help at home'}</small></div></div>}
            {isUttaraKannada && <>
              <div className="hero-float-card float-property"><span className="float-icon"><VisualIcon name="home" size={21} /></span><div><b>{kn ? 'ಆಸ್ತಿ' : 'Property'}</b><small>{kn ? 'ಖರೀದಿ · ಮಾರಾಟ · ಹೂಡಿಕೆ' : 'Buy · Sell · Invest'}</small></div></div>
              <div className="hero-float-card float-stays"><span className="float-icon"><VisualIcon name="building" size={21} /></span><div><b>{kn ? 'ವಾಸ್ತವ್ಯಗಳು' : 'Resorts & Stays'}</b><small>{kn ? 'ರೆಸಾರ್ಟ್ · ಹೋಂಸ್ಟೇ · ವಿಲ್ಲಾ' : 'Resorts · Homestays · Villas'}</small></div></div>
              <div className="hero-float-card float-events"><span className="float-icon"><VisualIcon name="spark" size={21} /></span><div><b>{kn ? 'ಕಾರ್ಯಕ್ರಮಗಳು' : 'Events & Experiences'}</b><small>{kn ? 'ಸ್ಥಳೀಯ ಅನುಭವಗಳು' : 'Local experiences'}</small></div></div>
            </>}
            <div className="hero-art-caption"><span /> {kn ? 'ನಿಮ್ಮ ಸ್ಥಳೀಯ ಸಹಾಯಕ' : 'YOUR LOCAL SAHA-YAK'}</div>
          </div>
        </div>
      </section>

      {isSupportedLocation ? <section className="new-section sy-home-offerings">
        <div className="new-section-heading">
          <span className="new-eyebrow"><i />{kn ? 'ಸಹಾಯಕದಲ್ಲಿ ಏನು ಮಾಡಬಹುದು?' : 'WHAT CAN WE HELP YOU WITH?'}</span>
          <h2>{isUttaraKannada
            ? (kn ? 'ನಿಮ್ಮ ಅಗತ್ಯಗಳಿಗೆ ಸರಿಯಾದ ವಿಭಾಗವನ್ನು ಆಯ್ಕೆಮಾಡಿ' : 'One district. More ways to explore.')
            : (kn ? 'ನಿಮ್ಮ ದೈನಂದಿನ ಅಗತ್ಯಗಳಿಗೆ ಸಹಾಯ ಪಡೆಯಿರಿ' : 'Everyday help, close to home.')}</h2>
          <p>{isUttaraKannada
            ? (kn ? 'ದೈನಂದಿನ ಸಹಾಯದಿಂದ ಸ್ಥಳೀಯ ಪ್ರವಾಸ ಮತ್ತು ಆಸ್ತಿ ಅವಕಾಶಗಳವರೆಗೆ.' : 'From everyday assistance to local discovery and property opportunities.')
            : (kn ? 'ಮನೆ ಮತ್ತು ದಿನನಿತ್ಯದ ಕೆಲಸಗಳಿಗೆ ಬೇಕಾದ ಸಹಾಯವನ್ನು ಹುಡುಕಿ.' : 'Find practical help for your home and daily routine in Bengaluru.')}</p>
        </div>
        <div className={`module-grid ${isUttaraKannada ? 'sy-home-module-grid-district' : 'sy-home-module-grid-city'}`}>
          <button className="module-card module-services" onClick={() => onNavigate('services')}>
            <div className="module-card-top"><span className="module-icon"><VisualIcon name="tools" size={27} /></span><span className="module-arrow"><VisualIcon name="arrow" size={21} /></span></div>
            <span className="module-kicker">{kn ? 'ಮನೆ ಮತ್ತು ದೈನಂದಿನ ಜೀವನ' : 'HOME & EVERYDAY LIFE'}</span>
            <h3>{kn ? 'ಮನೆ ಮತ್ತು ದೈನಂದಿನ ಸೇವೆಗಳು' : 'Home & Everyday Services'}</h3>
            <p>{kn ? 'ವಿದ್ಯುತ್, ಪ್ಲಂಬಿಂಗ್, ಸ್ವಚ್ಛತೆ ಮತ್ತು ಮನೆ ದುರಸ್ತಿ.' : 'Electrical, plumbing, cleaning and home repairs.'}</p>
            <span className="module-link">{kn ? 'ಸೇವೆಗಳನ್ನು ಅನ್ವೇಷಿಸಿ' : 'Explore services'} <b>→</b></span>
          </button>
          {isUttaraKannada && <>
            <button className="module-card module-property" onClick={() => onNavigate('property')}>
              <div className="module-card-top"><span className="module-icon"><VisualIcon name="home" size={27} /></span><span className="module-arrow"><VisualIcon name="arrow" size={21} /></span></div>
              <span className="module-kicker">{kn ? 'ಆಸ್ತಿ ಮತ್ತು ಹೂಡಿಕೆ' : 'REAL ESTATE & INVESTMENT'}</span>
              <h3>{kn ? 'ಆಸ್ತಿ ಖರೀದಿ ಮತ್ತು ಮಾರಾಟ' : 'Property Buy & Sell'}</h3>
              <p>{kn ? 'ನಿವೇಶನ, ಕೃಷಿ ಭೂಮಿ, ಮನೆ ಮತ್ತು ವಾಣಿಜ್ಯ ಆಸ್ತಿಗಳು.' : 'Plots, land, homes and commercial spaces across the district.'}</p>
              <span className="module-link">{kn ? 'ಆಸ್ತಿಗಳನ್ನು ಅನ್ವೇಷಿಸಿ' : 'Explore property'} <b>→</b></span>
            </button>
            <button className="module-card module-stays" onClick={() => onNavigate('resorts')}>
              <div className="module-card-top"><span className="module-icon"><VisualIcon name="building" size={27} /></span><span className="module-arrow"><VisualIcon name="arrow" size={21} /></span></div>
              <span className="module-kicker">{kn ? 'ವಾಸ್ತವ್ಯ ಮತ್ತು ವಿಶ್ರಾಂತಿ' : 'STAYS & GETAWAYS'}</span>
              <h3>{kn ? 'ರೆಸಾರ್ಟ್‌ಗಳು ಮತ್ತು ವಾಸ್ತವ್ಯಗಳು' : 'Resorts & Stays'}</h3>
              <p>{kn ? 'ರೆಸಾರ್ಟ್‌ಗಳು, ಹೋಂಸ್ಟೇಗಳು, ಕಾಟೇಜ್‌ಗಳು ಮತ್ತು ವಿಲ್ಲಾಗಳು.' : 'Resorts, homestays, cottages and villas.'}</p>
              <span className="module-link">{kn ? 'ವಾಸ್ತವ್ಯಗಳನ್ನು ಅನ್ವೇಷಿಸಿ' : 'Explore stays'} <b>→</b></span>
            </button>
            <button className="module-card module-events" onClick={() => onNavigate('events')}>
              <div className="module-card-top"><span className="module-icon"><VisualIcon name="spark" size={27} /></span><span className="module-arrow"><VisualIcon name="arrow" size={21} /></span></div>
              <span className="module-kicker">{kn ? 'ಸ್ಥಳೀಯ ಅನುಭವಗಳು' : 'LOCAL EXPERIENCES'}</span>
              <h3>{kn ? 'ಕಾರ್ಯಕ್ರಮಗಳು ಮತ್ತು ಅನುಭವಗಳು' : 'Events & Experiences'}</h3>
              <p>{kn ? 'ಸ್ಥಳೀಯ ಕಾರ್ಯಕ್ರಮಗಳು, ಆಚರಣೆಗಳು ಮತ್ತು ವಿಶೇಷ ಅನುಭವಗಳು.' : 'Local celebrations, cultural events and experiences.'}</p>
              <span className="module-link">{kn ? 'ಕಾರ್ಯಕ್ರಮಗಳನ್ನು ಅನ್ವೇಷಿಸಿ' : 'Explore events'} <b>→</b></span>
            </button>
            <button className="module-card module-places" onClick={() => onNavigate('places')}>
              <div className="module-card-top"><span className="module-icon"><VisualIcon name="pin" size={27} /></span><span className="module-arrow"><VisualIcon name="arrow" size={21} /></span></div>
              <span className="module-kicker">{kn ? 'ಪ್ರವಾಸಿ ತಾಣಗಳು' : 'DISCOVER THE DISTRICT'}</span>
              <h3>{kn ? 'ಭೇಟಿ ನೀಡುವ ಸ್ಥಳಗಳು' : 'Places to Visit'}</h3>
              <p>{kn ? 'ಬೀಚ್‌ಗಳು, ಜಲಪಾತಗಳು, ಗುಹೆಗಳು, ಕೋಟೆಗಳು ಮತ್ತು ದೇವಾಲಯಗಳು.' : 'Beaches, waterfalls, caves, forts and temples.'}</p>
              <span className="module-link">{kn ? 'ಸ್ಥಳಗಳನ್ನು ಅನ್ವೇಷಿಸಿ' : 'Explore places'} <b>→</b></span>
            </button>
            <button className="module-card module-activities" onClick={() => onNavigate('activities')}>
              <div className="module-card-top"><span className="module-icon"><VisualIcon name="spark" size={27} /></span><span className="module-arrow"><VisualIcon name="arrow" size={21} /></span></div>
              <span className="module-kicker">{kn ? 'ಸಾಹಸ ಮತ್ತು ಸಮುದ್ರ' : 'ADVENTURE & WATER'}</span>
              <h3>{kn ? 'ಜಲ ಚಟುವಟಿಕೆಗಳು' : 'Water Activities'}</h3>
              <p>{kn ? 'ಡಾಲ್ಫಿನ್ ವೀಕ್ಷಣೆ, ಬೋಟಿಂಗ್ ಮತ್ತು ಕಯಾಕಿಂಗ್.' : 'Dolphin trips, boating, kayaking and coastal adventures.'}</p>
              <span className="module-link">{kn ? 'ಚಟುವಟಿಕೆಗಳನ್ನು ಅನ್ವೇಷಿಸಿ' : 'Explore activities'} <b>→</b></span>
            </button>
          </>}
        </div>
      </section> : <section className="new-section sy-home-coverage-notice">
        <div className="sy-home-coverage-notice-icon"><VisualIcon name="pin" size={24} /></div>
        <div><span className="new-eyebrow"><i />{kn ? 'ಪ್ರಸ್ತುತ ಸೇವಾ ವ್ಯಾಪ್ತಿ' : 'CURRENT SERVICE COVERAGE'}</span><h2>{kn ? 'ಸಹಾಯಕ ಈಗ ಬೆಂಗಳೂರು ಮತ್ತು ಉತ್ತರ ಕನ್ನಡದಲ್ಲಿ ಲಭ್ಯವಿದೆ.' : 'Saha-yak is currently available in Bengaluru and Uttara Kannada.'}</h2><p>{kn ? 'ಸ್ಥಳ ಆಯ್ಕೆಮಾಡುವ ಮೂಲಕ ನಿಮ್ಮ ಪ್ರದೇಶದಲ್ಲಿ ಲಭ್ಯವಿರುವ ಸೇವೆಗಳನ್ನು ಅನ್ವೇಷಿಸಿ.' : 'Change your selected location in the header to see the services and experiences available in your area.'}</p></div>
        <VisualIcon name="arrow" size={22} />
      </section>}

      {(liveUpdatesLoading || liveUpdates.length > 0 || liveUpdatesError) && <section className="new-section live-updates-section" aria-labelledby="live-updates-title">
        <div className="new-section-heading">
          <span className="new-eyebrow"><i />{kn ? 'ಸಹಾಯಕದ ಇತ್ತೀಚಿನ ಸುದ್ದಿ' : 'WHAT’S HAPPENING ON SAHA-YAK'}</span>
          <h2 id="live-updates-title">{kn ? 'ಲೈವ್ ಅಪ್‌ಡೇಟ್ಸ್' : 'Live Updates'}</h2>
          <p>{kn ? 'ಹೊಸ ಪ್ರಕಟಣೆಗಳು, ಆಸ್ತಿ ಮಾಹಿತಿ ಮತ್ತು ವಿಶೇಷ ಆಫರ್‌ಗಳು.' : 'The latest announcements, property highlights and platform news.'}</p>
        </div>
        {liveUpdatesLoading ? <div className="sy-skeleton-grid sy-skeleton-grid--dashboard" role="status" aria-label={kn ? 'ಲೈವ್ ಅಪ್‌ಡೇಟ್ಸ್ ಲೋಡ್ ಆಗುತ್ತಿವೆ' : 'Loading live updates'}>{[1,2].map(value => <div className="sy-skeleton-card" key={value}><span className="sy-skeleton-block sy-skeleton-block--image"/><span className="sy-skeleton-block sy-skeleton-block--title"/><span className="sy-skeleton-block sy-skeleton-block--line"/><span className="sy-skeleton-block sy-skeleton-block--short"/></div>)}</div> : liveUpdatesError ? <div className="sy-live-updates-error" role="alert" aria-live="polite"><p>{kn ? 'ಲೈವ್ ಅಪ್‌ಡೇಟ್ಸ್ ಲೋಡ್ ಆಗಲಿಲ್ಲ. ದಯವಿಟ್ಟು ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ.' : 'Live updates could not be loaded. Please check your connection and try again.'}</p><button type="button" onClick={() => setLiveUpdatesRetry(value => value + 1)}>{kn ? 'ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ' : 'Retry'}</button></div> : <div className="live-updates-grid">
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
