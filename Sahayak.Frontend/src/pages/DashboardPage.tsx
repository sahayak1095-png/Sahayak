import { useEffect, useMemo, useRef, useState } from 'react'
import { adminAPI, dashboardAPI, marketplaceAPI, requestsAPI, type DashboardPropertyActivity, type DashboardPropertyUnlock, type AgentPropertyVisit, type AgentPropertyUnlock, type PropertyListing, type ServiceRequest } from '../services/api'
import { getCurrentFirebaseUser } from '../services/firebaseAuth'
import { useLanguage } from '../contexts/LanguageContext'
import AdminManagementPage from './AdminManagementPage'
import LoadingSkeleton from '../components/LoadingSkeleton'
import MyBookingsCentre from '../components/MyBookingsCentre'
import { showToast } from '../services/uiFeedback'

type Role = 'Customer' | 'Provider' | 'Buyer' | 'Seller'

const roleLabels: Record<Role, { title: string; intro: string }> = {
  Customer: { title: 'Customer workspace', intro: 'Book help, follow your service journey and manage your requests.' },
  Provider: { title: 'Service partner workspace', intro: 'Set up your service profile and get ready to receive local work.' },
  Buyer: { title: 'Property buyer workspace', intro: 'Explore verified listings and keep your property search moving.' },
  Seller: { title: 'Property owner workspace', intro: 'Create listings and track their review and publication status.' },
}

export default function DashboardPage({ onNavigate, selectedLocation }: { onNavigate: (page: string) => void; selectedLocation: string }) {
  const { lang } = useLanguage()
  const kn = lang === 'kn'
  const [profile, setProfile] = useState<{ displayName: string; phone: string; roles: string[] } | null>(null)
  const [properties, setProperties] = useState<PropertyListing[]>([])
  const [providerJobs, setProviderJobs] = useState<ServiceRequest[]>([])
  const [providerAvailable, setProviderAvailable] = useState(true)
  const [refreshingProviderJobs, setRefreshingProviderJobs] = useState(false)
  const [busyJobId, setBusyJobId] = useState<number | null>(null)
  const [propertyEnquiries, setPropertyEnquiries] = useState<DashboardPropertyActivity[]>([])
  const [propertyVisits, setPropertyVisits] = useState<DashboardPropertyActivity[]>([])
  const [agentVisits, setAgentVisits] = useState<AgentPropertyVisit[]>([])
  const [agentUnlocks, setAgentUnlocks] = useState<AgentPropertyUnlock[]>([])
  const [propertyUnlocks, setPropertyUnlocks] = useState<DashboardPropertyUnlock[]>([])
  const [providerVerification, setProviderVerification] = useState('Pending')
  const [providerStatus, setProviderStatus] = useState('Active')
  const [activeRole, setActiveRole] = useState<Role | ''>('')
  const [loading, setLoading] = useState(true)
  const [workspaceLoading, setWorkspaceLoading] = useState(false)
  const [workspaceRetry, setWorkspaceRetry] = useState(0)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [category, setCategory] = useState('Electrical')
  const [serviceAreas, setServiceAreas] = useState(selectedLocation)
  const [bio, setBio] = useState('')
  const [isAdmin, setIsAdmin] = useState(false)
  const touchStartY = useRef<number | null>(null)
  const dashboardContentRef = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const focusBookings = () => {
      sessionStorage.setItem('sahayak-active-role', 'Customer')
      localStorage.setItem('sahayak-focus-resort-bookings', '1')
      setActiveRole('Customer')
    }
    window.addEventListener('sahayak-focus-resort-bookings', focusBookings)
    return () => window.removeEventListener('sahayak-focus-resort-bookings', focusBookings)
  }, [])

  useEffect(() => {
    if (!activeRole) return
    const frame = window.requestAnimationFrame(() => {
      const root = dashboardContentRef.current
      const focusResortBookings = localStorage.getItem('sahayak-focus-resort-bookings') === '1'
      const selector = focusResortBookings && activeRole === 'Customer' ? '#my-bookings-centre' : activeRole === 'Customer' ? '.customer-bookings-panel' : activeRole === 'Provider' ? '[data-dashboard-focus="provider-jobs"]' : '.dashboard-panel'
      const target = root?.querySelector<HTMLElement>(selector)
      target?.scrollIntoView({ behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' })
      if (focusResortBookings) localStorage.removeItem('sahayak-focus-resort-bookings')
    })
    return () => window.cancelAnimationFrame(frame)
  }, [activeRole])

  useEffect(() => {
    let active = true
    const load = async () => {
      try {
        if (adminAPI.isSignedIn()) {
          if (active) {
            setIsAdmin(true)
            showToast('Welcome to Saha-yak Admin. You are signed in successfully.', 'success')
          }
          return
        }
        const user = getCurrentFirebaseUser()
        if (!user) throw new Error('Please sign in with your mobile number to view your dashboard.')
        const token = await user.getIdTokenResult(true)
        if (token.claims.admin === true) {
          if (active) {
            setIsAdmin(true)
            showToast('Welcome to Saha-yak Admin. You are signed in successfully.', 'success')
          }
          return
        }
        const account = await marketplaceAPI.getMyProfile()
        if (!active) return
        const normalizedRoles = [...new Set(account.roles.map(role => role === 'Agent' ? 'Seller' : role))]
        setProfile({ displayName: account.displayName, phone: account.phone, roles: normalizedRoles })
        const allowed = normalizedRoles.filter((role): role is Role => ['Customer', 'Provider', 'Buyer', 'Seller'].includes(role))
        setActiveRole(() => { const saved = sessionStorage.getItem('sahayak-active-role') as Role | null; return saved && allowed.includes(saved) ? saved : '' })
        // Property listings are seller-only data. Do not let an unrelated listings
        // endpoint failure prevent customers, buyers or providers from opening a dashboard.
        if (allowed.includes('Seller')) {
          try {
            const ownProperties = await marketplaceAPI.getMyProperties()
            if (active) setProperties(ownProperties)
          } catch (cause) {
            if (active) setError(cause instanceof Error ? cause.message : 'Unable to load your property listings.')
          }
        }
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
      setWorkspaceLoading(true)
      setError('')
      try {
        if (activeRole === 'Provider') {
          const [provider, jobs] = await Promise.all([
            dashboardAPI.getProviderProfile().catch(cause => {
              if (cause instanceof Error && cause.message === 'No dashboard profile is available yet.') return null
              throw cause
            }),
            requestsAPI.getProviderMine()
          ])
          if (!active) return
          if (provider) {
            setCategory(provider.primaryCategory || 'Electrical')
            try {
              const parsedAreas: unknown = JSON.parse(provider.serviceAreasJson || '[]')
              setServiceAreas(Array.isArray(parsedAreas) ? parsedAreas.filter((area): area is string => typeof area === 'string').join(', ') : '')
            } catch {
              setServiceAreas('')
              setError('Your saved service areas could not be read. Please review and save your provider profile again.')
            }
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
          const [enquiries, visits, unlocks] = await Promise.all([
            dashboardAPI.getMyPropertyEnquiries(),
            dashboardAPI.getMyPropertyVisits(),
            dashboardAPI.getMyPropertyUnlocks()
          ])
          if (active) { setPropertyEnquiries(enquiries); setPropertyVisits(visits); setPropertyUnlocks(unlocks) }
        } else if (activeRole === 'Seller') {
          const [ownProperties, enquiries, visits, assignedVisits, unlocks] = await Promise.all([
            marketplaceAPI.getMyProperties(),
            dashboardAPI.getReceivedPropertyEnquiries(),
            dashboardAPI.getReceivedPropertyVisits(),
            dashboardAPI.getAgentPropertyVisits(),
            dashboardAPI.getAgentPropertyUnlocks()
          ])
          if (active) setProperties(ownProperties)
          if (active) { setPropertyEnquiries(enquiries); setPropertyVisits(visits); setAgentVisits(assignedVisits); setAgentUnlocks(unlocks) }
        }
      } catch (cause) {
        if (active) setError(cause instanceof Error ? cause.message : 'Unable to load this workspace.')
      } finally {
        if (active) setWorkspaceLoading(false)
      }
    }
    void loadWorkspace()
    return () => { active = false }
  }, [profile, activeRole, workspaceRetry])

  const roles = useMemo(() => (profile?.roles || []).filter((role): role is Role => ['Customer', 'Provider', 'Buyer', 'Seller'].includes(role)), [profile])
  useEffect(() => { if (message) showToast(message, 'success') }, [message])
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

  useEffect(() => {
    const handleDashboardBack = (event: PopStateEvent) => {
      // The browser restores the previous history entry on Back. When that
      // entry is still the dashboard route, return to its workspace picker.
      if (event.state?.sahayakPage === 'dashboard' && activeRole) {
        sessionStorage.removeItem('sahayak-active-role')
        setActiveRole('')
      }
    }
    window.addEventListener('popstate', handleDashboardBack)
    return () => window.removeEventListener('popstate', handleDashboardBack)
  }, [activeRole])

  if (loading) return <section className="new-inner-page"><div className="dashboard-shell"><p>{kn ? 'ನಿಮ್ಮ ಖಾತೆಯನ್ನು ಲೋಡ್ ಮಾಡಲಾಗುತ್ತಿದೆ…' : 'Loading your Saha-yak account…'}</p><LoadingSkeleton rows={5} card /></div></section>
  if (error && !profile) return <section className="new-inner-page"><div className="dashboard-shell"><div className="dashboard-alert" role="alert">{error}</div><button className="new-btn new-btn-primary" onClick={() => onNavigate('onboarding')}>Verify phone / sign in</button></div></section>

  const current = activeRole ? roleLabels[activeRole] : null
  const chooseWorkspace = (role: Role) => {
    sessionStorage.setItem('sahayak-active-role', role)
    if (!window.history.state?.sahayakDashboardWorkspace) {
      window.history.pushState({ ...window.history.state, sahayakDashboardWorkspace: true }, '')
    }
    setActiveRole(role)
    setError('')
  }
  const changeWorkspace = () => {
    sessionStorage.removeItem('sahayak-active-role')
    setError('')
    setMessage('')
    setActiveRole('')
  }
  const handlePullRefreshEnd = (endY: number) => {
    const startY = touchStartY.current
    touchStartY.current = null
    if (startY === null || endY - startY < 75 || window.scrollY > 0) return
    if (activeRole === 'Customer') window.dispatchEvent(new Event('sahayak-refresh-bookings'))
    else if (activeRole === 'Provider') void refreshProviderJobs()
  }
  if (isAdmin) return <AdminManagementPage />
  if (workspaceLoading && activeRole) return <section className="new-inner-page"><div className="dashboard-shell"><p>Loading your {activeRole.toLowerCase()} workspace…</p><LoadingSkeleton rows={4} card /></div></section>
  if (!activeRole && profile && roles.length > 0) return <section className="new-inner-page">
    <div className="dashboard-shell dashboard-session-profile-picker">
      <div className="dashboard-heading">
        <div><span className="new-eyebrow"><i /> MY SAHAYAK ACCOUNT</span><h1>Welcome, {(profile.displayName || 'there').trim().split(/\s+/)[0]}</h1><p>Choose the profile you want to use for this session. You can change it later without signing in again.</p></div>
        <div className="dashboard-profile-chip"><span>{(profile.displayName || 'S').slice(0,1).toUpperCase()}</span><div><b>{profile.displayName}</b><small>{profile.phone}</small></div></div>
      </div>
      <div className="dashboard-panel">
        <h2>How would you like to use Saha-yak?</h2>
        <p>Your account has {roles.length} {roles.length === 1 ? 'profile' : 'profiles'}. Select one to continue.</p>
        <div className="dashboard-session-profile-grid">
          {roles.map(role => <button type="button" className="dashboard-session-profile-option" key={role} onClick={() => chooseWorkspace(role)}>
            <span aria-hidden="true">{role === 'Customer' ? '🛎️' : role === 'Provider' ? '🧰' : role === 'Buyer' ? '🔎' : '🏡'}</span>
            <strong>{role === 'Customer' ? 'Customer' : role === 'Provider' ? 'Service Provider' : role === 'Buyer' ? 'Property Buyer' : 'Property Seller'}</strong>
            <small>{roleLabels[role].intro}</small>
            <b>Continue →</b>
          </button>)}
        </div>
      </div>
      <div className="dashboard-quick-links"><button onClick={() => onNavigate('home')}>← Back to home</button></div>
    </div>
  </section>
  return <section className="new-inner-page">
    <div ref={dashboardContentRef} className={`dashboard-shell ${activeRole === 'Customer' ? 'customer-dashboard' : ''}`} onTouchStart={event => { touchStartY.current = event.touches[0]?.clientY ?? null }} onTouchEnd={event => handlePullRefreshEnd(event.changedTouches[0]?.clientY ?? 0)}>
      <div className="dashboard-heading">
        <div><span className="new-eyebrow"><i />{kn ? 'ನನ್ನ ಸಹಾಯಕ ಖಾತೆ' : 'MY SAHAYAK ACCOUNT'}</span><h1>{activeRole === 'Customer' ? (kn ? 'ನಿಮ್ಮ ಸಹಾಯಕ' : 'Your Saha-yak') : (kn ? 'ನಿಮ್ಮ ಡ್ಯಾಶ್‌ಬೋರ್ಡ್' : 'Your dashboard')}</h1><p>{activeRole === 'Customer' ? (kn ? 'ನಿಮ್ಮ ಮನೆಯ ಕೆಲಸಗಳು ಮತ್ತು ಬುಕ್ಕಿಂಗ್‌ಗಳು ಒಂದೇ ಸ್ಥಳದಲ್ಲಿ.' : 'Your home services, bookings and updates in one place.') : (kn ? 'ನಿಮ್ಮ ಸೇವೆಗಳು ಮತ್ತು ಆಸ್ತಿ ಚಟುವಟಿಕೆ ಒಂದೇ ಸ್ಥಳದಲ್ಲಿ.' : 'Your services and property activity, all in one place.')}</p></div>
        <div className="dashboard-heading-actions"><div className="dashboard-profile-chip"><span>{(profile?.displayName || 'S').slice(0,1).toUpperCase()}</span><div><b>{profile?.displayName}</b><small>{profile?.phone}</small></div></div>{roles.length > 1 && <button type="button" className="new-btn new-btn-secondary" onClick={changeWorkspace}>Change profile</button>}</div>
      </div>

      {error && <div className="dashboard-alert" role="alert">{error}<button type="button" className="new-btn new-btn-secondary" onClick={() => setWorkspaceRetry(value => value + 1)}>Retry loading</button></div>}
      {message && <div className="dashboard-success" role="status">{message}</div>}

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
      </section> : current && <div className="dashboard-welcome"><span className="dashboard-welcome-icon">{activeRole === 'Provider' ? '🧰' : activeRole === 'Buyer' ? '🔎' : '🏡'}</span><div><h2>{current.title}</h2><p>{current.intro}</p></div></div>}

      {activeRole === 'Customer' && <>
        <section className="customer-shortcuts" aria-label="Quick actions">
          <button className="customer-shortcut-card customer-shortcut-service" onClick={() => onNavigate('request')}>
            <span className="customer-shortcut-symbol">✳</span><span className="customer-shortcut-copy"><b>Need a hand at home?</b><small>Tell us what needs fixing. We’ll help you take it from there.</small><strong>Start a service request <i>↗</i></strong></span>
          </button>
          <button className="customer-shortcut-card customer-shortcut-area" onClick={() => onNavigate('services')}>
            <span className="customer-shortcut-symbol">⌖</span><span className="customer-shortcut-copy"><b>Services around you</b><small>Discover available help near <strong>{selectedLocation || 'your selected location'}</strong>.</small><strong>Explore local services <i>↗</i></strong></span>
          </button>
        </section>
        <MyBookingsCentre />
      </>}

      {activeRole === 'Provider' && <>
        <div className="dashboard-card-grid">
          <article className="dashboard-card"><small>Verification</small><strong>{providerVerification}</strong><p>Your profile must be verified before jobs can be assigned.</p></article>
          <article className="dashboard-card"><small>Account status</small><strong>{providerStatus}</strong><p>Only active providers can receive assignments.</p></article>
          <article className="dashboard-card"><small>Availability</small><strong>{providerAvailable ? 'Available' : 'Unavailable'}</strong><p>{providerAvailable ? 'Eligible for new job assignments.' : 'You will not appear in the admin assignment list.'}</p><button className="new-btn new-btn-secondary" disabled={saving || providerStatus !== 'Active' || providerVerification !== 'Verified'} onClick={() => void toggleProviderAvailability()}>{saving ? 'Saving…' : providerAvailable ? 'Set unavailable' : 'Set available'}</button></article>
        </div>
        <div className="dashboard-panel">
          <h3>Your service partner profile</h3>
          <p>Keep your service category, coverage areas and introduction up to date.</p>
          <label>Primary service category<select value={category} onChange={event => setCategory(event.target.value)}>{['Electrical','Plumbing','AC & Appliance Repair','Home Cleaning','Carpentry','Painting & Home Maintenance','Vehicle Care','Education & Personal Assistance','Moving & Shifting'].map(item => <option key={item}>{item}</option>)}</select></label>
          <label>Service areas <input value={serviceAreas} onChange={event => setServiceAreas(event.target.value)} placeholder="Kumta, Honnavar, Gokarna"/></label>
          <label>About your service<textarea rows={4} maxLength={1000} value={bio} onChange={event => setBio(event.target.value)} placeholder="Describe your experience and skills."/></label>
          <button className="new-btn new-btn-primary" disabled={saving} onClick={() => void saveProvider()}>{saving ? 'Saving…' : 'Save provider profile'}</button>
        </div>
        <div className="dashboard-panel" data-dashboard-focus="provider-jobs">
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
        <div className="dashboard-panel"><div className="dashboard-panel-heading"><div><h3>My property visits</h3><p>Visit payment, request status and admin-arranged meetup details.</p></div></div>
          {propertyVisits.length === 0 ? <div className="dashboard-empty"><b>No visits requested yet</b><p>Request a visit from a property listing to track payment approval, scheduling and pickup details here.</p></div> : <div className="dashboard-list">{propertyVisits.map(x => <article className="dashboard-list-item" key={x.id}><div><b>{x.propertyTitle}</b><small>{x.propertyReference} · Requested: {x.preferredDate ? new Date(x.preferredDate).toLocaleDateString('en-IN') : 'Date not set'} · {x.preferredTime || 'Time flexible'}</small><small>Visit: {x.status || 'Requested'} · Payment: {x.paymentStatus || 'Pending'}</small>{x.meetupLocation && <small>Meetup: {x.meetupLocation}</small>}{x.meetupDate && <small>Confirmed date/time: {new Date(x.meetupDate).toLocaleDateString('en-IN')} · {x.meetupTime || 'Time pending'}</small>}{x.pickupInstructions && <small>Pickup instructions: {x.pickupInstructions}</small>}{x.meetupMapUrl && <small><a href={x.meetupMapUrl} target="_blank" rel="noreferrer">Open meetup map ↗</a></small>}</div><span className="dashboard-status">{x.paymentStatus === 'Payment Approved' ? (/confirm/i.test(x.status) ? 'Payment approved · Confirmed' : 'Payment approved · Requested') : x.paymentStatus || x.status}</span></article>)}</div>}
        </div>
        <div className="dashboard-panel"><div className="dashboard-panel-heading"><div><h3>My unlocked properties</h3><p>Properties whose full details you have unlocked, including approval status and admin notes.</p></div></div>
          {propertyUnlocks.length === 0 ? <div className="dashboard-empty"><b>No unlocked properties yet</b><p>Unlock property details from a listing. Your submitted unlock requests and approvals will appear here.</p></div> : <div className="dashboard-list">{propertyUnlocks.map(x => <article className="dashboard-list-item buyer-unlocked-property-card" key={x.id}><div><b>{x.propertyTitle}</b><small>{x.propertyReference} · Unlock fee: ₹{Number(x.amount).toLocaleString('en-IN')}</small><small>Submitted: {new Date(x.createdAt).toLocaleString('en-IN')}</small>{x.updatedAt && <small>Last updated: {new Date(x.updatedAt).toLocaleString('en-IN')}</small>}{x.status === 'Approved' && <><small>Property: {x.propertyType || 'Property'} · {x.listingType || 'Listing'} · Listed by: {x.listedByType || 'Owner'}</small>{x.price != null && <small><b>{x.listingType === 'Rent' ? 'Rent amount' : 'Sale price'}: ₹{Number(x.price).toLocaleString('en-IN')}</b></small>}{x.landArea != null && <small>Land area: {x.landArea} {x.landAreaUnit || ''}</small>}{x.videosJson && (() => { try { const videos = JSON.parse(x.videosJson); return Array.isArray(videos) && videos.length > 0 ? <small>Property videos: {videos.length} · Available in the property listing</small> : null } catch { return null } })()}<small>Location: {[x.locality, x.city].filter(Boolean).join(', ') || 'Not provided'}</small>{x.address && <small>Address: {x.address}</small>}{x.pinCode && <small>PIN code: {x.pinCode}</small>}{x.description && <small>Description: {x.description}</small>}{x.contactPhone && <small>Listing contact: <a href={'tel:' + x.contactPhone}>{x.contactPhone} · Call</a></small>}<small><a href={'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent([x.address, x.locality, x.city, x.pinCode].filter(Boolean).join(', '))} target="_blank" rel="noreferrer">View property location ↗</a></small></>}{x.adminNote && <small>Admin note: {x.adminNote}</small>}</div><span className={'dashboard-status ' + (x.status === 'Approved' ? 'completed' : x.status === 'Rejected' ? 'cancelled' : 'pending')}>{x.status === 'Approved' ? 'Unlocked' : x.status === 'Rejected' ? 'Rejected' : 'Awaiting approval'}</span></article>)}</div>}
        </div>
      </>}

      {activeRole === 'Seller' && <div className="dashboard-panel">
        <div className="dashboard-panel-heading"><div><h3>Your property listings</h3><p>Listings submitted from this account, including items awaiting review.</p></div><button className="new-btn new-btn-primary" onClick={() => onNavigate('property')}>Add property +</button></div>
        {properties.length === 0 ? <div className="dashboard-empty"><span>🏡</span><b>No property listings yet</b><p>Create your first listing. New submissions are sent for review before publication.</p></div> : <div className="dashboard-list">
          {properties.map(item => <article className="dashboard-list-item" key={item.id}><div><b>{item.title}</b><small>{item.propertyType} · {item.locality}, {item.city} · {item.referenceId} · Listed as {item.listedByType || 'Owner'}</small></div><div className="dashboard-list-meta"><strong>₹{Number(item.price).toLocaleString('en-IN')}</strong><span className={'dashboard-status ' + item.status.toLowerCase()}>{item.status}</span></div></article>)}
        </div>}
      </div>}

      {activeRole === 'Seller' && <>
        <div className="dashboard-panel"><div className="dashboard-panel-heading"><div><h3>Property enquiries received</h3><p>People who contacted you about your published listings.</p></div></div>
          {propertyEnquiries.length === 0 ? <div className="dashboard-empty"><b>No enquiries received</b><p>New enquiries will appear here.</p></div> : <div className="dashboard-list">{propertyEnquiries.map(x => <article className="dashboard-list-item" key={x.id}><div><b>{x.propertyTitle} · {x.name}</b><small>{x.propertyReference} · Buyer mobile: {x.phone ? <a href={'tel:' + x.phone}>{x.phone} · Call</a> : 'Not provided'}</small><small>{x.message || 'No message'}</small></div><span className="dashboard-status">{x.status}</span></article>)}</div>}
        </div>
        <div className="dashboard-panel"><div className="dashboard-panel-heading"><div><h3>Property visit requests</h3><p>Visit requests for your listings.</p></div></div>
          {propertyVisits.length === 0 ? <div className="dashboard-empty"><b>No visit requests</b><p>New visit requests will appear here.</p></div> : <div className="dashboard-list">{propertyVisits.map(x => <article className="dashboard-list-item" key={x.id}><div><b>{x.propertyTitle} · {x.name}</b><small>{x.propertyReference} · Buyer mobile: {x.phone ? <a href={'tel:' + x.phone}>{x.phone} · Call</a> : 'Not provided'}</small><small>{x.preferredDate ? new Date(x.preferredDate).toLocaleDateString() : 'Date not set'} · {x.preferredTime}</small></div><span className="dashboard-status">{x.status}</span></article>)}</div>}
        </div>
        <>
          <div className="dashboard-panel"><div className="dashboard-panel-heading"><div><h3>Assigned property visits</h3><p>Only visits assigned to you reveal the customer's mobile number. Unassigned visits keep it hidden.</p></div></div>
            {agentVisits.length === 0 ? <div className="dashboard-empty"><b>No approved visits available</b><p>Once admin approves a visit payment, it will appear here for responsibility assignment.</p></div> : <div className="dashboard-list">{agentVisits.map(x => <article className="dashboard-list-item" key={x.id}><div><b>{x.propertyTitle} · {x.name}</b><small>{x.propertyReference} · Customer mobile: {x.isAssignedToMe && x.phone ? <a href={'tel:' + x.phone}>{x.phone} · Call</a> : <span style={{ color: '#929292' }}>Hidden — not assigned to you</span>}</small><small>Preferred: {x.preferredDate ? new Date(x.preferredDate).toLocaleDateString('en-IN') : 'Date not set'} · {x.preferredTime}</small><small>Visit status: {x.status} · Payment: {x.paymentStatus}</small>{x.meetupLocation && <small>Meetup: {x.meetupLocation}</small>}{x.meetupDate && <small>Confirmed: {new Date(x.meetupDate).toLocaleDateString('en-IN')} · {x.meetupTime}</small>}{x.pickupInstructions && <small>Pickup: {x.pickupInstructions}</small>}{x.meetupMapUrl && <small><a href={x.meetupMapUrl} target="_blank" rel="noreferrer">Open meetup map ↗</a></small>}</div><span className="dashboard-status">{x.isAssignedToMe ? 'Assigned to you' : 'Admin handling'}</span></article>)}</div>}
          </div>
          <div className="dashboard-panel"><div className="dashboard-panel-heading"><div><h3>Unlocked property customers</h3><p>Approved unlock activity for properties listed under your Seller account. Customer phone numbers remain private.</p></div></div>
            {agentUnlocks.length === 0 ? <div className="dashboard-empty"><b>No approved unlocks yet</b><p>When a buyer unlocks one of your listings and admin approves payment, the approved activity will appear here. Customer phone numbers remain private.</p></div> : <div className="dashboard-list">{agentUnlocks.map(x => <article className="dashboard-list-item" key={x.id}><div><b>{x.propertyTitle} · {x.customerName}</b><small>{x.propertyReference} · Customer contact details are kept private.</small><small>Unlock amount: ₹{Number(x.amount).toLocaleString('en-IN')} · Approved</small><small>Approved on: {new Date(x.createdAt).toLocaleString('en-IN')}</small></div><span className="dashboard-status completed">Unlocked</span></article>)}</div>}
          </div>
        </>
      </>}
      {!activeRole && <div className="dashboard-panel"><h3>No workspace roles found</h3><p>Complete your profile setup to choose Customer, Service Provider, Buyer, Seller.</p><button className="new-btn new-btn-primary" onClick={() => onNavigate('onboarding')}>Complete profile</button></div>}

      {isAdmin && <div className="dashboard-admin-banner"><b>Administrator access detected</b><p>Admin tools are intentionally kept separate from user workspaces and require dedicated permission checks.</p></div>}

      <div className="dashboard-quick-links"><button onClick={() => onNavigate('home')}>← Back to home</button><button onClick={() => onNavigate('services')}>Services</button><button onClick={() => onNavigate('property')}>Properties</button></div>
    </div>
  </section>
}
