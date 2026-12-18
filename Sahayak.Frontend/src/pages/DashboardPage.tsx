import { useEffect, useMemo, useRef, useState } from 'react'
import { dashboardAPI, marketplaceAPI, requestsAPI, type DashboardPropertyActivity, type PropertyListing, type ServiceRequest } from '../services/api'
import { getCurrentFirebaseUser } from '../services/firebaseAuth'
import { useLanguage } from '../contexts/LanguageContext'
import AdminManagementPage from './AdminManagementPage'
import LoadingSkeleton from '../components/LoadingSkeleton'
import { showToast } from '../services/uiFeedback'

type Role = 'Customer' | 'Provider' | 'Buyer' | 'Seller' | 'Agent'

const roleLabels: Record<Role, { title: string; intro: string }> = {
  Customer: { title: 'Customer workspace', intro: 'Book help, follow your service journey and manage your requests.' },
  Provider: { title: 'Service partner workspace', intro: 'Set up your service profile and get ready to receive local work.' },
  Buyer: { title: 'Property buyer workspace', intro: 'Explore verified listings and keep your property search moving.' },
  Seller: { title: 'Property owner workspace', intro: 'Create listings and track their review and publication status.' },
  Agent: { title: 'Property agent workspace', intro: 'Manage your property activity and help clients find the right property.' }
}

export default function DashboardPage({ onNavigate, selectedLocation }: { onNavigate: (page: string) => void; selectedLocation: string }) {
  const { lang } = useLanguage()
  const kn = lang === 'kn'
  const [profile, setProfile] = useState<{ displayName: string; phone: string; roles: string[] } | null>(null)
  const [properties, setProperties] = useState<PropertyListing[]>([])
  const [serviceRequests, setServiceRequests] = useState<ServiceRequest[]>([])
  const [providerJobs, setProviderJobs] = useState<ServiceRequest[]>([])
  const [providerAvailable, setProviderAvailable] = useState(true)
  const [refreshingProviderJobs, setRefreshingProviderJobs] = useState(false)
  const [busyJobId, setBusyJobId] = useState<number | null>(null)
  const [refreshingRequests, setRefreshingRequests] = useState(false)
  const [propertyEnquiries, setPropertyEnquiries] = useState<DashboardPropertyActivity[]>([])
  const [propertyVisits, setPropertyVisits] = useState<DashboardPropertyActivity[]>([])
  const [providerVerification, setProviderVerification] = useState('Pending')
  const [providerStatus, setProviderStatus] = useState('Active')
  const [activeRole, setActiveRole] = useState<Role | ''>(() => localStorage.getItem('sahayak-active-role') as Role | '' || '')
  const [customerFilter, setCustomerFilter] = useState<'All' | 'Active' | 'Completed' | 'Cancelled'>('All')
  const [pendingRole, setPendingRole] = useState<Role | ''>('')
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [category, setCategory] = useState('Electrical')
  const [serviceAreas, setServiceAreas] = useState(selectedLocation)
  const [bio, setBio] = useState('')
  const [isAdmin, setIsAdmin] = useState(false)
  const touchStartY = useRef<number | null>(null)

  useEffect(() => {
    let active = true
    const load = async () => {
      try {
        const user = getCurrentFirebaseUser()
        if (!user) throw new Error('Please sign in with your mobile number to view your dashboard.')
        const token = await user.getIdTokenResult(true)
        if (token.claims.admin === true) {
          if (active) setIsAdmin(true)
          return
        }
        const [account, ownProperties] = await Promise.all([
          marketplaceAPI.getMyProfile(),
          marketplaceAPI.getMyProperties()
        ])
        if (!active) return
        setProfile({ displayName: account.displayName, phone: account.phone, roles: account.roles })
        setProperties(ownProperties)
        const allowed = account.roles.filter((role): role is Role => ['Customer', 'Provider', 'Buyer', 'Seller', 'Agent'].includes(role))
        setActiveRole(current => { const saved = localStorage.getItem('sahayak-active-role') as Role | null; const next = current && allowed.includes(current) ? current : saved && allowed.includes(saved) ? saved : allowed[0] || ''; if (next) localStorage.setItem('sahayak-active-role', next); return next })
      } catch (cause) {
        if (active) setError(cause instanceof Error ? cause.message : 'Unable to load your account.')
      } finally {
        if (active) setLoading(false)
      }
    }
    void load()
    return () => { active = false }
  }, [])

  useEffect(() => {
    let active = true
    if (!profile || !activeRole) return
    const loadWorkspace = async () => {
      try {
        if (activeRole === 'Customer') {
          const rows = await requestsAPI.getMine()
          if (active) setServiceRequests(rows)
        } else if (activeRole === 'Provider') {
          const [provider, jobs] = await Promise.all([
            dashboardAPI.getProviderProfile().catch(() => null),
            requestsAPI.getProviderMine()
          ])
          if (!active) return
          if (provider) {
            setCategory(provider.primaryCategory || 'Electrical')
            setServiceAreas(JSON.parse(provider.serviceAreasJson || '[]').join(', '))
            setBio(provider.bio || '')
            setProviderVerification(provider.verificationStatus)
            setProviderStatus(provider.status)
            setProviderAvailable(provider.isAvailable)
          } else {
            setProviderVerification('Pending')
            setProviderStatus('Profile not submitted')
          }
          setProviderJobs(jobs)
        } else if (activeRole === 'Buyer') {
          const [enquiries, visits] = await Promise.all([
            dashboardAPI.getMyPropertyEnquiries(),
            dashboardAPI.getMyPropertyVisits()
          ])
          if (active) { setPropertyEnquiries(enquiries); setPropertyVisits(visits) }
        } else if (activeRole === 'Seller' || activeRole === 'Agent') {
          const [enquiries, visits] = await Promise.all([
            dashboardAPI.getReceivedPropertyEnquiries(),
            dashboardAPI.getReceivedPropertyVisits()
          ])
          if (active) { setPropertyEnquiries(enquiries); setPropertyVisits(visits) }
        }
      } catch (cause) {
        if (active) setError(cause instanceof Error ? cause.message : 'Unable to load this workspace.')
      }
    }
    void loadWorkspace()
    return () => { active = false }
  }, [profile, activeRole])

  const roles = useMemo(() => (profile?.roles || []).filter((role): role is Role => ['Customer', 'Provider', 'Buyer', 'Seller', 'Agent'].includes(role)), [profile])
  const customerBookings = useMemo(() => serviceRequests.filter(item => {
    if (customerFilter === 'All') return true
    if (customerFilter === 'Active') return !['Completed', 'Cancelled'].includes(item.status)
    return item.status === customerFilter
  }), [serviceRequests, customerFilter])
  const customerActiveCount = serviceRequests.filter(item => !['Completed', 'Cancelled'].includes(item.status)).length
  const customerCompletedCount = serviceRequests.filter(item => item.status === 'Completed').length
  useEffect(() => { if (message) showToast(message, 'success') }, [message])
  const refreshServiceRequests = async () => {
    setRefreshingRequests(true)
    setError('')
    try {
      const rows = await requestsAPI.getMine()
      setServiceRequests(rows)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Unable to refresh your bookings.')
    } finally {
      setRefreshingRequests(false)
    }
  }

  const addRole = async () => {
    if (!pendingRole || !profile) return
    setError('')
    setMessage('')
    setSaving(true)
    const backendRole: Record<Role, string> = { Customer: 'Customer', Provider: 'Provider', Buyer: 'Buyer', Seller: 'Seller', Agent: 'Agent' }
    try {
      await marketplaceAPI.saveUser({
        phone: profile.phone,
        displayName: profile.displayName,
        preferredLanguage: lang,
        roles: [backendRole[pendingRole]]
      })
      setProfile(current => current ? { ...current, roles: [...current.roles, backendRole[pendingRole]] } : current)
      setActiveRole(pendingRole)
      setPendingRole('')
      setMessage('The additional role has been added to your account.')
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Unable to add this role.')
    } finally {
      setSaving(false)
    }
  }

  const refreshProviderJobs = async () => {
    setRefreshingProviderJobs(true)
    setError('')
    try { setProviderJobs(await requestsAPI.getProviderMine()) }
    catch (cause) { setError(cause instanceof Error ? cause.message : 'Unable to refresh assigned jobs.') }
    finally { setRefreshingProviderJobs(false) }
  }

  const toggleProviderAvailability = async () => {
    const next = !providerAvailable
    setSaving(true); setError(''); setMessage('')
    try {
      const result = await dashboardAPI.setProviderAvailability(next)
      setProviderAvailable(result.isAvailable)
      setMessage(next ? 'You are now marked available for new assignments.' : 'You are now marked unavailable for new assignments.')
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Unable to update availability.') }
    finally { setSaving(false) }
  }

  const updateProviderJobStatus = async (job: ServiceRequest, status: 'In Progress' | 'Completed') => {
    setBusyJobId(job.id); setError(''); setMessage('')
    try {
      const updated = await requestsAPI.updateProviderStatus(job.id, status)
      setProviderJobs(current => current.map(item => item.id === job.id ? updated : item))
      setMessage(`Booking ${job.referenceId} updated to ${status}.`)
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Unable to update job status.') }
    finally { setBusyJobId(null) }
  }

  const saveProvider = async () => {
    setError('')
    setMessage('')
    setSaving(true)
    try {
      const user = getCurrentFirebaseUser()
      await marketplaceAPI.upsertProvider({
        displayName: profile?.displayName || user?.displayName || 'Saha-yak partner',
        primaryCategory: category,
        serviceAreas: serviceAreas.split(',').map(value => value.trim()).filter(Boolean),
        bio
      })
      setMessage('Your service partner profile has been saved.')
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Unable to save provider details.')
    } finally {
      setSaving(false)
    }
  }

  if (loading) return <section className="new-inner-page"><div className="dashboard-shell"><p>{kn ? 'ನಿಮ್ಮ ಖಾತೆಯನ್ನು ಲೋಡ್ ಮಾಡಲಾಗುತ್ತಿದೆ…' : 'Loading your Saha-yak account…'}</p><LoadingSkeleton rows={5} card /></div></section>
  if (error && !profile) return <section className="new-inner-page"><div className="dashboard-shell"><div className="dashboard-alert" role="alert">{error}</div><button className="new-btn new-btn-primary" onClick={() => onNavigate('onboarding')}>Verify phone / sign in</button></div></section>

  const current = activeRole ? roleLabels[activeRole] : null
  const handlePullRefreshEnd = (endY: number) => {
    const startY = touchStartY.current
    touchStartY.current = null
    if (startY === null || endY - startY < 75 || window.scrollY > 0) return
    if (activeRole === 'Customer') void refreshServiceRequests()
    else if (activeRole === 'Provider') void refreshProviderJobs()
  }
  if (isAdmin) return <AdminManagementPage />
  return <section className="new-inner-page">
    <div className={`dashboard-shell ${activeRole === 'Customer' ? 'customer-dashboard' : ''}`} onTouchStart={event => { touchStartY.current = event.touches[0]?.clientY ?? null }} onTouchEnd={event => handlePullRefreshEnd(event.changedTouches[0]?.clientY ?? 0)}>
      <div className="dashboard-heading">
        <div><span className="new-eyebrow"><i />{kn ? 'ನನ್ನ ಸಹಾಯಕ ಖಾತೆ' : 'MY SAHAYAK ACCOUNT'}</span><h1>{activeRole === 'Customer' ? (kn ? 'ನಿಮ್ಮ ಸಹಾಯಕ' : 'Your Saha-yak') : (kn ? 'ನಿಮ್ಮ ಡ್ಯಾಶ್‌ಬೋರ್ಡ್' : 'Your dashboard')}</h1><p>{activeRole === 'Customer' ? (kn ? 'ನಿಮ್ಮ ಮನೆಯ ಕೆಲಸಗಳು ಮತ್ತು ಬುಕ್ಕಿಂಗ್‌ಗಳು ಒಂದೇ ಸ್ಥಳದಲ್ಲಿ.' : 'Your home services, bookings and updates in one place.') : (kn ? 'ನಿಮ್ಮ ಸೇವೆಗಳು ಮತ್ತು ಆಸ್ತಿ ಚಟುವಟಿಕೆ ಒಂದೇ ಸ್ಥಳದಲ್ಲಿ.' : 'Your services and property activity, all in one place.')}</p></div>
        <div className="dashboard-profile-chip"><span>{(profile?.displayName || 'S').slice(0,1).toUpperCase()}</span><div><b>{profile?.displayName}</b><small>{profile?.phone}</small></div></div>
      </div>

      {error && <div className="dashboard-alert" role="alert">{error}</div>}
      {message && <div className="dashboard-success" role="status">{message}</div>}

      <div className="dashboard-role-bar">
        <label htmlFor="dashboard-role">{kn ? 'ನಿಮ್ಮ ಕಾರ್ಯಸ್ಥಳ' : 'Choose your workspace'}</label>
        <select id="dashboard-role" value={activeRole} onChange={event => { const role = event.target.value as Role; setActiveRole(role); localStorage.setItem('sahayak-active-role', role) }}>
          {roles.map(role => <option key={role} value={role}>{role}</option>)}
        </select>
        <small>{roles.length > 1 ? 'Your account supports multiple roles. Switch workspace any time.' : 'Your workspace is based on the role saved to your account.'}</small>
      </div>
      <div className="dashboard-add-role">
        <div><b>Add another role</b><small>Use the same verified phone account for more than one Saha-yak service.</small></div>
        <select aria-label="Additional role" value={pendingRole} onChange={event => setPendingRole(event.target.value as Role | '')}>
          <option value="">Choose a role</option>
          {(['Customer','Provider','Buyer','Seller','Agent'] as Role[]).filter(role => !roles.includes(role)).map(role => <option key={role} value={role}>{role}</option>)}
        </select>
        <button className="new-btn new-btn-secondary" disabled={!pendingRole || saving} onClick={() => void addRole()}>{saving ? 'Saving…' : 'Add role'}</button>
      </div>

      {activeRole === 'Customer' ? <section className="customer-hero">
        <div className="customer-hero-copy">
          <span className="customer-hero-kicker"><i /> YOUR HOME, IN GOOD HANDS</span>
          <h2>Welcome back, {(profile?.displayName || 'there').trim().split(/\s+/)[0]}<span>.</span></h2>
          <p>From quick fixes to everyday help, keep every service request moving with Saha-yak.</p>
          <div className="customer-hero-actions">
            <button className="customer-primary-action" onClick={() => onNavigate('request')}><span>＋</span> Book a service</button>
            <button className="customer-secondary-action" onClick={() => onNavigate('services')}>Explore services <span>↗</span></button>
          </div>
        </div>
        <div className="customer-hero-visual" aria-hidden="true">
          <div className="customer-orbit customer-orbit-one" />
          <div className="customer-orbit customer-orbit-two" />
          <div className="customer-home-mark">⌂</div>
          <div className="customer-hero-note"><span>✦</span><div><b>Local help, made simple</b><small>One place for every little task</small></div></div>
        </div>
      </section> : current && <div className="dashboard-welcome"><span className="dashboard-welcome-icon">{activeRole === 'Provider' ? '🧰' : activeRole === 'Buyer' ? '🔎' : activeRole === 'Seller' ? '🏡' : '🤝'}</span><div><h2>{current.title}</h2><p>{current.intro}</p></div></div>}

      {activeRole === 'Customer' && <>
        <section className="customer-stat-grid" aria-label="Booking summary">
          <article className="customer-stat-card"><span className="customer-stat-icon customer-stat-icon-total">▤</span><div><small>Total bookings</small><strong>{serviceRequests.length}</strong><span>All your requests</span></div></article>
          <article className="customer-stat-card"><span className="customer-stat-icon customer-stat-icon-active">◷</span><div><small>In progress</small><strong>{customerActiveCount}</strong><span>Requests being handled</span></div></article>
          <article className="customer-stat-card"><span className="customer-stat-icon customer-stat-icon-done">✓</span><div><small>Completed</small><strong>{customerCompletedCount}</strong><span>Successfully finished</span></div></article>
        </section>
        <section className="customer-shortcuts" aria-label="Quick actions">
          <button className="customer-shortcut-card customer-shortcut-service" onClick={() => onNavigate('request')}>
            <span className="customer-shortcut-symbol">✳</span><span className="customer-shortcut-copy"><b>Need a hand at home?</b><small>Tell us what needs fixing. We’ll help you take it from there.</small><strong>Start a service request <i>↗</i></strong></span>
          </button>
          <button className="customer-shortcut-card customer-shortcut-area" onClick={() => onNavigate('services')}>
            <span className="customer-shortcut-symbol">⌖</span><span className="customer-shortcut-copy"><b>Services around you</b><small>Discover available help near <strong>{selectedLocation || 'your selected location'}</strong>.</small><strong>Explore local services <i>↗</i></strong></span>
          </button>
        </section>
        <section className="customer-bookings-panel">
          <div className="customer-bookings-heading">
            <div><span className="customer-section-kicker">YOUR ACTIVITY</span><h3>Service bookings</h3><p>Stay in the loop from request to completion.</p></div>
            <button className="customer-refresh-button" onClick={() => void refreshServiceRequests()} disabled={refreshingRequests}><span className={refreshingRequests ? 'is-spinning' : ''}>↻</span> {refreshingRequests ? 'Updating…' : 'Refresh'}</button>
          </div>
          <div className="customer-booking-toolbar">
            <div className="customer-filter-tabs" role="group" aria-label="Filter bookings">
              {(['All', 'Active', 'Completed', 'Cancelled'] as const).map(filter => <button key={filter} className={customerFilter === filter ? 'active' : ''} aria-pressed={customerFilter === filter} onClick={() => setCustomerFilter(filter)}>{filter}<span>{filter === 'All' ? serviceRequests.length : filter === 'Active' ? customerActiveCount : serviceRequests.filter(item => item.status === filter).length}</span></button>)}
            </div>
            <span className="customer-booking-count">{customerBookings.length} {customerBookings.length === 1 ? 'booking' : 'bookings'}</span>
          </div>
          {serviceRequests.length === 0 ? <div className="customer-empty-state"><span>✳</span><b>Your next task starts here</b><p>You haven’t booked a service yet. Find the help you need and we’ll keep every update here.</p><button className="customer-primary-action" onClick={() => onNavigate('request')}>Book your first service <span>↗</span></button></div> :
          customerBookings.length === 0 ? <div className="customer-filter-empty"><b>No {customerFilter.toLowerCase()} bookings</b><span>Try another filter to see your service activity.</span></div> :
            <div className="dashboard-booking-list">{customerBookings.map(item => {
              const stages = ['New', 'Contacted', 'Assigned', 'In Progress', 'Completed']
              const currentStage = stages.indexOf(item.status)
              const cancelled = item.status === 'Cancelled'
              return <article className="dashboard-booking-card" key={item.id}>
                <div className="dashboard-booking-header">
                  <div><span className="dashboard-booking-reference">{item.referenceId}</span><h4>{item.category}</h4><p>{item.selectedServices.join(', ')}</p></div>
                  <span className={'dashboard-status ' + item.status.toLowerCase().replace(/ /g, '-')}>{item.status}</span>
                </div>
                <div className="dashboard-booking-meta"><span>📍 {item.area}, {item.city}</span><span>Booked {new Date(item.submittedAt).toLocaleDateString()}</span></div>
                {cancelled ? <div className="dashboard-booking-cancelled">This booking has been cancelled. Contact Saha-yak support if you need help.</div> :
                  <ol className="booking-progress" aria-label={'Booking progress: ' + item.status}>
                    {stages.map((stage, index) => <li className={index < currentStage ? 'complete' : index === currentStage ? 'current' : ''} key={stage}>
                      <span className="booking-progress-dot">{index < currentStage ? '✓' : index + 1}</span><span>{stage}</span>
                    </li>)}
                  </ol>}
                <div className="dashboard-booking-footer">
                  <span>{item.updatedAt ? 'Last updated ' + new Date(item.updatedAt).toLocaleString() : 'Status updates will appear here.'}</span>
                  <span>{item.preferredDate ? 'Preferred: ' + new Date(item.preferredDate).toLocaleDateString() : 'Flexible date'}{item.preferredTime ? ' · ' + item.preferredTime : ''}</span>
                </div>
              </article>
            })}</div>}
        </section>
      </>}

      {activeRole === 'Provider' && <>
        <div className="dashboard-card-grid">
          <article className="dashboard-card"><small>Verification</small><strong>{providerVerification}</strong><p>Your profile must be verified before jobs can be assigned.</p></article>
          <article className="dashboard-card"><small>Account status</small><strong>{providerStatus}</strong><p>Only active providers can receive assignments.</p></article>
          <article className="dashboard-card"><small>Availability</small><strong>{providerAvailable ? 'Available' : 'Unavailable'}</strong><p>{providerAvailable ? 'Eligible for new job assignments.' : 'You will not appear in the admin assignment list.'}</p><button className="new-btn new-btn-secondary" disabled={saving || providerStatus === 'Suspended'} onClick={() => void toggleProviderAvailability()}>{saving ? 'Saving…' : providerAvailable ? 'Set unavailable' : 'Set available'}</button></article>
        </div>
        <div className="dashboard-panel">
          <h3>Your service partner profile</h3>
          <p>Keep your service category, coverage areas and introduction up to date.</p>
          <label>Primary service category<select value={category} onChange={event => setCategory(event.target.value)}>{['Electrical','Plumbing','AC & Appliance Repair','Home Cleaning','Carpentry','Painting & Home Maintenance','Vehicle Care','Gardening','Education & Personal Assistance','Moving & Shifting'].map(item => <option key={item}>{item}</option>)}</select></label>
          <label>Service areas <input value={serviceAreas} onChange={event => setServiceAreas(event.target.value)} placeholder="Kumta, Honnavar, Gokarna"/></label>
          <label>About your service<textarea rows={4} maxLength={1000} value={bio} onChange={event => setBio(event.target.value)} placeholder="Describe your experience and skills."/></label>
          <button className="new-btn new-btn-primary" disabled={saving} onClick={() => void saveProvider()}>{saving ? 'Saving…' : 'Save provider profile'}</button>
        </div>
        <div className="dashboard-panel">
          <div className="dashboard-panel-heading"><div><h3>Assigned jobs</h3><p>Customer requests assigned to your provider account.</p></div><button className="new-btn new-btn-secondary" onClick={() => void refreshProviderJobs()} disabled={refreshingProviderJobs}>{refreshingProviderJobs ? 'Refreshing…' : '↻ Refresh jobs'}</button></div>
          {providerJobs.length === 0 ? <div className="dashboard-empty"><span>🧰</span><b>No jobs assigned yet</b><p>When an administrator assigns a verified booking to you, it will appear here.</p></div> :
            <div className="dashboard-list">{providerJobs.map(job => <article className="dashboard-list-item provider-job-card" key={job.id}>
              <div className="admin-account-info"><b>{job.category} · {job.referenceId}</b><small>{job.selectedServices.join(', ') || 'Service details not specified'}</small><small>Customer: {job.name} · {job.phone}</small><small>Address: {[job.floor, job.building, job.street, job.area, job.city, job.pinCode].filter(Boolean).join(', ')}</small><small>{job.landmark ? 'Landmark: ' + job.landmark : ''}</small><small>{job.preferredDate || 'Flexible date'} · {job.preferredTime || 'Any time'}</small>{job.notes && <small>Customer notes: {job.notes}</small>}</div>
              <div className="admin-account-controls"><span className={`dashboard-status ${job.status.toLowerCase().replace(/ /g, '-')}`}>{job.status}</span>{job.status !== 'Completed' && job.status !== 'Cancelled' && <select aria-label={`Update job status for ${job.referenceId}`} value={job.status === 'In Progress' ? 'In Progress' : 'Assigned'} disabled={busyJobId === job.id} onChange={event => void updateProviderJobStatus(job, event.target.value as 'In Progress' | 'Completed')}><option value="Assigned" disabled>Assigned</option><option value="In Progress">In Progress</option><option value="Completed">Completed</option></select>}</div>
            </article>)}</div>}
        </div>
      </>}

      {activeRole === 'Buyer' && <>
        <div className="dashboard-card-grid">
          <article className="dashboard-card"><span>🏘️</span><h3>Find your next property</h3><p>Search published land, plots, homes and commercial listings in your preferred area.</p><button className="new-btn new-btn-primary" onClick={() => onNavigate('property')}>Explore properties →</button></article>
          <article className="dashboard-card"><span>📅</span><h3>Property activity</h3><p>Track enquiries and visit requests submitted from this account.</p><button className="new-btn new-btn-secondary" onClick={() => onNavigate('property')}>Browse listings →</button></article>
        </div>
        <div className="dashboard-panel"><div className="dashboard-panel-heading"><div><h3>My property enquiries</h3><p>Responses to your property enquiries will be reflected here.</p></div></div>
          {propertyEnquiries.length === 0 ? <div className="dashboard-empty"><b>No enquiries yet</b><p>Enquire about a published property to see it here.</p></div> : <div className="dashboard-list">{propertyEnquiries.map(x => <article className="dashboard-list-item" key={x.id}><div><b>{x.propertyTitle}</b><small>{x.propertyReference} · {x.message || 'No message'}</small></div><span className="dashboard-status">{x.status}</span></article>)}</div>}
        </div>
        <div className="dashboard-panel"><div className="dashboard-panel-heading"><div><h3>My property visits</h3><p>Your requested property visits.</p></div></div>
          {propertyVisits.length === 0 ? <div className="dashboard-empty"><b>No visits requested yet</b><p>Request a visit from a property listing to track it here.</p></div> : <div className="dashboard-list">{propertyVisits.map(x => <article className="dashboard-list-item" key={x.id}><div><b>{x.propertyTitle}</b><small>{x.propertyReference} · {x.preferredDate ? new Date(x.preferredDate).toLocaleDateString() : 'Date not set'} · {x.preferredTime}</small></div><span className="dashboard-status">{x.status}</span></article>)}</div>}
        </div>
      </>}

      {(activeRole === 'Seller' || activeRole === 'Agent') && <div className="dashboard-panel">
        <div className="dashboard-panel-heading"><div><h3>{activeRole === 'Seller' ? 'Your property listings' : 'Your property workspace'}</h3><p>Listings submitted from this account, including items awaiting review.</p></div><button className="new-btn new-btn-primary" onClick={() => onNavigate('property')}>Add property +</button></div>
        {properties.length === 0 ? <div className="dashboard-empty"><span>🏡</span><b>No property listings yet</b><p>Create your first listing. New submissions are sent for review before publication.</p></div> : <div className="dashboard-list">
          {properties.map(item => <article className="dashboard-list-item" key={item.id}><div><b>{item.title}</b><small>{item.propertyType} · {item.locality}, {item.city} · {item.referenceId}</small></div><div className="dashboard-list-meta"><strong>₹{Number(item.price).toLocaleString('en-IN')}</strong><span className={'dashboard-status ' + item.status.toLowerCase()}>{item.status}</span></div></article>)}
        </div>}
      </div>}

      {(activeRole === 'Seller' || activeRole === 'Agent') && <>
        <div className="dashboard-panel"><div className="dashboard-panel-heading"><div><h3>Property enquiries received</h3><p>People who contacted you about your published listings.</p></div></div>
          {propertyEnquiries.length === 0 ? <div className="dashboard-empty"><b>No enquiries received</b><p>New enquiries will appear here.</p></div> : <div className="dashboard-list">{propertyEnquiries.map(x => <article className="dashboard-list-item" key={x.id}><div><b>{x.propertyTitle} · {x.name}</b><small>{x.propertyReference} · {x.phone}</small><small>{x.message || 'No message'}</small></div><span className="dashboard-status">{x.status}</span></article>)}</div>}
        </div>
        <div className="dashboard-panel"><div className="dashboard-panel-heading"><div><h3>Property visit requests</h3><p>Visit requests for your listings.</p></div></div>
          {propertyVisits.length === 0 ? <div className="dashboard-empty"><b>No visit requests</b><p>New visit requests will appear here.</p></div> : <div className="dashboard-list">{propertyVisits.map(x => <article className="dashboard-list-item" key={x.id}><div><b>{x.propertyTitle} · {x.name}</b><small>{x.propertyReference} · {x.phone}</small><small>{x.preferredDate ? new Date(x.preferredDate).toLocaleDateString() : 'Date not set'} · {x.preferredTime}</small></div><span className="dashboard-status">{x.status}</span></article>)}</div>}
        </div>
      </>}
      {!activeRole && <div className="dashboard-panel"><h3>No workspace roles found</h3><p>Complete your profile setup to choose Customer, Service Provider, Buyer, Seller or Agent.</p><button className="new-btn new-btn-primary" onClick={() => onNavigate('onboarding')}>Complete profile</button></div>}

      {isAdmin && <div className="dashboard-admin-banner"><b>Administrator access detected</b><p>Admin tools are intentionally kept separate from user workspaces and require dedicated permission checks.</p></div>}

      <div className="dashboard-quick-links"><button onClick={() => onNavigate('home')}>← Back to home</button><button onClick={() => onNavigate('services')}>Services</button><button onClick={() => onNavigate('property')}>Properties</button></div>
    </div>
  </section>
}
