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
  const [selected, setSelected] = useState<ServiceRequest | null>(null)

  const load = useCallback(async () => {
    setLoading(true); setError('')
    try {
      const [rows, summary, providerRows] = await Promise.all([requestsAPI.getAll(), requestsAPI.getStats(), marketplaceAPI.getAdminProviders()])
      setItems(rows); setStats(summary); setProviders(providerRows)
      setSelected(current => current ? rows.find(row => row.id === current.id) || null : null)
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
      setSelected(current => current?.id === item.id ? updated : current)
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
      setSelected(current => current?.id === item.id ? updated : current)
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Unable to assign this job.') }
    finally { setBusyId(null) }
  }

  const whatsappNumber = selected?.phone.replace(/\D/g, '') || ''
  const whatsappHref = selected ? `https://wa.me/${whatsappNumber.length === 10 ? '91' + whatsappNumber : whatsappNumber}` : ''
  const fullAddress = selected ? [selected.floor, selected.building, selected.street, selected.area, selected.city, selected.pinCode].filter(Boolean).join(', ') : ''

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
          <td><b>{item.referenceId}</b><small>{item.category}</small><button type="button" className="new-btn new-btn-secondary" onClick={() => setSelected(item)}>View details</button></td>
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
              try { await requestsAPI.deleteRequest(item.id); setItems(rows => rows.filter(row => row.id !== item.id)); setSelected(current => current?.id === item.id ? null : current); setStats(await requestsAPI.getStats()) }
              catch (cause) { setError(cause instanceof Error ? cause.message : 'Unable to delete service request.') }
              finally { setBusyId(null) }
            }}>Delete</button>
          </td>
        </tr>)}</tbody>
      </table></div>}

    {selected && <div role="presentation" onMouseDown={event => { if (event.target === event.currentTarget) setSelected(null) }} style={{ position: 'fixed', inset: 0, zIndex: 1200, background: 'rgba(15, 23, 42, .58)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '16px' }}>
      <section role="dialog" aria-modal="true" aria-labelledby="service-enquiry-title" style={{ width: 'min(720px, 100%)', maxHeight: '90vh', overflowY: 'auto', background: 'var(--surface, #fff)', color: 'var(--ink, #172b2a)', borderRadius: '18px', padding: '22px', boxShadow: '0 24px 80px rgba(0,0,0,.25)' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', gap: '12px', alignItems: 'flex-start', marginBottom: '18px' }}>
          <div><span className="new-eyebrow"><i /> SERVICE ENQUIRY</span><h3 id="service-enquiry-title" style={{ margin: '8px 0 4px' }}>{selected.referenceId}</h3><span className={`dashboard-status ${selected.status.toLowerCase().replace(/ /g, '-')}`}>{selected.status}</span></div>
          <button type="button" className="new-btn new-btn-secondary" onClick={() => setSelected(null)} aria-label="Close enquiry details">✕ Close</button>
        </div>
        <div className="dashboard-card-grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))', gap: '12px' }}>
          <article className="dashboard-card"><small>Customer name</small><strong>{selected.name || 'Not provided'}</strong></article>
          <article className="dashboard-card"><small>Mobile / WhatsApp</small><strong>{selected.phone || 'Not provided'}</strong></article>
          <article className="dashboard-card"><small>Service category</small><strong>{selected.category || 'Not specified'}</strong></article>
          <article className="dashboard-card"><small>Submitted</small><strong>{selected.submittedAt ? new Date(selected.submittedAt).toLocaleString() : '—'}</strong></article>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '16px', marginTop: '18px' }}>
          <div><b>Requested work</b><p style={{ margin: '6px 0', lineHeight: 1.6 }}>{selected.selectedServices.length ? selected.selectedServices.join(', ') : 'No specific task selected'}</p></div>
          <div><b>Preferred appointment</b><p style={{ margin: '6px 0', lineHeight: 1.6 }}>{selected.preferredDate || 'Flexible date'} · {selected.preferredTime || 'Any time'}</p></div>
          <div><b>Full service address</b><p style={{ margin: '6px 0', lineHeight: 1.6 }}>{fullAddress || 'Address not provided'}{selected.landmark ? ` · Landmark: ${selected.landmark}` : ''}</p></div>
          <div><b>Additional notes / issue</b><p style={{ margin: '6px 0', lineHeight: 1.6, whiteSpace: 'pre-wrap' }}>{selected.notes?.trim() || 'Customer did not add a note.'}</p></div>
          <div><b>Location coordinates</b><p style={{ margin: '6px 0', lineHeight: 1.6 }}>{selected.latitude != null && selected.longitude != null ? `${selected.latitude}, ${selected.longitude}` : 'No map pin shared'}</p></div>
          <div><b>Assigned technician</b><p style={{ margin: '6px 0', lineHeight: 1.6 }}>{selected.assignedProviderFirebaseUid ? providers.find(p => p.firebaseUid === selected.assignedProviderFirebaseUid)?.displayName || 'Assigned provider' : 'Not assigned yet'}</p></div>
        </div>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px', marginTop: '20px', paddingTop: '16px', borderTop: '1px solid var(--line-soft, #e5e7eb)' }}>
          {selected.phone && <><a className="new-btn new-btn-secondary" href={`tel:${selected.phone}`}>Call customer</a><a className="new-btn new-btn-primary" href={whatsappHref} target="_blank" rel="noreferrer">WhatsApp customer ↗</a></>}
          {selected.latitude != null && selected.longitude != null && <a className="new-btn new-btn-secondary" href={`https://www.google.com/maps?q=${selected.latitude},${selected.longitude}`} target="_blank" rel="noreferrer">Open map ↗</a>}
          <select aria-label="Assign technician from enquiry details" value={selected.assignedProviderFirebaseUid || ''} disabled={busyId === selected.id} onChange={e => void assign(selected, e.target.value)}><option value="">Assign technician…</option>{providers.filter(p => p.firebaseUid === selected.assignedProviderFirebaseUid || (p.verificationStatus === 'Verified' && p.status === 'Active' && p.isAvailable)).map(p => <option key={p.firebaseUid} value={p.firebaseUid}>{p.displayName} · {p.primaryCategory}</option>)}</select>
          <select aria-label="Update enquiry status from details" value={selected.status} disabled={busyId === selected.id} onChange={e => void update(selected, e.target.value)}>{Array.from(new Set([...statuses, selected.status])).map(x => <option key={x}>{x}</option>)}</select>
        </div>
      </section>
    </div>}
  </div>
}
