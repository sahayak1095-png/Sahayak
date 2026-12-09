import { useCallback, useEffect, useMemo, useState } from 'react'
import { adminConsoleAPI, dashboardAPI, marketplaceAPI, requestsAPI, paymentsAPI, landBuyerRequirementsAPI, type LandBuyerRequirement, type AdminPaymentRecord, type AdminActivityItem, type AdminConsoleUser, type AdminMarketplaceAccount, type AdminPropertyListing, type AdminReportData, type AdminStats } from '../services/api'
import AdminPropertyManagementPage from './AdminPropertyManagementPage'
import AdminServiceRequestsPage from './AdminServiceRequestsPage'
import AdminServiceCataloguePage from './AdminServiceCataloguePage'
import LoadingSkeleton from '../components/LoadingSkeleton'
import { showToast } from '../services/uiFeedback'

type Section = 'overview' | 'users' | 'reports' | 'activity' | 'catalogue' | 'sellers' | 'providers' | 'properties' | 'requests' | 'payments' | 'buyerRequirements'
type Filter = 'All' | 'Pending' | 'Verified' | 'Rejected' | 'Suspended'

const categories = ['All categories', 'Electrical', 'Plumbing', 'AC & Appliance Repair', 'Home Cleaning', 'Carpentry', 'Painting & Home Maintenance', 'Vehicle Care', 'Gardening', 'Education & Personal Assistance', 'Moving & Shifting']

export default function AdminManagementPage() {
  const [section, setSection] = useState<Section>('overview')
  const [sellers, setSellers] = useState<AdminMarketplaceAccount[]>([])
  const [providers, setProviders] = useState<AdminMarketplaceAccount[]>([])
  const [propertyListings, setPropertyListings] = useState<AdminPropertyListing[]>([])
  const [requestStats, setRequestStats] = useState<AdminStats | null>(null)
  const [allUsers, setAllUsers] = useState<AdminConsoleUser[]>([])
  const [reportData, setReportData] = useState<AdminReportData | null>(null)
  const [activityRows, setActivityRows] = useState<AdminActivityItem[]>([])
  const [paymentRows, setPaymentRows] = useState<AdminPaymentRecord[]>([])
  const [buyerRequirements, setBuyerRequirements] = useState<LandBuyerRequirement[]>([])
  const [buyerRequirementBusyId, setBuyerRequirementBusyId] = useState<number | null>(null)
  const [paymentEdits, setPaymentEdits] = useState<Record<number, { status: string; amount: string; method: string; transactionReference: string; adminNote: string }>>({})
  const [paymentBusyId, setPaymentBusyId] = useState<number | null>(null)
  const [userSearch, setUserSearch] = useState('')
  const [userRoleFilter, setUserRoleFilter] = useState('All')
  const [filter, setFilter] = useState<Filter>('All')
  const [category, setCategory] = useState('All categories')
  const [search, setSearch] = useState('')
  const [loading, setLoading] = useState(true)
  const [busyUid, setBusyUid] = useState('')
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null)

  const load = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const [sellerRows, providerRows, propertyRows, serviceStats, userRows, reports, activity, payments, buyerRows] = await Promise.all([
        marketplaceAPI.getAdminSellers(),
        marketplaceAPI.getAdminProviders(),
        dashboardAPI.getAdminProperties(),
        requestsAPI.getStats(),
        adminConsoleAPI.getUsers().catch(() => []),
        adminConsoleAPI.getReports().catch(() => null),
        adminConsoleAPI.getActivity(100).catch(() => []),
        paymentsAPI.getAdmin().catch(() => []),
        landBuyerRequirementsAPI.getAdmin().catch(() => [])
      ])
      setSellers(sellerRows)
      setProviders(providerRows)
      setPropertyListings(propertyRows)
      setRequestStats(serviceStats)
      setAllUsers(userRows)
      setReportData(reports)
      setActivityRows(activity)
      setPaymentRows(payments)
      setBuyerRequirements(buyerRows)
      setLastUpdated(new Date())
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
  const pendingVerificationCount = paymentRows.filter(row => row.paymentStatus === 'Pending Verification').length
  const pendingPaymentCount = pendingVerificationCount + paymentRows.filter(row => row.paymentStatus === 'Unpaid').length
  const refundDueCount = paymentRows.filter(row => row.paymentStatus === 'Refund Due').length

  const visibleUsers = useMemo(() => {
    const q = userSearch.trim().toLowerCase()
    return allUsers.filter(user =>
      (userRoleFilter === 'All' || user.roles.includes(userRoleFilter)) &&
      (!q || [user.displayName, user.phone, user.firebaseUid, ...user.roles].join(' ').toLowerCase().includes(q))
    )
  }, [allUsers, userSearch, userRoleFilter])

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
      showToast(`${row.displayName} account updated successfully.`, 'success')
      await load()
    } catch (cause) {
      const message = cause instanceof Error ? cause.message : 'Unable to update this account.'
      setError(message)
      showToast(message, 'error')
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
          {row.verificationStatus === 'Pending' && <button className="new-btn new-btn-primary" disabled={!!busyUid} aria-busy={busyUid === row.firebaseUid} onClick={() => void moderate(row, 'verify')}>{busyUid === row.firebaseUid ? 'Saving…' : 'Verify'}</button>}
          {!rejected && !suspended && <button className="new-btn new-btn-secondary" disabled={!!busyUid} aria-busy={busyUid === row.firebaseUid} onClick={() => void moderate(row, 'suspend')}>{busyUid === row.firebaseUid ? 'Saving…' : 'Suspend'}</button>}
          {suspended && <button className="new-btn new-btn-primary" disabled={!!busyUid} aria-busy={busyUid === row.firebaseUid} onClick={() => void moderate(row, 'activate')}>{busyUid === row.firebaseUid ? 'Saving…' : 'Reactivate'}</button>}
          {row.verificationStatus === 'Pending' && <button className="new-btn new-btn-secondary" disabled={!!busyUid} aria-busy={busyUid === row.firebaseUid} onClick={() => void moderate(row, 'reject')}>{busyUid === row.firebaseUid ? 'Saving…' : 'Reject'}</button>}
        </div>
      </div>
    </article>
  }

  if (loading && !lastUpdated) return <section className="new-inner-page"><div className="dashboard-shell admin-management-shell"><div className="dashboard-heading"><div><span className="new-eyebrow"><i />SAHAYAK ADMINISTRATION</span><h1>Marketplace management</h1><p>Preparing live marketplace records…</p></div></div><LoadingSkeleton variant="admin" label="Loading admin operations dashboard" /></div></section>

  return <section className="new-inner-page">
    <div className="dashboard-shell admin-management-shell">
      <div className="dashboard-heading">
        <div><span className="new-eyebrow"><i />SAHAYAK ADMINISTRATION</span><h1>Marketplace management</h1><p>Manage seller and service-provider accounts using live marketplace records.</p></div>
        <button className="new-btn new-btn-secondary" onClick={() => void load()} disabled={loading}>{loading ? 'Refreshing…' : '↻ Refresh'}</button>
      </div>
      <div className="admin-management-tabs" role="tablist" aria-label="Marketplace administration">
        <button role="tab" aria-selected={section === 'overview'} className={section === 'overview' ? 'active' : ''} onClick={() => setSection('overview')}>Overview</button>
        <button role="tab" aria-selected={section === 'users'} className={section === 'users' ? 'active' : ''} onClick={() => setSection('users')}>All users <span>{allUsers.length}</span></button>
        <button role="tab" aria-selected={section === 'reports'} className={section === 'reports' ? 'active' : ''} onClick={() => setSection('reports')}>Reports</button>
        <button role="tab" aria-selected={section === 'catalogue'} className={section === 'catalogue' ? 'active' : ''} onClick={() => setSection('catalogue')}>Service catalogue</button>
        <button role="tab" aria-selected={section === 'activity'} className={section === 'activity' ? 'active' : ''} onClick={() => setSection('activity')}>Activity history</button>
        <button role="tab" aria-selected={section === 'sellers'} className={section === 'sellers' ? 'active' : ''} onClick={() => { setSection('sellers'); setFilter('All'); setSearch('') }}>Property sellers <span>{sellerCounts.all}</span></button>
        <button role="tab" aria-selected={section === 'providers'} className={section === 'providers' ? 'active' : ''} onClick={() => { setSection('providers'); setFilter('All'); setSearch('') }}>Service providers <span>{providerCounts.all}</span></button>
        <button role="tab" aria-selected={section === 'properties'} className={section === 'properties' ? 'active' : ''} onClick={() => { setSection('properties'); setFilter('All'); setSearch('') }}>Property approvals</button>
        <button role="tab" aria-selected={section === 'requests'} className={section === 'requests' ? 'active' : ''} onClick={() => { setSection('requests'); setFilter('All'); setSearch('') }}>Service requests</button>
        <button role="tab" aria-selected={section === 'payments'} className={section === 'payments' ? 'active' : ''} onClick={() => setSection('payments')}>Payments <span>{pendingPaymentCount + refundDueCount}</span></button>
        <button role="tab" aria-selected={section === 'buyerRequirements'} className={section === 'buyerRequirements' ? 'active' : ''} onClick={() => setSection('buyerRequirements')}>Buyer requirements <span>{buyerRequirements.filter(x => x.status === 'New').length}</span></button>
      </div>
      {error && <div className="dashboard-alert" role="alert">{error}</div>}
      
{section === 'overview' ? <>
        {loading && <p className="dashboard-empty">Loading admin overview…</p>}
        <div className="admin-overview-progress" aria-hidden="true"><span /></div>
        <div className="admin-overview-intro">
          <div><h2>Operations overview</h2><p>A live snapshot of Saha-yak marketplace activity and items waiting for review.</p></div>
          <span className="admin-overview-updated"><i className={lastUpdated ? 'admin-live-dot is-live' : 'admin-live-dot'} />{lastUpdated ? `Updated ${lastUpdated.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}` : loading ? 'Loading live records…' : 'No refresh recorded'}</span>
        </div>
        <div className="dashboard-card-grid admin-overview-grid">
          <article className="dashboard-card"><small>Registered users</small><strong>{allUsers.length}</strong><p>{reportData?.users.newThisMonth ?? 0} joined this month</p><button className="new-btn new-btn-secondary" onClick={() => setSection('users')}>View users</button></article>
          <article className="dashboard-card"><small>Property sellers</small><strong>{sellerCounts.all}</strong><p>{sellerCounts.pending} pending review</p><button className="new-btn new-btn-secondary" onClick={() => setSection('sellers')}>Manage sellers</button></article>
          <article className="dashboard-card"><small>Service providers</small><strong>{providerCounts.all}</strong><p>{providerCounts.pending} pending verification</p><button className="new-btn new-btn-secondary" onClick={() => setSection('providers')}>Manage providers</button></article>
          <article className="dashboard-card"><small>Property listings</small><strong>{propertyListings.length}</strong><p>{propertyListings.filter(x => x.status === 'Pending').length} awaiting approval</p><button className="new-btn new-btn-secondary" onClick={() => setSection('properties')}>Review properties</button></article>
          <article className="dashboard-card"><small>Service bookings</small><strong>{requestStats?.totalRequests ?? 0}</strong><p>{requestStats?.newRequests ?? 0} new requests</p><button className="new-btn new-btn-secondary" onClick={() => setSection('requests')}>Manage bookings</button></article>
          <article className="dashboard-card"><small>Land buyer requirements</small><strong>{buyerRequirements.length}</strong><p>{buyerRequirements.filter(x => x.status === 'New').length} new enquiries</p><button className="new-btn new-btn-secondary" onClick={() => setSection('buyerRequirements')}>View requirements</button></article>
          <article className="dashboard-card"><small>Payments needing review</small><strong>{pendingPaymentCount}</strong><p>{refundDueCount} refunds due</p><button className="new-btn new-btn-secondary" onClick={() => setSection('payments')}>Review payments</button></article>
        </div>
        <div className="dashboard-panel admin-overview-actions">
          <div className="dashboard-panel-heading"><div><h3>Needs your attention</h3><p>Items that may need an administrator decision.</p></div></div>
          <div className="admin-overview-action-list">
            <button onClick={() => { setSection('sellers'); setFilter('Pending') }}><span><b>Seller accounts pending review</b><small>Verify or reject property seller accounts</small></span><strong>{sellerCounts.pending}</strong></button>
            <button onClick={() => { setSection('providers'); setFilter('Pending') }}><span><b>Provider profiles pending review</b><small>Review service provider verification</small></span><strong>{providerCounts.pending}</strong></button>
            <button onClick={() => setSection('properties')}><span><b>Property listings pending approval</b><small>Publish, reject or request changes</small></span><strong>{propertyListings.filter(x => x.status === 'Pending').length}</strong></button>
            <button onClick={() => setSection('requests')}><span><b>New service bookings</b><small>Contact customers and assign providers</small></span><strong>{requestStats?.newRequests ?? 0}</strong></button>
            <button onClick={() => setSection('buyerRequirements')}><span><b>New land buyer requirements</b><small>Follow up with buyers and share matching properties</small></span><strong>{buyerRequirements.filter(x => x.status === 'New').length}</strong></button>
             <button onClick={() => setSection('payments')}><span><b>UPI payments awaiting verification</b><small>Verify receipt before assigning a provider</small></span><strong>{pendingVerificationCount}</strong></button>
            <button onClick={() => setSection('payments')}><span><b>Customer refunds due</b><small>Complete the full refund offline, then record it</small></span><strong>{refundDueCount}</strong></button>
          </div>
        </div>
        <div className="admin-overview-lower-grid">
          <div className="dashboard-panel admin-overview-actions">
            <div className="dashboard-panel-heading"><div><h3>Recent admin activity</h3><p>Latest recorded changes across the marketplace.</p></div><button className="new-btn new-btn-secondary" onClick={() => setSection('activity')}>View all</button></div>
            {activityRows.length ? <div className="admin-activity-list">{activityRows.slice(0, 5).map(item => <article className="admin-activity-item" key={item.id}>
              <span className="admin-activity-dot" />
              <div><b>{item.action}</b><p>{item.summary}</p><small>{item.entityType} · {new Date(item.createdAt).toLocaleString('en-IN')}</small></div>
            </article>)}</div> : <div className="dashboard-empty"><b>No recent activity</b><p>Recorded admin actions will appear here.</p></div>}
          </div>
          <div className="dashboard-panel admin-overview-actions">
            <div className="dashboard-panel-heading"><div><h3>Payment follow-up</h3><p>Keep booking payments and refunds up to date.</p></div></div>
            <div className="admin-overview-payment-summary">
              <div><span>Awaiting verification / unpaid</span><b>{pendingPaymentCount}</b></div>
              <div><span>Refunds to complete</span><b>{refundDueCount}</b></div>
              <button className="new-btn new-btn-primary" onClick={() => setSection('payments')}>Open payment records</button>
            </div>
          </div>
        </div>
          <div className="dashboard-panel admin-overview-actions admin-overview-reminders">
            <div className="dashboard-panel-heading"><div><h3>Important admin reminders</h3><p>Quick checks to keep bookings and listings accurate.</p></div><span className="admin-reminder-label">Admin notes</span></div>
            <ul>
              <li><b>Service booking fee:</b> Verify the customer’s ₹99 UPI payment manually before marking it Paid or assigning a provider.</li>
              <li><b>Provider rejection:</b> Complete the full ₹99 refund offline, then update the payment record to Refunded.</li>
              <li><b>Property approval:</b> Check ownership documents, listing details and location before publishing.</li>
            </ul>
          </div>
      </> : section === 'users' ? <>
        <div className="dashboard-panel admin-accounts-panel">
          <div className="dashboard-panel-heading"><div><h3>Registered users</h3><p>{visibleUsers.length} of {allUsers.length} marketplace accounts</p></div></div>
          <div className="admin-management-filters">
            <input aria-label="Search registered users" value={userSearch} onChange={e => setUserSearch(e.target.value)} placeholder="Search name, mobile, role or account ID…" />
            <select aria-label="Filter users by role" value={userRoleFilter} onChange={e => setUserRoleFilter(e.target.value)}>
              {['All', 'Customer', 'Provider', 'Seller', 'Agent', 'Buyer'].map(role => <option key={role}>{role}</option>)}
            </select>
          </div>
          {loading ? <p className="dashboard-empty">Loading registered users…</p> : visibleUsers.length ? <div className="dashboard-list">{visibleUsers.map(user => <article className="dashboard-list-item admin-account-row" key={user.firebaseUid}>
            <div className="admin-account-main"><span className="admin-account-avatar">{(user.displayName || '?').slice(0,1).toUpperCase()}</span><div className="admin-account-info">
              <b>{user.displayName || 'Unnamed user'}</b><small>{user.phone} · Joined {new Date(user.createdAt).toLocaleDateString('en-IN')}</small><small>{user.roles.length ? user.roles.join(' · ') : 'No marketplace role selected'}</small>
              <small>Account ID: {user.firebaseUid.slice(0, 10)}…</small>
            </div></div>
            <div className="admin-account-controls"><span className="dashboard-status active">Registered</span>{user.roles.includes('Seller') || user.roles.includes('Agent') ? <span className={`dashboard-status ${user.sellerVerificationStatus.toLowerCase()}`}>Seller: {user.sellerVerificationStatus}</span> : null}</div>
          </article>)}</div> : <div className="dashboard-empty"><b>No matching users</b><p>Try another search or role filter.</p></div>}
        </div>
        <p className="dashboard-note">This section is read-only. Seller and provider verification and suspension controls remain in their dedicated sections.</p>
      </> : section === 'reports' ? <>
        <div className="admin-overview-intro"><div><h2>Marketplace reports</h2><p>Current totals and status breakdowns from Saha-yak records.</p></div><span className="admin-overview-updated">{reportData ? `Updated ${new Date(reportData.generatedAt).toLocaleString('en-IN')}` : 'Loading report'}</span></div>
        {reportData && <>
          <div className="dashboard-card-grid admin-overview-grid">
            <article className="dashboard-card"><small>Registered users</small><strong>{reportData.users.total}</strong><p>{reportData.users.newThisMonth} new this month</p></article>
            <article className="dashboard-card"><small>Service bookings</small><strong>{reportData.serviceRequests.total}</strong><p>{reportData.serviceRequests.statuses.find(x => x.status === 'Completed')?.count ?? 0} completed</p></article>
            <article className="dashboard-card"><small>Property listings</small><strong>{reportData.properties.total}</strong><p>{reportData.properties.statuses.find(x => x.status === 'Published')?.count ?? 0} published</p></article>
            <article className="dashboard-card"><small>Property enquiries</small><strong>{reportData.propertyEnquiries}</strong><p>{reportData.propertyVisits} visit requests</p></article>
          </div>
          <div className="admin-report-grid">
            <div className="dashboard-panel"><div className="dashboard-panel-heading"><div><h3>User breakdown</h3><p>Accounts by selected marketplace role</p></div></div><div className="admin-report-lines">
              <div><span>Customers</span><b>{reportData.users.customers}</b></div><div><span>Providers</span><b>{reportData.users.providers}</b></div><div><span>Sellers</span><b>{reportData.users.sellers}</b></div>
              <div><span>Pending provider verification</span><b>{reportData.providerVerificationPending}</b></div><div><span>Pending seller verification</span><b>{reportData.sellerVerificationPending}</b></div>
            </div></div>
            <div className="dashboard-panel"><div className="dashboard-panel-heading"><div><h3>Service booking statuses</h3><p>All recorded service requests</p></div></div><div className="admin-report-lines">
              {reportData.serviceRequests.statuses.map(x => <div key={x.status}><span>{x.status}</span><b>{x.count}</b></div>)}
            </div></div>
            <div className="dashboard-panel"><div className="dashboard-panel-heading"><div><h3>Property listing statuses</h3><p>All submitted property listings</p></div></div><div className="admin-report-lines">
              {reportData.properties.statuses.map(x => <div key={x.status}><span>{x.status}</span><b>{x.count}</b></div>)}
            </div></div>
          </div>
        </>}
        {loading && <p className="dashboard-empty">Loading reports…</p>}
      </> : section === 'activity' ? <>
        <div className="dashboard-panel admin-accounts-panel">
          <div className="dashboard-panel-heading"><div><h3>Admin activity history</h3><p>Recent administrative actions recorded by Saha-yak.</p></div><span className="admin-overview-updated">{activityRows.length} event(s)</span></div>
          {loading ? <p className="dashboard-empty">Loading activity history…</p> : activityRows.length ? <div className="admin-activity-list">{activityRows.map(item => <article className="admin-activity-item" key={item.id}>
            <span className="admin-activity-dot" />
            <div><b>{item.action}</b><p>{item.summary}</p><small>{item.entityType} · {item.entityId} · Admin {item.actorFirebaseUid.slice(0, 9)}…</small></div>
            <time>{new Date(item.createdAt).toLocaleString('en-IN')}</time>
          </article>)}</div> : <div className="dashboard-empty"><b>No admin actions recorded yet</b><p>New provider, seller, property and booking changes will appear here.</p></div>}
        </div>
      </> : section === 'buyerRequirements' ? <>
        <div className="dashboard-panel admin-accounts-panel">
          <div className="dashboard-panel-heading"><div><h3>Land buyer requirements</h3><p>Contact buyers and share matching properties from the marketplace.</p></div><span className="admin-overview-updated">{buyerRequirements.length} request(s)</span></div>
          {buyerRequirements.length ? <div className="dashboard-list">{buyerRequirements.map(row => <article className="dashboard-list-item buyer-requirement-admin-row" key={row.id}>
            <div className="admin-account-info"><b>{row.name} · {row.phone}</b><small>{row.propertyType} · {row.preferredLocation}</small><small>Budget: {row.budget || 'Not specified'} · Size: {row.propertySize || 'Not specified'} · Purpose: {row.purpose || 'Not specified'}</small>{row.additionalRequirements && <p>{row.additionalRequirements}</p>}<small>Submitted {new Date(row.createdAt).toLocaleString('en-IN')}</small></div>
            <div className="buyer-requirement-admin-controls"><span className={`dashboard-status ${row.status.toLowerCase().replace(/ /g, '-')}`}>{row.status}</span><a href={`tel:${row.phone}`} className="new-btn new-btn-secondary">Call buyer</a><a href={`https://wa.me/${row.phone.replace(/\D/g, '')}?text=${encodeURIComponent('Hello ' + row.name + ', we received your property requirement on Saha-yak. Our team would like to help you find a suitable property.')}`} target="_blank" rel="noreferrer" className="new-btn new-btn-secondary">WhatsApp</a><label>Status<select value={row.status} disabled={buyerRequirementBusyId === row.id} onChange={async event => { const status = event.target.value as LandBuyerRequirement['status']; setBuyerRequirementBusyId(row.id); setError(''); setNotice(''); try { await landBuyerRequirementsAPI.updateStatus(row.id, status); setBuyerRequirements(current => current.map(item => item.id === row.id ? { ...item, status } : item)); setNotice(`Requirement from ${row.name} updated.`); } catch (cause) { setError(cause instanceof Error ? cause.message : 'Unable to update buyer requirement.'); } finally { setBuyerRequirementBusyId(null); } }}>{(['New', 'Contacted', 'Property Shared', 'Closed'] as LandBuyerRequirement['status'][]).map(value => <option key={value}>{value}</option>)}</select></label></div>
          </article>)}</div> : <div className="dashboard-empty"><b>No buyer requirements yet</b><p>New submissions from the Property Buy & Sell page will appear here.</p></div>}
        </div>
      </> : section === 'payments' ? <>
        <div className="dashboard-panel admin-accounts-panel">
          <div className="dashboard-panel-heading"><div><h3>Booking payments</h3><p>Record offline payments and reconcile booking payment status. Online checkout is not enabled.</p></div><span className="admin-overview-updated">{paymentRows.length} bookings</span></div>
          {loading ? <p className="dashboard-empty">Loading payment records…</p> : paymentRows.length ? <div className="dashboard-list">{paymentRows.map(row => {
            const edit = paymentEdits[row.serviceRequestId] || { status: row.paymentStatus, amount: row.amount == null ? '' : String(row.amount), method: row.method || '', transactionReference: row.transactionReference || '', adminNote: row.adminNote || '' }
            const setEdit = (patch: Partial<typeof edit>) => setPaymentEdits(current => ({ ...current, [row.serviceRequestId]: { ...edit, ...patch } }))
            return <article className="dashboard-list-item payment-admin-row" key={row.serviceRequestId}>
              <div className="admin-account-info"><b>{row.referenceId} · {row.customerName}</b><small>{row.customerPhone} · Booking: {row.status}</small><span className={`dashboard-status ${row.paymentStatus.toLowerCase().replace(/ /g, '-')}`}>{row.paymentStatus}</span>{row.paymentStatus === 'Refund Due' && <small>Provider rejected this booking. Issue the full ₹99 UPI refund offline, then mark this payment as Refunded.</small>}{row.paymentStatus === 'Pending Verification' && <small>Verify the ₹99 UPI receipt offline before assigning a provider. Mark Paid only after receipt is confirmed.</small>}</div>
              <div className="payment-admin-controls">
                <label>Status<select value={edit.status} onChange={event => setEdit({ status: event.target.value })}>{['Pending Verification','Unpaid','Paid','Refund Due','Refunded','Failed'].map(value => <option key={value}>{value}</option>)}</select></label>
                <label>Amount (₹)<input type="number" min="0" step="1" value={edit.amount} onChange={event => setEdit({ amount: event.target.value })} placeholder="Not recorded" /></label>
                <label>Method<select value={edit.method} onChange={event => setEdit({ method: event.target.value })}><option value="">Not specified</option>{['Cash','UPI','Bank Transfer','Online','Other'].map(value => <option key={value}>{value}</option>)}</select></label>
                <label>Transaction reference<input value={edit.transactionReference} onChange={event => setEdit({ transactionReference: event.target.value })} maxLength={120} placeholder="Optional" /></label>
                <label>Admin note<input value={edit.adminNote} onChange={event => setEdit({ adminNote: event.target.value })} maxLength={500} placeholder="Optional note" /></label>
                <button className="new-btn new-btn-primary" disabled={paymentBusyId === row.serviceRequestId} onClick={async () => {
                  setPaymentBusyId(row.serviceRequestId); setError(''); setNotice('');
                  try {
                    await paymentsAPI.updateAdmin(row.serviceRequestId, { status: edit.status, amount: edit.amount === '' ? null : Number(edit.amount), method: edit.method, transactionReference: edit.transactionReference, adminNote: edit.adminNote });
                    setNotice(`Payment for ${row.referenceId} updated.`);
                    await load();
                  } catch (cause) { setError(cause instanceof Error ? cause.message : 'Unable to update payment.'); }
                  finally { setPaymentBusyId(null); }
                }}>{paymentBusyId === row.serviceRequestId ? 'Saving…' : 'Save payment'}</button>
              </div>
            </article>
          })}</div> : <div className="dashboard-empty"><b>No service bookings found</b><p>Payment records will appear when customers create bookings.</p></div>}
        </div>
      </> : section === 'catalogue' ? <AdminServiceCataloguePage /> : section === 'properties' ? <AdminPropertyManagementPage /> : section === 'requests' ? <AdminServiceRequestsPage /> : <>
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
