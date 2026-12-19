import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { liveUpdatesAPI, type LiveUpdate, type ManageLiveUpdateInput } from '../services/api'
import { isValidHttpUrl } from '../services/formValidation'

function AdminUpdateImage({ src }: { src: string }) {
  const [failed, setFailed] = useState(false)
  useEffect(() => setFailed(false), [src])
  if (failed) return <div role="img" aria-label="Image unavailable" style={{ width: 88, height: 76, flexShrink: 0, display: 'grid', placeItems: 'center', borderRadius: 10, background: 'var(--surface-soft, #eef3ef)', color: 'var(--ink-faint)', fontSize: 10, textAlign: 'center' }}>Image unavailable</div>
  return <img src={src} alt="" loading="lazy" onError={() => setFailed(true)} style={{ width: 88, height: 76, flexShrink: 0, objectFit: 'cover', borderRadius: 10 }} />
}

const emptyForm: ManageLiveUpdateInput = { title: '', description: '', category: 'Announcement', imageUrl: '', linkUrl: '', isPublished: false }

export default function AdminLiveUpdatesPage() {
  const [rows, setRows] = useState<LiveUpdate[]>([])
  const [form, setForm] = useState<ManageLiveUpdateInput>(emptyForm)
  const [editingId, setEditingId] = useState<number | undefined>()
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  const load = useCallback(async () => {
    setLoading(true); setError('')
    try { setRows(await liveUpdatesAPI.getAdmin()) }
    catch (cause) { setError(cause instanceof Error ? cause.message : 'Unable to load updates.') }
    finally { setLoading(false) }
  }, [])
  useEffect(() => { void load() }, [load])

  const reset = () => { setForm(emptyForm); setEditingId(undefined) }
  const edit = (row: LiveUpdate) => {
    setEditingId(row.id)
    setForm({ title: row.title, description: row.description, category: row.category, imageUrl: row.imageUrl || '', linkUrl: row.linkUrl || '', isPublished: row.isPublished })
    setNotice(''); setError('')
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }
  const submit = async (event: FormEvent) => {
    event.preventDefault()
    const title = form.title.trim()
    const description = form.description.trim()
    if (title.length < 3) { setError('Title must contain at least 3 characters.'); return }
    if (description.length < 5) { setError('Description must contain at least 5 characters.'); return }
    if (!['Announcement', 'Property', 'Services', 'Offer', 'Platform news'].includes(form.category)) { setError('Choose a valid update category.'); return }
    if (!isValidHttpUrl(form.imageUrl ?? '') || !isValidHttpUrl(form.linkUrl ?? '')) { setError('Image and button links must be valid HTTP or HTTPS URLs.'); return }
    setSaving(true); setError(''); setNotice('')
    try {
      await liveUpdatesAPI.save(form, editingId)
      setNotice(editingId ? 'Live update saved.' : 'Live update created.')
      reset(); await load()
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Unable to save update.') }
    finally { setSaving(false) }
  }
  const togglePublish = async (row: LiveUpdate) => {
    setError(''); setNotice('')
    try {
      await liveUpdatesAPI.save({ title: row.title, description: row.description, category: row.category, imageUrl: row.imageUrl || '', linkUrl: row.linkUrl || '', isPublished: !row.isPublished }, row.id)
      setNotice(row.isPublished ? 'Update moved to draft.' : 'Update published on the homepage.')
      await load()
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Unable to change publish status.') }
  }
  const remove = async (row: LiveUpdate) => {
    if (!window.confirm(`Delete “${row.title}”? This cannot be undone.`)) return
    try { await liveUpdatesAPI.remove(row.id); setNotice('Update deleted.'); await load() }
    catch (cause) { setError(cause instanceof Error ? cause.message : 'Unable to delete update.') }
  }

  return <div className="dashboard-panel admin-accounts-panel" style={{ padding: 'clamp(16px, 3vw, 26px)' }}>
    <div className="dashboard-panel-heading"><div><h3>Homepage live updates</h3><p>Create announcements, offers and platform news. Only published updates appear publicly.</p></div><button className="new-btn new-btn-secondary" onClick={() => void load()} disabled={loading}>{loading ? 'Refreshing…' : '↻ Refresh'}</button></div>
    {error && <div className="dashboard-alert" role="alert">{error}</div>}
    {notice && <div className="dashboard-success" role="status">{notice}</div>}
    <form onSubmit={submit} style={{ display: 'grid', gap: 14, margin: '18px 0 26px', padding: 18, borderRadius: 16, background: 'var(--surface-soft, rgba(20,80,70,.045))', border: '1px solid var(--line-soft)' }}>
      <h3 style={{ margin: 0 }}>{editingId ? 'Edit live update' : 'Create a live update'}</h3>
      <label style={{ display: 'grid', gap: 6 }}>Title<input required minLength={3} maxLength={140} value={form.title} onChange={e => setForm(v => ({ ...v, title: e.target.value }))} placeholder="e.g. New properties added this week" /></label>
      <label style={{ display: 'grid', gap: 6 }}>Description<textarea required minLength={5} maxLength={1200} rows={3} value={form.description} onChange={e => setForm(v => ({ ...v, description: e.target.value }))} placeholder="Write a short update for visitors…" /></label>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(210px,1fr))', gap: 12 }}>
        <label style={{ display: 'grid', gap: 6 }}>Category<select value={form.category} onChange={e => setForm(v => ({ ...v, category: e.target.value }))}>{['Announcement', 'Property', 'Services', 'Offer', 'Platform news'].map(x => <option key={x}>{x}</option>)}</select></label>
        <label style={{ display: 'grid', gap: 6 }}>Image URL (optional)<input type="url" value={form.imageUrl} onChange={e => setForm(v => ({ ...v, imageUrl: e.target.value }))} placeholder="https://…" /></label>
        <label style={{ display: 'grid', gap: 6 }}>Button link (optional)<input type="url" value={form.linkUrl} onChange={e => setForm(v => ({ ...v, linkUrl: e.target.value }))} placeholder="https://…" /></label>
      </div>
      <label style={{ display: 'flex', alignItems: 'center', gap: 9 }}><input type="checkbox" checked={form.isPublished} onChange={e => setForm(v => ({ ...v, isPublished: e.target.checked }))} /> Publish immediately on homepage</label>
      <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}><button className="new-btn new-btn-primary" type="submit" disabled={saving}>{saving ? 'Saving…' : editingId ? 'Save changes' : 'Create update'}</button>{editingId && <button className="new-btn new-btn-secondary" type="button" onClick={reset}>Cancel edit</button>}</div>
    </form>
    <div className="dashboard-panel-heading"><div><h3>All updates</h3><p>{rows.length} update(s) · {rows.filter(x => x.isPublished).length} published</p></div></div>
    {loading ? <p className="dashboard-empty">Loading updates…</p> : rows.length ? <div className="dashboard-list">{rows.map(row => <article className="dashboard-list-item admin-account-row" key={row.id}>
      {row.imageUrl && <AdminUpdateImage src={row.imageUrl} />}
      <div className="admin-account-info" style={{ flex: 1, minWidth: 0 }}><b>{row.title}</b><small>{row.category} · {new Date(row.createdAt).toLocaleDateString('en-IN')}</small><small>{row.description}</small><span className={`dashboard-status ${row.isPublished ? 'active' : 'pending'}`}>{row.isPublished ? 'Published' : 'Draft'}</span></div>
      <div className="admin-account-actions"><button className="new-btn new-btn-secondary" onClick={() => edit(row)}>Edit</button><button className="new-btn new-btn-primary" onClick={() => void togglePublish(row)}>{row.isPublished ? 'Unpublish' : 'Publish'}</button><button className="new-btn new-btn-secondary" onClick={() => void remove(row)}>Delete</button></div>
    </article>)}</div> : <div className="dashboard-empty"><b>No live updates yet</b><p>Create the first update above. Visitors will see it after you publish it.</p></div>}
  </div>
}
