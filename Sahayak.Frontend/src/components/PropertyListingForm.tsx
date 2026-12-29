import { useEffect, useRef, useState, type FormEvent } from 'react'
import { marketplaceAPI, uploadPropertyImage, uploadPropertyVideo, createPropertyVideoThumbnail, formatPropertyArea, type CreatePropertyListingDTO, type PropertyVideoMedia } from '../services/api'
import { getCurrentFirebaseUser } from '../services/firebaseAuth'
import { useLanguage } from '../contexts/LanguageContext'
import { isValidIndianMobile, isValidPinCode, isPositiveNumber } from '../services/formValidation'

const propertyTypes = [
  { value: 'Agricultural land', icon: '🌿', kn: 'ಕೃಷಿ ಭೂಮಿ', en: 'Agricultural land' },
  { value: 'Residential plots', icon: '🏡', kn: 'ವಸತಿ ನಿವೇಶನ', en: 'Residential plot' },
  { value: 'Houses', icon: '🏠', kn: 'ಮನೆ', en: 'House / villa' },
  { value: 'Commercial', icon: '🏢', kn: 'ವಾಣಿಜ್ಯ ಆಸ್ತಿ', en: 'Commercial property' }
]

export default function PropertyListingForm({ onNavigate, defaultCity = 'Kumta' }: { onNavigate?: (page: string) => void; defaultCity?: string }) {
  const { lang } = useLanguage()
  const kn = lang === 'kn'
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const [reference, setReference] = useState('')
  const [step, setStep] = useState(0)
  const submissionKey = useRef(crypto.randomUUID())
  const applyingHistoryBack = useRef(false)
  useEffect(() => {
    const handlePopState = (event: PopStateEvent) => {
      if (event.state?.propertyWizardOwner === submissionKey.current) {
        applyingHistoryBack.current = true
        setStep(Number.isInteger(event.state.propertyWizardStep) ? event.state.propertyWizardStep : 0)
      } else if (step > 0) {
        applyingHistoryBack.current = true
        setStep(0)
      }
    }
    window.addEventListener('popstate', handlePopState)
    return () => window.removeEventListener('popstate', handlePopState)
  }, [step])
  useEffect(() => {
    if (applyingHistoryBack.current) { applyingHistoryBack.current = false; return }
    // Step zero is already represented by the page's own history entry.
    // Only add wizard entries for later steps so Back from step one returns
    // to the page entry, and the next Back leaves the listing form normally.
    if (step === 0) return
    window.history.pushState({ ...(window.history.state || {}), propertyWizardOwner: submissionKey.current, propertyWizardStep: step }, '', window.location.href)
  }, [step])
  const [selectedPhotos, setSelectedPhotos] = useState<File[]>([])
  const [selectedAiVisualizations, setSelectedAiVisualizations] = useState<File[]>([])
  const [aiVisualizationPreviews, setAiVisualizationPreviews] = useState<string[]>([])
  const [photoPreviews, setPhotoPreviews] = useState<string[]>([])
  const [uploadedPhotoUrls, setUploadedPhotoUrls] = useState<string[]>([])
  const [selectedVideos, setSelectedVideos] = useState<File[]>([])
  const [videoThumbnailFiles, setVideoThumbnailFiles] = useState<File[]>([])
  const [videoThumbnailPreviews, setVideoThumbnailPreviews] = useState<string[]>([])
  const [uploadProgress, setUploadProgress] = useState<Record<number, number>>({})
  useEffect(() => {
    const urls = selectedPhotos.map(file => URL.createObjectURL(file))
    setPhotoPreviews(urls)
    return () => urls.forEach(url => URL.revokeObjectURL(url))
  }, [selectedPhotos])
  useEffect(() => {
    const urls = selectedAiVisualizations.map(file => URL.createObjectURL(file))
    setAiVisualizationPreviews(urls)
    return () => urls.forEach(url => URL.revokeObjectURL(url))
  }, [selectedAiVisualizations])
  useEffect(() => {
    const urls = videoThumbnailFiles.map(file => URL.createObjectURL(file))
    setVideoThumbnailPreviews(urls)
    return () => urls.forEach(url => URL.revokeObjectURL(url))
  }, [videoThumbnailFiles])
  const addVideos = async (files: FileList | null) => {
    if (!files?.length) return
    const incoming = Array.from(files)
    const allowed = incoming.filter(file => file.type === 'video/mp4' && file.name.toLowerCase().endsWith('.mp4') && file.size > 0 && file.size <= 100 * 1024 * 1024)
    if (allowed.length !== incoming.length) setMessage(kn ? '100 MB ಒಳಗಿನ MP4 ವೀಡಿಯೊಗಳನ್ನು ಮಾತ್ರ ಸೇರಿಸಿ.' : 'Only MP4 videos up to 100 MB each are allowed. For playback on phones, use H.264 video with AAC audio.')
    const remaining = Math.max(0, 4 - selectedVideos.length)
    if (allowed.length > remaining) setMessage(kn ? 'ಗರಿಷ್ಠ 4 ವೀಡಿಯೊಗಳನ್ನು ಮಾತ್ರ ಸೇರಿಸಬಹುದು.' : 'You can add up to 4 videos.')
    const accepted = allowed.slice(0, remaining)
    if (!accepted.length) return
    try {
      const thumbnails = await Promise.all(accepted.map(createPropertyVideoThumbnail))
      setSelectedVideos(current => [...current, ...accepted])
      setVideoThumbnailFiles(current => [...current, ...thumbnails])
      setMessage('')
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Unable to create video thumbnails.')
    }
  }
  const removeVideo = (index: number) => {
    setSelectedVideos(current => current.filter((_, i) => i !== index))
    setVideoThumbnailFiles(current => current.filter((_, i) => i !== index))
  }
  const addPhotos = (files: FileList | null) => {
    if (!files?.length) return
    const incoming = Array.from(files)
    const allowed = incoming.filter(file => ['image/jpeg', 'image/png', 'image/webp'].includes(file.type) && file.size <= 8 * 1024 * 1024)
    if (allowed.length !== incoming.length) setMessage(kn ? 'JPG, PNG ಅಥವಾ WebP ಫೋಟೋಗಳನ್ನು ಮಾತ್ರ ಸೇರಿಸಿ. ಪ್ರತಿ ಫೋಟೋ 8 MB ಒಳಗಿರಬೇಕು.' : 'Only JPG, PNG or WebP photos up to 8 MB each are allowed.')
    const remaining = Math.max(0, 8 - selectedPhotos.length)
    if (incoming.length > remaining) setMessage(kn ? 'ಗರಿಷ್ಠ 8 ಫೋಟೋಗಳನ್ನು ಮಾತ್ರ ಸೇರಿಸಬಹುದು.' : 'You can add up to 8 photos.')
    const accepted = allowed.slice(0, remaining)
    if (accepted.length) {
      setSelectedPhotos(current => [...current, ...accepted])
      setUploadedPhotoUrls(current => [...current, ...accepted.map(() => '')])
      setUploadProgress({})
    }
  }
  const removePhoto = (index: number) => {
    setSelectedPhotos(current => current.filter((_, i) => i !== index))
    setUploadedPhotoUrls(current => current.filter((_, i) => i !== index))
    setUploadProgress({})
  }
  const [form, setForm] = useState<CreatePropertyListingDTO>({
    title: '', propertyType: 'Agricultural land', listingType: 'Sale', rentPeriod: 'Monthly', listedByType: 'Owner', price: 0,
    landAreaUnit: 'gunta', city: defaultCity, locality: '',
    contactPhone: getCurrentFirebaseUser()?.phoneNumber?.replace(/\D/g, '').slice(-10) || '',
    description: ''
  })
  useEffect(() => { setForm(current => ({ ...current, city: defaultCity })) }, [defaultCity])
  const update = (key: keyof CreatePropertyListingDTO, value: string | number | undefined) =>
    setForm(current => ({ ...current, [key]: value }))

  const labels = kn ? ['ಆಸ್ತಿ', 'ವಿವರಗಳು', 'ಸ್ಥಳ', 'ಪರಿಶೀಲನೆ'] : ['Property', 'Details', 'Location', 'Review']
  const validate = () => {
    if (step === 0 && (!form.propertyType || !form.listingType || !Number.isFinite(form.price) || form.price <= 0)) {
      setMessage(kn ? 'ಆಸ್ತಿ ಪ್ರಕಾರ, ಮಾರಾಟ/ಬಾಡಿಗೆ ಮತ್ತು ಸರಿಯಾದ ಬೆಲೆ ಆಯ್ಕೆಮಾಡಿ.' : 'Choose a property type, sale or rent, and enter a valid expected price.')
      return false
    }
    if (step === 1 && (form.title.trim().length < 3 || (form.landArea !== undefined && !isPositiveNumber(form.landArea)))) {
      setMessage(kn ? 'ಶೀರ್ಷಿಕೆ ಮತ್ತು ವಿಸ್ತೀರ್ಣವನ್ನು ಪರಿಶೀಲಿಸಿ.' : 'Add a listing title and check the area value.')
      return false
    }
    if (step === 2 && (!form.locality.trim() || !form.city.trim() || (form.address || '').trim().length < 8 || (form.pinCode && !isValidPinCode(form.pinCode)))) {
      setMessage(kn ? 'ಸ್ಥಳದ ವಿವರಗಳು ಮತ್ತು ಪಿನ್ ಕೋಡ್ ಪರಿಶೀಲಿಸಿ.' : 'Enter the locality and city. PIN code must contain 6 digits.')
      return false
    }
    if (step === 3 && !isValidIndianMobile(form.contactPhone)) {
      setMessage(kn ? '10 ಅಂಕಿಯ ಸಂಪರ್ಕ ಸಂಖ್ಯೆಯನ್ನು ನಮೂದಿಸಿ.' : 'Enter a valid 10-digit contact number.')
      return false
    }
    setMessage('')
    return true
  }
  const next = () => { if (validate()) setStep(current => Math.min(3, current + 1)) }
  const back = () => { setMessage(''); if (step > 0 && window.history.state?.propertyWizardOwner === submissionKey.current) window.history.back(); else setStep(current => Math.max(0, current - 1)) }

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (busy) return
    if (step < 3) { next(); return }
    if (!validate()) return
    if (!getCurrentFirebaseUser()) {
      localStorage.setItem('sahayak-intended-page', 'property')
      onNavigate?.('onboarding')
      return
    }
    setBusy(true)
    setMessage('')
    try {
      const imageUrls = [...uploadedPhotoUrls]
      for (let index = 0; index < selectedPhotos.length; index++) {
        if (!imageUrls[index]) {
          imageUrls[index] = await uploadPropertyImage(selectedPhotos[index], percent =>
            setUploadProgress(current => ({ ...current, [index]: percent }))
          )
          setUploadedPhotoUrls([...imageUrls])
        }
      }
      const videos: PropertyVideoMedia[] = []
      for (let index = 0; index < selectedVideos.length; index++) {
        const thumbnailUrl = await uploadPropertyImage(videoThumbnailFiles[index])
        const url = await uploadPropertyVideo(selectedVideos[index])
        videos.push({ url, thumbnailUrl })
      }
      const aiVisualizationImageUrls: string[] = []
      for (const file of selectedAiVisualizations) aiVisualizationImageUrls.push(await uploadPropertyImage(file))
      const result = await marketplaceAPI.createProperty({ ...form, idempotencyKey: submissionKey.current, imageUrls: imageUrls.filter(Boolean), aiVisualizationImageUrls, videos })
      setReference(result.referenceId)
      setMessage(kn ? 'ನಿಮ್ಮ ಆಸ್ತಿ ಪರಿಶೀಲನೆಗೆ ಸಲ್ಲಿಸಲಾಗಿದೆ.' : 'Your property has been submitted for review.')
    } catch (error) {
      setMessage(error instanceof Error ? error.message : (kn ? 'ಆಸ್ತಿ ಸಲ್ಲಿಸಲು ಸಾಧ್ಯವಾಗಲಿಲ್ಲ.' : 'Unable to submit this property. Please try again.'))
    } finally { setBusy(false) }
  }

  if (reference) return <section className="property-listing-success" role="status">
    <span className="property-listing-success-icon">✓</span>
    <span className="new-eyebrow"><i />{kn ? 'ಆಸ್ತಿ ಸಲ್ಲಿಸಲಾಗಿದೆ' : 'LISTING SUBMITTED'}</span>
    <h2>{kn ? 'ನಿಮ್ಮ ಆಸ್ತಿ ಪರಿಶೀಲನೆಯಲ್ಲಿದೆ.' : 'Your property is under review.'}</h2>
    <p>{kn ? 'ನಮ್ಮ ತಂಡವು ವಿವರಗಳನ್ನು ಪರಿಶೀಲಿಸಿ ಮುಂದಿನ ಹಂತದ ಕುರಿತು ನಿಮಗೆ ತಿಳಿಸುತ್ತದೆ.' : 'Our team will review the details and update you on the next step.'}</p>
    <div className="property-listing-reference"><span>{kn ? 'ಉಲ್ಲೇಖ ಸಂಖ್ಯೆ' : 'REFERENCE NUMBER'}</span><strong>{reference}</strong></div>
    <button type="button" className="new-btn new-btn-primary" onClick={() => onNavigate?.('dashboard')}>{kn ? 'ಡ್ಯಾಶ್‌ಬೋರ್ಡ್‌ಗೆ ಹೋಗಿ' : 'Go to dashboard'} →</button>
  </section>

  return <section className="new-inner-section property-create-section">
    <div className="new-results-heading">
      <div><span className="new-eyebrow"><i />{kn ? 'ನಿಮ್ಮ ಆಸ್ತಿಯನ್ನು ಪಟ್ಟಿ ಮಾಡಿ' : 'LIST YOUR PROPERTY'}</span>
        <h2>{kn ? 'ನಿಮ್ಮ ಆಸ್ತಿಗೆ ಸರಿಯಾದ ಖರೀದಿದಾರರನ್ನು ಹುಡುಕಿ.' : 'Find the right buyer or tenant.'}</h2>
        <p className="property-form-intro">{kn ? 'ಕೆಲವೇ ಹಂತಗಳಲ್ಲಿ ವಿವರಗಳನ್ನು ಸೇರಿಸಿ. ಪ್ರಕಟಿಸುವ ಮೊದಲು ಎಲ್ಲವನ್ನೂ ಪರಿಶೀಲಿಸಬಹುದು.' : 'Add the essentials in a few simple steps. You can review the complete listing before submitting.'}</p>
      </div>
    </div>

    <form className="property-listing-form property-listing-wizard" onSubmit={submit}>
      <div className="property-wizard-progress">
        <div className="property-wizard-meta"><strong>{kn ? 'ಹಂತ' : 'STEP'} {step + 1} / 4 · {labels[step]}</strong><span>{Math.round((step + 1) / 4 * 100)}%</span></div>
        <div className="property-wizard-track"><span style={{ width: ((step + 1) / 4 * 100) + '%' }} /></div>
        <div className="property-wizard-labels">{labels.map((label, index) => <span key={label} className={index <= step ? 'is-active' : ''}>{label}</span>)}</div>
      </div>

      {step === 0 && <div className="property-wizard-step">
        <span className="new-eyebrow"><i />01 · {kn ? 'ಆಸ್ತಿ ಪ್ರಕಾರ ಮತ್ತು ಉದ್ದೇಶ' : 'PROPERTY TYPE & INTENT'}</span>
        <h3>{kn ? 'ನೀವು ಯಾವ ಆಸ್ತಿಯನ್ನು ಪಟ್ಟಿ ಮಾಡುತ್ತಿದ್ದೀರಿ?' : 'What kind of property are you listing?'}</h3>
        <div className="property-type-choices">{propertyTypes.map(type => <button key={type.value} type="button" className={form.propertyType === type.value ? 'property-choice active' : 'property-choice'} onClick={() => update('propertyType', type.value)}><span>{type.icon}</span><strong>{kn ? type.kn : type.en}</strong><small>{form.propertyType === type.value ? (kn ? 'ಆಯ್ಕೆಮಾಡಲಾಗಿದೆ' : 'Selected') : (kn ? 'ಆಯ್ಕೆಮಾಡಿ' : 'Choose')}</small></button>)}</div>
        <div className="property-intent-choice"><span>{kn ? 'ನೀವು ಹೇಗೆ ಪಟ್ಟಿ ಮಾಡುತ್ತಿದ್ದೀರಿ?' : 'You are listing this property as'}</span><div><button type="button" className={form.listedByType === 'Owner' ? 'active' : ''} onClick={() => update('listedByType', 'Owner')}>Owner</button><button type="button" className={form.listedByType === 'Agent' ? 'active' : ''} onClick={() => update('listedByType', 'Agent')}>Agent</button></div></div>
        <div className="property-intent-choice"><span>{kn ? 'ನೀವು ಏನು ಮಾಡಲು ಬಯಸುತ್ತೀರಿ?' : 'What would you like to do?'}</span><div>
          <button type="button" className={form.listingType === 'Sale' ? 'active' : ''} onClick={() => update('listingType', 'Sale')}>{kn ? 'ಮಾರಾಟಕ್ಕೆ' : 'Sell'}</button>
          <button type="button" className={form.listingType === 'Rent' ? 'active' : ''} onClick={() => update('listingType', 'Rent')}>{kn ? 'ಬಾಡಿಗೆಗೆ' : 'Rent / lease'}</button>
        </div></div>
        {form.listingType === 'Rent' && <label className="property-wizard-field"><span>{kn ? 'ಬಾಡಿಗೆ ಅವಧಿ' : 'Rent period'} *</span><select required value={form.rentPeriod || 'Monthly'} onChange={e => update('rentPeriod', e.target.value)}><option value="Monthly">Monthly</option><option value="Yearly">Yearly</option></select></label>}
        <label className="property-wizard-field"><span>{kn ? 'ನಿರೀಕ್ಷಿತ ಬೆಲೆ (₹)' : 'Expected price (₹)'} *</span><input required type="number" min="1" step="1" inputMode="numeric" value={form.price || ''} onChange={e => update('price', Number(e.target.value))} placeholder={kn ? 'ಉದಾ. 2500000' : 'e.g. 2500000'} /></label>
      </div>}

      {step === 1 && <div className="property-wizard-step">
        <span className="new-eyebrow"><i />02 · {kn ? 'ಆಸ್ತಿ ವಿವರಗಳು' : 'PROPERTY DETAILS'}</span>
        <h3>{kn ? 'ಖರೀದಿದಾರರಿಗೆ ಆಸ್ತಿಯನ್ನು ಪರಿಚಯಿಸಿ.' : 'Help people understand your property.'}</h3>
        <label className="property-wizard-field"><span>{kn ? 'ಪಟ್ಟಿಯ ಶೀರ್ಷಿಕೆ' : 'Listing title'} *</span><input required minLength={3} maxLength={160} value={form.title} onChange={e => update('title', e.target.value)} placeholder={kn ? 'ಉದಾ. ಕುಮಟಾದಲ್ಲಿ ರಸ್ತೆ ಪಕ್ಕದ ಕೃಷಿ ಭೂಮಿ' : 'e.g. Road-facing agricultural land in Kumta'} /><small>{kn ? 'ಸ್ಪಷ್ಟವಾದ ಶೀರ್ಷಿಕೆ ಹೆಚ್ಚು ಗಮನ ಸೆಳೆಯುತ್ತದೆ.' : 'A clear title helps buyers understand the listing quickly.'}</small></label>
        <div className="property-area-inputs">
          <label className="property-wizard-field"><span>{kn ? 'ಅಳತೆಯ ಘಟಕ' : 'Area measurement'}</span><select value={form.landAreaUnit || 'gunta'} onChange={e => update('landAreaUnit', e.target.value)}><option value="gunta">Gunta</option><option value="acre-gunta">Acres + guntas</option><option value="acre">Acres</option><option value="sqft">Square feet</option><option value="cent">Cents</option><option value="dimensions">Length × width (feet)</option><option value="sqyd">Square yards</option></select></label>
          {form.landAreaUnit !== 'dimensions' && <label className="property-wizard-field"><span>{kn ? 'ವಿಸ್ತೀರ್ಣ' : 'Area'}</span><input type="number" min="0" step="0.001" value={form.landArea ?? ''} onChange={e => update('landArea', e.target.value ? Number(e.target.value) : undefined)} placeholder="e.g. 5" /></label>}
          {form.landAreaUnit === 'dimensions' && <><label className="property-wizard-field"><span>Length (ft)</span><input type="number" min="0" step="0.01" value={(form as any).areaLength ?? ''} onChange={e => { const length = Number(e.target.value) || 0; const width = Number((form as any).areaWidth) || 0; setForm(current => ({ ...current, areaLength: length, landArea: length * width, landAreaUnit: 'dimensions' })) }} /></label><label className="property-wizard-field"><span>Width (ft)</span><input type="number" min="0" step="0.01" value={(form as any).areaWidth ?? ''} onChange={e => { const width = Number(e.target.value) || 0; const length = Number((form as any).areaLength) || 0; setForm(current => ({ ...current, areaWidth: width, landArea: length * width, landAreaUnit: 'dimensions' })) }} /></label></>}
        </div>
        {form.landAreaUnit === 'acre-gunta' && <div className="property-area-inputs">
          <label className="property-wizard-field"><span>{kn ? 'ಎಕರೆ' : 'Acres'}</span><input type="number" min="0" step="1" value={form.landArea ? Math.floor(form.landArea / 40) : ''} onChange={e => { const acres = Math.max(0, Number(e.target.value) || 0); const guntas = Math.max(0, Number(form.landArea || 0) % 40); update('landArea', acres * 40 + guntas) }} placeholder="e.g. 1" /></label>
          <label className="property-wizard-field"><span>{kn ? 'ಗುಂಟೆ' : 'Guntas'}</span><input type="number" min="0" max="39.999" step="0.001" value={form.landArea == null ? '' : Math.round((form.landArea % 40) * 1000) / 1000 || ''} onChange={e => { const acres = Math.floor(Number(form.landArea || 0) / 40); const guntas = Math.max(0, Number(e.target.value) || 0); update('landArea', acres * 40 + guntas) }} placeholder="e.g. 4" /></label>
          <small className="property-form-footnote">1 acre = 40 guntas. Example: 1 acre 4 guntas.</small>
        </div>}
        <label className="property-wizard-field"><span>{kn ? 'ಆಸ್ತಿಯ ವಿವರಣೆ' : 'Description (optional)'}</span><textarea rows={5} maxLength={3000} value={form.description || ''} onChange={e => update('description', e.target.value)} placeholder={kn ? 'ರಸ್ತೆ ಸಂಪರ್ಕ, ನೀರು, ವಿದ್ಯುತ್, ದಾಖಲೆಗಳು ಮತ್ತು ಹತ್ತಿರದ ಸೌಲಭ್ಯಗಳ ಬಗ್ಗೆ ತಿಳಿಸಿ.' : 'Mention road access, water, electricity, documents, nearby facilities and other useful details.'} /><small>{(form.description || '').length}/3000</small></label>
        <div className="property-photo-uploader property-video-uploader">
          <div className="property-photo-heading"><div><strong>{kn ? 'ಆಸ್ತಿ ವೀಡಿಯೊಗಳು' : 'Property videos'}</strong><small>{kn ? 'ವೀಡಿಯೊದಿಂದ ಥಂಬ್‌ನೇಲ್ ಸ್ವಯಂಚಾಲಿತವಾಗಿ ರಚಿಸಲಾಗುತ್ತದೆ · ಗರಿಷ್ಠ 4' : 'MP4 (H.264 video + AAC audio) · Up to 4 videos'}</small></div><span>{selectedVideos.length}/4</span></div>
          <label className="property-photo-pick">
            <input type="file" accept="video/mp4,.mp4" multiple disabled={selectedVideos.length >= 4 || busy} onChange={event => { void addVideos(event.target.files); event.currentTarget.value = '' }} />
            <span>▶</span><strong>{kn ? 'ವೀಡಿಯೊಗಳನ್ನು ಆಯ್ಕೆಮಾಡಿ' : 'Choose videos'}</strong><small>{kn ? 'MP4 · ಪ್ರತಿ ವೀಡಿಯೊ 100 MB ವರೆಗೆ' : 'MP4 (H.264/AAC) · up to 100 MB each'}</small>
          </label>
          {videoThumbnailPreviews.length > 0 && <div className="property-photo-grid">{videoThumbnailPreviews.map((src, index) => <div className="property-photo-item" key={src}>
            <img src={src} alt={kn ? `ವೀಡಿಯೊ ಥಂಬ್‌ನೇಲ್ ${index + 1}` : `Video thumbnail ${index + 1}`} />
            <span className="property-video-play-mark" aria-hidden="true">▶</span>
            <button type="button" aria-label={kn ? 'ವೀಡಿಯೊ ತೆಗೆದುಹಾಕಿ' : 'Remove video'} onClick={() => removeVideo(index)} disabled={busy}>×</button>
            <small>{selectedVideos[index]?.name}</small>
          </div>)}</div>}
          <p>{kn ? 'ವೀಡಿಯೊಗಳನ್ನು R2 ಸಂಗ್ರಹಣೆಗೆ ಅಪ್‌ಲೋಡ್ ಮಾಡಲಾಗುತ್ತದೆ.' : 'Videos and their generated thumbnails are uploaded securely when you submit the listing.'}</p>
        </div>

        <div className="property-photo-uploader">
          <div className="property-photo-heading"><div><strong>AI visualization images</strong><small>Illustrative concepts only — never actual property photos.</small></div><span>{selectedAiVisualizations.length}/4</span></div>
          <label className="property-photo-pick"><input type="file" accept="image/jpeg,image/png,image/webp" multiple disabled={busy || selectedAiVisualizations.length >= 4} onChange={e => { const files = Array.from(e.target.files || []).filter(file => ['image/jpeg','image/png','image/webp'].includes(file.type) && file.size <= 8*1024*1024); setSelectedAiVisualizations(current => [...current,...files].slice(0,4)); e.currentTarget.value = '' }} /><span>✦</span><strong>Choose AI visualizations</strong><small>Shown before unlock with a clear AI label · max 4</small></label>
          {aiVisualizationPreviews.length > 0 && <div className="property-photo-grid">{aiVisualizationPreviews.map((src,index) => <div className="property-photo-item" key={src}><img src={src} alt="AI visualization preview" /><small>AI Visualization</small><button type="button" onClick={() => setSelectedAiVisualizations(current => current.filter((_,i) => i !== index))}>×</button></div>)}</div>}
        </div>
        <div className="property-photo-uploader">
          <div className="property-photo-heading"><div><strong>{kn ? 'ಆಸ್ತಿ ಫೋಟೋಗಳು' : 'Property photos'}</strong><small>{kn ? 'ಖರೀದಿದಾರರಿಗೆ ಆಸ್ತಿಯನ್ನು ತೋರಿಸಿ · ಗರಿಷ್ಠ 8 ಫೋಟೋಗಳು' : 'Help buyers see the property · Up to 8 photos'}</small></div><span>{selectedPhotos.length}/8</span></div>
          <label className="property-photo-pick">
            <input type="file" accept="image/jpeg,image/png,image/webp" multiple disabled={selectedPhotos.length >= 8 || busy} onChange={event => { addPhotos(event.target.files); event.currentTarget.value = '' }} />
            <span>＋</span><strong>{kn ? 'ಫೋಟೋಗಳನ್ನು ಆಯ್ಕೆಮಾಡಿ' : 'Choose photos'}</strong><small>{kn ? 'JPG, PNG, WebP · ಪ್ರತಿ ಫೋಟೋ 8 MB ವರೆಗೆ' : 'JPG, PNG or WebP · up to 8 MB each'}</small>
          </label>
          {photoPreviews.length > 0 && <div className="property-photo-grid">{photoPreviews.map((src, index) => <div className="property-photo-item" key={src}>
            <img src={src} alt={kn ? `ಆಸ್ತಿ ಫೋಟೋ ${index + 1}` : `Property photo ${index + 1}`} />
            <button type="button" aria-label={kn ? 'ಫೋಟೋ ತೆಗೆದುಹಾಕಿ' : 'Remove photo'} onClick={() => removePhoto(index)} disabled={busy}>×</button>
            {uploadProgress[index] !== undefined && <small>{uploadProgress[index] === 100 ? (kn ? 'ಅಪ್‌ಲೋಡ್ ಆಯಿತು' : 'Uploaded') : (kn ? 'ಅಪ್‌ಲೋಡ್' : 'Uploading')} · {uploadProgress[index]}%</small>}
          </div>)}</div>}
          <p>{kn ? 'ಸ್ಪಷ್ಟವಾದ ಹಗಲು ಫೋಟೋಗಳನ್ನು ಸೇರಿಸಿ. ಅಪ್‌ಲೋಡ್ ಸಲ್ಲಿಸುವಾಗ ನಡೆಯುತ್ತದೆ.' : 'Use clear daylight photos. Photos upload securely when you submit the listing.'}</p>
        </div>

      </div>}

      {step === 2 && <div className="property-wizard-step">
        <span className="new-eyebrow"><i />03 · {kn ? 'ಆಸ್ತಿ ಇರುವ ಸ್ಥಳ' : 'PROPERTY LOCATION'}</span>
        <h3>{kn ? 'ಆಸ್ತಿ ಎಲ್ಲಿದೆ?' : 'Where is the property located?'}</h3>
        <div className="property-area-inputs">
          <label className="property-wizard-field"><span>{kn ? 'ನಗರ / ಊರು' : 'City / town'} *</span><input required value={form.city} onChange={e => update('city', e.target.value)} /></label>
          <label className="property-wizard-field"><span>{kn ? 'ಗ್ರಾಮ / ಪ್ರದೇಶ' : 'Village / locality'} *</span><input required value={form.locality} onChange={e => update('locality', e.target.value)} /></label>
          <label className="property-wizard-field"><span>{kn ? 'ಪಿನ್ ಕೋಡ್' : 'PIN code'}</span><input inputMode="numeric" maxLength={6} value={form.pinCode || ''} onChange={e => update('pinCode', e.target.value.replace(/\D/g, '').slice(0, 6))} placeholder="6 digits" /></label>
          <label className="property-wizard-field"><span>{kn ? 'ಪೂರ್ಣ ವಿಳಾಸ (ಕಡ್ಡಾಯ)' : 'Full address (required)'}</span><input value={form.address || ''} onChange={e => update('address', e.target.value)} /></label>
        </div>
        <div className="property-location-tip"><span>📍</span><p>{kn ? 'ನಿಖರವಾದ ಪ್ರದೇಶ ಮತ್ತು ಗ್ರಾಮದ ಹೆಸರನ್ನು ನೀಡಿ. ಸಾರ್ವಜನಿಕ ಪಟ್ಟಿಯಲ್ಲಿ ಸಂಪರ್ಕ ವಿವರಗಳನ್ನು ಮಾತ್ರ ಹಂಚಿಕೊಳ್ಳಲಾಗುತ್ತದೆ.' : 'Enter the actual village name here (for example, Karki or Aghanashini). Add a smaller locality/area in the same field if applicable; keep the town/city separate.'}</p></div>
      </div>}

      {step === 3 && <div className="property-wizard-step">
        <span className="new-eyebrow"><i />04 · {kn ? 'ಪರಿಶೀಲಿಸಿ ಮತ್ತು ಸಲ್ಲಿಸಿ' : 'REVIEW & SUBMIT'}</span>
        <h3>{kn ? 'ನಿಮ್ಮ ಪಟ್ಟಿಯನ್ನು ಪರಿಶೀಲಿಸಿ.' : 'Review your property listing.'}</h3>
        <div className="property-review-card">
          <div className="property-review-price"><span>{form.listingType === 'Sale' ? (kn ? 'ಮಾರಾಟ ಬೆಲೆ' : 'ASKING PRICE') : (kn ? 'ಬಾಡಿಗೆ ಬೆಲೆ' : 'EXPECTED RENT')}</span><strong>₹{Number(form.price || 0).toLocaleString('en-IN')}</strong></div>
          <div><span>{kn ? 'ಆಸ್ತಿ' : 'PROPERTY'}</span><strong>{form.title}</strong><small>{form.propertyType} · {form.listingType === 'Sale' ? 'For sale' : 'For rent'}</small></div>
          <div><span>{kn ? 'ವಿಸ್ತೀರ್ಣ' : 'AREA'}</span><strong>{form.landArea ? formatPropertyArea(form.landArea, form.landAreaUnit || 'gunta') : (kn ? 'ನಮೂದಿಸಿಲ್ಲ' : 'Not specified')}</strong></div>
          <div><span>{kn ? 'ಸ್ಥಳ' : 'LOCATION'}</span><strong>{form.locality} · {form.city}</strong><small>{form.pinCode || ''}{form.address ? ' · ' + form.address : ''}</small></div>
          <div><span>{kn ? 'ಸಂಪರ್ಕ ಸಂಖ್ಯೆ' : 'CONTACT NUMBER'}</span><strong>+91 {form.contactPhone}</strong></div>
          {form.description && <div><span>{kn ? 'ವಿವರಣೆ' : 'DESCRIPTION'}</span><small>{form.description}</small></div>}
          {videoThumbnailPreviews.length > 0 && <div className="property-photo-review"><span>{kn ? 'ವೀಡಿಯೊಗಳು' : 'VIDEOS'} · {videoThumbnailPreviews.length}</span><div>{videoThumbnailPreviews.map((src, index) => <img key={src} src={src} alt={`Property video thumbnail ${index + 1}`} />)}</div></div>}
          {photoPreviews.length > 0 && <div className="property-photo-review"><span>{kn ? 'ಫೋಟೋಗಳು' : 'PHOTOS'} · {photoPreviews.length}</span><div>{photoPreviews.map((src, index) => <img key={src} src={src} alt={`Property ${index + 1}`} />)}</div></div>}
        </div>
        <label className="property-wizard-field property-contact-field"><span>{kn ? 'ಸಂಪರ್ಕ ಮೊಬೈಲ್ ಸಂಖ್ಯೆ' : 'Contact mobile number'} *</span><div className="property-contact-input"><span>+91</span><input required type="tel" inputMode="numeric" maxLength={10} value={form.contactPhone} onChange={e => update('contactPhone', e.target.value.replace(/\D/g, '').slice(0, 10))} /></div></label>
        <p className="property-review-note">{kn ? 'ಸಲ್ಲಿಸಿದ ನಂತರ ನಿಮ್ಮ ಪಟ್ಟಿ ಪರಿಶೀಲನೆಗೆ ಹೋಗುತ್ತದೆ. ಅನುಮೋದನೆಯಾದ ಬಳಿಕ ಪ್ರಕಟಿಸಲಾಗುತ್ತದೆ.' : 'After submission, your listing goes through review. It will be published once approved.'}</p>
      </div>}

      {message && <div className="property-form-message" role="alert">{message}{!getCurrentFirebaseUser() && onNavigate && <button type="button" className="new-text-link" onClick={() => onNavigate('onboarding')}>{kn ? 'ಮೊಬೈಲ್ ಪರಿಶೀಲಿಸಿ' : 'Verify mobile number'} →</button>}</div>}
      <div className="property-wizard-actions">
        {step === 0 ? <button type="button" className="new-btn new-btn-secondary" onClick={() => onNavigate?.('property')}>{kn ? 'ಹಿಂದೆ' : 'Back'}</button> : <button type="button" className="new-btn new-btn-secondary" onClick={back}>← {kn ? 'ಹಿಂದೆ' : 'Back'}</button>}
        {step < 3
          ? <button type="button" className="new-btn new-btn-primary" onClick={next}>{kn ? 'ಮುಂದುವರಿಸಿ' : 'Continue'} →</button>
          : <button type="submit" className="new-btn new-btn-primary" disabled={busy}>{busy ? (kn ? 'ಸಲ್ಲಿಸಲಾಗುತ್ತಿದೆ…' : 'Submitting…') : (kn ? 'ಪರಿಶೀಲನೆಗೆ ಸಲ್ಲಿಸಿ' : 'Submit for review')} →</button>}
      </div>
      {busy && (selectedPhotos.length > 0 || selectedVideos.length > 0) && <p className="property-upload-status" role="status">{kn ? 'ಫೋಟೋಗಳು ಮತ್ತು ವೀಡಿಯೊಗಳನ್ನು ಅಪ್‌ಲೋಡ್ ಮಾಡಲಾಗುತ್ತಿದೆ…' : 'Uploading property photos and videos…'}</p>}
      <p className="property-form-footnote">{kn ? 'ನಿಮ್ಮ ವಿವರಗಳನ್ನು ನಿಮ್ಮ ಆಸ್ತಿ ಪಟ್ಟಿಯನ್ನು ನಿರ್ವಹಿಸಲು ಮಾತ್ರ ಬಳಸಲಾಗುತ್ತದೆ.' : 'Your contact details are used to coordinate enquiries about this property.'}</p>
    </form>
  </section>
}
