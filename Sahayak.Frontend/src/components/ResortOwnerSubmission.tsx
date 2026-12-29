import { useState, type FormEvent } from 'react'
import Dialog from './Dialog'
import { resortsAPI } from '../services/api'
import { getCurrentFirebaseUser } from '../services/firebaseAuth'

export default function ResortOwnerSubmission({ onNavigate }: { onNavigate: (page: string) => void }) {
  const [open, setOpen] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [images, setImages] = useState('')
  const [uploading, setUploading] = useState(false)
  const [amenities, setAmenities] = useState('')
  const [advance, setAdvance] = useState('30')
  const [roomName, setRoomName] = useState('Deluxe Room')
  const [roomType, setRoomType] = useState('Deluxe Room')
  const [roomPrice, setRoomPrice] = useState('')
  const [roomCount, setRoomCount] = useState('1')
  const [maxGuests, setMaxGuests] = useState('2')

  const uploadPhotos = async (files: FileList | null) => {
    if (!files?.length) return
    setUploading(true); setError('')
    try {
      for (const file of Array.from(files)) {
        const url = await resortsAPI.uploadOwnerMedia(file)
        // Persist each completed upload immediately so a later file failure never loses its URL.
        setImages(current => [current, url].filter(Boolean).join('\n'))
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Unable to upload resort photos.')
    } finally { setUploading(false) }
  }

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!getCurrentFirebaseUser()) { localStorage.setItem('sahayak-intended-page', 'resorts'); onNavigate('onboarding'); return }
    const formElement = event.currentTarget
    const data = new FormData(event.currentTarget)
    const imageUrls = images.split(/[\n,]/).map(value => value.trim()).filter(value => /^https?:\/\//i.test(value))
    const amenityList = amenities.split(',').map(value => value.trim()).filter(Boolean)
    const name = String(data.get('name') || '').trim()
    const city = String(data.get('city') || '').trim()
    const locality = String(data.get('locality') || '').trim()
    const address = String(data.get('address') || '').trim()
    if (name.length < 2 || city.length < 2 || locality.length < 2) { setError('Enter the property name, city and area.'); return }
    if (address.length < 8) { setError('Enter the complete property address (at least 8 characters).'); return }
    if (roomPrice.trim() && (!Number.isFinite(Number(roomPrice)) || Number(roomPrice) <= 0)) { setError('Enter a valid room price per night.'); return }
    if (!Number.isInteger(Number(roomCount)) || Number(roomCount) < 1 || Number(roomCount) > 500 || !Number.isInteger(Number(maxGuests)) || Number(maxGuests) < 1 || Number(maxGuests) > 30) { setError('Enter valid room quantity and maximum guest count.'); return }
    if (Number(advance) < 0 || Number(advance) > 100) { setError('Advance must be between 0 and 100%.'); return }
    setBusy(true); setError(''); setSuccess('')
    let createdListing: { id: number; referenceId: string; status: string } | null = null
    try {
      const listing = await resortsAPI.submitOwner({
        name, accommodationType: String(data.get('type') || 'Resort'),
        description: String(data.get('description') || '').trim(), city, locality,
        address, imageUrls, amenities: amenityList,
        advancePercentage: Number(advance)
      })
      createdListing = listing
      if (roomName.trim() && Number(roomPrice) > 0) {
        await resortsAPI.addOwnerUnit(listing.id, {
          name: roomName.trim(), unitType: roomType, description: '',
          maxGuests: Number(maxGuests), totalUnits: Number(roomCount),
          basePricePerNight: Number(roomPrice), imageUrls: []
        })
      }
      setSuccess('Your resort details were submitted for admin verification. Reference: ' + listing.referenceId)
      formElement.reset()
      // Keep the success confirmation visible briefly, then close the popup.
      window.setTimeout(() => setOpen(false), 1500)
      setImages(''); setAmenities(''); setRoomPrice('')
    } catch (cause) {
      setError(createdListing
        ? `Your property listing (${createdListing.referenceId}) was submitted, but its room option could not be saved. Please contact Saha-yak support and quote this reference. Do not submit the property again. ${cause instanceof Error ? cause.message : ''}`
        : cause instanceof Error ? cause.message : 'Unable to submit resort details.')
    } finally { setBusy(false) }
  }

  return <>
    <div className="resort-owner-cta"><div><strong>Own a resort, homestay or cottage?</strong><span>List your property on Saha-yak and reach more travellers.</span></div><button type="button" className="new-btn new-btn-primary" onClick={() => { setOpen(true); setError(''); setSuccess('') }}>List your property</button></div>
    <Dialog open={open} title="List your resort or stay" onClose={() => setOpen(false)} className="admin-resort-dialog">
      <form className="admin-resort-form" onSubmit={submit}>
        <h3>Submit your property details</h3>
        <p>Your listing will be reviewed by the Saha-yak admin before it becomes visible to customers.</p>
        {error && <div className="resort-error" role="alert">{error}</div>}
        {success && <div className="resort-enquiry-success" role="status">{success}</div>}
        <div className="admin-resort-form-grid">
          <label>Property name<input name="name" required maxLength={160}/></label>
          <label>Property type<select name="type"><option>Resort</option><option>Homestay</option><option>Beach Stay</option><option>Cottage</option><option>Tent</option><option>Villa</option></select></label>
          <label>City<input name="city" required maxLength={160}/></label>
          <label>Area / locality<input name="locality" required maxLength={160}/></label>
          <label className="wide">Full address<input name="address" required minLength={8} maxLength={500} autoComplete="street-address" placeholder="Door / street, area, city, PIN code"/></label>
          <label className="wide">Description<textarea name="description" rows={3} maxLength={3000}/></label>
          <label className="wide">Facilities and activities<input value={amenities} onChange={event => setAmenities(event.target.value)} placeholder="Pool, restaurant, parking, kayaking"/></label>
          <label className="wide">Upload resort photos (JPG, PNG or WebP, up to 8 MB each)<input type="file" accept="image/jpeg,image/png,image/webp" multiple disabled={uploading} onChange={event => { void uploadPhotos(event.target.files); event.currentTarget.value = '' }}/>{uploading && <small>Uploading photos…</small>}</label>
          <label className="wide">Photo URLs (one per line, optional)<textarea value={images} onChange={event => setImages(event.target.value)} rows={3} placeholder="Uploaded photo links will appear here."/></label>
          <label>Advance payment (%)<input type="number" min="0" max="100" value={advance} onChange={event => setAdvance(event.target.value)}/></label>
        </div>
        <div className="admin-resort-room-fields">
          <h4>Room / accommodation option (optional)</h4>
          <div className="admin-resort-form-grid">
            <label>Room name<input value={roomName} onChange={event => setRoomName(event.target.value)}/></label>
            <label>Room type<select value={roomType} onChange={event => setRoomType(event.target.value)}><option>Standard Room</option><option>Deluxe Room</option><option>Family Room</option><option>Suite</option><option>Cottage</option><option>Villa</option><option>Tent</option><option>Dormitory</option></select></label>
            <label>Price per night (₹)<input type="number" min="0" value={roomPrice} onChange={event => setRoomPrice(event.target.value)}/></label>
            <label>Number of rooms / units<input type="number" min="1" max="500" value={roomCount} onChange={event => setRoomCount(event.target.value)}/></label>
            <label>Maximum guests<input type="number" min="1" max="30" value={maxGuests} onChange={event => setMaxGuests(event.target.value)}/></label>
          </div>
        </div>
        <div className="admin-resort-form-actions"><button type="submit" className="new-btn new-btn-primary" disabled={busy || uploading}>{busy ? 'Submitting…' : uploading ? 'Uploading photos…' : 'Submit for admin approval'}</button></div>
      </form>
    </Dialog>
  </>
}
