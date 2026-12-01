import { useEffect, useState, type FormEvent } from 'react'
import { useLanguage } from '../contexts/LanguageContext'
import { requestsAPI, type CreateServiceRequestDTO, type ServiceRequest } from '../services/api'
import { getCurrentFirebaseUser } from '../services/firebaseAuth'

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
  const [form, setForm] = useState({ ...emptyForm, city: selectedLocation, name: currentUser?.displayName || '', phone: currentUser?.phoneNumber?.replace(/\\D/g, '').slice(-10) || '' })
  const [category, setCategory] = useState('')
  const [selectedServices, setSelectedServices] = useState<string[]>([])
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [request, setRequest] = useState<ServiceRequest | null>(null)
  const selectedCategory = serviceOptions.find(option => option.name === category)

  useEffect(() => { setForm(current => ({ ...current, city: selectedLocation })) }, [selectedLocation])

  const update = (field: keyof typeof emptyForm, value: string) => {
    setForm(current => ({ ...current, [field]: value }))
  }

  const toggleService = (value: string) => {
    setSelectedServices(current => current.includes(value)
      ? current.filter(item => item !== value)
      : [...current, value])
  }

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setError('')
    if (!form.name.trim() || !/^\d{10}$/.test(form.phone) || !form.street.trim() ||
      !form.area.trim() || !form.city.trim() || !/^\d{6}$/.test(form.pinCode) ||
      !category || selectedServices.length === 0) {
      setError(kn ? 'ದಯವಿಟ್ಟು ಅಗತ್ಯವಿರುವ ಎಲ್ಲಾ ವಿವರಗಳನ್ನು ಸರಿಯಾಗಿ ನಮೂದಿಸಿ.' : 'Please complete all required fields and select at least one service.')
      return
    }

    const payload: CreateServiceRequestDTO = {
      ...form,
      name: form.name.trim(),
      phone: form.phone,
      category,
      selectedServices
    }

    setSaving(true)
    try {
      const result = await requestsAPI.create(payload)
      setRequest(result)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : (kn ? 'ವಿನಂತಿ ಸಲ್ಲಿಸಲು ಸಾಧ್ಯವಾಗಲಿಲ್ಲ. ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ.' : 'We could not submit your request. Please try again.'))
    } finally {
      setSaving(false)
    }
  }

  if (request) {
    return (
      <div className="new-inner-page">
        <section className="request-confirmation">
          <span className="request-success-mark">✓</span>
          <span className="new-eyebrow"><i />{kn ? 'ವಿನಂತಿ ಸ್ವೀಕರಿಸಲಾಗಿದೆ' : 'REQUEST RECEIVED'}</span>
          <h1>{kn ? 'ನಿಮ್ಮ ವಿನಂತಿ ನಮಗೆ ತಲುಪಿದೆ.' : 'Your request is with us.'}</h1>
          <p>{kn ? 'ನಮ್ಮ ತಂಡವು ನಿಮ್ಮ ವಿವರಗಳನ್ನು ಪರಿಶೀಲಿಸಿ ಮುಂದಿನ ಹಂತದ ಕುರಿತು ಸಂಪರ್ಕಿಸುತ್ತದೆ.' : 'Our team will review the details and contact you to confirm the next steps.'}</p>
          <div className="request-reference"><span>{kn ? 'ಉಲ್ಲೇಖ ಸಂಖ್ಯೆ' : 'REFERENCE NUMBER'}</span><strong>{request.referenceId}</strong></div>
          <button className="new-btn new-btn-primary" onClick={() => onNavigate('home')}>{kn ? 'ಮುಖಪುಟಕ್ಕೆ ಹಿಂತಿರುಗಿ' : 'Back to home'} →</button>
        </section>
      </div>
    )
  }

  return (
    <div className="new-inner-page">
      <section className="new-page-hero request-hero">
        <span className="new-eyebrow"><i />{kn ? 'ಸೇವಾ ವಿನಂತಿ' : 'SERVICE REQUEST'}</span>
        <h1>{kn ? 'ನಿಮಗೆ ಬೇಕಾದ ಸಹಾಯವನ್ನು ತಿಳಿಸಿ.' : 'Tell us what help you need.'}</h1>
        <p>{kn ? 'ನಿಮ್ಮ ವಿವರಗಳು ಮತ್ತು ಸೇವೆಯ ಅಗತ್ಯವನ್ನು ಹಂಚಿಕೊಳ್ಳಿ. ನಮ್ಮ ತಂಡವು ನಿಮ್ಮನ್ನು ಸಂಪರ್ಕಿಸುತ್ತದೆ.' : 'Share your contact details and the task. Our team will get in touch to coordinate your request.'}</p>
      </section>

      <form className="request-form" onSubmit={submit}>
        <div className="request-form-section">
          <span className="new-eyebrow"><i />01 · {kn ? 'ಸೇವೆಯ ವಿವರಗಳು' : 'SERVICE DETAILS'}</span>
          <h2>{kn ? 'ಯಾವ ಸೇವೆ ಬೇಕು?' : 'What service do you need?'}</h2>
          <label className="request-field">
            <span>{kn ? 'ಸೇವಾ ವಿಭಾಗ' : 'Service category'} *</span>
            <select value={category} onChange={event => { setCategory(event.target.value); setSelectedServices([]) }} required>
              <option value="">{kn ? 'ವಿಭಾಗ ಆಯ್ಕೆಮಾಡಿ' : 'Choose a category'}</option>
              {serviceOptions.map(option => <option key={option.name} value={option.name}>{option.name}</option>)}
            </select>
          </label>
          {selectedCategory && <div className="request-service-options">
            <span className="request-field-title">{kn ? 'ಬೇಕಾದ ಕೆಲಸಗಳನ್ನು ಆಯ್ಕೆಮಾಡಿ' : 'Select the tasks you need'} *</span>
            <div className="request-check-grid">
              {selectedCategory.items.map(item => <label key={item} className="request-check">
                <input type="checkbox" checked={selectedServices.includes(item)} onChange={() => toggleService(item)} />
                <span>{item}</span>
              </label>)}
            </div>
          </div>}
          <label className="request-field">
            <span>{kn ? 'ಹೆಚ್ಚುವರಿ ಮಾಹಿತಿ' : 'Additional notes'}</span>
            <textarea value={form.notes} onChange={event => update('notes', event.target.value)} rows={3} placeholder={kn ? 'ಕೆಲಸದ ಬಗ್ಗೆ ಇನ್ನಷ್ಟು ವಿವರಿಸಿ (ಐಚ್ಛಿಕ)' : 'Describe the task or any special instructions (optional)'} />
          </label>
        </div>

        <div className="request-form-section">
          <span className="new-eyebrow"><i />02 · {kn ? 'ಸಂಪರ್ಕ ವಿವರಗಳು' : 'CONTACT DETAILS'}</span>
          <h2>{kn ? 'ನಾವು ನಿಮ್ಮನ್ನು ಹೇಗೆ ಸಂಪರ್ಕಿಸಬೇಕು?' : 'How can we reach you?'}</h2>
          <div className="request-fields-grid">
            <label className="request-field"><span>{kn ? 'ಪೂರ್ಣ ಹೆಸರು' : 'Full name'} *</span><input value={form.name} onChange={event => update('name', event.target.value)} required /></label>
            <label className="request-field"><span>{kn ? 'ಮೊಬೈಲ್ ಸಂಖ್ಯೆ' : 'Mobile number'} *</span><div className="request-phone"><span>+91</span><input value={form.phone} onChange={event => update('phone', event.target.value.replace(/\D/g, '').slice(0, 10))} inputMode="numeric" maxLength={10} required /></div></label>
          </div>
        </div>

        <div className="request-form-section">
          <span className="new-eyebrow"><i />03 · {kn ? 'ಸೇವೆಯ ಸ್ಥಳ' : 'SERVICE LOCATION'}</span>
          <h2>{kn ? 'ಸೇವೆ ಎಲ್ಲಿ ಬೇಕು?' : 'Where do you need the service?'}</h2>
          <div className="request-fields-grid">
            <label className="request-field"><span>{kn ? 'ಮನೆ / ಕಟ್ಟಡ' : 'Building / house'}</span><input value={form.building} onChange={event => update('building', event.target.value)} /></label>
            <label className="request-field"><span>{kn ? 'ಮಹಡಿ / ಫ್ಲಾಟ್' : 'Floor / flat'}</span><input value={form.floor} onChange={event => update('floor', event.target.value)} /></label>
            <label className="request-field request-field-wide"><span>{kn ? 'ರಸ್ತೆ / ವಿಳಾಸ' : 'Street / address'} *</span><input value={form.street} onChange={event => update('street', event.target.value)} required /></label>
            <label className="request-field"><span>{kn ? 'ಪ್ರದೇಶ' : 'Area / locality'} *</span><input value={form.area} onChange={event => update('area', event.target.value)} required /></label>
            <label className="request-field"><span>{kn ? 'ನಗರ / ಊರು' : 'City / town'} *</span><input value={form.city} onChange={event => update('city', event.target.value)} required /></label>
            <label className="request-field"><span>{kn ? 'ಪಿನ್ ಕೋಡ್' : 'PIN code'} *</span><input value={form.pinCode} onChange={event => update('pinCode', event.target.value.replace(/\D/g, '').slice(0, 6))} inputMode="numeric" maxLength={6} required /></label>
            <label className="request-field"><span>{kn ? 'ಹತ್ತಿರದ ಗುರುತು' : 'Landmark'}</span><input value={form.landmark} onChange={event => update('landmark', event.target.value)} /></label>
          </div>
        </div>

        <div className="request-form-section">
          <span className="new-eyebrow"><i />04 · {kn ? 'ಸಮಯದ ಆಯ್ಕೆ' : 'PREFERRED TIMING'}</span>
          <h2>{kn ? 'ಯಾವಾಗ ಸೇವೆ ಬೇಕು?' : 'When would you prefer the service?'}</h2>
          <div className="request-fields-grid">
            <label className="request-field"><span>{kn ? 'ಆದ್ಯತೆಯ ದಿನಾಂಕ' : 'Preferred date'}</span><input type="date" min={new Date().toISOString().slice(0, 10)} value={form.preferredDate} onChange={event => update('preferredDate', event.target.value)} /></label>
            <label className="request-field"><span>{kn ? 'ಆದ್ಯತೆಯ ಸಮಯ' : 'Preferred time'}</span><select value={form.preferredTime} onChange={event => update('preferredTime', event.target.value)}><option value="">{kn ? 'ಯಾವುದೇ ಸಮಯ' : 'Any time'}</option><option value="Morning">Morning</option><option value="Afternoon">Afternoon</option><option value="Evening">Evening</option></select></label>
          </div>
        </div>

        {error && <div className="request-error" role="alert">{error}</div>}
        <div className="request-submit-row">
          <button type="button" className="new-btn new-btn-ghost" onClick={() => onNavigate('services')}>{kn ? 'ಹಿಂದೆ' : 'Back to services'}</button>
          <button type="submit" className="new-btn new-btn-primary" disabled={saving}>{saving ? (kn ? 'ಸಲ್ಲಿಸಲಾಗುತ್ತಿದೆ…' : 'Submitting…') : (kn ? 'ವಿನಂತಿ ಸಲ್ಲಿಸಿ' : 'Submit request')} →</button>
        </div>
        <p className="request-privacy-note">{kn ? 'ನಿಮ್ಮ ವಿವರಗಳನ್ನು ಈ ಸೇವಾ ವಿನಂತಿಯನ್ನು ನಿರ್ವಹಿಸಲು ಮಾತ್ರ ಬಳಸಲಾಗುತ್ತದೆ.' : 'Your details are used only to coordinate this service request.'}</p>
      </form>
    </div>
  )
}
