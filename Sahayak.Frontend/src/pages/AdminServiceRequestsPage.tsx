import { useCallback, useEffect, useState } from 'react'
import { marketplaceAPI, requestsAPI, type AdminMarketplaceAccount, type AdminStats, type ServiceRequest } from '../services/api'

const statuses = ['New', 'Contacted', 'Assigned', 'In Progress', 'Completed', 'Cancelled']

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
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Unable to update request status.') }
    finally { setBusyId(null) }
  }

  const assign = async (item: ServiceRequest, providerUid: string) => {
    if (!providerUid) return
    setBusyId(item.id); setError('')
    try {
      const updated = await requestsAPI.assignProvider(item.id, providerUid)
      setItems(current => current.map(x => x.id === item.id ? updated : x))
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Unable to assign this job.') }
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
      <div className="admin-data-table-wrap"><table className="admin-data-table">
        <thead><tr><th>Booking</th><th>Customer</th><th>Service & location</th><th>Schedule</th><th>Assigned provider</th><th>Status & action</th></tr></thead>
        <tbody>{visible.map(item => <tr key={item.id}>
          <td><b>{item.referenceId}</b><small>{item.category}</small></td>
          <td><b>{item.name}</b><small>{item.phone}</small></td>
          <td><b>{item.selectedServices.join(', ') || item.category}</b><small>{[item.area, item.city].filter(Boolean).join(', ')}</small></td>
          <td>{item.preferredDate || 'Flexible'}<small>{item.preferredTime || 'Any time'}</small></td>
          <td>{item.assignedProviderFirebaseUid ? providers.find(p => p.firebaseUid === item.assignedProviderFirebaseUid)?.displayName || 'Service provider' : <span className="admin-table-muted">Not assigned</span>}
            <select aria-label={`Assign provider for ${item.referenceId}`} value={item.assignedProviderFirebaseUid || ''} disabled={busyId === item.id} onChange={e => void assign(item, e.target.value)}><option value="">Assign provider…</option>{providers.filter(p => p.firebaseUid === item.assignedProviderFirebaseUid || (p.verificationStatus === 'Verified' && p.status === 'Active' && p.isAvailable)).map(p => <option key={p.firebaseUid} value={p.firebaseUid}>{p.displayName} · {p.primaryCategory}</option>)}</select>
          </td>
          <td><span className={`dashboard-status ${item.status.toLowerCase().replace(/ /g, '-')}`}>{item.status}</span>
            <select aria-label={`Update status for ${item.referenceId}`} value={item.status} disabled={busyId === item.id} onChange={e => void update(item, e.target.value)}>{Array.from(new Set([...statuses, item.status])).map(x => <option key={x}>{x}</option>)}</select>
            <button type="button" className="new-btn new-btn-secondary" disabled={busyId === item.id} onClick={async () => {
              if (!window.confirm('Delete service request ' + item.referenceId + '? This cannot be undone.')) return
              setBusyId(item.id); setError('')
              try { await requestsAPI.deleteRequest(item.id); setItems(rows => rows.filter(row => row.id !== item.id)); setStats(await requestsAPI.getStats()) }
              catch (cause) { setError(cause instanceof Error ? cause.message : 'Unable to delete service request.') }
              finally { setBusyId(null) }
            }}>Delete</button>
          </td>
        </tr>)}</tbody>
      </table></div>}
  </div>
}
