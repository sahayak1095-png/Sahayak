import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { adminAPI, adminConsoleAPI, dashboardAPI, landBuyerRequirementsAPI, eventEnquiriesAPI, marketplaceAPI, requestsAPI, adminNotificationsAPI, type AdminActivityItem, type AdminConsoleUser, type AdminMarketplaceAccount, type AdminPropertyListing, type AdminReportData, type AdminStats, type LandBuyerRequirement, type EventEnquiry } from '../services/api'
const AdminPropertyManagementPage = lazy(() => import('./AdminPropertyManagementPage'))
const AdminServiceRequestsPage = lazy(() => import('./AdminServiceRequestsPage'))
const AdminServiceCataloguePage = lazy(() => import('./AdminServiceCataloguePage'))
const AdminLiveUpdatesPage = lazy(() => import('./AdminLiveUpdatesPage'))
const VisitorInsightsPage = lazy(() => import('./VisitorInsightsPage'))
const AdminResortsPage = lazy(() => import('./AdminResortsPage'))
const AdminResortEnquiriesPage = lazy(() => import('./AdminResortEnquiriesPage'))
const AdminNotificationsPanel = lazy(() => import('./AdminNotificationsPanel'))
const AdminResortPaymentsPage = lazy(() => import('./AdminResortPaymentsPage'))
const AdminActivitiesPage = lazy(() => import('./AdminActivitiesPage'))
const AdminFamousPlacesPage = lazy(() => import('./AdminFamousPlacesPage'))

type Section = 'overview' | 'users' | 'reports' | 'activity' | 'catalogue' | 'sellers' | 'providers' | 'properties' | 'requests' | 'buyer-enquiries' | 'live-updates' | 'visitors' | 'event-enquiries' | 'resorts' | 'resort-enquiries' | 'notifications' | 'resort-payments' | 'activities' | 'famous-places'
type Filter = 'All' | 'Pending' | 'Verified' | 'Rejected' | 'Suspended'

function formatAdminDate(value: string, includeTime = false): string {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return 'Date unavailable'
  return date.toLocaleString('en-IN', includeTime ? { dateStyle: 'medium', timeStyle: 'short' } : { dateStyle: 'medium' })
}

const categories = ['All categories', 'Electrical', 'Plumbing', 'AC & Appliance Repair', 'Home Cleaning', 'Carpentry', 'Painting & Home Maintenance', 'Vehicle Care', 'Education & Personal Assistance', 'Moving & Shifting']

const adminNavigation: { title: string; items: { section: Section; label: string; icon: string }[] }[] = [
  { title: 'Dashboard', items: [
    { section: 'overview', label: 'Overview', icon: '⌂' },
    { section: 'notifications', label: 'Notifications', icon: '♢' }
  ] },
  { title: 'User & Account Management', items: [
    { section: 'users', label: 'All users', icon: '♙' },
    { section: 'sellers', label: 'Property sellers', icon: '⌂' },
    { section: 'providers', label: 'Service providers', icon: '⚒' }
  ] },
  { title: 'Property Management', items: [
    { section: 'properties', label: 'Property approvals', icon: '▧' },
    { section: 'buyer-enquiries', label: 'Buyer enquiries', icon: '⌕' }
  ] },
  { title: 'Bookings & Operations', items: [
    { section: 'requests', label: 'Service requests', icon: '☷' },
    { section: 'event-enquiries', label: 'Event enquiries', icon: '✦' },
    { section: 'resorts', label: 'Resort management', icon: '⌂' },
    { section: 'resort-enquiries', label: 'Resort enquiries', icon: '▤' },
    { section: 'resort-payments', label: 'Resort payments', icon: '₹' },
    { section: 'activities', label: 'Activities & adventures', icon: '✦' }
  ] },
  { title: 'Content & Destination Management', items: [
    { section: 'catalogue', label: 'Service catalogue', icon: '▦' },
    { section: 'famous-places', label: 'Famous Places', icon: '⌖' },
    { section: 'live-updates', label: 'Live updates', icon: '◉' }
  ] },
  { title: 'Reports & Monitoring', items: [
    { section: 'reports', label: 'Reports', icon: '▥' },
    { section: 'activity', label: 'Activity history', icon: '↻' },
    { section: 'visitors', label: 'Visitor Insights', icon: '⌖' }
  ] }
]

export default function AdminManagementPage() {
  const [section, setSection] = useState<Section>('overview')
  const adminShellRef = useRef<HTMLDivElement>(null)
  const loadInFlightRef = useRef(false)
  const hasLoadedOnceRef = useRef(false)
  const adminHistoryEntryActiveRef = useRef(false)
  const returnToOverview = useCallback(() => {
    if (adminHistoryEntryActiveRef.current) {
      window.history.back()
    } else {
      setSection('overview')
    }
    window.requestAnimationFrame(() => {
      const shell = adminShellRef.current
      if (!shell) return
      const top = shell.getBoundingClientRect().top + window.scrollY - 12
      window.scrollTo({ top: Math.max(0, top), behavior: 'instant' })
    })
  }, [])

  // Keep the focused admin workspace in browser history so browser/Android Back
  // closes the section first instead of unexpectedly leaving the admin console.
  useEffect(() => {
    const handlePopState = (event: PopStateEvent) => {
      const state = event.state as { __sahayakAdminWorkspace?: boolean; __sahayakAdminSection?: Section } | null
      const hasAdminSection = Boolean(state?.__sahayakAdminWorkspace && state.__sahayakAdminSection)
      adminHistoryEntryActiveRef.current = hasAdminSection
      setSection(hasAdminSection ? state!.__sahayakAdminSection! : 'overview')
    }
    window.addEventListener('popstate', handlePopState)
    return () => window.removeEventListener('popstate', handlePopState)
  }, [])

  useEffect(() => {
    if (section === 'overview') return
    const historyState = {
      ...(window.history.state && typeof window.history.state === 'object' ? window.history.state : {}),
      __sahayakAdminWorkspace: true,
      __sahayakAdminSection: section
    }
    if (adminHistoryEntryActiveRef.current) {
      window.history.replaceState(historyState, '', window.location.href)
    } else {
      window.history.pushState(historyState, '', window.location.href)
      adminHistoryEntryActiveRef.current = true
    }
  }, [section])
  const activeSectionLabel = adminNavigation.flatMap(group => group.items).find(item => item.section === section)?.label ?? 'Admin workspace'
  useEffect(() => {
    if (section === 'overview') return
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || event.defaultPrevented) return
      const nestedDialog = document.querySelector('dialog[open], [role="dialog"]:not(.admin-workspace-content-modal), [aria-modal="true"]:not(.admin-workspace-content-modal)')
      if (nestedDialog) return
      returnToOverview()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [section, returnToOverview])
  const workspaceContentRef = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (section === 'overview') return
    const frame = window.requestAnimationFrame(() => workspaceContentRef.current?.querySelector<HTMLButtonElement>('.admin-section-modal-close')?.focus())
    return () => window.cancelAnimationFrame(frame)
  }, [section])
  const [showScrollTop, setShowScrollTop] = useState(false)

  useEffect(() => {
    const updateScrollControl = () => setShowScrollTop(window.scrollY > 420)
    updateScrollControl()
    window.addEventListener('scroll', updateScrollControl, { passive: true })
    return () => window.removeEventListener('scroll', updateScrollControl)
  }, [])
  const [darkMode, setDarkMode] = useState(() => {
    try { return window.localStorage.getItem('sahayak-admin-theme') === 'dark' } catch { return false }
  })

  useEffect(() => {
    try { window.localStorage.setItem('sahayak-admin-theme', darkMode ? 'dark' : 'light') } catch {
      // Theme remains usable for this session when browser storage is unavailable.
    }
  }, [darkMode])
  const [sellers, setSellers] = useState<AdminMarketplaceAccount[]>([])
  const [providers, setProviders] = useState<AdminMarketplaceAccount[]>([])
  const [propertyListings, setPropertyListings] = useState<AdminPropertyListing[]>([])
  const [requestStats, setRequestStats] = useState<AdminStats | null>(null)
  const [buyerEnquiries, setBuyerEnquiries] = useState<LandBuyerRequirement[]>([])
  const [eventEnquiries, setEventEnquiries] = useState<EventEnquiry[]>([])
  const [busyEventId, setBusyEventId] = useState<number | null>(null)
  const [busyEnquiryId, setBusyEnquiryId] = useState<number | null>(null)
  const [allUsers, setAllUsers] = useState<AdminConsoleUser[]>([])
  const [reportData, setReportData] = useState<AdminReportData | null>(null)
  const [activityRows, setActivityRows] = useState<AdminActivityItem[]>([])
  const [userSearch, setUserSearch] = useState('')
  const [userRoleFilter, setUserRoleFilter] = useState('All')
  const [filter, setFilter] = useState<Filter>('All')
  const [category, setCategory] = useState('All categories')
  const [search, setSearch] = useState('')
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [lastRefreshed, setLastRefreshed] = useState<Date | null>(null)
  const [busyUid, setBusyUid] = useState('')
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [unreadNotifications, setUnreadNotifications] = useState(0)

  const load = useCallback(async () => {
    if (loadInFlightRef.current) return
    loadInFlightRef.current = true
    if (!hasLoadedOnceRef.current) setLoading(true)
    setRefreshing(true)
    setError('')
    const labels = ['seller accounts', 'service providers', 'property listings', 'service booking stats', 'registered users', 'reports', 'activity history', 'buyer enquiries', 'event enquiries']
    try {
      const results = await Promise.allSettled([
        marketplaceAPI.getAdminSellers(), marketplaceAPI.getAdminProviders(), dashboardAPI.getAdminProperties(),
        requestsAPI.getStats(), adminConsoleAPI.getUsers(), adminConsoleAPI.getReports(), adminConsoleAPI.getActivity(100),
        landBuyerRequirementsAPI.getAdmin(), eventEnquiriesAPI.getAdmin()
      ])
      const failures: string[] = []
      const apply = <T,>(result: PromiseSettledResult<T>, label: string, setter: (value: T) => void) => {
        if (result.status === 'fulfilled') setter(result.value)
        else failures.push(label)
      }
      apply(results[0], labels[0], setSellers)
      apply(results[1], labels[1], setProviders)
      apply(results[2], labels[2], setPropertyListings)
      apply(results[3], labels[3], setRequestStats)
      apply(results[4], labels[4], setAllUsers)
      apply(results[5], labels[5], setReportData)
      apply(results[6], labels[6], setActivityRows)
      apply(results[7], labels[7], setBuyerEnquiries)
      apply(results[8], labels[8], setEventEnquiries)
      if (failures.length < results.length) setLastRefreshed(new Date())
      if (failures.length) setError('Some admin data could not be loaded: ' + failures.join(', ') + '. Select Refresh data to retry. Other sections remain available.')
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Unable to load admin dashboard data.')
    } finally {
      loadInFlightRef.current = false
      hasLoadedOnceRef.current = true
      setLoading(false)
      setRefreshing(false)
    }
  }, [])

  useEffect(() => { void load() }, [load])

  useEffect(() => {
    let active = true
    let inFlight = false
    const refreshNotifications = async () => {
      if (!active || document.visibilityState !== 'visible' || inFlight) return
      inFlight = true
      try {
        const result = await adminNotificationsAPI.get()
        if (active) setUnreadNotifications(result.unreadCount)
      } catch {
        // Keep the last known count if the admin notification endpoint is temporarily unavailable.
      } finally {
        inFlight = false
      }
    }
    void refreshNotifications()
    const timer = window.setInterval(() => void refreshNotifications(), 60000)
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') void refreshNotifications()
    }
    document.addEventListener('visibilitychange', handleVisibilityChange)
    return () => {
      active = false
      window.clearInterval(timer)
      document.removeEventListener('visibilitychange', handleVisibilityChange)
    }
  }, [])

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
    return <tr key={row.firebaseUid}>
      <td><b>{row.displayName || 'Unnamed account'}</b><small>UID: {row.firebaseUid.slice(0, 9)}…</small></td>
      <td>{row.phone || '—'}</td>
      <td>{section === 'sellers' ? (row.listingCount ?? 0) + ' listing(s)' : <><b>{row.primaryCategory || '—'}</b><small>{serviceAreas || 'Coverage not set'}</small>{row.bio && <small>Provides: {row.bio}</small>}</>}</td>
      <td><span className={`dashboard-status ${row.verificationStatus.toLowerCase()}`}>{row.verificationStatus}</span></td>
      <td><span className={`dashboard-status ${row.status.toLowerCase()}`}>{row.status}</span></td>
      <td><div className="admin-account-actions">
        {row.verificationStatus === 'Pending' && <button className="new-btn new-btn-primary" disabled={!!busyUid} onClick={() => void moderate(row, 'verify')}>{busyUid === row.firebaseUid ? 'Saving…' : 'Verify'}</button>}
        {!rejected && !suspended && <button className="new-btn new-btn-secondary" disabled={!!busyUid} onClick={() => void moderate(row, 'suspend')}>Suspend</button>}
        {suspended && <button className="new-btn new-btn-primary" disabled={!!busyUid} onClick={() => void moderate(row, 'activate')}>Reactivate</button>}
        {row.verificationStatus === 'Pending' && <button className="new-btn new-btn-secondary" disabled={!!busyUid} onClick={() => void moderate(row, 'reject')}>Reject</button>}
      </div></td>
    </tr>
  }

  const workspaceContent = <Suspense fallback={<div className="dashboard-panel sy-inline-loading" role="status">Loading admin section…</div>}><div className={section !== 'overview' ? 'admin-workspace-content admin-workspace-content-modal' : 'admin-workspace-content'} ref={workspaceContentRef} tabIndex={-1} role={section !== 'overview' ? 'dialog' : undefined} aria-modal={section !== 'overview' ? true : undefined} aria-labelledby={section !== 'overview' ? 'admin-workspace-dialog-title' : undefined}>
      {section !== 'overview' && <div className="admin-section-modal-heading"><div><span>ADMIN WORKSPACE</span><h2 id="admin-workspace-dialog-title">{activeSectionLabel}</h2></div><button type="button" className="admin-section-modal-close" aria-label="Back to admin overview" onClick={returnToOverview}>← <span>Back to overview</span></button></div>}
      {error && <div className="dashboard-alert admin-load-alert" role="alert"><span>{error}</span><button type="button" className="new-btn new-btn-secondary" onClick={() => void load()} disabled={refreshing}>Retry</button></div>}
      {section === 'notifications' ? <AdminNotificationsPanel onOpenRecord={(target) => setSection(target as Section)} /> : section === 'resort-payments' ? <AdminResortPaymentsPage /> : section === 'resorts' ? <AdminResortsPage /> : section === 'famous-places' ? <AdminFamousPlacesPage /> : section === 'resort-enquiries' ? <AdminResortEnquiriesPage /> : section === 'event-enquiries' ? <div className="dashboard-panel admin-accounts-panel">
        <div className="dashboard-panel-heading"><div><h3>Events & Venues enquiries</h3><p>Check the event date with the vendor, then mark availability and set the confirmed booking amount.</p></div><button type="button" className="new-btn new-btn-secondary" onClick={() => void load()} disabled={refreshing}>{refreshing ? 'Refreshing…' : 'Refresh'}</button></div>
        {loading ? <div className="sy-inline-loading" role="status">Loading event enquiries…</div> : eventEnquiries.length === 0 ? <div className="dashboard-empty">No event enquiries yet.</div> : <div className="admin-data-table-wrap"><table className="admin-data-table">
          <thead><tr><th>Enquiry</th><th>Customer</th><th>Event date & location</th><th>Booking amount</th><th>Status & action</th></tr></thead>
          <tbody>{eventEnquiries.map(item => <tr key={item.id}>
            <td><b>{item.referenceId}</b><small>{item.eventCategory} · {item.eventType}</small><small>{item.guestCount ? item.guestCount + ' guests' : 'Guest count not set'}</small></td>
            <td><b>{item.name}</b><small>{item.phone}</small></td>
            <td><b>{formatAdminDate(item.eventDate)} {item.eventTime}</b><small>{item.location}</small></td>
            <td>{item.confirmedAmount ? <><b>₹{item.confirmedAmount.toLocaleString('en-IN')}</b><small>15% advance ₹{(item.confirmedAmount * .15).toLocaleString('en-IN')}</small></> : <span className="admin-table-muted">Not quoted</span>}</td>
            <td><span className="dashboard-status">{item.status}</span>
              <select aria-label={'Update status for ' + item.referenceId} value={item.status} disabled={busyEventId === item.id} onChange={async e => { const status=e.target.value; setBusyEventId(item.id); try { const updated=await eventEnquiriesAPI.updateAdmin(item.id,status,item.confirmedAmount ?? undefined); setEventEnquiries(rows=>rows.map(row=>row.id===item.id?updated:row)); } catch (cause) { setError(cause instanceof Error?cause.message:'Unable to update enquiry.') } finally { setBusyEventId(null) } }}>
                {['New','Checking availability','Available','Not available','Awaiting payment','Cancelled'].map(s=><option key={s}>{s}</option>)}
              </select>
              {(item.status === 'New' || item.status === 'Checking availability') && <input aria-label="Confirmed booking amount" type="number" min="1" step="1" disabled={busyEventId === item.id} placeholder="Booking amount ₹" onBlur={async e=>{const amount=Number(e.target.value);if(!Number.isFinite(amount)||amount<=0){if(e.target.value.trim())setError('Enter a valid booking amount greater than zero.');return;}setBusyEventId(item.id);try{const updated=await eventEnquiriesAPI.updateAdmin(item.id,item.status,amount);setEventEnquiries(rows=>rows.map(row=>row.id===item.id?updated:row));}catch(cause){setError(cause instanceof Error?cause.message:'Unable to save amount.')}finally{setBusyEventId(null)}}}/>}
              <button type="button" className="new-btn new-btn-secondary" disabled={busyEventId === item.id || item.status === 'Awaiting payment'} onClick={async () => {
                if (!window.confirm('Delete event enquiry ' + item.referenceId + '? This cannot be undone.')) return
                setBusyEventId(item.id)
                try { await eventEnquiriesAPI.removeAdmin(item.id); setEventEnquiries(rows => rows.filter(row => row.id !== item.id)); setNotice('Event enquiry deleted.') }
                catch (cause) { setError(cause instanceof Error ? cause.message : 'Unable to delete event enquiry.') }
                finally { setBusyEventId(null) }
              }}>Delete</button>
            </td>
          </tr>)}</tbody>
        </table></div>}

      </div> : section === 'overview' ? <>
        {loading && <div className="sy-inline-loading" role="status">Loading admin overview…</div>}
        <div className="admin-overview-intro">
          <div><h2>Operations overview</h2><p>A live snapshot of Saha-yak marketplace activity and items waiting for review.</p></div>
          <span className="admin-overview-updated">{lastRefreshed ? 'Updated ' + formatAdminDate(lastRefreshed.toISOString(), true) : 'Waiting for first refresh'}</span>
        </div>
        <div className="dashboard-card-grid admin-overview-grid">
          <article className="dashboard-card"><small>Registered users</small><strong>{allUsers.length}</strong><p>{reportData?.users.newThisMonth ?? 0} joined this month</p><button className="new-btn new-btn-secondary" onClick={() => setSection('users')}>View users</button></article>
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
            <button onClick={() => setSection('requests')}><span><b>New service bookings</b><small>Contact customers and assign providers</small></span><strong>{requestStats?.newRequests ?? 0}</strong></button>
          </div>
        </div>
      </> : section === 'users' ? <>
        <div className="dashboard-panel admin-accounts-panel">
          <div className="dashboard-panel-heading"><div><h3>Registered users</h3><p>{visibleUsers.length} of up to {allUsers.length} latest accounts shown (maximum 250 loaded)</p></div></div>
          <div className="admin-management-filters">
            <input aria-label="Search registered users" value={userSearch} onChange={e => setUserSearch(e.target.value)} placeholder="Search latest 250: name, mobile, role or account ID…" />
            <select aria-label="Filter users by role" value={userRoleFilter} onChange={e => setUserRoleFilter(e.target.value)}>
              {['All', 'Customer', 'Provider', 'Seller', 'Agent', 'Buyer'].map(role => <option key={role}>{role}</option>)}
            </select>
          </div>
          {loading ? <div className="sy-inline-loading" role="status">Loading registered users…</div> : visibleUsers.length ? <div className="admin-data-table-wrap"><table className="admin-data-table">
            <thead><tr><th>User</th><th>Mobile</th><th>Roles</th><th>Joined</th><th>Account</th></tr></thead>
            <tbody>{visibleUsers.map(user => <tr key={user.firebaseUid}>
              <td><b>{user.displayName || 'Unnamed user'}</b><small>UID: {user.firebaseUid.slice(0, 10)}…</small></td>
              <td>{user.phone || '—'}</td>
              <td>{user.roles.length ? user.roles.map(role => <span className="admin-table-tag" key={role}>{role}</span>) : <span className="admin-table-muted">No role selected</span>}</td>
              <td>{formatAdminDate(user.createdAt)}</td>
              <td><span className="dashboard-status active">Registered</span>{(user.roles.includes('Seller') || user.roles.includes('Agent')) && <small>Seller: {user.sellerVerificationStatus}</small>}</td>
            </tr>)}</tbody>
          </table></div> : <div className="dashboard-empty"><b>No matching users</b><p>Try another search or role filter.</p></div>}

        </div>
        <p className="dashboard-note">This section is read-only. Seller and provider verification and suspension controls remain in their dedicated sections.</p>
      </> : section === 'reports' ? <>
        <div className="admin-overview-intro"><div><h2>Marketplace reports</h2><p>Current totals and status breakdowns from Saha-yak records.</p></div><span className="admin-overview-updated">{reportData ? `Updated ${formatAdminDate(reportData.generatedAt, true)}` : 'Loading report'}</span></div>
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
        {loading && <div className="sy-inline-loading" role="status">Loading reports…</div>}{!loading && !reportData && <div className="dashboard-empty"><b>Reports are unavailable</b><p>Try refreshing the admin data.</p><button type="button" className="new-btn new-btn-secondary" onClick={() => void load()}>Retry reports</button></div>}
      </> : section === 'activity' ? <>
        <div className="dashboard-panel admin-accounts-panel">
          <div className="dashboard-panel-heading"><div><h3>Admin activity history</h3><p>Recent administrative actions recorded by Saha-yak.</p></div><span className="admin-overview-updated">{activityRows.length} event(s)</span></div>
          {loading ? <div className="sy-inline-loading" role="status">Loading activity history…</div> : activityRows.length ? <div className="admin-activity-list">{activityRows.map(item => <article className="admin-activity-item" key={item.id}>
            <span className="admin-activity-dot" />
            <div><b>{item.action}</b><p>{item.summary}</p><small>{item.entityType} · {item.entityId} · Admin {item.actorFirebaseUid.slice(0, 9)}…</small></div>
            <time>{formatAdminDate(item.createdAt, true)}</time>
          </article>)}</div> : <div className="dashboard-empty"><b>No admin actions recorded yet</b><p>New provider, seller, property and booking changes will appear here.</p></div>}
        </div>
      </> : section === 'buyer-enquiries' ? <>
        <div className="dashboard-panel admin-accounts-panel">
          <div className="dashboard-panel-heading"><div><h3>Property buyer enquiries</h3><p>{buyerEnquiries.length} requirement(s) submitted through the public buyer form.</p></div><button type="button" className="new-btn new-btn-secondary" onClick={() => void load()} disabled={refreshing}>{refreshing ? 'Refreshing…' : '↻ Refresh'}</button></div>
          {loading ? <div className="sy-inline-loading" role="status">Loading buyer enquiries…</div> : buyerEnquiries.length ? <div className="dashboard-list">{buyerEnquiries.map(item => <article className="dashboard-list-item admin-account-row" key={item.id}>
            <div className="admin-account-main"><span className="admin-account-avatar">⌂</span><div className="admin-account-info">
              <b>{item.name} <small>· {item.referenceId}</small></b>
              <small>Phone: <a href={'tel:' + item.phone}>{item.phone}</a>{item.whatsApp ? <> · WhatsApp: <a href={'https://wa.me/' + item.whatsApp.replace(/\D/g, '')} target="_blank" rel="noreferrer">{item.whatsApp}</a></> : null}</small>
              <small>Looking for: {item.landType} · Location: {item.preferredLocation}</small>
              <small>Size: {[item.landArea, item.landAreaUnit].filter(Boolean).join(' ') || 'Not specified'} · Budget: {item.budget || 'Not specified'}</small>
              <small>Purpose: {item.purpose || 'Not specified'} · Submitted: {new Date(item.createdAt).toLocaleString('en-IN')}</small>
              {item.notes && <small>Additional details: {item.notes}</small>}
            </div></div>
            <div className="admin-account-controls"><span className={'dashboard-status ' + item.status.toLowerCase()}>{item.status}</span>
              <select aria-label={'Update status for ' + item.referenceId} value={item.status} disabled={busyEnquiryId === item.id} onChange={async event => {
                const status = event.target.value as 'New' | 'Contacted' | 'Interested' | 'Closed'
                setBusyEnquiryId(item.id); setError(''); setNotice('')
                try { await landBuyerRequirementsAPI.updateAdminStatus(item.id, status); setBuyerEnquiries(rows => rows.map(row => row.id === item.id ? { ...row, status } : row)); setNotice('Enquiry ' + item.referenceId + ' updated.') }
                catch (cause) { setError(cause instanceof Error ? cause.message : 'Unable to update enquiry status.') }
                finally { setBusyEnquiryId(null) }
              }}><option value="New">New</option><option value="Contacted">Contacted</option><option value="Interested">Interested</option><option value="Closed">Closed</option></select>
              <button type="button" className="new-btn new-btn-secondary" disabled={busyEnquiryId === item.id} onClick={async () => {
                if (!window.confirm('Delete buyer enquiry ' + item.referenceId + '? This cannot be undone.')) return
                setBusyEnquiryId(item.id); setError(''); setNotice('')
                try { await landBuyerRequirementsAPI.removeAdmin(item.id); setBuyerEnquiries(rows => rows.filter(row => row.id !== item.id)); setNotice('Buyer enquiry deleted.') }
                catch (cause) { setError(cause instanceof Error ? cause.message : 'Unable to delete buyer enquiry.') }
                finally { setBusyEnquiryId(null) }
              }}>Delete</button>
            </div>
          </article>)}</div> : <div className="dashboard-empty"><b>No buyer enquiries yet</b><p>New submissions from the homepage form will appear here.</p></div>}
        </div>
      </> : section === 'activities' ? <AdminActivitiesPage /> : section === 'visitors' ? <VisitorInsightsPage /> : section === 'live-updates' ? <AdminLiveUpdatesPage /> : section === 'catalogue' ? <AdminServiceCataloguePage /> : section === 'properties' ? <AdminPropertyManagementPage /> : section === 'requests' ? <AdminServiceRequestsPage /> : <>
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
        {loading ? <div className="sy-inline-loading" role="status">Loading marketplace accounts…</div> : visibleRows.length ? <div className="admin-data-table-wrap"><table className="admin-data-table">
          <thead><tr><th>Account</th><th>Mobile</th><th>{section === 'sellers' ? 'Listings' : 'Service & coverage'}</th><th>Verification</th><th>Account status</th><th>Actions</th></tr></thead>
          <tbody>{visibleRows.map(renderRow)}</tbody>
        </table></div> : <div className="dashboard-empty"><span>🔎</span><b>No matching accounts</b><p>Try changing the search text or status filter.</p></div>}
      </div>
      <p className="dashboard-note">Account actions are saved to the Saha-yak backend. Only authenticated administrators can access these endpoints.</p>
      </>}
      </div></Suspense>

  return <section className="new-inner-page">
    <div ref={adminShellRef} className={`dashboard-shell admin-management-shell${darkMode ? " admin-theme-dark" : ""}`}>
      <div className="dashboard-heading admin-topbar">
        <div><span className="new-eyebrow"><i />SAHAYAK ADMINISTRATION</span><h1>Admin workspace</h1><p>One place to oversee marketplace activity and daily operations.</p></div>
        <div className="admin-heading-actions">
          <span className="admin-refresh-meta">{lastRefreshed ? `Updated ${lastRefreshed.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}` : 'Live workspace'}</span>
          <button className="new-btn new-btn-secondary admin-notification-shortcut" type="button" onClick={() => setSection('notifications')}>♢ Notifications {unreadNotifications > 0 && <b>{unreadNotifications}</b>}</button>
          <button className="admin-theme-toggle" type="button" aria-label={darkMode ? 'Switch to light theme' : 'Switch to dark theme'} aria-pressed={darkMode} onClick={() => setDarkMode(value => !value)}><span>{darkMode ? '☀️' : '◐'}</span><span>{darkMode ? 'Light' : 'Dark'}</span></button>
          <button type="button" className="new-btn new-btn-secondary" onClick={() => void load()} disabled={refreshing} aria-busy={refreshing}>{refreshing ? 'Refreshing…' : '↻ Refresh data'}</button>
          {adminAPI.isSignedIn() && <button className="new-btn new-btn-secondary" type="button" onClick={() => { adminAPI.logout(); sessionStorage.removeItem('sahayak-welcome-session-complete'); localStorage.removeItem('sahayak-welcome-complete'); localStorage.removeItem('sahayak-guest-name'); window.location.assign('/') }}>Sign out</button>}
        </div>
      </div>
      <section className="admin-command-banner admin-command-banner-compact" aria-label="Admin workspace summary">
        <div className="admin-command-copy">
          <span className="admin-command-kicker"><i /> CONTROL CENTRE</span>
          <h2>Good to see you. <em>Here’s your marketplace at a glance.</em></h2>
          <p>Review accounts, property listings, bookings and buyer enquiries from one streamlined workspace.</p>
        </div>
        <div className="admin-command-glance">
          <div><span>♙</span><small>Users</small><b>{allUsers.length}</b></div>
          <div><span>⌂</span><small>Properties</small><b>{propertyListings.length}</b></div>
          <div><span>⌕</span><small>New leads</small><b>{buyerEnquiries.filter(item => item.status === 'New').length}</b></div>
        </div>
      </section>
      <div className="admin-workspace-layout">
      <nav className="admin-navigation" aria-label="Admin tools">
        {adminNavigation.map(group => <section className="admin-navigation-group" key={group.title}>
          <h2>{group.title}</h2>
          <div>{group.items.map(item => {
            const count = item.section === 'notifications' ? unreadNotifications : item.section === 'users' ? allUsers.length : item.section === 'sellers' ? sellerCounts.all : item.section === 'providers' ? providerCounts.all : item.section === 'buyer-enquiries' ? buyerEnquiries.filter(row => row.status === 'New').length : item.section === 'event-enquiries' ? eventEnquiries.filter(row => ['New','Checking availability'].includes(row.status)).length : null
            return <button key={item.section} type="button" className={section === item.section ? 'active' : ''} aria-current={section === item.section ? 'page' : undefined} onClick={() => {
              setSection(item.section)
              if (item.section === 'sellers' || item.section === 'providers' || item.section === 'properties' || item.section === 'requests' || item.section === 'event-enquiries') { setFilter('All'); setSearch('') }
            }}>
              <span className="admin-navigation-icon" aria-hidden="true">{item.icon}</span><span>{item.label}</span>{count !== null && <small>{count}</small>}
            </button>
          })}</div>
        </section>)}
      </nav>
      {section !== 'overview' ? createPortal(workspaceContent, document.body) : workspaceContent}
      </div>
      {showScrollTop && <button type="button" className="admin-scroll-top" onClick={() => window.scrollTo({ top: 0, left: 0, behavior: 'instant' })} aria-label="Back to top">↑ <span>Top</span></button>}
    </div>
  </section>
}
