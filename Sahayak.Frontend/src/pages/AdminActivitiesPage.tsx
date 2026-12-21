import { useCallback, useEffect, useState, type FormEvent } from 'react'
import Dialog from '../components/Dialog'
import { activitiesAPI, resortsAPI, type ActivityBooking, type ActivityListing, type SaveActivityInput } from '../services/api'

const blank: SaveActivityInput = {
  hostName: 'Dolphin Adventure', name: '', category: 'Water Activities', description: '',
  pickupLocation: '', timingsJson: '[]', slotsJson: '[]', imagesJson: '[]', videoUrl: '',
  pricePerPerson: 0, rating: 0, reviewCount: 0, isPublished: false
}
const parseList = (value: string) => { try { const parsed = JSON.parse(value || '[]'); return Array.isArray(parsed) ? parsed.map(String) : [] } catch { return [] } }
const stringifyLines = (value: string) => JSON.stringify(value.split('\n').map(x => x.trim()).filter(Boolean))
const activityCategories = ['Water Activities', 'Adventure', 'Boat Tours', 'Nature & Wildlife', 'Sightseeing', 'Other']
const parseCategories = (value: string) => { try { const parsed = JSON.parse(value); if (Array.isArray(parsed)) return parsed.map(String).filter(Boolean) } catch { /* legacy comma-separated categories */ } return (value || '').split(/[,;|]/).map(x => x.trim()).filter(Boolean) }

export default function AdminActivitiesPage() {
  const [items, setItems] = useState<ActivityListing[]>([])
  const [bookings, setBookings] = useState<ActivityBooking[]>([])
  const [form, setForm] = useState<SaveActivityInput>(blank)
  const [slotText, setSlotText] = useState('')
  const [timingText, setTimingText] = useState('')
  const [images, setImages] = useState<string[]>([])
  const [editingId, setEditingId] = useState<number>()
  const [formOpen, setFormOpen] = useState(false)
  const [tab, setTab] = useState<'activities' | 'bookings'>('activities')
  const [busy, setBusy] = useState(false)
  const [uploading, setUploading] = useState('')
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  const load = useCallback(async () => {
    setError('')
    try {
      const [rows, bookingRows] = await Promise.all([activitiesAPI.getAdmin(), activitiesAPI.getAdminBookings()])
      setItems(rows); setBookings(bookingRows)
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Unable to load activity management.') }
  }, [])
  useEffect(() => { void load() }, [load])

  const update = <K extends keyof SaveActivityInput,>(key: K, value: SaveActivityInput[K]) => setForm(current => ({ ...current, [key]: value }))
  const reset = () => { setForm(blank); setImages([]); setSlotText(''); setTimingText(''); setEditingId(undefined); setFormOpen(false); setError('') }
  const edit = (item: ActivityListing) => {
    const imageRows = parseList(item.imagesJson)
    setForm({ hostName: item.hostName, name: item.name, category: parseCategories(item.category).join(', '), description: item.description, pickupLocation: item.pickupLocation, timingsJson: item.timingsJson, slotsJson: item.slotsJson, imagesJson: item.imagesJson, videoUrl: item.videoUrl, pricePerPerson: item.pricePerPerson, rating: item.rating, reviewCount: item.reviewCount, isPublished: item.isPublished })
    setImages(imageRows); setSlotText(parseList(item.slotsJson).join('\n')); setTimingText(parseList(item.timingsJson).join('\n')); setEditingId(item.id); setError(''); setNotice(''); setFormOpen(true)
  }
  const addFiles = async (files: FileList | null, kind: 'image' | 'video') => {
    if (!files?.length) return
    setError('')
    for (const file of Array.from(files)) {
      setUploading(file.name)
      try {
        const url = await resortsAPI.uploadAdminMedia(file)
        if (kind === 'image') setImages(current => [...current, url])
        else update('videoUrl', url)
      } catch (cause) { setError(cause instanceof Error ? cause.message : 'Media upload failed.') }
      finally { setUploading('') }
    }
  }
  const save = async (event: FormEvent) => {
    event.preventDefault()
    if (!form.name.trim() || !form.hostName.trim() || !form.pickupLocation.trim()) { setError('Activity name, host and pickup location are required.'); return }
    const slots = slotText.split('\n').map(x => x.trim()).filter(Boolean)
    if (!slots.length) { setError('Add at least one bookable slot.'); return }
    if (form.pricePerPerson < 0 || form.rating < 0 || form.rating > 5 || form.reviewCount < 0) { setError('Check price and rating values.'); return }
    setBusy(true); setError(''); setNotice('')
    try {
      if (!parseCategories(form.category).length) { setError('Choose at least one category.'); return }
      const payload = { ...form, category: parseCategories(form.category).join(', '), name: form.name.trim(), hostName: form.hostName.trim(), pickupLocation: form.pickupLocation.trim(), timingsJson: stringifyLines(timingText), slotsJson: JSON.stringify(slots), imagesJson: JSON.stringify(images) }
      await activitiesAPI.saveAdmin(payload, editingId)
      setNotice(editingId ? 'Activity updated.' : 'Activity created.')
      reset(); await load()
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Unable to save activity.') }
    finally { setBusy(false) }
  }
  const remove = async (item: ActivityListing) => {
    if (!window.confirm('Delete ' + item.name + '? Activities with confirmed bookings cannot be deleted.')) return
    setBusy(true); setError('')
    try { await activitiesAPI.removeAdmin(item.id); setNotice('Activity deleted.'); await load() }
    catch (cause) { setError(cause instanceof Error ? cause.message : 'Unable to delete activity.') }
    finally { setBusy(false) }
  }
  const review = async (booking: ActivityBooking, status: 'Pending' | 'Confirmed' | 'Rejected') => {
    setBusy(true); setError(''); setNotice('')
    try {
      const updated = await activitiesAPI.reviewAdminBooking(booking.id, status, booking.adminNote || '')
      setBookings(rows => rows.map(row => row.id === updated.id ? { ...row, ...updated } : row))
      setNotice(booking.referenceId + ' marked ' + status.toLowerCase() + '.')
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Unable to update booking.') }
    finally { setBusy(false) }
  }

  return <section className="admin-activities-page">
    <div className="dashboard-panel admin-accounts-panel">
      <div className="dashboard-panel-heading">
        <div><h3>Activities & adventure management</h3><p>Create experiences for customers and review their booking requests.</p></div>
        <button type="button" className="new-btn new-btn-primary" onClick={() => { setForm(blank); setImages([]); setEditingId(undefined); setSlotText(''); setTimingText(''); setError(''); setFormOpen(true) }}>+ Add activity</button>
      </div>
      {error && <div className="dashboard-alert" role="alert">{error}</div>}
      {notice && <div className="dashboard-success" role="status">{notice}</div>}
      <div className="resort-type-filters"><button type="button" className={tab === 'activities' ? 'active' : ''} onClick={() => setTab('activities')}>Activities ({items.length})</button><button type="button" className={tab === 'bookings' ? 'active' : ''} onClick={() => setTab('bookings')}>Booking requests ({bookings.length})</button><button type="button" className="new-btn new-btn-secondary" onClick={() => void load()} disabled={busy}>↻ Refresh</button></div>
      {tab === 'activities' ? items.length ? <div className="dashboard-list">
        {items.map(item => {
          const pics = parseList(item.imagesJson)
          return <article className="dashboard-list-item admin-account-row" key={item.id}>
            {pics[0] ? <img src={pics[0]} alt="" className="admin-activity-thumb"/> : <span className="admin-account-avatar">✦</span>}
            <div className="admin-account-info"><b>{item.name}</b><small>{item.hostName} · {parseCategories(item.category).join(' · ')} · ₹{item.pricePerPerson.toLocaleString('en-IN')} / person</small><small>Pickup: {item.pickupLocation} · Slots: {parseList(item.slotsJson).join(', ')}</small><small>{item.isPublished ? 'Published to customers' : 'Draft / hidden'} · {pics.length} image(s){item.videoUrl ? ' · Video added' : ''}</small></div>
            <div className="admin-account-controls"><span className={'dashboard-status ' + (item.isPublished ? 'active' : 'pending')}>{item.isPublished ? 'Published' : 'Draft'}</span><button type="button" className="new-btn new-btn-secondary" onClick={() => edit(item)}>Edit</button><button type="button" className="new-btn new-btn-secondary" disabled={busy} onClick={() => void remove(item)}>Delete</button></div>
          </article>
        })}
      </div> : <div className="dashboard-empty">No activities yet. Add your first experience, for example Dolphin Adventure.</div> : bookings.length ? <div className="admin-data-table-wrap"><table className="admin-data-table">
        <thead><tr><th>Booking</th><th>Customer</th><th>Date & slot</th><th>People / amount</th><th>Status & review</th></tr></thead>
        <tbody>{bookings.map(booking => <tr key={booking.id}>
          <td><b>{booking.activity?.name || 'Activity'}</b><small>{booking.referenceId}</small></td>
          <td>{booking.customerName}<small><a href={'tel:' + booking.phone}>{booking.phone}</a></small></td>
          <td>{new Date(booking.activityDate).toLocaleDateString('en-IN')}<small>{booking.slot}</small></td>
          <td>{booking.participants} participant(s)<small>₹{booking.totalAmount.toLocaleString('en-IN')}</small></td>
          <td><span className={'dashboard-status ' + booking.status.toLowerCase()}>{booking.status}</span><div className="admin-account-actions"><button type="button" className="new-btn new-btn-primary" disabled={busy || booking.status === 'Confirmed'} onClick={() => void review(booking, 'Confirmed')}>Confirm</button><button type="button" className="new-btn new-btn-secondary" disabled={busy || booking.status === 'Rejected'} onClick={() => void review(booking, 'Rejected')}>Reject</button></div></td>
        </tr>)}</tbody>
      </table></div> : <div className="dashboard-empty">No activity booking requests yet.</div>}
    </div>
    <Dialog open={formOpen} title={editingId ? 'Edit activity' : 'Add an activity'} onClose={reset} className="admin-activity-dialog">
      <form className="resort-enquiry-grid" onSubmit={save}>
        <label>Activity / experience name<input value={form.name} onChange={event => update('name', event.target.value)} required maxLength={160} placeholder="e.g. Dolphin Adventure"/></label>
        <label>Host / operator<input value={form.hostName} onChange={event => update('hostName', event.target.value)} required maxLength={120}/></label>
        <fieldset className="resort-enquiry-wide activity-category-picker"><legend>Categories <small>Select one or more</small></legend><div className="activity-category-options">{activityCategories.map(value => <label key={value}><input type="checkbox" checked={parseCategories(form.category).includes(value)} onChange={event => { const selected = parseCategories(form.category); update('category', (event.target.checked ? [...selected, value] : selected.filter(item => item !== value)).join(', ')) }}/>{value}</label>)}</div></fieldset>
        <label>Pickup location<input value={form.pickupLocation} onChange={event => update('pickupLocation', event.target.value)} required maxLength={300} placeholder="Meeting point / pickup area"/></label>
        <label className="resort-enquiry-wide">Description<textarea value={form.description} onChange={event => update('description', event.target.value)} rows={3} maxLength={2500}/></label>
        <label>Price per person (₹)<input type="number" min="0" max="10000000" step="1" value={form.pricePerPerson} onChange={event => update('pricePerPerson', Number(event.target.value))} required/></label>
        <label>Rating (0–5)<input type="number" min="0" max="5" step="0.1" value={form.rating} onChange={event => update('rating', Number(event.target.value))}/></label>
        <label>Review count<input type="number" min="0" value={form.reviewCount} onChange={event => update('reviewCount', Number(event.target.value))}/></label>
        <label className="resort-enquiry-wide">Available timings (one per line)<textarea rows={2} value={timingText} onChange={event => setTimingText(event.target.value)} placeholder={'Morning\nAfternoon\nEvening'}/></label>
        <label className="resort-enquiry-wide">Bookable slots (one per line)<textarea rows={3} value={slotText} onChange={event => setSlotText(event.target.value)} placeholder={'09:00 AM - 10:00 AM\n11:00 AM - 12:00 PM'} required/></label>
        <div className="resort-enquiry-wide"><label>Activity photos (JPG, PNG, WebP; max 8 MB each)<input type="file" accept="image/jpeg,image/png,image/webp" multiple onChange={event => void addFiles(event.target.files, 'image')}/></label>
          {images.length > 0 && <div className="admin-activity-image-list">{images.map((url,index) => <div key={url}><img src={url} alt={'Activity ' + (index + 1)}/><button type="button" onClick={() => setImages(rows => rows.filter((_,i) => i !== index))} aria-label="Remove image">×</button></div>)}</div>}</div>
        <div className="resort-enquiry-wide"><label>Activity video (MP4 or WebM; max 100 MB)<input type="file" accept="video/mp4,video/webm" onChange={event => void addFiles(event.target.files, 'video')}/></label>{form.videoUrl && <video src={form.videoUrl} controls className="admin-activity-video-preview"/>}{uploading && <small>Uploading {uploading}…</small>}</div>
        <label className="resort-enquiry-wide">Or video URL<input type="url" value={form.videoUrl} onChange={event => update('videoUrl', event.target.value)} placeholder="https://…"/></label>
        <label className="resort-enquiry-wide activity-publish-toggle"><input type="checkbox" checked={form.isPublished} onChange={event => update('isPublished', event.target.checked)}/> Publish this activity for customers</label>
        {error && <div className="resort-enquiry-wide resort-error" role="alert">{error}</div>}
        <div className="resort-enquiry-wide activity-form-actions"><button type="button" className="new-btn new-btn-secondary" onClick={reset}>Cancel</button><button type="submit" className="new-btn new-btn-primary" disabled={busy || !!uploading}>{busy ? 'Saving…' : 'Save activity'}</button></div>
      </form>
    </Dialog>
  </section>
}
