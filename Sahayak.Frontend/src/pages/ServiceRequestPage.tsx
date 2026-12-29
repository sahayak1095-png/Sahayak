import { useEffect, useState, type FormEvent } from 'react'
import { useLanguage } from '../contexts/LanguageContext'
import { marketplaceAPI, requestsAPI, type CreateServiceRequestDTO, type ServiceRequest } from '../services/api'
import { getCurrentFirebaseUser } from '../services/firebaseAuth'
import { showToast } from '../services/uiFeedback'
import { isValidIndianMobile, isValidPinCode, isValidFutureOrTodayDate } from '../services/formValidation'

const serviceOptions = [
  { name: 'Electrical', items: ['Electrical repairs', 'Wiring & installation', 'Lighting & fans'] },
  { name: 'Plumbing', items: ['Leak repairs', 'Tap & fitting installation', 'Bathroom plumbing'] },
  { name: 'AC & Appliance Repair', items: ['AC service', 'Refrigerator repair', 'Washing machine repair'] },
  { name: 'Home Cleaning', items: ['Deep cleaning', 'Kitchen cleaning', 'Bathroom cleaning'] },
  { name: 'Carpentry', items: ['Furniture repair', 'Door & lock work', 'Custom woodwork'] },
  { name: 'Painting & Home Maintenance', items: ['Interior painting', 'Exterior painting', 'General maintenance'] },
  { name: 'Vehicle Care', items: ['Car wash', 'Two-wheeler care', 'Basic vehicle maintenance'] },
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
  const [category, setCategory] = useState(() => {
    try { const pending = JSON.parse(localStorage.getItem('sahayak-selected-service') || 'null'); return typeof pending?.category === 'string' ? pending.category : '' } catch { return '' }
  })
  const [selectedServices, setSelectedServices] = useState<string[]>(() => {
    try { const pending = JSON.parse(localStorage.getItem('sahayak-selected-service') || 'null'); return Array.isArray(pending?.selectedServices) ? pending.selectedServices.filter((item: unknown): item is string => typeof item === 'string') : [] } catch { return [] }
  })
  const [step, setStep] = useState(0)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [request, setRequest] = useState<ServiceRequest | null>(null)
  const selectedCategory = serviceOptions.find(option => option.name === category)
  const labels = kn
    ? ['ಸೇವೆ', 'ವಿಳಾಸ ಮತ್ತು ಸಂಪರ್ಕ']
    : ['Service', 'Address & contact']

  useEffect(() => {
    setForm(current => ({ ...current, city: selectedLocation }))
  }, [selectedLocation])

  // Keep the selected homepage/services-page choice in the booking flow,
  // including while authentication redirects the user to onboarding.
  useEffect(() => {
    try { localStorage.removeItem('sahayak-selected-service') } catch { /* Ignore unavailable storage. */ }
  }, [])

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
    if (step === 1 && (!form.street.trim() || !form.area.trim() || !form.city.trim() || !isValidPinCode(form.pinCode))) {
      setError(kn ? 'ದಯವಿಟ್ಟು ವಿಳಾಸ, ಪ್ರದೇಶ, ನಗರ ಮತ್ತು ಸರಿಯಾದ ಪಿನ್ ಕೋಡ್ ನಮೂದಿಸಿ.' : 'Enter your street, area, city and a valid 6-digit PIN code.')
      return false
    }
    if (step === 1 && (form.name.trim().length < 2 || !isValidIndianMobile(form.phone))) {
      setError(kn ? 'ದಯವಿಟ್ಟು ಹೆಸರು ಮತ್ತು ಸರಿಯಾದ ಮೊಬೈಲ್ ಸಂಖ್ಯೆಯನ್ನು ನಮೂದಿಸಿ.' : 'Enter your name and a valid 10-digit mobile number.')
      return false
    }
    if (step === 1 && form.preferredDate && !isValidFutureOrTodayDate(form.preferredDate)) {
      setError(kn ? 'ಸರಿಯಾದ ಭವಿಷ್ಯದ ದಿನಾಂಕವನ್ನು ಆಯ್ಕೆಮಾಡಿ.' : 'Choose a valid preferred date today or later.')
      return false
    }
    setError('')
    return true
  }

  useEffect(() => {
    const syncWizardHistory = (event: PopStateEvent) => {
      if (event.state?.sahayakPage === 'request') {
        setStep(Number.isInteger(event.state?.sahayakRequestStep) ? Math.max(0, Math.min(1, event.state.sahayakRequestStep)) : 0)
        setError('')
      }
    }
    window.addEventListener('popstate', syncWizardHistory)
    return () => window.removeEventListener('popstate', syncWizardHistory)
  }, [])

  const next = () => {
    if (!validateStep()) return
    if (step === 0) {
      window.history.pushState({ ...(window.history.state || {}), sahayakPage: 'request', sahayakRequestStep: 1 }, '')
      setStep(1)
    }
  }
  const back = () => {
    setError('')
    if (step === 1 && window.history.state?.sahayakRequestStep === 1) window.history.back()
    else setStep(0)
  }

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (step < 1) { next(); return }
    if (!validateStep()) return
    const payload: CreateServiceRequestDTO = { ...form, name: form.name.trim(), phone: form.phone, category, selectedServices }
    setSaving(true)
    setError('')
    try {
      const result = await requestsAPI.create(payload)
      setRequest(result)
      showToast('Your service request was submitted successfully', 'success')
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
        <p>{kn ? 'ನಮ್ಮ ತಂಡವು ನಿಮ್ಮ ವಿವರಗಳನ್ನು ಪರಿಶೀಲಿಸಿ ಮುಂದಿನ ಹಂತದ ಕುರಿತು ಸಂಪರ್ಕಿಸುತ್ತದೆ.' : 'Our team will review your request and contact you about the next steps.'}</p>
        <div className="request-reference"><span>{kn ? 'ಉಲ್ಲೇಖ ಸಂಖ್ಯೆ' : 'REFERENCE NUMBER'}</span><strong>{request.referenceId}</strong></div>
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
          <div className="request-wizard-meta"><strong>{kn ? 'ಹಂತ' : 'STEP'} {step + 1} / 2 · {labels[step]}</strong><span>{Math.round(((step + 1) / 2) * 100)}%</span></div>
          <div className="request-wizard-track"><span style={{ width: ((step + 1) / 2) * 100 + '%' }} /></div>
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

        {step === 1 && <div className="request-step-content"><div className="request-form-section">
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
        </div>

        <div className="request-form-section">
          <span className="new-eyebrow"><i />{kn ? 'ಸಂಪರ್ಕ ಮತ್ತು ಸಮಯ' : 'CONTACT & TIMING'}</span>
          <h2>{kn ? 'ಯಾವಾಗ ಮತ್ತು ಯಾರನ್ನು ಸಂಪರ್ಕಿಸಬೇಕು?' : 'When should we contact you?'}</h2>
          <div className="request-fields-grid">
            <label className="request-field"><span>{kn ? 'ಪೂರ್ಣ ಹೆಸರು' : 'Your name'} *</span><input autoComplete="name" minLength={2} maxLength={100} value={form.name} onChange={event => update('name', event.target.value)} /></label>
            <label className="request-field"><span>{kn ? 'ಮೊಬೈಲ್ ಸಂಖ್ಯೆ' : 'Mobile number'} *</span><div className="request-phone"><span>+91</span><input autoComplete="tel-national" value={form.phone} onChange={event => update('phone', event.target.value.replace(/\D/g, '').slice(0, 10))} inputMode="numeric" maxLength={10} pattern="[6-9][0-9]{9}" /></div></label>
            <label className="request-field"><span>{kn ? 'ಯಾವ ದಿನ ಬೇಕು?' : 'Preferred date (optional)'}</span><input type="date" min={new Date().toISOString().slice(0, 10)} value={form.preferredDate} onChange={event => update('preferredDate', event.target.value)} /></label>
            <label className="request-field"><span>{kn ? 'ಯಾವ ಸಮಯ?' : 'Preferred time (optional)'}</span><select value={form.preferredTime} onChange={event => update('preferredTime', event.target.value)}><option value="">{kn ? 'ಯಾವುದೇ ಸಮಯ' : 'Any time'}</option><option value="Morning">{kn ? 'ಬೆಳಗ್ಗೆ' : 'Morning'}</option><option value="Afternoon">{kn ? 'ಮಧ್ಯಾಹ್ನ' : 'Afternoon'}</option><option value="Evening">{kn ? 'ಸಂಜೆ' : 'Evening'}</option></select></label>
          </div>
          <p className="request-privacy-note">{kn ? 'ನಿಮ್ಮ ವಿವರಗಳನ್ನು ಈ ಸೇವಾ ವಿನಂತಿಯನ್ನು ನಿರ್ವಹಿಸಲು ಮಾತ್ರ ಬಳಸಲಾಗುತ್ತದೆ.' : 'Your verified account number is prefilled. Contact details are used only to coordinate this request.'}</p>
        </div>

        <div className="request-form-section request-review">
          <span className="new-eyebrow"><i />REVIEW · {kn ? 'ಅಂತಿಮ ಪರಿಶೀಲನೆ' : 'FINAL REVIEW'}</span>
          <h2>{kn ? 'ವಿನಂತಿಯನ್ನು ಪರಿಶೀಲಿಸಿ' : 'Review your request'}</h2>
          <p className="request-step-hint">{kn ? 'ಎಲ್ಲವೂ ಸರಿಯಾಗಿದ್ದರೆ ವಿನಂತಿ ಸಲ್ಲಿಸಿ.' : 'Make sure the details are correct, then send your request.'}</p>
          <div className="request-review-card">
            <div><span>{kn ? 'ಸೇವೆ' : 'SERVICE'}</span><strong>{category}</strong><small>{selectedServices.join(', ')}</small></div>
            <div><span>{kn ? 'ವಿಳಾಸ' : 'LOCATION'}</span><strong>{form.street}, {form.area}</strong><small>{form.city} · {form.pinCode}{form.landmark ? ' · ' + form.landmark : ''}</small></div>
            <div><span>{kn ? 'ಸಂಪರ್ಕ' : 'CONTACT'}</span><strong>{form.name}</strong><small>+91 {form.phone}</small></div>
            <div><span>{kn ? 'ಸಮಯ' : 'PREFERRED TIME'}</span><strong>{form.preferredDate || (kn ? 'ದಿನಾಂಕ ನಿಗದಿಯಾಗಿಲ್ಲ' : 'Date not specified')}</strong><small>{form.preferredTime || (kn ? 'ಯಾವುದೇ ಸಮಯ' : 'Any time')}</small></div>
            {form.notes && <div><span>{kn ? 'ಹೆಚ್ಚುವರಿ ಮಾಹಿತಿ' : 'NOTES'}</span><strong>{form.notes}</strong></div>}
          </div>
        </div>
        </div>}

        {error && <div className="request-error" role="alert">{error}</div>}
        <div className="request-submit-row request-wizard-actions">
          {step === 0
            ? <button type="button" className="new-btn new-btn-ghost" onClick={() => onNavigate('services')}>{kn ? 'ಸೇವೆಗಳಿಗೆ ಹಿಂತಿರುಗಿ' : 'Back to services'}</button>
            : <button type="button" className="new-btn new-btn-ghost" onClick={back}>← {kn ? 'ಹಿಂದೆ' : 'Back'}</button>}
          {step < 1
            ? <button type="button" className="new-btn new-btn-primary" onClick={next}>{kn ? 'ಮುಂದುವರಿಸಿ' : 'Continue'} →</button>
            : <button type="submit" className="new-btn new-btn-primary" disabled={saving} aria-busy={saving}>{saving ? (kn ? 'ಸಲ್ಲಿಸಲಾಗುತ್ತಿದೆ…' : 'Sending…') : (kn ? 'ವಿನಂತಿ ಸಲ್ಲಿಸಿ' : 'Confirm request')} →</button>}
        </div>
      </form>
    </div>
  )
}
