import { useCallback, useEffect, useMemo, useState } from 'react'
import { dashboardAPI, type AdminPropertyListing } from '../services/api'

type PropertyFilter = 'All' | 'Pending' | 'Published' | 'Rejected' | 'NeedsChanges'

export default function AdminPropertyManagementPage() {
  const [items, setItems] = useState<AdminPropertyListing[]>([])
  const [filter, setFilter] = useState<PropertyFilter>('Pending')
  const [search, setSearch] = useState('')
  const [loading, setLoading] = useState(true)
  const [busyId, setBusyId] = useState<number | null>(null)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  const load = useCallback(async () => {
    setLoading(true)
    setError('')
    try { setItems(await dashboardAPI.getAdminProperties()) }
    catch (cause) { setError(cause instanceof Error ? cause.message : 'Unable to load property listings.') }
    finally { setLoading(false) }
  }, [])

  useEffect(() => { void load() }, [load])

  const counts = useMemo(() => ({
    all: items.length,
    pending: items.filter(x => x.status === 'Pending').length,
    published: items.filter(x => x.status === 'Published').length,
    rejected: items.filter(x => x.status === 'Rejected').length
  }), [items])

  const visible = useMemo(() => {
    const q = search.trim().toLowerCase()
    return items.filter(x => (filter === 'All' || x.status === filter) &&
      (!q || [x.title, x.referenceId, x.ownerName, x.ownerPhone, x.city, x.locality].join(' ').toLowerCase().includes(q)))
  }, [items, filter, search])

  const moderate = async (item: AdminPropertyListing, status: 'Published' | 'Rejected' | 'NeedsChanges') => {
    setBusyId(item.id); setError(''); setNotice('')
    try {
      await dashboardAPI.moderateProperty(item.id, status)
      setItems(current => current.map(x => x.id === item.id ? { ...x, status } : x))
      setNotice(`${item.referenceId} updated to ${status}.`)
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Unable to update this listing.') }
    finally { setBusyId(null) }
  }

  return <div className="dashboard-panel admin-accounts-panel">
    <div className="dashboard-panel-heading"><div><h3>Property approvals</h3><p>Review submitted listings before they appear publicly.</p></div><button className="new-btn new-btn-secondary" onClick={() => void load()} disabled={loading}>{loading ? 'Refreshing…' : '↻ Refresh'}</button></div>
    <div className="dashboard-card-grid admin-count-grid">
      <article className="dashboard-card"><small>All listings</small><strong>{counts.all}</strong></article>
      <article className="dashboard-card"><small>Pending review</small><strong>{counts.pending}</strong></article>
      <article className="dashboard-card"><small>Published</small><strong>{counts.published}</strong></article>
      <article className="dashboard-card"><small>Rejected</small><strong>{counts.rejected}</strong></article>
    </div>
    <div className="admin-management-filters">
      <input aria-label="Search property listings" value={search} onChange={e => setSearch(e.target.value)} placeholder="Search title, reference, owner or location…" />
      <select aria-label="Filter property status" value={filter} onChange={e => setFilter(e.target.value as PropertyFilter)}>
        {(['Pending', 'All', 'Published', 'Rejected', 'NeedsChanges'] as PropertyFilter[]).map(x => <option key={x} value={x}>{x === 'NeedsChanges' ? 'Needs changes' : x}</option>)}
      </select>
    </div>
    {error && <div className="dashboard-alert" role="alert">{error}</div>}
    {notice && <div className="dashboard-success" role="status">{notice}</div>}
    {loading ? <p className="dashboard-empty">Loading property listings…</p> : visible.length === 0 ? <div className="dashboard-empty"><b>No matching property listings</b><p>Try another status or search.</p></div> :
      <div className="dashboard-list">{visible.map(item => <article className="dashboard-list-item admin-account-row" key={item.id}>
        <div className="admin-account-main"><span className="admin-account-avatar">⌂</span><div className="admin-account-info">
          <b>{item.title}</b><small>{item.propertyType} · {item.listingType} · {item.locality}, {item.city}</small>
          <small>{item.referenceId} · Owner: {item.ownerName} {item.ownerPhone ? `· ${item.ownerPhone}` : ''}</small>
          <small>₹{Number(item.price).toLocaleString('en-IN')}{item.landArea ? ` · ${item.landArea} ${item.landAreaUnit || ''}` : ''}</small>
        </div></div>
        <div className="admin-account-controls"><span className={`dashboard-status ${item.status.toLowerCase()}`}>{item.status === 'NeedsChanges' ? 'Needs changes' : item.status}</span>
          <div className="admin-account-actions">
            {item.status !== 'Published' && <button className="new-btn new-btn-primary" disabled={busyId !== null} onClick={() => void moderate(item, 'Published')}>{busyId === item.id ? 'Saving…' : 'Publish'}</button>}
            {item.status !== 'Rejected' && <button className="new-btn new-btn-secondary" disabled={busyId !== null} onClick={() => void moderate(item, 'Rejected')}>Reject</button>}
            {item.status === 'Pending' && <button className="new-btn new-btn-secondary" disabled={busyId !== null} onClick={() => void moderate(item, 'NeedsChanges')}>Needs changes</button>}
          </div>
        </div>
      </article>)}</div>}
  </div>
}
