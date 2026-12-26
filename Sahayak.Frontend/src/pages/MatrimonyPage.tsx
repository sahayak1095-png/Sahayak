import { useLanguage } from '../contexts/LanguageContext'
import './matrimony.css'

interface MatrimonyPageProps {
  onNavigate: (page: string) => void
}

const plans = [
  { name: 'Free', price: '₹0', duration: 'forever', features: ['Create a matrimonial profile', 'Browse a limited set of profiles', 'Receive interests'] },
  { name: 'Basic', price: '₹499', duration: '3 months', features: ['View more profiles', 'Send up to 20 interests', 'Shortlist profiles'] },
  { name: 'Premium', price: '₹999', duration: '6 months', featured: true, features: ['Unlimited profile browsing', 'Send and manage interests', 'Contact access after mutual consent'] },
  { name: 'Elite', price: '₹1,999', duration: '12 months', features: ['All Premium benefits', 'Priority profile visibility', 'Assisted matchmaking and priority support'] },
]

export default function MatrimonyPage({ onNavigate }: MatrimonyPageProps) {
  const { lang } = useLanguage()
  const kn = lang === 'kn'
  return (
    <div className="matrimony-page">
      <section className="matrimony-hero">
        <span className="matrimony-eyebrow">{kn ? 'ಹೊಸ ವಿಭಾಗ • ಶೀಘ್ರದಲ್ಲೇ' : 'A NEW SAHA-YAK EXPERIENCE'}</span>
        <div className="matrimony-heart" aria-hidden="true">♡</div>
        <h1>{kn ? 'ನಿಮ್ಮ ಜೀವನ ಸಂಗಾತಿಯನ್ನು ಹುಡುಕಿ' : 'A meaningful connection starts here.'}</h1>
        <p>{kn ? 'ಗೌಪ್ಯತೆ, ಪರಸ್ಪರ ಒಪ್ಪಿಗೆ ಮತ್ತು ವಿಶ್ವಾಸಕ್ಕೆ ಆದ್ಯತೆ ನೀಡುವ ಮ್ಯಾಟ್ರಿಮೋನಿ ಅನುಭವ.' : 'Discover compatible matches with privacy, mutual consent and trust at the heart of every connection.'}</p>
        <span className="matrimony-launch-note">{kn ? 'ಪ್ರೊಫೈಲ್ ನೋಂದಣಿ ಮತ್ತು ಮ್ಯಾಚ್ ಹುಡುಕಾಟ ಶೀಘ್ರದಲ್ಲೇ ಆರಂಭವಾಗಲಿದೆ.' : 'Profile registration and match discovery are being prepared for launch.'}</span>
        <button className="new-btn new-btn-secondary" onClick={() => onNavigate('home')}>{kn ? 'ಮುಖಪುಟಕ್ಕೆ ಹಿಂತಿರುಗಿ' : 'Back to homepage'}</button>
      </section>
      <section className="matrimony-content">
        <div className="matrimony-section-heading">
          <span className="matrimony-eyebrow">{kn ? 'ಹೇಗೆ ಕಾರ್ಯನಿರ್ವಹಿಸುತ್ತದೆ' : 'DESIGNED AROUND TRUST'}</span>
          <h2>{kn ? 'ನಿಮ್ಮ ಆಯ್ಕೆ. ನಿಮ್ಮ ಗೌಪ್ಯತೆ.' : 'Your choice. Your privacy.'}</h2>
          <p>{kn ? 'ಪ್ರೊಫೈಲ್ ಪರಿಶೀಲನೆ, ಗೌಪ್ಯತಾ ನಿಯಂತ್ರಣಗಳು ಮತ್ತು ಪರಸ್ಪರ ಒಪ್ಪಿಗೆಯ ನಂತರ ಮಾತ್ರ ಸಂಪರ್ಕ ವಿವರಗಳು.' : 'You control what you share. Phone numbers stay private by default, and contact details are shared only after mutual consent.'}</p>
        </div>
        <div className="matrimony-benefits">
          <article><span>01</span><h3>Build your profile</h3><p>Share your education, profession, interests, family details and partner preferences.</p></article>
          <article><span>02</span><h3>Discover compatible matches</h3><p>Explore profiles using age, location, education and other preferences.</p></article>
          <article><span>03</span><h3>Connect by consent</h3><p>Send interests, accept a match and choose when to share contact details.</p></article>
        </div>
      </section>
      <section className="matrimony-content matrimony-pricing">
        <div className="matrimony-section-heading">
          <span className="matrimony-eyebrow">INTRODUCTORY MEMBERSHIP PRICING</span>
          <h2>Choose a plan that works for you.</h2>
          <p>Proposed launch pricing. No membership is being charged at this stage.</p>
        </div>
        <div className="matrimony-plans">
          {plans.map(plan => <article className={`matrimony-plan ${plan.featured ? 'is-featured' : ''}`} key={plan.name}>
            {plan.featured && <span className="matrimony-plan-badge">Recommended</span>}
            <h3>{plan.name}</h3><strong>{plan.price}</strong><small>{plan.duration}</small>
            <ul>{plan.features.map(feature => <li key={feature}>{feature}</li>)}</ul>
          </article>)}
        </div>
        <p className="matrimony-footnote">All plans and prices are proposed and may be revised before launch. Identity verification will not be represented as a guarantee of marital status or personal conduct.</p>
      </section>
    </div>
  )
}
