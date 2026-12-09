import { useState, type FormEvent } from 'react'
import { useLanguage } from '../contexts/LanguageContext'
import { landBuyerRequirementsAPI } from '../services/api'
import VisualIcon from './VisualIcon'

const propertyTypes = ['Agricultural land', 'Residential plot', 'House / Villa', 'Commercial property', 'Any property']

export default function LandBuyerRequirementForm() {
  const { lang } = useLanguage()
  const kn = lang === 'kn'
  const [form, setForm] = useState({ name: '', phone: '', propertyType: propertyTypes[0], preferredLocation: '', budget: '', propertySize: '', purpose: 'Investment', additionalRequirements: '', website: '' })
  const [busy, setBusy] = useState(false)
  const [submitted, setSubmitted] = useState(false)
  const [error, setError] = useState('')
  const update = (key: keyof typeof form, value: string) => setForm(current => ({ ...current, [key]: value }))
  const submit = async (event: FormEvent) => {
    event.preventDefault()
    setError('')
    if (!form.name.trim() || !/^\d{10}$/.test(form.phone.replace(/\D/g, '')) || !form.preferredLocation.trim()) {
      setError(kn ? 'ಹೆಸರು, ಸರಿಯಾದ ಮೊಬೈಲ್ ಸಂಖ್ಯೆ ಮತ್ತು ಸ್ಥಳವನ್ನು ನಮೂದಿಸಿ.' : 'Please enter your name, a valid 10-digit mobile number and preferred location.')
      return
    }
    setBusy(true)
    try {
      await landBuyerRequirementsAPI.create({ ...form, phone: form.phone.replace(/\D/g, '') })
      setSubmitted(true)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Unable to submit your requirement.')
    } finally { setBusy(false) }
  }

  return <section className="dashboard-panel land-buyer-requirement" id="buyer-requirement">
    <div className="dashboard-panel-heading"><div><span className="new-eyebrow"><i />{kn ? 'ನಿಮ್ಮ ಅಗತ್ಯ ತಿಳಿಸಿ' : 'PERSONAL PROPERTY ASSISTANCE'}</span><h2>{kn ? 'ನಿಮ್ಮ ಅಗತ್ಯಕ್ಕೆ ತಕ್ಕ ಭೂಮಿ ಹುಡುಕೋಣ' : 'Can’t find the right property?'}</h2><p>{kn ? 'ನಿಮ್ಮ ಅಗತ್ಯಗಳನ್ನು ಹಂಚಿಕೊಳ್ಳಿ. ನಮ್ಮ ತಂಡ ನಿಮ್ಮನ್ನು ಸಂಪರ್ಕಿಸುತ್ತದೆ.' : 'Tell us what you are looking for. Our team will contact you with matching properties.'}</p></div><span className="property-type-icon"><VisualIcon name="land" size={25} /></span></div>
    {submitted ? <div className="dashboard-success" role="status"><b>{kn ? 'ನಿಮ್ಮ ಅಗತ್ಯವನ್ನು ಸ್ವೀಕರಿಸಲಾಗಿದೆ!' : 'Requirement submitted successfully!'}</b><p>{kn ? 'ನಮ್ಮ ತಂಡ ಶೀಘ್ರದಲ್ಲೇ ನಿಮ್ಮನ್ನು ಸಂಪರ್ಕಿಸುತ್ತದೆ.' : 'Our property team will get back to you soon.'}</p><button type="button" className="new-btn new-btn-secondary" onClick={() => { setSubmitted(false); setForm({ name: '', phone: '', propertyType: propertyTypes[0], preferredLocation: '', budget: '', propertySize: '', purpose: 'Investment', additionalRequirements: '', website: '' }) }}>{kn ? 'ಮತ್ತೊಂದು ಅಗತ್ಯ ಸೇರಿಸಿ' : 'Submit another requirement'}</button></div> : <form className="land-buyer-requirement-form" onSubmit={submit}>
      <div className="land-buyer-form-grid">
        <label>{kn ? 'ನಿಮ್ಮ ಹೆಸರು' : 'Your name'}<input required maxLength={120} value={form.name} onChange={e => update('name', e.target.value)} placeholder="Full name" /></label>
        <label>{kn ? 'ಮೊಬೈಲ್ ಸಂಖ್ಯೆ' : 'Mobile number'}<input required type="tel" inputMode="numeric" maxLength={10} value={form.phone} onChange={e => update('phone', e.target.value.replace(/\D/g, '').slice(0, 10))} placeholder="10-digit mobile number" /></label>
        <label>{kn ? 'ಆಸ್ತಿ ಪ್ರಕಾರ' : 'Property type'}<select value={form.propertyType} onChange={e => update('propertyType', e.target.value)}>{propertyTypes.map(value => <option key={value}>{value}</option>)}</select></label>
        <label>{kn ? 'ಆದ್ಯತೆಯ ಸ್ಥಳ' : 'Preferred location'}<input required maxLength={160} value={form.preferredLocation} onChange={e => update('preferredLocation', e.target.value)} placeholder="e.g. Kumta, Honnavar, Gokarna" /></label>
        <label>{kn ? 'ಬಜೆಟ್' : 'Budget'}<input maxLength={100} value={form.budget} onChange={e => update('budget', e.target.value)} placeholder="e.g. ₹20–40 lakh" /></label>
        <label>{kn ? 'ಅಗತ್ಯವಿರುವ ವಿಸ್ತೀರ್ಣ' : 'Required size'}<input maxLength={100} value={form.propertySize} onChange={e => update('propertySize', e.target.value)} placeholder="e.g. 1 acre / 30 guntas" /></label>
        <label>{kn ? 'ಖರೀದಿ ಉದ್ದೇಶ' : 'Purpose'}<select value={form.purpose} onChange={e => update('purpose', e.target.value)}>{['Investment', 'Personal use', 'Agriculture', 'Business'].map(value => <option key={value}>{value}</option>)}</select></label>
        <label className="land-buyer-wide">{kn ? 'ಹೆಚ್ಚುವರಿ ಅಗತ್ಯಗಳು' : 'Additional requirements'}<textarea rows={3} maxLength={2000} value={form.additionalRequirements} onChange={e => update('additionalRequirements', e.target.value)} placeholder="Road access, water source, conversion, nearby facilities..." /></label>
        <label className="land-buyer-honeypot" aria-hidden="true">Website<input tabIndex={-1} autoComplete="off" value={form.website} onChange={e => update('website', e.target.value)} /></label>
      </div>
      {error && <p className="dashboard-alert" role="alert">{error}</p>}
      <div className="land-buyer-submit-row"><small>{kn ? 'ನಿಮ್ಮ ವಿವರಗಳನ್ನು ನಮ್ಮ ಆಸ್ತಿ ತಂಡ ಮಾತ್ರ ಸಂಪರ್ಕಕ್ಕಾಗಿ ಬಳಸುತ್ತದೆ.' : 'Your details will only be used by our property team to follow up.'}</small><button className="new-btn new-btn-primary" type="submit" disabled={busy}>{busy ? (kn ? 'ಸಲ್ಲಿಸಲಾಗುತ್ತಿದೆ…' : 'Submitting…') : (kn ? 'ಅಗತ್ಯ ಸಲ್ಲಿಸಿ' : 'Submit requirement')} <VisualIcon name="arrow" size={16} /></button></div>
    </form>}
  </section>
}
