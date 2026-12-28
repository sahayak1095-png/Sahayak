import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { resortsAPI, type AdminResortInput, type ResortListing } from '../services/api'
import { isPositiveNumber } from '../services/formValidation'
import Dialog from '../components/Dialog'
import { kumtaResortDirectory } from '../data/kumtaResortDirectory'
import { additionalUttaraKannadaStays } from '../data/additionalUttaraKannadaStays'

const blank: AdminResortInput = {
  name: '', accommodationType: 'Resort', description: '', city: '', locality: '',
  address: '', advancePercentage: 0, imageUrls: [], videoUrls: [], amenities: [], customerVisibleFields: ['name','description','location','photos','videos','amenities','roomTypes','pricing','advancePolicy','googleRating'], publish: false
}

export default function AdminResortsPage() {
  const [items, setItems] = useState<ResortListing[]>([])
  const [form, setForm] = useState<AdminResortInput>(blank)
  const [editingId, setEditingId] = useState<number | undefined>()
  const [formOpen, setFormOpen] = useState(false)
  const [amenityText, setAmenityText] = useState('')
  const [roomName, setRoomName] = useState('')
  const [editingUnitId, setEditingUnitId] = useState<number | undefined>()
  const [roomType, setRoomType] = useState('Deluxe Room')
  const [roomPrice, setRoomPrice] = useState('')
  const [roomCount, setRoomCount] = useState('1')
  const [roomGuests, setRoomGuests] = useState('2')
  const [busy, setBusy] = useState(false)
  const [uploading, setUploading] = useState('')
  const [placeLoading, setPlaceLoading] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [importingDirectory, setImportingDirectory] = useState(false)

  const load = useCallback(async () => {
    try { setItems(await resortsAPI.getAdmin()) }
    catch (cause) { setError(cause instanceof Error ? cause.message : 'Unable to load resort directory.') }
  }, [])
  useEffect(() => { void load() }, [load])

  const update = <K extends keyof AdminResortInput>(key: K, value: AdminResortInput[K]) => setForm(current => ({ ...current, [key]: value }))
  const reset = () => { setForm(blank); setEditingId(undefined); setAmenityText(''); setRoomName(''); setRoomPrice(''); setEditingUnitId(undefined); setFormOpen(false) }

  const addMedia = async (files: FileList | null, kind: 'image' | 'video') => {
    if (!files?.length) return
    setError('')
    for (const file of Array.from(files)) {
      setUploading(file.name)
      try {
        const url = await resortsAPI.uploadAdminMedia(file)
        setForm(current => ({ ...current, [kind === 'image' ? 'imageUrls' : 'videoUrls']: [...(kind === 'image' ? current.imageUrls : current.videoUrls), url] }))
      } catch (cause) { setError(cause instanceof Error ? cause.message : 'Media upload failed.') }
      finally { setUploading('') }
    }
  }

  const edit = (item: ResortListing) => {
    let images: string[] = []; let videos: string[] = []; let amenities: string[] = []
    try { images = JSON.parse(item.imagesJson) } catch {}
    try { videos = JSON.parse(item.videosJson || '[]') } catch {}
    try { amenities = JSON.parse(item.amenitiesJson) } catch {}
    setForm({
      name: item.name, accommodationType: item.accommodationType, description: item.description,
      city: item.city, locality: item.locality, address: item.address, latitude: item.latitude ?? undefined,
      longitude: item.longitude ?? undefined, googlePlaceId: item.googlePlaceId || '',
      googleRating: item.googleRating ?? undefined, googleReviewCount: item.googleReviewCount ?? undefined, advancePercentage: item.advancePercentage ?? 0,
      imageUrls: images, videoUrls: videos, amenities, customerVisibleFields: (() => { try { return JSON.parse(item.customerVisibleFieldsJson || '[]') } catch { return [] } })(), publish: item.status === 'Published'
    })
    setAmenityText(amenities.join(', ')); setEditingUnitId(undefined); setRoomName(''); setRoomPrice(''); setEditingId(item.id); setError(''); setNotice(''); setFormOpen(true)
  }


  const fetchGooglePlace = async () => {
    const key = import.meta.env.VITE_GOOGLE_MAPS_API_KEY
    if (!key) { setError('Google Maps key is not configured for this environment.'); return }
    setPlaceLoading(true); setError('')
    try {
      const w = window as any
      if (!w.google?.maps?.importLibrary) {
        await new Promise<void>((resolve, reject) => {
          const existing = document.querySelector('script[src*="maps.googleapis.com/maps/api/js"]') as HTMLScriptElement | null
          if (existing) { existing.addEventListener('load', () => resolve(), { once: true }); existing.addEventListener('error', () => reject(new Error('Google Maps could not load.')), { once: true }); return }
          const script = document.createElement('script')
          script.src = 'https://maps.googleapis.com/maps/api/js?key=' + encodeURIComponent(key) + '&v=weekly&loading=async'
          script.async = true; script.defer = true; script.onload = () => resolve(); script.onerror = () => reject(new Error('Google Maps could not load.'))
          document.head.appendChild(script)
        })
      }
      const places = await w.google.maps.importLibrary('places')
      const query = [form.name, form.address, form.locality, form.city].filter(Boolean).join(', ')
      const result = await places.Place.searchByText({ textQuery: query, fields: ['id', 'displayName', 'formattedAddress', 'location', 'rating', 'userRatingCount'] })
      const place = result.places?.[0]
      if (!place) throw new Error('No matching Google place found. Check the resort name and address.')
      await place.fetchFields({ fields: ['id', 'displayName', 'formattedAddress', 'location', 'rating', 'userRatingCount'] })
      setForm(current => ({
        ...current, googlePlaceId: place.id || '', googleRating: place.rating,
        googleReviewCount: place.userRatingCount, address: place.formattedAddress || current.address,
        latitude: place.location?.lat(), longitude: place.location?.lng()
      }))
      setNotice('Google Maps place details and rating retrieved.')
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Unable to retrieve Google place details. Confirm Places API is enabled.')
    } finally { setPlaceLoading(false) }
  }

  const save = async (event: FormEvent) => {
    event.preventDefault()
    if (form.name.trim().length < 2 || form.city.trim().length < 2 || form.locality.trim().length < 2) { setError('Enter a resort name, city and area (at least 2 characters each).'); return }
    if (form.name.trim().length > 160 || form.address.length > 300 || form.description.length > 3000) { setError('Please shorten the resort name, address or description to the indicated limits.'); return }
    if ((form.latitude == null) !== (form.longitude == null)) { setError('Enter both latitude and longitude, or leave both blank.'); return }
    if (form.latitude != null && (!Number.isFinite(form.latitude) || form.latitude < -90 || form.latitude > 90 || !Number.isFinite(form.longitude) || form.longitude! < -180 || form.longitude! > 180)) { setError('Enter valid map coordinates: latitude −90 to 90 and longitude −180 to 180.'); return }
    if (form.googleRating != null && (!Number.isFinite(form.googleRating) || form.googleRating < 0 || form.googleRating > 5)) { setError('Google rating must be between 0 and 5.'); return }
    if (form.googleReviewCount != null && (!Number.isInteger(form.googleReviewCount) || form.googleReviewCount < 0)) { setError('Google review count must be a whole number of 0 or more.'); return }
    if (!Number.isFinite(form.advancePercentage) || form.advancePercentage < 0 || form.advancePercentage > 100) { setError('Advance payment percentage must be between 0 and 100.'); return }
    const hasRoomDetails = !!roomName.trim() || !!roomPrice
    if (hasRoomDetails && (roomName.trim().length < 2 || !isPositiveNumber(roomPrice) || !Number.isInteger(Number(roomCount)) || !isPositiveNumber(roomCount) || !Number.isInteger(Number(roomGuests)) || !isPositiveNumber(roomGuests))) { setError('For an accommodation option, enter a name, positive nightly price, whole-number unit count and maximum guests.'); return }
    setBusy(true); setError(''); setNotice('')
    try {
      const payload = { ...form, amenities: amenityText.split(',').map(x => x.trim()).filter(Boolean) }
      const saved = await resortsAPI.saveAdmin(payload, editingId)
      if (roomName.trim() && roomPrice) {
        const unitPayload = {
          name: roomName.trim(), unitType: roomType, description: '', maxGuests: Number(roomGuests) || 2,
          totalUnits: Number(roomCount) || 1, basePricePerNight: Number(roomPrice), imageUrls: []
        }
        if (editingUnitId) await resortsAPI.updateAdminUnit(saved.id, editingUnitId, unitPayload)
        else await resortsAPI.addAdminUnit(saved.id, unitPayload)
      }
      setNotice(editingId ? 'Resort updated.' : 'Resort added to the directory.')
      reset(); setFormOpen(false); await load()
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Unable to save resort.') }
    finally { setBusy(false) }
  }

  const importKumtaDirectory = async () => {
    setImportingDirectory(true); setError(''); setNotice('')
    try {
      const existingNames = new Set(items.map(item => item.name.trim().toLowerCase()))
      const missing = kumtaResortDirectory.filter(item => !existingNames.has(item.name.trim().toLowerCase()))
      let added = 0
      for (const item of missing) {
        await resortsAPI.saveAdmin(item)
        added += 1
      }
      setNotice(added ? `Imported ${added} researched Kumta resort/stay listings. Existing names were skipped.` : 'All researched Kumta resort/stay listings are already in the directory.')
      await load()
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Unable to import the researched resort directory. Refresh and retry; existing names are skipped.')
      await load()
    } finally { setImportingDirectory(false) }
  }

  const importAdditionalStays = async () => {
    setImportingDirectory(true); setError(''); setNotice('')
    try {
      const existingNames = new Set(items.map(item => item.name.trim().toLowerCase()))
      const missing = additionalUttaraKannadaStays.filter(item => !existingNames.has(item.name.trim().toLowerCase()))
      let added = 0
      for (const item of missing) {
        await resortsAPI.saveAdmin(item)
        added += 1
      }
      setNotice(added ? `Imported ${added} additional Uttara Kannada resort/stay listings. Existing names were skipped.` : 'All 25 additional Uttara Kannada stays are already in the directory.')
      await load()
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Unable to import the additional Uttara Kannada stays. Refresh and retry; existing names are skipped.')
      await load()
    } finally { setImportingDirectory(false) }
  }

  const refreshKumtaDirectoryDetails = async () => {
    setBusy(true); setError(''); setNotice('')
    try {
      const currentItems = await resortsAPI.getAdmin()
      const byName = new Map(currentItems.map(row => [row.name.trim().toLowerCase(), row]))
      let updated = 0
      for (const directoryItem of kumtaResortDirectory) {
        const current = byName.get(directoryItem.name.trim().toLowerCase())
        if (!current) continue
        let images: string[] = []; let videos: string[] = []; let amenities: string[] = []; let fields: string[] = []
        try { images = JSON.parse(current.imagesJson || '[]') } catch {}
        try { videos = JSON.parse(current.videosJson || '[]') } catch {}
        try { amenities = JSON.parse(current.amenitiesJson || '[]') } catch {}
        try { fields = JSON.parse(current.customerVisibleFieldsJson || '[]') } catch {}
        const mergedFields = Array.from(new Set([...fields, 'name','description','location','photos','videos','amenities','roomTypes','pricing','advancePolicy','googleRating']))
        const directoryWebsite = directoryItem.description.match(/Website:\s*(https?:\/\/[^\s]+)/i)?.[1]
        const description = directoryWebsite && !/Website:\s*https?:\/\//i.test(current.description)
          ? current.description + ' Website: ' + directoryWebsite
          : current.description || directoryItem.description
        await resortsAPI.saveAdmin({
          name: current.name, accommodationType: current.accommodationType, description,
          city: current.city, locality: current.locality, address: current.address || directoryItem.address,
          latitude: current.latitude ?? undefined, longitude: current.longitude ?? undefined, googlePlaceId: current.googlePlaceId || undefined,
          googleRating: current.googleRating ?? undefined, googleReviewCount: current.googleReviewCount ?? undefined,
          advancePercentage: current.advancePercentage ?? 0, imageUrls: images, videoUrls: videos,
          amenities: amenities.length ? amenities : directoryItem.amenities, customerVisibleFields: mergedFields,
          publish: current.status === 'Published'
        }, current.id)
        updated += 1
      }
      setNotice('Updated booking and visibility options for ' + updated + ' imported Kumta stays. Existing photos, ratings, prices, rooms and publish status were preserved.')
      await load()
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Unable to refresh resort listing details.'); await load() }
    finally { setBusy(false) }
  }

  const moderate = async (item: ResortListing, status: 'Published' | 'Rejected' | 'NeedsChanges') => {
    if (status === 'Published') {
      let fields: string[] = []
      try { const parsed = JSON.parse(item.customerVisibleFieldsJson || '[]'); fields = Array.isArray(parsed) ? parsed : [] } catch {}
      if (!fields.length) { edit(item); setError('Choose the details customers can see, then save with Publish enabled.'); return }
    }
    setBusy(true); setError(''); setNotice('')
    try {
      await resortsAPI.moderateAdmin(item.id, status)
      setNotice(status === 'Published' ? item.name + ' approved and published.' : status === 'Rejected' ? item.name + ' rejected.' : 'Changes requested for ' + item.name + '.')
      await load()
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Unable to update approval status.') }
    finally { setBusy(false) }
  }

  const remove = async (item: ResortListing) => {
    if (!window.confirm('Delete ' + item.name + ' and its room options?')) return
    setBusy(true); setError('')
    try { await resortsAPI.removeAdmin(item.id); setItems(rows => rows.filter(row => row.id !== item.id)); if (editingId === item.id) reset(); setNotice('Resort deleted.') }
    catch (cause) { setError(cause instanceof Error ? cause.message : 'Unable to delete resort.') }
    finally { setBusy(false) }
  }

  return <section className="admin-resorts-page">
    <div className="dashboard-panel-heading"><div><h3>Resort directory</h3><p>Only resorts published by Admin appear in customer discovery.</p></div><div className="admin-actions"><button type="button" className="new-btn new-btn-primary" onClick={() => { reset(); setFormOpen(true) }}>Add resort</button><button type="button" className="new-btn new-btn-secondary" disabled={importingDirectory} onClick={() => void importKumtaDirectory()}>{importingDirectory ? "Importing researched stays…" : "Import Kumta resort directory"}</button><button type="button" className="new-btn new-btn-secondary" disabled={importingDirectory} onClick={() => void importAdditionalStays()}>{importingDirectory ? "Importing researched stays…" : "Import 25 Bada/Kumta stays"}</button><button type="button" className="new-btn new-btn-secondary" disabled={busy || importingDirectory} onClick={() => void refreshKumtaDirectoryDetails()}>Refresh imported booking options</button><button type="button" className="new-btn new-btn-secondary" onClick={() => void load()}>Refresh</button></div></div>
    {error && <div className="dashboard-alert" role="alert">{error}</div>}
    {notice && <div className="dashboard-success" role="status">{notice}</div>}
    <Dialog open={formOpen} title={editingId ? "Edit resort" : "Add a resort"} onClose={() => setFormOpen(false)} className="admin-resort-dialog"><form className="admin-resort-form" onSubmit={save}>
      <h4>{editingId ? 'Edit resort' : 'Add a resort'}</h4>
      <div className="admin-resort-form-grid">
        <label>Resort / stay name<input required maxLength={160} value={form.name} onChange={e => update('name', e.target.value)} /></label>
        <label>Accommodation type<select value={form.accommodationType} onChange={e => update('accommodationType', e.target.value)}>{['Resort','Homestay','Beach Stay','Cottage','Tent','Villa'].map(x => <option key={x}>{x}</option>)}</select></label>
        <label>City<input required value={form.city} onChange={e => update('city', e.target.value)} /></label>
        <label>Area / locality<input required value={form.locality} onChange={e => update('locality', e.target.value)} /></label>
        <label className="wide">Full address<input value={form.address} onChange={e => update('address', e.target.value)} /></label>
        <label>Latitude<input type="number" step="any" value={form.latitude ?? ''} onChange={e => update('latitude', e.target.value === '' ? undefined : Number(e.target.value))} /></label>
        <label>Longitude<input type="number" step="any" value={form.longitude ?? ''} onChange={e => update('longitude', e.target.value === '' ? undefined : Number(e.target.value))} /></label>
        {form.latitude != null && form.longitude != null && <div className="admin-resort-map-preview"><span>Selected resort location</span><iframe title="Resort map preview" loading="lazy" src={`https://www.google.com/maps?q=${form.latitude},${form.longitude}&output=embed`} referrerPolicy="no-referrer-when-downgrade" /></div>}
        <label>Google Place ID<input value={form.googlePlaceId || ''} onChange={e => update('googlePlaceId', e.target.value)} placeholder="Place ID" /></label><button type="button" className="new-btn new-btn-secondary" disabled={placeLoading || !form.name.trim()} onClick={() => void fetchGooglePlace()}>{placeLoading ? 'Fetching Google details…' : 'Fetch Google rating & map details'}</button>
        <label>Google rating snapshot (0–5)<input type="number" min="0" max="5" step="0.1" value={form.googleRating ?? ''} onChange={e => update('googleRating', e.target.value === '' ? undefined : Number(e.target.value))} /></label>
        <label>Google review count<input type="number" min="0" value={form.googleReviewCount ?? ''} onChange={e => update('googleReviewCount', e.target.value === '' ? undefined : Number(e.target.value))} /></label>
        <label>Advance payment (%)<input type="number" min="0" max="100" step="0.5" value={form.advancePercentage} onChange={e => update('advancePercentage', Number(e.target.value))} /><small>Set separately for this stay. Set 0 to disable online booking.</small></label>
        <label className="wide">Description<textarea rows={4} maxLength={3000} value={form.description} onChange={e => update('description', e.target.value)} /></label>
        <fieldset className="wide admin-resort-visibility"><legend>Customer visibility – select what customers can see</legend>{[{value:'description',label:'Description'},{value:'location',label:'Address and location'},{value:'photos',label:'Photos'},{value:'videos',label:'Videos'},{value:'amenities',label:'Facilities and activities'},{value:'roomTypes',label:'Room types and descriptions'},{value:'pricing',label:'Room pricing'},{value:'advancePolicy',label:'Advance payment policy'},{value:'googleRating',label:'Google rating'}].map(option => <label key={option.value}><input type="checkbox" checked={form.customerVisibleFields.includes(option.value)} onChange={event => update('customerVisibleFields', event.target.checked ? [...form.customerVisibleFields, option.value] : form.customerVisibleFields.filter(value => value !== option.value))}/>{option.label}</label>)}</fieldset>
        <label className="wide">Facilities & activities (comma separated)<input value={amenityText} onChange={e => setAmenityText(e.target.value)} placeholder="Pool, restaurant, kayaking, boating..." /></label>
      </div>
      <div className="admin-resort-media-fields">
        <label>Upload resort photos<input type="file" accept="image/jpeg,image/png,image/webp" multiple onChange={e => void addMedia(e.target.files, 'image')} /></label>
        <label>Upload resort videos<input type="file" accept="video/mp4,video/webm" multiple onChange={e => void addMedia(e.target.files, 'video')} /></label>
        {uploading && <small role="status">Uploading {uploading}…</small>}
        <div className="admin-resort-media-preview">{form.imageUrls.map(url => <img key={url} src={url} alt="Resort upload" />)}{form.videoUrls.map(url => <video key={url} src={url} controls />)}</div>
      </div>
      <div className="admin-resort-room-fields">
        {editingId && (items.find(item => item.id === editingId)?.units || []).length > 0 && <div className="admin-resort-existing-units"><h4>Existing room options</h4>{(items.find(item => item.id === editingId)?.units || []).map(unit => <div className="admin-resort-existing-unit" key={unit.id}><span><b>{unit.name}</b><small>{unit.unitType} · ₹{unit.basePricePerNight.toLocaleString('en-IN')} / night · {unit.totalUnits} unit(s)</small></span><div><button type="button" className="new-btn new-btn-secondary" onClick={() => { setEditingUnitId(unit.id); setRoomName(unit.name); setRoomType(unit.unitType); setRoomPrice(String(unit.basePricePerNight)); setRoomCount(String(unit.totalUnits)); setRoomGuests(String(unit.maxGuests)) }}>Edit</button><button type="button" className="new-btn new-btn-secondary" disabled={busy} onClick={async () => { if (!window.confirm('Delete ' + unit.name + '?')) return; setBusy(true); try { await resortsAPI.removeAdminUnit(editingId, unit.id); await load(); setNotice('Accommodation option deleted.') } catch (cause) { setError(cause instanceof Error ? cause.message : 'Unable to delete accommodation.') } finally { setBusy(false) } }}>Delete</button></div></div>)}</div>}
        <h4>{editingUnitId ? 'Edit accommodation option' : 'Add an accommodation option'} {editingId ? '' : '(can also be added after saving)'}</h4>
        <button type="button" className="new-btn new-btn-secondary" onClick={() => { setEditingUnitId(undefined); setRoomName(''); setRoomPrice(''); setRoomCount('1'); setRoomGuests('2'); setRoomType('Deluxe Room') }}>Clear room editor</button>
        <div className="admin-resort-form-grid">
          <label>Room / unit name<input value={roomName} onChange={e => setRoomName(e.target.value)} placeholder="Deluxe Sea View Room" /></label>
          <label>Room type<select value={roomType} onChange={e => setRoomType(e.target.value)}>{['Standard Room','Deluxe Room','Suite','Dormitory','Cottage','Villa','Tent','Family Room'].map(x => <option key={x}>{x}</option>)}</select></label>
          <label>Price per night (₹)<input type="number" min="1" value={roomPrice} onChange={e => setRoomPrice(e.target.value)} /></label>
          <label>Number of units<input type="number" min="1" value={roomCount} onChange={e => setRoomCount(e.target.value)} /></label>
          <label>Maximum guests<input type="number" min="1" value={roomGuests} onChange={e => setRoomGuests(e.target.value)} /></label>
        </div>
      </div>
      <label className="admin-resort-publish"><input type="checkbox" checked={form.publish} onChange={e => update('publish', e.target.checked)} /> Publish this resort for customers</label>
      <div className="admin-resort-form-actions"><button className="new-btn new-btn-primary" type="submit" disabled={busy || !!uploading}>{busy ? 'Saving…' : editingId ? 'Save changes' : 'Add resort'}</button>{editingId && <button className="new-btn new-btn-secondary" type="button" onClick={reset}>Cancel edit</button>}</div>
    </form></Dialog>
    <div className="dashboard-list admin-resort-list">{items.map(item => <article className="dashboard-list-item" key={item.id}>
      <div className="admin-account-main"><div className="admin-resort-thumb">{(() => { try { const xs = JSON.parse(item.imagesJson); return xs[0] ? <img src={xs[0]} alt="" /> : '🏨' } catch { return '🏨' } })()}</div><div className="admin-account-info"><b>{item.name}</b><small>{item.referenceId} · {item.accommodationType} · {item.locality}, {item.city}</small><small>{item.units?.length || 0} room option(s) · {item.status}</small>{item.googleRating != null && <small>Google: ★ {item.googleRating} ({item.googleReviewCount ?? 0} reviews)</small>}</div></div>
      <div className="admin-account-controls"><span className={'dashboard-status ' + (item.status || '').toLowerCase()}>{item.status}</span>{item.status !== 'Published' && <button className="new-btn new-btn-primary" type="button" disabled={busy} onClick={() => void moderate(item, 'Published')}>Approve & publish</button>}{item.status === 'Pending' && <button className="new-btn new-btn-secondary" type="button" disabled={busy} onClick={() => void moderate(item, 'NeedsChanges')}>Request changes</button>}{item.status !== 'Rejected' && item.status !== 'Published' && <button className="new-btn new-btn-secondary" type="button" disabled={busy} onClick={() => void moderate(item, 'Rejected')}>Reject</button>}<button className="new-btn new-btn-secondary" type="button" onClick={() => edit(item)}>Edit</button><button className="new-btn new-btn-secondary" type="button" disabled={busy} onClick={() => void remove(item)}>Delete</button></div>
    </article>)}</div>
    {!items.length && <div className="dashboard-empty">No resorts have been added yet. Add the first resort above.</div>}
    <p className="dashboard-note">Images: JPG/PNG/WebP up to 8 MB each. Videos: MP4/WebM up to 100 MB each. Google place lookup uses the Google Maps JavaScript Places library. Enable Places API (New) for the configured Maps key in Google Cloud.</p>
  </section>
}
