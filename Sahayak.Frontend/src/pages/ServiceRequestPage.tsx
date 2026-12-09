import { useEffect, useState, type FormEvent } from 'react'
import { useLanguage } from '../contexts/LanguageContext'
import { marketplaceAPI, requestsAPI, type CreateServiceRequestDTO, type ServiceRequest } from '../services/api'
import { getCurrentFirebaseUser } from '../services/firebaseAuth'
import { showToast } from '../services/uiFeedback'

const serviceOptions = [
  { name: 'Electrical', items: ['Electrical repairs', 'Wiring & installation', 'Lighting & fans'] },
  { name: 'Plumbing', items: ['Leak repairs', 'Tap & fitting installation', 'Bathroom plumbing'] },
  { name: 'AC & Appliance Repair', items: ['AC service', 'Refrigerator repair', 'Washing machine repair'] },
  { name: 'Home Cleaning', items: ['Deep cleaning', 'Kitchen cleaning', 'Bathroom cleaning'] },
  { name: 'Carpentry', items: ['Furniture repair', 'Door & lock work', 'Custom woodwork'] },
  { name: 'Painting & Home Maintenance', items: ['Interior painting', 'Exterior painting', 'General maintenance'] },
  { name: 'Vehicle Care', items: ['Car wash', 'Two-wheeler care', 'Basic vehicle maintenance'] },
  { name: 'Gardening', items: ['Garden maintenance', 'Plant care', 'Lawn care'] },
  { name: 'Education & Personal Assistance', items: ['Home tutoring', 'Personal assistance', 'Everyday errands'] },
  { name: 'Moving & Shifting', items: ['House shifting', 'Packing assistance', 'Loading & unloading'] }
]

const emptyForm = {
  name: '', phone: '', floor: '', building: '', street: '', area: '',
  city: 'Bengaluru', pinCode: '', landmark: '', preferredDate: '',
  preferredTime: '', notes: ''
}

export default function ServiceRequestPage({ onNavigate, selectedLocation }: { onNavigate: (page: string) => void; selectedLocation: string }) {
  const { lang } = useLanguage()
  const kn = lang === 'kn'
  const currentUser = getCurrentFirebaseUser()
  const [form, setForm] = useState({ ...emptyForm, city: selectedLocation, name: currentUser?.displayName || '', phone: currentUser?.phoneNumber?.replace(/\D/g, '').slice(-10) || '' })
  const [category, setCategory] = useState('')
  const [selectedServices, setSelectedServices] = useState<string[]>([])
  const [step, setStep] = useState(0)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [request, setRequest] = useState<ServiceRequest | null>(null)
  const upiId = (import.meta.env as ImportMetaEnv & { VITE_PROPERTY_VISIT_UPI_ID?: string }).VITE_PROPERTY_VISIT_UPI_ID?.trim() || ''
  const bookingUpiUri = upiId ? `upi://pay?pa=${encodeURIComponent(upiId)}&pn=${encodeURIComponent('Saha-yak')}&am=99.00&cu=INR&tn=${encodeURIComponent('Service booking ' + form.phone)}` : ''
  const bookingQrUrl = bookingUpiUri ? `https://api.qrserver.com/v1/create-qr-code/?size=240x240&data=${encodeURIComponent(bookingUpiUri)}` : ''
  const selectedCategory = serviceOptions.find(option => option.name === category)
  const labels = kn
    ? ['ಸೇವೆ', 'ಸ್ಥಳ', 'ಸಂಪರ್ಕ ಮತ್ತು ಸಮಯ', 'ಪರಿಶೀಲಿಸಿ']
    : ['Service', 'Location', 'Contact & time', 'Review']

  useEffect(() => {
    setForm(current => ({ ...current, city: selectedLocation }))
  }, [selectedLocation])

  useEffect(() => {
    let active = true
    const applyAddress = (address: { houseNumber?: string; road?: string; neighbourhood?: string; suburb?: string; city?: string; district?: string; postcode?: string }) => {
      if (!active) return
      setForm(current => ({
        ...current,
        building: current.building || address.houseNumber || '',
        street: current.street || address.road || '',
        area: current.area || address.neighbourhood || address.suburb || address.district || '',
        city: address.city || current.city,
        pinCode: current.pinCode || address.postcode || ''
      }))
    }
    const loadAddress = async () => {
      try {
        if (getCurrentFirebaseUser()) {
          const profile = await marketplaceAPI.getMyProfile()
          if (profile.savedAddress) {
            localStorage.setItem('sahayak-location-details', JSON.stringify(profile.savedAddress))
            applyAddress(profile.savedAddress)
            return
          }
        }
      } catch { /* Fall back to the address cached on this device. */ }
      try {
        const saved = localStorage.getItem('sahayak-location-details')
        if (saved) applyAddress(JSON.parse(saved))
      } catch { /* The user can enter the address manually. */ }
    }
    void loadAddress()
    return () => { active = false }
  }, [])

  const update = (field: keyof typeof emptyForm, value: string) => setForm(current => ({ ...current, [field]: value }))
  const toggleService = (value: string) => setSelectedServices(current => current.includes(value) ? current.filter(item => item !== value) : [...current, value])

  const validateStep = () => {
    if (step === 0 && (!category || selectedServices.length === 0)) {
      setError(kn ? 'ದಯವಿಟ್ಟು ಸೇವೆ ಮತ್ತು ಕೆಲಸವನ್ನು ಆಯ್ಕೆಮಾಡಿ.' : 'Choose a service category and at least one task.')
      return false
    }
    if (step === 1 && (!form.street.trim() || !form.area.trim() || !form.city.trim() || !/^\d{6}$/.test(form.pinCode))) {
      setError(kn ? 'ದಯವಿಟ್ಟು ವಿಳಾಸ, ಪ್ರದೇಶ, ನಗರ ಮತ್ತು ಸರಿಯಾದ ಪಿನ್ ಕೋಡ್ ನಮೂದಿಸಿ.' : 'Enter your street, area, city and a valid 6-digit PIN code.')
      return false
    }
    if (step === 2 && (!form.name.trim() || !/^\d{10}$/.test(form.phone))) {
      setError(kn ? 'ದಯವಿಟ್ಟು ಹೆಸರು ಮತ್ತು ಸರಿಯಾದ ಮೊಬೈಲ್ ಸಂಖ್ಯೆಯನ್ನು ನಮೂದಿಸಿ.' : 'Enter your name and a valid 10-digit mobile number.')
      return false
    }
    setError('')
    return true
  }

  const next = () => {
    if (!validateStep()) return
    setStep(current => Math.min(3, current + 1))
  }
  const back = () => { setError(''); setStep(current => Math.max(0, current - 1)) }

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (step < 3) { next(); return }
    if (!validateStep()) return
    const payload: CreateServiceRequestDTO = { ...form, name: form.name.trim(), phone: form.phone, category, selectedServices }
    setSaving(true)
    setError('')
    try {
      const result = await requestsAPI.create(payload)
      setRequest(result)
      showToast('Your booking was submitted. The ₹99 payment is awaiting verification.', 'success')
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : (kn ? 'ವಿನಂತಿ ಸಲ್ಲಿಸಲು ಸಾಧ್ಯವಾಗಲಿಲ್ಲ. ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ.' : 'We could not submit your request. Please try again.'))
    } finally { setSaving(false) }
  }

  if (request) return (
    <div className="new-inner-page">
      <section className="request-confirmation">
        <span className="request-success-mark">✓</span>
        <span className="new-eyebrow"><i />{kn ? 'ವಿನಂತಿ ಸ್ವೀಕರಿಸಲಾಗಿದೆ' : 'REQUEST RECEIVED'}</span>
        <h1>{kn ? 'ನಿಮ್ಮ ವಿನಂತಿ ನಮಗೆ ತಲುಪಿದೆ.' : 'Your request is with us.'}</h1>
        <p>{kn ? 'ನಿಮ್ಮ ₹99 ಪಾವತಿಯನ್ನು ನಿರ್ವಹಣಾ ತಂಡ ಪರಿಶೀಲಿಸಿದ ನಂತರ ಸೇವಾ ಪಾಲುದಾರರಿಗೆ ವಿನಂತಿ ಕಳುಹಿಸಲಾಗುತ್ತದೆ.' : 'Your booking is received. A provider will be assigned after the admin verifies your ₹99 booking fee.'}</p>
        <div className="request-reference"><span>{kn ? 'ಉಲ್ಲೇಖ ಸಂಖ್ಯೆ' : 'REFERENCE NUMBER'}</span><strong>{request.referenceId}</strong></div><div className="request-payment-pending"><b>₹99 · Payment awaiting verification</b><small>Keep this reference number. Saha-yak admin will verify the UPI payment before assigning a provider.</small></div>
        <button className="new-btn new-btn-primary" onClick={() => onNavigate('home')}>{kn ? 'ಮುಖಪುಟಕ್ಕೆ ಹಿಂತಿರುಗಿ' : 'Back to home'} →</button>
      </section>
    </div>
  )

  return (
    <div className="new-inner-page">
      <section className="new-page-hero request-hero">
        <span className="new-eyebrow"><i />{kn ? 'ಸರಳ ಸೇವಾ ಬುಕ್ಕಿಂಗ್' : 'EASY SERVICE BOOKING'}</span>
        <h1>{kn ? 'ನಿಮಗೆ ಯಾವ ಸಹಾಯ ಬೇಕು?' : 'What can we help you with?'}</h1>
        <p>{kn ? 'ಕೆಲವೇ ಹಂತಗಳಲ್ಲಿ ವಿನಂತಿ ಸಲ್ಲಿಸಿ. ನಿಮ್ಮ ವಿವರಗಳನ್ನು ಹಂತ ಹಂತವಾಗಿ ಭರ್ತಿ ಮಾಡಿ.' : 'Tell us what you need in a few quick steps. You can review everything before sending.'}</p>
      </section>

      <form className="request-form request-wizard" onSubmit={submit}>
        <div className="request-wizard-progress">
          <div className="request-wizard-meta"><strong>{kn ? 'ಹಂತ' : 'STEP'} {step + 1} / 4 · {labels[step]}</strong><span>{Math.round(((step + 1) / 4) * 100)}%</span></div>
          <div className="request-wizard-track"><span style={{ width: ((step + 1) / 4) * 100 + '%' }} /></div>
          <div className="request-wizard-steps">{labels.map((label, index) => <span key={label} className={index <= step ? 'is-active' : ''}>{label}</span>)}</div>
        </div>

        {step === 0 && <div className="request-form-section">
          <span className="new-eyebrow"><i />01 · {kn ? 'ಸೇವೆಯನ್ನು ಆಯ್ಕೆಮಾಡಿ' : 'CHOOSE A SERVICE'}</span>
          <h2>{kn ? 'ಯಾವ ಕೆಲಸ ಮಾಡಿಸಬೇಕು?' : 'What do you need help with?'}</h2>
          <label className="request-field"><span>{kn ? 'ಸೇವಾ ವಿಭಾಗ' : 'Service category'} *</span>
            <select value={category} onChange={event => { setCategory(event.target.value); setSelectedServices([]) }} required>
              <option value="">{kn ? 'ವಿಭಾಗ ಆಯ್ಕೆಮಾಡಿ' : 'Select a category'}</option>
              {serviceOptions.map(option => <option key={option.name} value={option.name}>{option.name}</option>)}
            </select>
          </label>
          {selectedCategory && <div className="request-service-options">
            <span className="request-field-title">{kn ? 'ನಿಮಗೆ ಬೇಕಾದ ಕೆಲಸ ಆಯ್ಕೆಮಾಡಿ' : 'Choose the task(s)'} *</span>
            <div className="request-check-grid">{selectedCategory.items.map(item => <label key={item} className="request-check"><input type="checkbox" checked={selectedServices.includes(item)} onChange={() => toggleService(item)} /><span>{item}</span></label>)}</div>
          </div>}
          <label className="request-field"><span>{kn ? 'ಹೆಚ್ಚುವರಿ ಮಾಹಿತಿ (ಐಚ್ಛಿಕ)' : 'Anything else? (optional)'}</span><textarea value={form.notes} onChange={event => update('notes', event.target.value)} rows={3} placeholder={kn ? 'ಸಮಸ್ಯೆ ಅಥವಾ ಕೆಲಸದ ಬಗ್ಗೆ ತಿಳಿಸಿ' : 'Add a short note about the issue or task'} /></label>
        </div>}

        {step === 1 && <div className="request-form-section">
          <span className="new-eyebrow"><i />02 · {kn ? 'ಸೇವೆಯ ಸ್ಥಳ' : 'SERVICE LOCATION'}</span>
          <h2>{kn ? 'ನಾವು ಎಲ್ಲಿಗೆ ಬರಬೇಕು?' : 'Where should we come?'}</h2>
          <p className="request-step-hint">{kn ? 'ಸೇವೆಯನ್ನು ಒದಗಿಸಲು ಸರಿಯಾದ ವಿಳಾಸ ನೀಡಿ.' : 'Add the address where you need the service.'}</p>
          <div className="request-fields-grid">
            <label className="request-field request-field-wide"><span>{kn ? 'ರಸ್ತೆ / ವಿಳಾಸ' : 'Street / address'} *</span><input autoComplete="street-address" value={form.street} onChange={event => update('street', event.target.value)} /></label>
            <label className="request-field"><span>{kn ? 'ಪ್ರದೇಶ' : 'Area / locality'} *</span><input value={form.area} onChange={event => update('area', event.target.value)} /></label>
            <label className="request-field"><span>{kn ? 'ನಗರ / ಊರು' : 'City / town'} *</span><input value={form.city} onChange={event => update('city', event.target.value)} /></label>
            <label className="request-field"><span>{kn ? 'ಪಿನ್ ಕೋಡ್' : 'PIN code'} *</span><input value={form.pinCode} onChange={event => update('pinCode', event.target.value.replace(/\D/g, '').slice(0, 6))} inputMode="numeric" maxLength={6} /></label>
            <label className="request-field"><span>{kn ? 'ಹತ್ತಿರದ ಗುರುತು' : 'Landmark (optional)'}</span><input value={form.landmark} onChange={event => update('landmark', event.target.value)} /></label>
            <label className="request-field"><span>{kn ? 'ಕಟ್ಟಡ / ಮನೆ' : 'Building / house (optional)'}</span><input value={form.building} onChange={event => update('building', event.target.value)} /></label>
            <label className="request-field"><span>{kn ? 'ಮಹಡಿ / ಫ್ಲಾಟ್' : 'Floor / flat (optional)'}</span><input value={form.floor} onChange={event => update('floor', event.target.value)} /></label>
          </div>
        </div>}

        {step === 2 && <div className="request-form-section">
          <span className="new-eyebrow"><i />03 · {kn ? 'ಸಂಪರ್ಕ ಮತ್ತು ಸಮಯ' : 'CONTACT & TIMING'}</span>
          <h2>{kn ? 'ಯಾವಾಗ ಮತ್ತು ಯಾರನ್ನು ಸಂಪರ್ಕಿಸಬೇಕು?' : 'When should we contact you?'}</h2>
          <div className="request-fields-grid">
            <label className="request-field"><span>{kn ? 'ಪೂರ್ಣ ಹೆಸರು' : 'Your name'} *</span><input autoComplete="name" value={form.name} onChange={event => update('name', event.target.value)} /></label>
            <label className="request-field"><span>{kn ? 'ಮೊಬೈಲ್ ಸಂಖ್ಯೆ' : 'Mobile number'} *</span><div className="request-phone"><span>+91</span><input autoComplete="tel-national" value={form.phone} onChange={event => update('phone', event.target.value.replace(/\D/g, '').slice(0, 10))} inputMode="numeric" maxLength={10} /></div></label>
            <label className="request-field"><span>{kn ? 'ಯಾವ ದಿನ ಬೇಕು?' : 'Preferred date (optional)'}</span><input type="date" min={new Date().toISOString().slice(0, 10)} value={form.preferredDate} onChange={event => update('preferredDate', event.target.value)} /></label>
            <label className="request-field"><span>{kn ? 'ಯಾವ ಸಮಯ?' : 'Preferred time (optional)'}</span><select value={form.preferredTime} onChange={event => update('preferredTime', event.target.value)}><option value="">{kn ? 'ಯಾವುದೇ ಸಮಯ' : 'Any time'}</option><option value="Morning">{kn ? 'ಬೆಳಗ್ಗೆ' : 'Morning'}</option><option value="Afternoon">{kn ? 'ಮಧ್ಯಾಹ್ನ' : 'Afternoon'}</option><option value="Evening">{kn ? 'ಸಂಜೆ' : 'Evening'}</option></select></label>
          </div>
          <p className="request-privacy-note">{kn ? 'ನಿಮ್ಮ ವಿವರಗಳನ್ನು ಈ ಸೇವಾ ವಿನಂತಿಯನ್ನು ನಿರ್ವಹಿಸಲು ಮಾತ್ರ ಬಳಸಲಾಗುತ್ತದೆ.' : 'Your verified account number is prefilled. Contact details are used only to coordinate this request.'}</p>
        </div>}

        {step === 3 && <div className="request-form-section request-review">
          <span className="new-eyebrow"><i />04 · {kn ? 'ಅಂತಿಮ ಪರಿಶೀಲನೆ' : 'FINAL REVIEW'}</span>
          <h2>{kn ? 'ವಿನಂತಿಯನ್ನು ಪರಿಶೀಲಿಸಿ' : 'Review your request'}</h2>
          <p className="request-step-hint">{kn ? 'ಎಲ್ಲವೂ ಸರಿಯಾಗಿದ್ದರೆ ₹99 ಪಾವತಿಸಿ ಬುಕ್ಕಿಂಗ್ ಸಲ್ಲಿಸಿ.' : 'Review your details, pay the ₹99 booking fee and submit your booking.'}</p>
          <div className="request-review-card">
            <div><span>{kn ? 'ಸೇವೆ' : 'SERVICE'}</span><strong>{category}</strong><small>{selectedServices.join(', ')}</small></div>
            <div><span>{kn ? 'ವಿಳಾಸ' : 'LOCATION'}</span><strong>{form.street}, {form.area}</strong><small>{form.city} · {form.pinCode}{form.landmark ? ' · ' + form.landmark : ''}</small></div>
            <div><span>{kn ? 'ಸಂಪರ್ಕ' : 'CONTACT'}</span><strong>{form.name}</strong><small>+91 {form.phone}</small></div>
            <div><span>{kn ? 'ಸಮಯ' : 'PREFERRED TIME'}</span><strong>{form.preferredDate || (kn ? 'ದಿನಾಂಕ ನಿಗದಿಯಾಗಿಲ್ಲ' : 'Date not specified')}</strong><small>{form.preferredTime || (kn ? 'ಯಾವುದೇ ಸಮಯ' : 'Any time')}</small></div>
            {form.notes && <div><span>{kn ? 'ಹೆಚ್ಚುವರಿ ಮಾಹಿತಿ' : 'NOTES'}</span><strong>{form.notes}</strong></div>}
          </div>
          <div className="request-booking-fee">
            <div><span>SAHAYAK BOOKING FEE</span><strong>₹99</strong><small>One-time fee · Separate from the service provider’s charges</small></div>
            {bookingQrUrl ? <img src={bookingQrUrl} alt="UPI QR code to pay the ₹99 Saha-yak service booking fee" width="180" height="180" /> : <div className="request-payment-config-warning">UPI payment is not configured. Please contact Saha-yak support before submitting.</div>}
            {bookingUpiUri && <a className="new-btn new-btn-secondary" href={bookingUpiUri}>Open UPI app to pay ₹99 ↗</a>}
            <p>After paying, select “I have paid — submit booking”. Payment is verified manually by Saha-yak admin. Do not upload a screenshot or transaction ID. If the provider rejects the booking, the full ₹99 is refundable; admin will process the refund.</p>
          </div>
        </div>}

        {error && <div className="request-error" role="alert">{error}</div>}
        <div className="request-submit-row request-wizard-actions">
          {step === 0
            ? <button type="button" className="new-btn new-btn-ghost" onClick={() => onNavigate('services')}>{kn ? 'ಸೇವೆಗಳಿಗೆ ಹಿಂತಿರುಗಿ' : 'Back to services'}</button>
            : <button type="button" className="new-btn new-btn-ghost" onClick={back}>← {kn ? 'ಹಿಂದೆ' : 'Back'}</button>}
          {step < 3
            ? <button type="button" className="new-btn new-btn-primary" onClick={next}>{kn ? 'ಮುಂದುವರಿಸಿ' : 'Continue'} →</button>
            : <button type="submit" className="new-btn new-btn-primary" disabled={saving || !bookingUpiUri}>{saving ? (kn ? 'ಸಲ್ಲಿಸಲಾಗುತ್ತಿದೆ…' : 'Sending…') : (kn ? '₹99 ಪಾವತಿಸಿ · ಬುಕ್ಕಿಂಗ್ ಸಲ್ಲಿಸಿ' : 'I have paid — submit booking')} →</button>}
        </div>
      </form>
    </div>
  )
}
