import { useCallback, useEffect, useMemo, useState } from 'react'
import { dashboardAPI, marketplaceAPI, requestsAPI, type AdminMarketplaceAccount, type AdminPropertyListing, type AdminStats } from '../services/api'
import AdminPropertyManagementPage from './AdminPropertyManagementPage'
import AdminServiceRequestsPage from './AdminServiceRequestsPage'

type Section = 'overview' | 'sellers' | 'providers' | 'properties' | 'requests'
type Filter = 'All' | 'Pending' | 'Verified' | 'Rejected' | 'Suspended'

const categories = ['All categories', 'Electrical', 'Plumbing', 'AC & Appliance Repair', 'Home Cleaning', 'Carpentry', 'Painting & Home Maintenance', 'Vehicle Care', 'Gardening', 'Education & Personal Assistance', 'Moving & Shifting']

export default function AdminManagementPage() {
  const [section, setSection] = useState<Section>('overview')
  const [sellers, setSellers] = useState<AdminMarketplaceAccount[]>([])
  const [providers, setProviders] = useState<AdminMarketplaceAccount[]>([])
  const [propertyListings, setPropertyListings] = useState<AdminPropertyListing[]>([])
  const [requestStats, setRequestStats] = useState<AdminStats | null>(null)
  const [filter, setFilter] = useState<Filter>('All')
  const [category, setCategory] = useState('All categories')
  const [search, setSearch] = useState('')
  const [loading, setLoading] = useState(true)
  const [busyUid, setBusyUid] = useState('')
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  const load = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const [sellerRows, providerRows, propertyRows, serviceStats] = await Promise.all([
        marketplaceAPI.getAdminSellers(),
        marketplaceAPI.getAdminProviders(),
        dashboardAPI.getAdminProperties(),
        requestsAPI.getStats()
      ])
      setSellers(sellerRows)
      setProviders(providerRows)
      setPropertyListings(propertyRows)
      setRequestStats(serviceStats)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Unable to load admin dashboard data.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { void load() }, [load])

  const visibleRows = useMemo(() => {
    const rows = section === 'sellers' ? sellers : providers
    const q = search.trim().toLowerCase()
    return rows.filter(row => {
      const matchesStatus = filter === 'All' || row.verificationStatus === filter || row.status === filter
      const matchesCategory = section === 'sellers' || category === 'All categories' || row.primaryCategory === category
      const matchesSearch = !q || [row.displayName, row.phone, row.primaryCategory, row.firebaseUid].join(' ').toLowerCase().includes(q)
      return matchesStatus && matchesCategory && matchesSearch
    })
  }, [section, sellers, providers, filter, category, search])

  const counts = (rows: AdminMarketplaceAccount[]) => ({
    all: rows.length,
    verified: rows.filter(row => row.verificationStatus === 'Verified').length,
    pending: rows.filter(row => row.verificationStatus === 'Pending').length,
    suspended: rows.filter(row => row.status === 'Suspended').length
  })
  const sellerCounts = counts(sellers)
  const providerCounts = counts(providers)

  const moderate = async (row: AdminMarketplaceAccount, action: 'verify' | 'reject' | 'suspend' | 'activate') => {
    setBusyUid(row.firebaseUid)
    setError('')
    setNotice('')
    const next = {
      verificationStatus: action === 'verify' ? 'Verified' : action === 'reject' ? 'Rejected' : row.verificationStatus,
      status: action === 'suspend' ? 'Suspended' : action === 'activate' ? 'Active' : row.status
    }
    try {
      if (section === 'sellers') await marketplaceAPI.moderateSeller(row.firebaseUid, next)
      else await marketplaceAPI.moderateProvider(row.firebaseUid, next)
      setNotice(`${row.displayName} account updated.`)
      await load()
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Unable to update this account.')
    } finally {
      setBusyUid('')
    }
  }

  const renderRow = (row: AdminMarketplaceAccount) => {
    const suspended = row.status === 'Suspended'
    const rejected = row.verificationStatus === 'Rejected'
    let serviceAreas = ''
    if (row.serviceAreasJson) {
      try { serviceAreas = (JSON.parse(row.serviceAreasJson) as string[]).join(', ') } catch { serviceAreas = '' }
    }
    return <article className="dashboard-list-item admin-account-row" key={row.firebaseUid}>
      <div className="admin-account-main">
        <span className="admin-account-avatar">{(row.displayName || '?').slice(0, 1).toUpperCase()}</span>
        <div className="admin-account-info">
          <b>{row.displayName || 'Unnamed account'}</b>
          <small>{row.phone} · {row.firebaseUid.slice(0, 9)}…</small>
          <small>{section === 'sellers' ? `${row.listingCount ?? 0} property listing(s)` : [row.primaryCategory, serviceAreas].filter(Boolean).join(' · ')}</small>
        </div>
      </div>
      <div className="admin-account-controls">
        <span className={`dashboard-status ${row.verificationStatus.toLowerCase()}`}>{row.verificationStatus}</span>
        <span className={`dashboard-status ${row.status.toLowerCase()}`}>{row.status}</span>
        <div className="admin-account-actions">
          {row.verificationStatus === 'Pending' && <button className="new-btn new-btn-primary" disabled={!!busyUid} onClick={() => void moderate(row, 'verify')}>{busyUid === row.firebaseUid ? 'Saving…' : 'Verify'}</button>}
          {!rejected && !suspended && <button className="new-btn new-btn-secondary" disabled={!!busyUid} onClick={() => void moderate(row, 'suspend')}>Suspend</button>}
          {suspended && <button className="new-btn new-btn-primary" disabled={!!busyUid} onClick={() => void moderate(row, 'activate')}>Reactivate</button>}
          {row.verificationStatus === 'Pending' && <button className="new-btn new-btn-secondary" disabled={!!busyUid} onClick={() => void moderate(row, 'reject')}>Reject</button>}
        </div>
      </div>
    </article>
  }

  return <section className="new-inner-page">
    <div className="dashboard-shell admin-management-shell">
      <div className="dashboard-heading">
        <div><span className="new-eyebrow"><i />SAHAYAK ADMINISTRATION</span><h1>Marketplace management</h1><p>Manage seller and service-provider accounts using live marketplace records.</p></div>
        <button className="new-btn new-btn-secondary" onClick={() => void load()} disabled={loading}>{loading ? 'Refreshing…' : '↻ Refresh'}</button>
      </div>
      <div className="admin-management-tabs" role="tablist" aria-label="Marketplace administration">
        <button role="tab" aria-selected={section === 'overview'} className={section === 'overview' ? 'active' : ''} onClick={() => setSection('overview')}>Overview</button>
        <button role="tab" aria-selected={section === 'sellers'} className={section === 'sellers' ? 'active' : ''} onClick={() => { setSection('sellers'); setFilter('All'); setSearch('') }}>Property sellers <span>{sellerCounts.all}</span></button>
        <button role="tab" aria-selected={section === 'providers'} className={section === 'providers' ? 'active' : ''} onClick={() => { setSection('providers'); setFilter('All'); setSearch('') }}>Service providers <span>{providerCounts.all}</span></button>
        <button role="tab" aria-selected={section === 'properties'} className={section === 'properties' ? 'active' : ''} onClick={() => { setSection('properties'); setFilter('All'); setSearch('') }}>Property approvals</button>
        <button role="tab" aria-selected={section === 'requests'} className={section === 'requests' ? 'active' : ''} onClick={() => { setSection('requests'); setFilter('All'); setSearch('') }}>Service requests</button>
      </div>
      {error && <div className="dashboard-alert" role="alert">{error}</div>}
      
{section === 'overview' ? <>
        {loading && <p className="dashboard-empty">Loading admin overview…</p>}
        <div className="admin-overview-intro">
          <div><h2>Operations overview</h2><p>A live snapshot of Saha-yak marketplace activity and items waiting for review.</p></div>
          <span className="admin-overview-updated">Refresh to get latest counts</span>
        </div>
        <div className="dashboard-card-grid admin-overview-grid">
          <article className="dashboard-card"><small>Property sellers</small><strong>{sellerCounts.all}</strong><p>{sellerCounts.pending} pending review</p><button className="new-btn new-btn-secondary" onClick={() => setSection('sellers')}>Manage sellers</button></article>
          <article className="dashboard-card"><small>Service providers</small><strong>{providerCounts.all}</strong><p>{providerCounts.pending} pending verification</p><button className="new-btn new-btn-secondary" onClick={() => setSection('providers')}>Manage providers</button></article>
          <article className="dashboard-card"><small>Property listings</small><strong>{propertyListings.length}</strong><p>{propertyListings.filter(x => x.status === 'Pending').length} awaiting approval</p><button className="new-btn new-btn-secondary" onClick={() => setSection('properties')}>Review properties</button></article>
          <article className="dashboard-card"><small>Service bookings</small><strong>{requestStats?.totalRequests ?? 0}</strong><p>{requestStats?.newRequests ?? 0} new requests</p><button className="new-btn new-btn-secondary" onClick={() => setSection('requests')}>Manage bookings</button></article>
        </div>
        <div className="dashboard-panel admin-overview-actions">
          <div className="dashboard-panel-heading"><div><h3>Needs your attention</h3><p>Items that may need an administrator decision.</p></div></div>
          <div className="admin-overview-action-list">
            <button onClick={() => { setSection('sellers'); setFilter('Pending') }}><span><b>Seller accounts pending review</b><small>Verify or reject property seller accounts</small></span><strong>{sellerCounts.pending}</strong></button>
            <button onClick={() => { setSection('providers'); setFilter('Pending') }}><span><b>Provider profiles pending review</b><small>Review service provider verification</small></span><strong>{providerCounts.pending}</strong></button>
            <button onClick={() => setSection('properties')}><span><b>Property listings pending approval</b><small>Publish, reject or request changes</small></span><strong>{propertyListings.filter(x => x.status === 'Pending').length}</strong></button>
            <button onClick={() => { setSection('requests'); setFilter('New') }}><span><b>New service bookings</b><small>Contact customers and assign providers</small></span><strong>{requestStats?.newRequests ?? 0}</strong></button>
          </div>
        </div>
      </> : section === 'properties' ? <AdminPropertyManagementPage /> : section === 'requests' ? <AdminServiceRequestsPage /> : <>
      <div className="dashboard-card-grid admin-count-grid">
        {(section === 'sellers' ? sellerCounts : providerCounts) && <>
          <article className="dashboard-card"><small>All accounts</small><strong>{section === 'sellers' ? sellerCounts.all : providerCounts.all}</strong></article>
          <article className="dashboard-card"><small>Verified</small><strong>{section === 'sellers' ? sellerCounts.verified : providerCounts.verified}</strong></article>
          <article className="dashboard-card"><small>Pending review</small><strong>{section === 'sellers' ? sellerCounts.pending : providerCounts.pending}</strong></article>
          <article className="dashboard-card"><small>Suspended</small><strong>{section === 'sellers' ? sellerCounts.suspended : providerCounts.suspended}</strong></article>
        </>}
      </div>
      {notice && <div className="dashboard-success" role="status">{notice}</div>}
      <div className="admin-management-filters">
        <input aria-label="Search accounts" value={search} onChange={event => setSearch(event.target.value)} placeholder="Search by name, phone or service…" />
        <select aria-label="Filter account status" value={filter} onChange={event => setFilter(event.target.value as Filter)}>
          {(['All', 'Pending', 'Verified', 'Rejected', 'Suspended'] as Filter[]).map(value => <option key={value}>{value}</option>)}
        </select>
        {section === 'providers' && <select aria-label="Filter service category" value={category} onChange={event => setCategory(event.target.value)}>{categories.map(value => <option key={value}>{value}</option>)}</select>}
      </div>
      <div className="dashboard-panel admin-accounts-panel">
        <div className="dashboard-panel-heading"><div><h3>{section === 'sellers' ? 'Seller accounts' : 'Service provider accounts'}</h3><p>{visibleRows.length} account(s) matching your filters</p></div></div>
        {loading ? <p className="dashboard-empty">Loading marketplace accounts…</p> : visibleRows.length ? <div className="dashboard-list">{visibleRows.map(renderRow)}</div> : <div className="dashboard-empty"><span>🔎</span><b>No matching accounts</b><p>Try changing the search text or status filter.</p></div>}
      </div>
      <p className="dashboard-note">Account actions are saved to the Saha-yak backend. Only authenticated users with the trusted Firebase admin claim can access these endpoints.</p>
      </>}
    </div>
  </section>
}
