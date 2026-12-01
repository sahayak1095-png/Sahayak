import { useEffect, useState, type FormEvent } from 'react'
import { marketplaceAPI, type CreatePropertyListingDTO } from '../services/api'
import { getCurrentFirebaseUser } from '../services/firebaseAuth'
import { useLanguage } from '../contexts/LanguageContext'

export default function PropertyListingForm({ onNavigate, defaultCity = 'Kumta' }: { onNavigate?: (page: string) => void; defaultCity?: string }) {
  const { lang } = useLanguage()
  const kn = lang === 'kn'
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const [form, setForm] = useState<CreatePropertyListingDTO>({
    title: '', propertyType: 'Agricultural land', listingType: 'Sale', price: 0,
    landAreaUnit: 'gunta', city: defaultCity, locality: '', contactPhone: getCurrentFirebaseUser()?.phoneNumber?.replace(/\D/g, '').slice(-10) || '', description: ''
  })
  useEffect(() => { setForm(current => ({ ...current, city: defaultCity })) }, [defaultCity])
  const update = (key: keyof CreatePropertyListingDTO, value: string | number | undefined) =>
    setForm(current => ({ ...current, [key]: value }))
  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setMessage('')
    if (!form.title.trim() || !form.locality.trim() || !form.city.trim() || !/^\d{10}$/.test(form.contactPhone) || !Number.isFinite(form.price) || form.price <= 0) {
      setMessage(kn ? 'ದಯವಿಟ್ಟು ಶೀರ್ಷಿಕೆ, ಬೆಲೆ, ಸ್ಥಳ ಮತ್ತು 10 ಅಂಕಿಯ ಸಂಪರ್ಕ ಸಂಖ್ಯೆಯನ್ನು ಪರಿಶೀಲಿಸಿ.' : 'Please check the title, price, location and 10-digit contact number.')
      return
    }
    if (!getCurrentFirebaseUser()) {
      setMessage(kn ? 'ಮೊದಲು ಮೊಬೈಲ್ OTP ಮೂಲಕ ಖಾತೆ ರಚಿಸಿ.' : 'Please verify your mobile number through account setup first.')
      return
    }
    setBusy(true)
    try {
      const result = await marketplaceAPI.createProperty(form)
      setMessage((kn ? 'ಪರಿಶೀಲನೆಗೆ ಸಲ್ಲಿಸಲಾಗಿದೆ. ಉಲ್ಲೇಖ: ' : 'Submitted for review. Reference: ') + result.referenceId)
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Unable to submit this property.')
    } finally {
      setBusy(false)
    }
  }
  return <section className="new-inner-section">
    <div className="new-results-heading"><div><span className="new-eyebrow"><i />{kn ? 'ನಿಮ್ಮ ಆಸ್ತಿಯನ್ನು ಪಟ್ಟಿ ಮಾಡಿ' : 'SELL OR RENT YOUR PROPERTY'}</span><h2>{kn ? 'ಆಸ್ತಿ ವಿವರಗಳನ್ನು ನಮೂದಿಸಿ' : 'Tell us about your property.'}</h2></div></div>
    <form className="property-listing-form" onSubmit={submit}>
      <label>{kn ? 'ಶೀರ್ಷಿಕೆ' : 'Listing title'}<input required maxLength={160} value={form.title} onChange={e => update('title', e.target.value)} /></label>
      <label>{kn ? 'ಆಸ್ತಿ ಪ್ರಕಾರ' : 'Property type'}<select value={form.propertyType} onChange={e => update('propertyType', e.target.value)}><option>Agricultural land</option><option>Residential plots</option><option>Houses</option><option>Commercial</option></select></label>
      <label>{kn ? 'ವಹಿವಾಟು' : 'Listing type'}<select value={form.listingType} onChange={e => update('listingType', e.target.value)}><option value="Sale">For sale</option><option value="Rent">For rent</option></select></label>
      <label>{kn ? 'ಬೆಲೆ (₹)' : 'Expected price (₹)'}<input required type="number" min="0" value={form.price || ''} onChange={e => update('price', Number(e.target.value))} /></label>
      <label>{kn ? 'ವಿಸ್ತೀರ್ಣ' : 'Land area'}<input type="number" min="0" step="0.001" value={form.landArea ?? ''} onChange={e => update('landArea', e.target.value ? Number(e.target.value) : undefined)} /></label>
      <label>{kn ? 'ವಿಸ್ತೀರ್ಣದ ಘಟಕ' : 'Area unit'}<select value={form.landAreaUnit || 'gunta'} onChange={e => update('landAreaUnit', e.target.value)}><option value="gunta">Gunta</option><option value="acre">Acre</option><option value="sqft">Sq. ft.</option><option value="sqyd">Sq. yd.</option></select></label>
      <label>{kn ? 'ನಗರ / ಊರು' : 'City / town'}<input required value={form.city} onChange={e => update('city', e.target.value)} /></label>
      <label>{kn ? 'ಪಿನ್ ಕೋಡ್' : 'PIN code'}<input inputMode="numeric" maxLength={6} value={form.pinCode || ''} onChange={e => update('pinCode', e.target.value.replace(/\D/g, '').slice(0, 6))} /></label>
      <label>{kn ? 'ಪ್ರದೇಶ / ಗ್ರಾಮ' : 'Locality / village'}<input required value={form.locality} onChange={e => update('locality', e.target.value)} /></label>
      <label className="property-form-wide">{kn ? 'ಪೂರ್ಣ ವಿಳಾಸ' : 'Full address'}<input value={form.address || ''} onChange={e => update('address', e.target.value)} /></label>
      <label>{kn ? 'ಸಂಪರ್ಕ ಮೊಬೈಲ್' : 'Contact mobile'}<input required type="tel" inputMode="numeric" maxLength={10} value={form.contactPhone} onChange={e => update('contactPhone', e.target.value.replace(/\D/g, '').slice(0, 10))} /></label>
      <label className="property-form-wide">{kn ? 'ವಿವರಣೆ' : 'Description'}<textarea rows={3} maxLength={3000} value={form.description || ''} onChange={e => update('description', e.target.value)} /></label>
      <div className="property-form-wide"><button className="new-btn new-btn-primary" type="submit" disabled={busy}>{busy ? (kn ? 'ಸಲ್ಲಿಸಲಾಗುತ್ತಿದೆ…' : 'Submitting…') : (kn ? 'ಪರಿಶೀಲನೆಗೆ ಸಲ್ಲಿಸಿ' : 'Submit for review')}</button></div>
    </form>
    {message && <div className="property-form-message" role="status">{message}{!getCurrentFirebaseUser() && onNavigate && <button type="button" className="new-text-link" onClick={() => onNavigate('onboarding')}>{kn ? 'ಮೊಬೈಲ್ ಪರಿಶೀಲಿಸಿ' : 'Verify mobile number'} →</button>}</div>}
  </section>
}
