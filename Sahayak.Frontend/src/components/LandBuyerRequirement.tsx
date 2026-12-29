import { useEffect, useRef, useState, type FormEvent } from 'react'
import { createPortal } from 'react-dom'
import { useLanguage } from '../contexts/LanguageContext'
import { landBuyerRequirementsAPI } from '../services/api'
import VisualIcon from './VisualIcon'

export default function LandBuyerRequirement() {
  const { lang } = useLanguage()
  const kn = lang === 'kn'
  const [open, setOpen] = useState(false)
  const modalHistoryKey = useRef('')
  const submissionKey = useRef('')
  const [submitting, setSubmitting] = useState(false)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [category, setCategory] = useState('Agricultural land')
  const isHome = ['Independent house', 'Apartment', 'Villa'].includes(category)

  useEffect(() => {
    if (!open) return
    const scrollY = window.scrollY
    const body = document.body
    const html = document.documentElement
    const previousBody = { position: body.style.position, top: body.style.top, left: body.style.left, right: body.style.right, width: body.style.width, overflow: body.style.overflow }
    const previousHtml = { overflow: html.style.overflow, overscrollBehavior: html.style.overscrollBehavior }
    body.style.position = 'fixed'; body.style.top = `-${scrollY}px`; body.style.left = '0'; body.style.right = '0'; body.style.width = '100%'; body.style.overflow = 'hidden'
    html.style.overflow = 'hidden'; html.style.overscrollBehavior = 'none'
    const historyKey = crypto.randomUUID()
    modalHistoryKey.current = historyKey
    window.history.pushState({ ...(window.history.state || {}), landBuyerRequirementModal: historyKey }, '', window.location.href)
    const closeOnEscape = (event: KeyboardEvent) => { if (event.key === 'Escape') setOpen(false) }
    const closeOnBack = () => setOpen(false)
    window.addEventListener('keydown', closeOnEscape)
    window.addEventListener('popstate', closeOnBack)
    return () => { window.removeEventListener('keydown', closeOnEscape); window.removeEventListener('popstate', closeOnBack); if (window.history.state?.landBuyerRequirementModal === historyKey) window.history.back(); Object.assign(body.style, previousBody); Object.assign(html.style, previousHtml); window.scrollTo(0, scrollY) }
  }, [open])

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const form = event.currentTarget
    const data = new FormData(form)
    if (String(data.get('website') || '').trim()) return
    setSubmitting(true); setError(''); setMessage('')
    try {
      const result = await landBuyerRequirementsAPI.create({
        idempotencyKey: submissionKey.current,
        name: String(data.get('name') || '').trim(),
        phone: String(data.get('phone') || '').trim(),
        whatsapp: String(data.get('whatsapp') || '').trim(),
        preferredLocation: String(data.get('preferredLocation') || '').trim(),
        landType: String(data.get('propertyType') || category),
        landArea: String(data.get('landArea') || '').trim(),
        landAreaUnit: String(data.get('landAreaUnit') || (isHome ? 'Sq. ft.' : 'Acre')),
        budget: String(data.get('budget') || '').trim(),
        purpose: String(data.get('purpose') || ''),
        notes: [String(data.get('notes') || '').trim(), `Preferred timing: ${String(data.get('timing') || 'Flexible')}.`, isHome ? `Home details: Bedrooms: ${String(data.get('bedrooms') || 'Not specified')}; Bathrooms: ${String(data.get('bathrooms') || 'Not specified')}; Condition: ${String(data.get('propertyCondition') || 'Any')}; Built-up area: ${String(data.get('landArea') || 'Not specified')} ${String(data.get('landAreaUnit') || 'Sq. ft.') }.` : ''].filter(Boolean).join('\n'),
        website: String(data.get('website') || '')
      })
      setMessage(`Requirement submitted successfully. Reference: ${result.referenceId}`)
      submissionKey.current = ''
      form.reset()
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Unable to submit your requirement. Please try again.')
    } finally { setSubmitting(false) }
  }

  return <>
    <section className="land-buyer-cta" aria-labelledby="land-buyer-title">
      <div className="land-buyer-cta-art"><VisualIcon name="home" size={42} /><span>LAND • INVEST • GROW</span></div>
      <div className="land-buyer-cta-copy"><span className="new-eyebrow"><i />{kn ? 'ನಿಮ್ಮ ಮುಂದಿನ ಜಮೀನನ್ನು ಹುಡುಕುತ್ತಿದ್ದೀರಾ?' : 'YOUR LAND SEARCH STARTS HERE'}</span><h2 id="land-buyer-title">{kn ? 'ಜಮೀನು ಅಥವಾ ಮನೆ ಖರೀದಿಸಲು ಬಯಸುತ್ತೀರಾ?' : 'Looking for Land or a Home?'}</h2><p>{kn ? 'ಜಮೀನು, ಮನೆ ಅಥವಾ ಅಪಾರ್ಟ್‌ಮೆಂಟ್ ಅಗತ್ಯ ತಿಳಿಸಿ. ನಮ್ಮ ತಂಡ ಸಂಪರ್ಕಿಸುತ್ತದೆ.' : 'Tell us whether you need land, a house or an apartment. Our team will help you find a match.'}</p><button className="new-btn new-btn-primary" onClick={() => { if (!submissionKey.current) submissionKey.current = crypto.randomUUID(); setOpen(true); setMessage(''); setError(''); setCategory('Agricultural land') }}>{kn ? 'ನಿಮ್ಮ ಅಗತ್ಯವನ್ನು ಸಲ್ಲಿಸಿ' : 'Submit Your Requirement'} <VisualIcon name="arrow" size={17} /></button></div>
    </section>
    {open && createPortal(<div className="land-buyer-modal-backdrop" role="presentation" onMouseDown={event => { if (event.target === event.currentTarget) setOpen(false) }}><section className="land-buyer-modal" role="dialog" aria-modal="true" aria-labelledby="land-buyer-form-title"><div className="land-buyer-modal-head"><div><span className="new-eyebrow"><i />PROPERTY BUYER ENQUIRY</span><h2 id="land-buyer-form-title">{kn ? 'ನಿಮ್ಮ ಆಸ್ತಿ ಅಗತ್ಯ ತಿಳಿಸಿ' : 'Tell us what property you need'}</h2><p>{kn ? 'ಜಮೀನು ಮತ್ತು ಮನೆ ಖರೀದಿ ವಿಚಾರಣೆ. ಲಾಗಿನ್ ಅಥವಾ OTP ಬೇಡ.' : 'Land, house and apartment enquiries. No login or OTP required.'}</p></div><button type="button" className="land-buyer-close" aria-label="Close form" onClick={() => setOpen(false)}>×</button></div>
      {message ? <div className="land-buyer-success" role="status"><b>✓ {kn ? 'ಧನ್ಯವಾದಗಳು!' : 'Thank you!'}</b><p>{message}</p><button className="new-btn new-btn-primary" onClick={() => { setOpen(false); setMessage('') }}>Done</button></div> : <form className="land-buyer-form" onSubmit={submit}>
        <label>Your name<input name="name" required maxLength={120} autoComplete="name" placeholder="Enter your full name" /></label>
        <div className="land-buyer-form-grid"><label>Mobile number<input name="phone" required inputMode="tel" autoComplete="tel" pattern="[+]?[0-9 ()-]{10,18}" maxLength={18} placeholder="10-digit mobile number" /></label><label>WhatsApp number <small>(optional)</small><input name="whatsapp" inputMode="tel" maxLength={18} placeholder="If different" /></label></div>
        <label>Preferred location<input name="preferredLocation" required maxLength={180} placeholder="Village, taluk, district or nearby landmark" /></label>
        <label>What are you looking for?<select name="propertyType" required value={category} onChange={event => setCategory(event.target.value)}><optgroup label="Land"><option>Agricultural land</option><option>Residential plot</option><option>NA converted land</option><option>Commercial land</option></optgroup><optgroup label="Homes"><option>Independent house</option><option>Apartment</option><option>Villa</option></optgroup><option>Any suitable property</option></select></label>
        {isHome && <div className="land-buyer-form-grid"><label>Bedrooms<input name="bedrooms" type="number" min="1" max="20" placeholder="e.g. 2 or 3" /></label><label>Bathrooms<input name="bathrooms" type="number" min="1" max="20" placeholder="e.g. 2" /></label></div>}
        <div className="land-buyer-form-grid"><label>{isHome ? 'Built-up area (optional)' : 'Required land area'}<input name="landArea" maxLength={60} placeholder={isHome ? 'e.g. 1200' : 'e.g. 2'} /><select name="landAreaUnit" defaultValue={isHome ? 'Sq. ft.' : 'Acre'}><option>Acre</option><option>Gunta</option><option>Sq. ft.</option><option>Sq. m.</option></select></label>{isHome ? <label>Property condition<select name="propertyCondition" defaultValue="Any"><option>Any</option><option>New</option><option>Ready to move</option><option>Resale</option><option>Under construction</option></select></label> : <label>Purpose<select name="purpose" defaultValue="Investment"><option>Investment</option><option>Farming</option><option>House construction</option><option>Commercial use</option><option>Other</option></select></label>}</div>
        <div className="land-buyer-form-grid"><label>Budget range<input name="budget" maxLength={100} placeholder="e.g. ₹20–30 lakh" /></label>{isHome ? <label>Purpose<select name="purpose" defaultValue="Self use"><option>Self use</option><option>Investment</option><option>Rental income</option><option>Other</option></select></label> : <label>Preferred timing<select name="timing" defaultValue="Flexible"><option>Flexible</option><option>Immediately</option><option>Within 3 months</option><option>Within 6 months</option></select></label>}</div>
        <label>Additional requirements<textarea name="notes" rows={3} maxLength={1500} placeholder="Road access, water, conversion potential, preferred surroundings…" /></label>
        <label className="land-buyer-honeypot" aria-hidden="true">Leave this field empty<input name="website" tabIndex={-1} autoComplete="off" /></label>
        {error && <p className="land-buyer-error" role="alert">{error}</p>}
        <button className="new-btn new-btn-primary land-buyer-submit" type="submit" disabled={submitting} aria-busy={submitting}>{submitting ? 'Sending your enquiry…' : 'Submit property enquiry'} <VisualIcon name="arrow" size={17} /></button>
        <p className="land-buyer-privacy">{submitting ? 'Please keep this window open while we send your enquiry.' : 'Your contact details are shared only with the Saha-yak team to respond to this enquiry.'}</p>
      </form>}</section></div>, document.body)}
  </>
}
