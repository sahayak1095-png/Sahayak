import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react'
import { famousPlacesAPI, type FamousPlace, type FamousPlaceInput } from '../services/api'
import './admin-famous-places.css'

const blank: FamousPlaceInput = {
  name: '', area: '', category: 'Beach', description: '', famousFor: '',
  kannadaDescription: '', kannadaFamousFor: '', detailedDescription: '', kannadaDetailedDescription: '', isVeryFamous: false, images: [], coverImageUrl: '',
  googleMapsUrl: '', publish: false, sortOrder: 0
}
const categories = ['Waterfalls', 'Beaches & Islands', 'Caves & Natural Attractions', 'Temples & Spiritual Places', 'Forts & Heritage', 'Forests & Wildlife', 'Viewpoints & Trekking', 'Rivers, Lakes & Backwaters', 'Museums & Landmarks', 'Movie & Special Locations', 'Beach', 'Waterfall', 'Nature & Trek', 'Heritage', 'Temple & Beach', 'Viewpoint', 'Adventure', 'Other']

export default function AdminFamousPlacesPage() {
  const [items, setItems] = useState<FamousPlace[]>([])
  const [form, setForm] = useState<FamousPlaceInput>(blank)
  const [editingId, setEditingId] = useState<number>()
  const [formOpen, setFormOpen] = useState(false)
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [uploading, setUploading] = useState('')
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [filter, setFilter] = useState('All')
  const [search, setSearch] = useState('')
  const modalHistoryActive = useRef(false)

  const load = useCallback(async () => {
    setLoading(true)
    try { setItems(await famousPlacesAPI.getAdmin()); setError('') }
    catch (cause) { setError(cause instanceof Error ? cause.message : 'Unable to load places.') }
    finally { setLoading(false) }
  }, [])
  useEffect(() => { void load() }, [load])

  useEffect(() => {
    if (!formOpen) return
    const currentState = window.history.state && typeof window.history.state === 'object' ? window.history.state : {}
    window.history.pushState({ ...currentState, sahayakPlaceDialog: true }, '')
    modalHistoryActive.current = true
    const closeFromHistory = () => {
      modalHistoryActive.current = false
      setFormOpen(false)
      setForm({ ...blank })
      setEditingId(undefined)
      setError('')
    }
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault()
        if (modalHistoryActive.current) {
          modalHistoryActive.current = false
          window.history.back()
        }
        setForm({ ...blank })
        setEditingId(undefined)
        setFormOpen(false)
        setError('')
      }
    }
    window.addEventListener('popstate', closeFromHistory)
    window.addEventListener('keydown', onKeyDown)
    return () => {
      window.removeEventListener('popstate', closeFromHistory)
      window.removeEventListener('keydown', onKeyDown)
    }
  }, [formOpen])

  const update = <K extends keyof FamousPlaceInput>(key: K, value: FamousPlaceInput[K]) =>
    setForm(current => ({ ...current, [key]: value }))
  const reset = () => {
    if (modalHistoryActive.current) {
      modalHistoryActive.current = false
      window.history.back()
    }
    setForm({ ...blank })
    setEditingId(undefined)
    setFormOpen(false)
    setError('')
  }

  const edit = (item: FamousPlace) => {
    let images: string[] = []
    try { images = JSON.parse(item.imagesJson || '[]') } catch { images = item.coverImageUrl ? [item.coverImageUrl] : [] }
    setForm({
      name: item.name, area: item.area, category: item.category, description: item.description,
      famousFor: item.famousFor, kannadaDescription: item.kannadaDescription, kannadaFamousFor: item.kannadaFamousFor,
      detailedDescription: item.detailedDescription || '', kannadaDetailedDescription: item.kannadaDetailedDescription || '', isVeryFamous: !!item.isVeryFamous,
      images, coverImageUrl: item.coverImageUrl || images[0] || '', googleMapsUrl: item.googleMapsUrl,
      publish: item.status === 'Published', sortOrder: item.sortOrder
    })
    setEditingId(item.id); setFormOpen(true); setError(''); setNotice('')
  }

  const addImages = async (files: FileList | null) => {
    if (!files?.length || uploading) return
    let uploadedCount = form.images.length
    for (const file of Array.from(files)) {
      if (uploadedCount >= 20) { setError('You can add up to 20 photos per place.'); break }
      setUploading(file.name); setError('')
      try {
        const url = await famousPlacesAPI.uploadImage(file)
        uploadedCount += 1
        setForm(current => ({ ...current, images: [...current.images, url], coverImageUrl: current.coverImageUrl || url }))
      } catch (cause) { setError(cause instanceof Error ? cause.message : 'Photo upload failed.') }
      finally { setUploading('') }
    }
  }

  const save = async (event: FormEvent) => {
    event.preventDefault()
    if (busy || !!uploading) return
    if (form.name.trim().length < 2 || !form.area.trim()) { setError('Enter the place name and area.'); return }
    if (!form.images.length) { setError('Upload at least one place photo.'); return }
    if (!form.coverImageUrl || !form.images.includes(form.coverImageUrl)) { setError('Choose a cover photo from the gallery.'); return }
    setBusy(true); setError(''); setNotice('')
    try {
      await famousPlacesAPI.saveAdmin(form, editingId)
      setNotice(form.publish ? 'Place published successfully.' : 'Place saved as draft.')
      reset()
      await load()
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Unable to save place.') }
    finally { setBusy(false) }
  }

  const remove = async (item: FamousPlace) => {
    if (!window.confirm(`Archive "${item.name}" and remove it from the customer directory? You can edit and republish it later.`)) return
    setError('')
    try {
      await famousPlacesAPI.removeAdmin(item.id)
      setItems(rows => rows.map(row => row.id === item.id ? { ...row, status: 'Archived' } : row))
      setNotice('Place archived and hidden from customers.')
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Unable to archive place.') }
  }

  const visible = items.filter(item => (filter === 'All' || item.status === filter) &&
    (!search || [item.name, item.area, item.category].join(' ').toLowerCase().includes(search.toLowerCase())))

  return <section className="sy-admin-places">
    <div className="sy-admin-places-heading">
      <div><span className="sy-admin-places-kicker">CONTENT MANAGEMENT</span><h2>Famous Places</h2><p>Manage destination photos, descriptions and customer visibility.</p></div>
      <button className="new-btn new-btn-primary" type="button" onClick={() => { setForm({ ...blank }); setEditingId(undefined); setError(''); setNotice(''); setFormOpen(true) }}>＋ Add place</button>
    </div>
    <div className="sy-admin-place-stats">
      <article><small>Total places</small><strong>{items.length}</strong></article>
      <article><small>Published</small><strong>{items.filter(x => x.status === 'Published').length}</strong></article>
      <article><small>Drafts</small><strong>{items.filter(x => x.status === 'Draft').length}</strong></article>
      <article><small>Archived</small><strong>{items.filter(x => x.status === 'Archived').length}</strong></article>
    </div>
    {error && <div className="dashboard-alert" role="alert">{error}</div>}
    {notice && <div className="dashboard-success" role="status">{notice}</div>}
    <div className="sy-admin-place-toolbar">
      <input aria-label="Search places" placeholder="Search by place, area or category…" value={search} onChange={e => setSearch(e.target.value)} />
      <select aria-label="Filter places" value={filter} onChange={e => setFilter(e.target.value)}><option>All</option><option>Published</option><option>Draft</option><option>Archived</option></select>
      <button className="new-btn new-btn-secondary" type="button" onClick={() => void load()} disabled={loading}>↻ Refresh</button>
    </div>
    {loading ? <div className="sy-inline-loading">Loading famous places…</div> : visible.length ? <div className="sy-admin-place-list">
      {visible.map(item => {
        let images: string[] = []
        try { images = JSON.parse(item.imagesJson || '[]') } catch {}
        return <article className="sy-admin-place-row" key={item.id}>
          <img src={item.coverImageUrl || images[0]} alt="" />
          <div className="sy-admin-place-info"><div className="sy-admin-place-title"><h3>{item.name}</h3><span className={item.status === 'Published' ? 'is-published' : item.status === 'Archived' ? 'is-archived' : 'is-draft'}>{item.status}</span></div><p>{item.area} · {item.category}</p><small>{item.isVeryFamous ? '★ Very famous · ' : ''}{images.length} photo(s) · Updated {new Date(item.updatedAt).toLocaleDateString('en-IN')}</small></div>
          <div className="sy-admin-place-actions"><button type="button" className="new-btn new-btn-secondary" onClick={() => edit(item)}>Edit</button><button type="button" className="new-btn new-btn-secondary" onClick={() => void remove(item)}>Archive</button></div>
        </article>
      })}
    </div> : <div className="dashboard-empty">No places match this filter.</div>}

    {formOpen && <div className="sy-admin-place-overlay" role="presentation" onMouseDown={e => { if (e.target === e.currentTarget) reset() }}>
      <form className="sy-admin-place-dialog" onSubmit={save} aria-label="Famous place details" role="dialog" aria-modal="true" aria-labelledby="sy-admin-place-dialog-title">
        <div className="sy-admin-place-dialog-head"><div><span>PLACE DETAILS</span><h3 id="sy-admin-place-dialog-title">{editingId ? 'Edit famous place' : 'Add famous place'}</h3></div><button type="button" aria-label="Close" onClick={reset}>×</button></div>
        {error && <div className="dashboard-alert" role="alert">{error}</div>}
        <div className="sy-admin-place-form-grid">
          <label>Place name<input required maxLength={160} value={form.name} onChange={e => update('name', e.target.value)} placeholder="e.g. Apsarakonda Falls" /></label>
          <label>Area / town<input required maxLength={160} value={form.area} onChange={e => update('area', e.target.value)} placeholder="e.g. Honnavar" /></label>
          <label>Category<select value={form.category} onChange={e => update('category', e.target.value)}>{categories.map(x => <option key={x}>{x}</option>)}</select></label>
          <label>Display order<input type="number" min="0" value={form.sortOrder} onChange={e => update('sortOrder', Number(e.target.value))} /></label>
          <label className="wide">Short description (English)<textarea maxLength={1200} rows={3} value={form.description} onChange={e => update('description', e.target.value)} placeholder="A short introduction for visitors…" /></label>
          <label className="wide">Why is this place famous? (English)<textarea maxLength={3000} rows={4} value={form.famousFor} onChange={e => update('famousFor', e.target.value)} placeholder="History, special attractions, experiences and what makes it unique…" /></label>
          <label className="wide">Detailed description (English) – 20–50 lines<textarea rows={10} value={form.detailedDescription} onChange={e => update('detailedDescription', e.target.value)} placeholder="History, how to reach, things to see, best season, nearby attractions and visitor tips…" /></label>
          <label className="wide">Detailed description (Kannada)<textarea rows={8} value={form.kannadaDetailedDescription} onChange={e => update('kannadaDetailedDescription', e.target.value)} /></label>
          <label className="wide">Short description (Kannada)<textarea maxLength={1200} rows={3} value={form.kannadaDescription} onChange={e => update('kannadaDescription', e.target.value)} /></label>
          <label className="wide">Famous for (Kannada)<textarea maxLength={3000} rows={3} value={form.kannadaFamousFor} onChange={e => update('kannadaFamousFor', e.target.value)} /></label>
          <label className="wide">Google Maps link<input type="url" maxLength={1000} value={form.googleMapsUrl} onChange={e => update('googleMapsUrl', e.target.value)} placeholder="https://maps.google.com/…" /></label>
        </div>
        <div className="sy-admin-place-upload"><div><b>Place photos</b><small>JPG, PNG or WebP · Up to 8 MB each · Maximum 20 photos</small></div><label className="new-btn new-btn-secondary">＋ Upload photos<input type="file" accept="image/jpeg,image/png,image/webp" multiple onChange={e => { void addImages(e.target.files); e.currentTarget.value = '' }} /></label></div>
        {uploading && <div className="sy-inline-loading">Uploading {uploading}…</div>}
        <div className="sy-admin-place-gallery">
          {form.images.map((url, index) => <div className={form.coverImageUrl === url ? 'cover-selected' : ''} key={url}>
            <img src={url} alt={`Place photo ${index + 1}`} />
            <button type="button" className="cover-button" onClick={() => update('coverImageUrl', url)}>{form.coverImageUrl === url ? 'Cover photo' : 'Set as cover'}</button>
            <button type="button" className="remove-photo" aria-label="Remove photo" onClick={() => setForm(current => ({ ...current, images: current.images.filter(x => x !== url), coverImageUrl: current.coverImageUrl === url ? (current.images.find(x => x !== url) || '') : current.coverImageUrl }))}>×</button>
            <div className="sy-admin-photo-order"><button type="button" disabled={index === 0} onClick={() => setForm(current => { const images=[...current.images]; [images[index-1],images[index]]=[images[index],images[index-1]]; return {...current,images} })}>←</button><button type="button" disabled={index === form.images.length - 1} onClick={() => setForm(current => { const images=[...current.images]; [images[index+1],images[index]]=[images[index],images[index+1]]; return {...current,images} })}>→</button></div>
          </div>)}
        </div>
        <label className="sy-admin-publish-toggle"><input type="checkbox" checked={form.isVeryFamous} onChange={e => update('isVeryFamous', e.target.checked)} /> Mark as Very Famous – prioritise in featured places and category listings</label>
        <label className="sy-admin-publish-toggle"><input type="checkbox" checked={form.publish} onChange={e => update('publish', e.target.checked)} /> Publish this place for customers</label>
        <div className="sy-admin-place-dialog-actions"><button type="button" className="new-btn new-btn-secondary" onClick={reset}>Cancel</button><button type="submit" className="new-btn new-btn-primary" disabled={busy || !!uploading}>{busy ? 'Saving…' : form.publish ? 'Save & publish' : 'Save draft'}</button></div>
      </form>
    </div>}
  </section>
}
