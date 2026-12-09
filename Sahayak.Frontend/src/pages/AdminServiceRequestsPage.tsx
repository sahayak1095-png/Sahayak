import { useCallback, useEffect, useState } from 'react'
import { marketplaceAPI, requestsAPI, type AdminMarketplaceAccount, type AdminStats, type ServiceRequest } from '../services/api'
import { showToast } from '../services/uiFeedback'

const statuses = ['Payment Pending', 'New', 'Contacted', 'Assigned', 'Accepted', 'In Progress', 'Completed', 'Rejected', 'Cancelled']

export default function AdminServiceRequestsPage() {
  const [items, setItems] = useState<ServiceRequest[]>([])
  const [stats, setStats] = useState<AdminStats | null>(null)
  const [providers, setProviders] = useState<AdminMarketplaceAccount[]>([])
  const [filter, setFilter] = useState('All')
  const [search, setSearch] = useState('')
  const [loading, setLoading] = useState(true)
  const [busyId, setBusyId] = useState<number | null>(null)
  const [error, setError] = useState('')

  const load = useCallback(async () => {
    setLoading(true); setError('')
    try {
      const [rows, summary, providerRows] = await Promise.all([requestsAPI.getAll(), requestsAPI.getStats(), marketplaceAPI.getAdminProviders()])
      setItems(rows); setStats(summary); setProviders(providerRows)
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Unable to load service requests.') }
    finally { setLoading(false) }
  }, [])

  useEffect(() => { void load() }, [load])

  const visible = items.filter(x => (filter === 'All' || x.status === filter) &&
    (!search.trim() || [x.referenceId, x.name, x.phone, x.category, x.area, x.city].join(' ').toLowerCase().includes(search.trim().toLowerCase())))

  const update = async (item: ServiceRequest, status: string) => {
    setBusyId(item.id); setError('')
    try {
      const updated = await requestsAPI.updateStatus(item.id, status)
      setItems(current => current.map(x => x.id === item.id ? updated : x))
      setStats(await requestsAPI.getStats())
      showToast(`Booking ${item.referenceId} updated to ${status}.`, 'success')
    } catch (cause) {
      const message = cause instanceof Error ? cause.message : 'Unable to update request status.'
      setError(message); showToast(message, 'error')
    }
    finally { setBusyId(null) }
  }

  const assign = async (item: ServiceRequest, providerUid: string) => {
    if (!providerUid) return
    setBusyId(item.id); setError('')
    try {
      const updated = await requestsAPI.assignProvider(item.id, providerUid)
      setItems(current => current.map(x => x.id === item.id ? updated : x))
      showToast(`Provider assigned to booking ${item.referenceId}.`, 'success')
    } catch (cause) {
      const message = cause instanceof Error ? cause.message : 'Unable to assign this job.'
      setError(message); showToast(message, 'error')
    }
    finally { setBusyId(null) }
  }

  return <div className="dashboard-panel admin-accounts-panel">
    <div className="dashboard-panel-heading"><div><h3>Service requests</h3><p>Review customer bookings and update their progress.</p></div><button className="new-btn new-btn-secondary" onClick={() => void load()} disabled={loading}>{loading ? 'Refreshing…' : '↻ Refresh'}</button></div>
    <div className="dashboard-card-grid admin-count-grid">
      <article className="dashboard-card"><small>Total bookings</small><strong>{stats?.totalRequests ?? 0}</strong></article>
      <article className="dashboard-card"><small>New</small><strong>{stats?.newRequests ?? 0}</strong></article>
      <article className="dashboard-card"><small>Contacted</small><strong>{stats?.contactedRequests ?? 0}</strong></article>
      <article className="dashboard-card"><small>Completed</small><strong>{stats?.completedRequests ?? 0}</strong></article>
    </div>
    <div className="admin-management-filters">
      <input aria-label="Search service requests" value={search} onChange={e => setSearch(e.target.value)} placeholder="Search reference, customer, phone or area…" />
      <select aria-label="Filter request status" value={filter} onChange={e => setFilter(e.target.value)}><option>All</option>{statuses.map(x => <option key={x}>{x}</option>)}</select>
    </div>
    {error && <div className="dashboard-alert" role="alert">{error}</div>}
    {loading ? <p className="dashboard-empty">Loading service requests…</p> : visible.length === 0 ? <div className="dashboard-empty"><b>No matching service requests</b><p>New customer bookings will appear here.</p></div> :
      <div className="dashboard-list">{visible.map(item => <article className="dashboard-list-item admin-account-row" key={item.id}>
        <div className="admin-account-info"><b>{item.category} · {item.referenceId}</b><small>{item.name} · {item.phone}</small><small>{item.selectedServices.join(', ')} · {item.area}, {item.city}</small><small>{item.preferredDate || 'No preferred date'} · {item.preferredTime || 'Any time'}</small><small>{item.assignedProviderFirebaseUid ? 'Assigned to ' + (providers.find(p => p.firebaseUid === item.assignedProviderFirebaseUid)?.displayName || 'service provider') : 'Not assigned to a provider yet'}</small></div>
        <div className="admin-account-controls"><span className={`dashboard-status ${item.status.toLowerCase().replace(/ /g, '-')}`}>{item.status}</span><select aria-label={`Assign provider for ${item.referenceId}`} value={item.assignedProviderFirebaseUid || ''} disabled={busyId === item.id} onChange={e => void assign(item, e.target.value)}><option value="">Assign provider…</option>{providers.filter(p => p.firebaseUid === item.assignedProviderFirebaseUid || (p.verificationStatus === 'Verified' && p.status === 'Active' && p.isAvailable)).map(p => <option key={p.firebaseUid} value={p.firebaseUid}>{p.displayName} · {p.primaryCategory}</option>)}</select><select aria-label={`Update status for ${item.referenceId}`} value={item.status} disabled={busyId === item.id} onChange={e => void update(item, e.target.value)}>{Array.from(new Set([...statuses, item.status])).map(x => <option key={x}>{x}</option>)}</select></div>
      </article>)}</div>}
  </div>
}
