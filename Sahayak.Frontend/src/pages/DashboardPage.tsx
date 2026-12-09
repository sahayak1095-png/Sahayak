import { useEffect, useMemo, useRef, useState } from 'react'
import { dashboardAPI, marketplaceAPI, requestsAPI, reviewsAPI, paymentsAPI, type ServicePaymentSummary, type DashboardPropertyActivity, type PropertyListing, type ServiceRequest } from '../services/api'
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
  const [paymentRows, setPaymentRows] = useState<ServicePaymentSummary[]>([])
  const [reviewedBookingIds, setReviewedBookingIds] = useState<number[]>([])
  const [reviewRatings, setReviewRatings] = useState<Record<number, number>>({})
  const [reviewComments, setReviewComments] = useState<Record<number, string>>({})
  const [submittingReviewId, setSubmittingReviewId] = useState<number | null>(null)
  const [providerJobs, setProviderJobs] = useState<ServiceRequest[]>([])
  const [providerAvailable, setProviderAvailable] = useState(true)
  const [providerRating, setProviderRating] = useState({ averageRating: 0, reviewCount: 0 })
  const [refreshingProviderJobs, setRefreshingProviderJobs] = useState(false)
  const [busyJobId, setBusyJobId] = useState<number | null>(null)
  const [refreshingRequests, setRefreshingRequests] = useState(false)
  const [propertyEnquiries, setPropertyEnquiries] = useState<DashboardPropertyActivity[]>([])
  const [propertyVisits, setPropertyVisits] = useState<DashboardPropertyActivity[]>([])
  const [providerVerification, setProviderVerification] = useState('Pending')
  const [providerStatus, setProviderStatus] = useState('Active')
  const [activeRole, setActiveRole] = useState<Role | ''>('')
  const [pendingRole, setPendingRole] = useState<Role | ''>('')
  const [loading, setLoading] = useState(true)
  const [workspaceLoading, setWorkspaceLoading] = useState(true)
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
        setActiveRole(current => current && allowed.includes(current) ? current : allowed[0] || '')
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
    if (!profile) return
    if (!activeRole) { setWorkspaceLoading(false); return }
    setWorkspaceLoading(true)
    const loadWorkspace = async () => {
      try {
        if (activeRole === 'Customer') {
          const [rows, reviews, payments] = await Promise.all([requestsAPI.getMine(), reviewsAPI.getMine(), paymentsAPI.getMine()])
          if (active) { setServiceRequests(rows); setReviewedBookingIds(reviews.map(review => review.serviceRequestId)); setPaymentRows(payments) }
        } else if (activeRole === 'Provider') {
          const [provider, jobs] = await Promise.all([
            dashboardAPI.getProviderProfile().catch(() => null),
            requestsAPI.getProviderMine()
          ])
          const currentUser = getCurrentFirebaseUser()
          const rating = currentUser ? await reviewsAPI.getProvider(currentUser.uid).catch(() => null) : null
          if (!active) return
          if (rating) setProviderRating({ averageRating: rating.averageRating, reviewCount: rating.reviewCount })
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
      } finally {
        if (active) setWorkspaceLoading(false)
      }
    }
    void loadWorkspace()
    return () => { active = false }
  }, [profile, activeRole])

  const roles = useMemo(() => (profile?.roles || []).filter((role): role is Role => ['Customer', 'Provider', 'Buyer', 'Seller', 'Agent'].includes(role)), [profile])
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

  const submitBookingReview = async (booking: ServiceRequest) => {
    setSubmittingReviewId(booking.id)
    setError('')
    try {
      await reviewsAPI.submit({
        serviceRequestId: booking.id,
        rating: reviewRatings[booking.id] || 5,
        comment: reviewComments[booking.id] || ''
      })
      setReviewedBookingIds(current => [...current, booking.id])
      showToast('Thanks for reviewing your service provider.', 'success')
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Unable to submit your review.')
    } finally {
      setSubmittingReviewId(null)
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

  const decideProviderBooking = async (job: ServiceRequest, decision: 'Accepted' | 'Rejected') => {
    setBusyJobId(job.id); setError(''); setMessage('')
    try {
      const updated = await requestsAPI.decideProviderBooking(job.id, decision)
      setProviderJobs(current => current.map(item => item.id === job.id ? updated : item))
      setMessage(decision === 'Accepted' ? `Booking ${job.referenceId} accepted.` : `Booking ${job.referenceId} rejected. A full ₹99 refund is now due for admin processing.`)
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Unable to respond to this booking.') }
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

  if (loading) return <section className="new-inner-page"><div className="dashboard-shell"><div className="dashboard-heading"><div><span className="new-eyebrow"><i />SAHA-YAK</span><h1>{kn ? 'ನಿಮ್ಮ ಡ್ಯಾಶ್‌ಬೋರ್ಡ್' : 'Your dashboard'}</h1><p>{kn ? 'ನಿಮ್ಮ ಕಾರ್ಯಸ್ಥಳವನ್ನು ಸಿದ್ಧಪಡಿಸಲಾಗುತ್ತಿದೆ…' : 'Getting your workspace ready…'}</p></div></div><LoadingSkeleton variant="workspace" label="Loading your account dashboard" /></div></section>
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
    <div className="dashboard-shell" onTouchStart={event => { touchStartY.current = event.touches[0]?.clientY ?? null }} onTouchEnd={event => handlePullRefreshEnd(event.changedTouches[0]?.clientY ?? 0)}>
      <div className="dashboard-heading">
        <div><span className="new-eyebrow"><i />{kn ? 'ನನ್ನ ಸಹಾಯಕ ಖಾತೆ' : 'MY SAHAYAK ACCOUNT'}</span><h1>{kn ? 'ನಿಮ್ಮ ಡ್ಯಾಶ್‌ಬೋರ್ಡ್' : 'Your dashboard'}</h1><p>{kn ? 'ನಿಮ್ಮ ಸೇವೆಗಳು ಮತ್ತು ಆಸ್ತಿ ಚಟುವಟಿಕೆ ಒಂದೇ ಸ್ಥಳದಲ್ಲಿ.' : 'Your services and property activity, all in one place.'}</p></div>
        <div className="dashboard-profile-chip"><span>{(profile?.displayName || 'S').slice(0,1).toUpperCase()}</span><div><b>{profile?.displayName}</b><small>{profile?.phone}</small></div></div>
      </div>

      {error && <div className="dashboard-alert" role="alert">{error}</div>}
      {message && <div className="dashboard-success" role="status">{message}</div>}

      <div className="dashboard-role-bar">
        <label htmlFor="dashboard-role">{kn ? 'ನಿಮ್ಮ ಕಾರ್ಯಸ್ಥಳ' : 'Choose your workspace'}</label>
        <select id="dashboard-role" value={activeRole} onChange={event => setActiveRole(event.target.value as Role)}>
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

      {workspaceLoading && <LoadingSkeleton variant="workspace" label={`Loading ${activeRole || 'your'} workspace`} />}
      {!workspaceLoading && current && <div className="dashboard-welcome"><span className="dashboard-welcome-icon">{activeRole === 'Provider' ? '🧰' : activeRole === 'Customer' ? '🛎️' : activeRole === 'Buyer' ? '🔎' : activeRole === 'Seller' ? '🏡' : '🤝'}</span><div><h2>{current.title}</h2><p>{current.intro}</p></div></div>}

      {!workspaceLoading && activeRole === 'Customer' && <>
        <div className="dashboard-card-grid">
          <article className="dashboard-card"><span>🛠️</span><h3>Book a service</h3><p>Choose a service category, share the work details and submit a request.</p><button className="new-btn new-btn-primary" onClick={() => onNavigate('request')}>Create service request →</button></article>
          <article className="dashboard-card"><span>📍</span><h3>Service area</h3><p>Your selected area is <b>{selectedLocation}</b>. Change it from the location selector above.</p><button className="new-btn new-btn-secondary" onClick={() => onNavigate('services')}>Browse services →</button></article>
        </div>
        <div className="dashboard-panel">
          <div className="dashboard-panel-heading">
            <div><h3>My service bookings</h3><p>Follow each booking from submission to completion.</p></div>
            <button className="new-btn new-btn-secondary" onClick={() => void refreshServiceRequests()} disabled={refreshingRequests}>{refreshingRequests ? 'Refreshing…' : '↻ Refresh bookings'}</button>
          </div>
          {serviceRequests.length === 0 ? <div className="dashboard-empty"><span>🧾</span><b>No service bookings yet</b><p>Your new bookings will appear here with their latest status.</p><button className="new-btn new-btn-primary" onClick={() => onNavigate('request')}>Book your first service</button></div> :
            <div className="dashboard-booking-list">{serviceRequests.map(item => {
              const stages = ['Payment Pending', 'New', 'Contacted', 'Assigned', 'Accepted', 'In Progress', 'Completed']
              const currentStage = stages.indexOf(item.status)
              const cancelled = item.status === 'Cancelled' || item.status === 'Rejected'
              return <article className="dashboard-booking-card" key={item.id}>
                <div className="dashboard-booking-header">
                  <div><span className="dashboard-booking-reference">{item.referenceId}</span><h4>{item.category}</h4><p>{item.selectedServices.join(', ')}</p></div>
                  <span className={'dashboard-status ' + item.status.toLowerCase().replace(/ /g, '-')}>{item.status}</span>
                </div>
                <div className="dashboard-booking-meta"><span>📍 {item.area}, {item.city}</span><span>Booked {new Date(item.submittedAt).toLocaleDateString()}</span></div>
                {(() => {
                  const payment = paymentRows.find(row => row.serviceRequestId === item.id)
                  return <div className="dashboard-payment-summary"><span>Payment</span><b className={`dashboard-payment-status ${(payment?.paymentStatus || 'Unpaid').toLowerCase()}`}>{payment?.paymentStatus || 'Unpaid'}</b>{payment?.amount != null && <span>₹{payment.amount.toLocaleString('en-IN')}</span>}{payment?.method && <small>{payment.method}</small>}</div>
                })()}
                {cancelled ? <div className="dashboard-booking-cancelled">{item.status === 'Rejected' ? 'The provider rejected this booking. A full ₹99 refund is due and will be confirmed by Saha-yak admin.' : 'This booking has been cancelled. Contact Saha-yak support if you need help.'}</div> :
                  <ol className="booking-progress" aria-label={'Booking progress: ' + item.status}>
                    {stages.map((stage, index) => <li className={index < currentStage ? 'complete' : index === currentStage ? 'current' : ''} key={stage}>
                      <span className="booking-progress-dot">{index < currentStage ? '✓' : index + 1}</span><span>{stage}</span>
                    </li>)}
                  </ol>}
                <div className="dashboard-booking-footer">
                  <span>{item.updatedAt ? 'Last updated ' + new Date(item.updatedAt).toLocaleString() : 'Status updates will appear here.'}</span>
                  <span>{item.preferredDate ? 'Preferred: ' + new Date(item.preferredDate).toLocaleDateString() : 'Flexible date'}{item.preferredTime ? ' · ' + item.preferredTime : ''}</span>
                </div>
                {item.status === 'Completed' && item.assignedProviderFirebaseUid && (
                  <div className="booking-review-box">
                    {reviewedBookingIds.includes(item.id)
                      ? <p className="booking-review-thanks">✓ Thank you — your provider review has been submitted.</p>
                      : <div className="booking-review-form">
                          <b>How was your service?</b>
                          <div className="booking-review-controls">
                            <label>Rating
                              <select value={reviewRatings[item.id] || 5} onChange={event => setReviewRatings(current => ({ ...current, [item.id]: Number(event.target.value) }))}>
                                <option value={5}>★★★★★ — Excellent</option>
                                <option value={4}>★★★★☆ — Good</option>
                                <option value={3}>★★★☆☆ — Average</option>
                                <option value={2}>★★☆☆☆ — Poor</option>
                                <option value={1}>★☆☆☆☆ — Very poor</option>
                              </select>
                            </label>
                            <textarea value={reviewComments[item.id] || ''} onChange={event => setReviewComments(current => ({ ...current, [item.id]: event.target.value }))} maxLength={1000} placeholder="Share a few words about the service (optional)" rows={2} />
                            <button className="new-btn new-btn-secondary" disabled={submittingReviewId === item.id} onClick={() => void submitBookingReview(item)}>{submittingReviewId === item.id ? 'Submitting…' : 'Submit review'}</button>
                          </div>
                        </div>}
                  </div>
                )}
              </article>
            })}</div>}
        </div>
      </>}

      {!workspaceLoading && activeRole === 'Provider' && <>
        <div className="dashboard-card-grid provider-metrics-grid">
          <article className="dashboard-card"><small>Incoming requests</small><strong>{providerJobs.filter(job => job.status === 'Assigned').length}</strong><p>Bookings waiting for your response.</p></article>
          <article className="dashboard-card"><small>Accepted</small><strong>{providerJobs.filter(job => job.status === 'Accepted').length}</strong><p>Requests you have agreed to handle.</p></article>
          <article className="dashboard-card"><small>In progress</small><strong>{providerJobs.filter(job => job.status === 'In Progress').length}</strong><p>Jobs currently being completed.</p></article>
          <article className="dashboard-card"><small>Completed</small><strong>{providerJobs.filter(job => job.status === 'Completed').length}</strong><p>Jobs successfully finished.</p></article>
          <article className="dashboard-card"><small>Verification</small><strong>{providerVerification}</strong><p>Your profile must be verified before jobs can be assigned.</p></article>
          <article className="dashboard-card"><small>Account status</small><strong>{providerStatus}</strong><p>Only active providers can receive assignments.</p></article>
          <article className="dashboard-card"><small>Customer rating</small><strong>{providerRating.reviewCount ? `★ ${providerRating.averageRating.toFixed(1)} / 5` : 'Not rated yet'}</strong><p>{providerRating.reviewCount} customer review{providerRating.reviewCount === 1 ? '' : 's'} received.</p></article>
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
          <div className="dashboard-panel-heading"><div><h3>Service requests</h3><p>Review incoming bookings, respond to customers and track each job through completion.</p></div><button className="new-btn new-btn-secondary" onClick={() => void refreshProviderJobs()} disabled={refreshingProviderJobs}>{refreshingProviderJobs ? 'Refreshing…' : '↻ Refresh requests'}</button></div>
          {providerJobs.length === 0 ? <div className="dashboard-empty"><span>🧰</span><b>No service requests yet</b><p>Bookings assigned to your verified provider account will appear here.</p></div> :
            <div className="dashboard-list">{providerJobs.map(job => <article className="dashboard-list-item provider-job-card" key={job.id}>
              <div className="admin-account-info">
                <b>{job.category} · {job.referenceId}</b>
                <small>{job.selectedServices.join(', ') || 'Service details not specified'}</small>
                <small>Customer: {job.name} · {job.phone}</small>
                <small>Address: {[job.floor, job.building, job.street, job.area, job.city, job.pinCode].filter(Boolean).join(', ')}</small>
                {job.landmark && <small>Landmark: {job.landmark}</small>}
                <small>Preferred: {job.preferredDate || 'Flexible date'} · {job.preferredTime || 'Any time'}</small>
                {job.notes && <small>Customer notes: {job.notes}</small>}
                <small>Booking fee: {(job.bookingFeeAmount ?? 0) > 0 ? '₹' + job.bookingFeeAmount : 'Not applicable'} · Payment: {job.paymentStatus || 'Not tracked'}</small>
              </div>
              <div className="admin-account-controls provider-job-actions">
                <span className={`dashboard-status ${job.status.toLowerCase().replace(/ /g, '-')}`}>{job.status}</span>
                {job.status === 'Assigned' && <>
                  <button className="new-btn new-btn-primary" disabled={busyJobId === job.id} onClick={() => void decideProviderBooking(job, 'Accepted')}>{busyJobId === job.id ? 'Saving…' : 'Accept booking'}</button>
                  <button className="new-btn new-btn-secondary" disabled={busyJobId === job.id} onClick={() => void decideProviderBooking(job, 'Rejected')}>Reject booking</button>
                </>}
                {job.status === 'Accepted' && <button className="new-btn new-btn-secondary" disabled={busyJobId === job.id} onClick={() => void updateProviderJobStatus(job, 'In Progress')}>Start job</button>}
                {job.status === 'In Progress' && <button className="new-btn new-btn-primary" disabled={busyJobId === job.id} onClick={() => void updateProviderJobStatus(job, 'Completed')}>Mark completed</button>}
                {job.status === 'Rejected' && <small className="provider-refund-note">Customer refund: ₹99 due for admin processing.</small>}
              </div>
            </article>)}</div>}
        </div>
      </>}

      {!workspaceLoading && activeRole === 'Buyer' && <>
        <div className="dashboard-card-grid">
          <article className="dashboard-card"><span>🏘️</span><h3>Find your next property</h3><p>Search published land, plots, homes and commercial listings in your preferred area.</p><button className="new-btn new-btn-primary" onClick={() => onNavigate('property')}>Explore properties →</button></article>
          <article className="dashboard-card"><span>📅</span><h3>Property activity</h3><p>Track enquiries and visit requests submitted from this account.</p><button className="new-btn new-btn-secondary" onClick={() => onNavigate('property')}>Browse listings →</button></article>
        </div>
        <div className="dashboard-panel"><div className="dashboard-panel-heading"><div><h3>My property enquiries</h3><p>Responses to your property enquiries will be reflected here.</p></div></div>
          {propertyEnquiries.length === 0 ? <div className="dashboard-empty"><b>No enquiries yet</b><p>Enquire about a published property to see it here.</p></div> : <div className="dashboard-list">{propertyEnquiries.map(x => <article className="dashboard-list-item" key={x.id}><div><b>{x.propertyTitle}</b><small>{x.propertyReference} · {x.message || 'No message'}</small></div><span className="dashboard-status">{x.status}</span></article>)}</div>}
        </div>
        <div className="dashboard-panel"><div className="dashboard-panel-heading"><div><h3>My property visits</h3><p>Your requested schedule, admin confirmation, meetup point and payment status.</p></div></div>
          {propertyVisits.length === 0 ? <div className="dashboard-empty"><b>No visits requested yet</b><p>Request a visit from a property listing to track it here.</p></div> : <div className="dashboard-list">{propertyVisits.map(x => {
            let photos: string[] = []
            try { const parsed = JSON.parse(x.propertyImagesJson || '[]'); if (Array.isArray(parsed)) photos = parsed.filter((url): url is string => typeof url === 'string' && /^https?:\/\//i.test(url)).slice(0, 2) } catch { photos = [] }
            const upiId = (import.meta.env as ImportMetaEnv & { VITE_PROPERTY_VISIT_UPI_ID?: string }).VITE_PROPERTY_VISIT_UPI_ID?.trim()
            const upiUri = upiId ? `upi://pay?pa=${encodeURIComponent(upiId)}&pn=${encodeURIComponent('Saha-yak')}&am=${encodeURIComponent(String(x.visitFeeAmount || 149))}&cu=INR&tn=${encodeURIComponent('Property visit #' + x.id)}` : ''
            const qrUrl = upiUri ? `https://api.qrserver.com/v1/create-qr-code/?size=240x240&data=${encodeURIComponent(upiUri)}` : ''
            return <article className="dashboard-list-item property-visit-buyer-card" key={x.id}>
              <div className="property-visit-summary-photos">{photos.map((src, index) => <img key={src + index} src={src} alt={x.propertyTitle + ' photo ' + (index + 1)} loading="lazy" />)}</div>
              <div className="admin-account-info">
                <b>{x.propertyTitle}</b>
                <small>{x.propertyType} · {x.propertyLocality}, {x.propertyCity} · {x.propertyReference}</small>
                <strong>₹{Number(x.propertyPrice || 0).toLocaleString('en-IN')}{x.propertyArea ? ` · ${x.propertyArea} ${x.propertyAreaUnit || ''}` : ''}</strong>
                {x.propertyDescription && <small>{x.propertyDescription}</small>}
                <small>Your requested date/time: {x.preferredDate ? new Date(x.preferredDate).toLocaleDateString('en-IN') : 'Not set'} · {x.preferredTime}</small>
                <small>Admin-adjusted date/time: {x.adminAdjustedDate ? new Date(x.adminAdjustedDate).toLocaleDateString('en-IN') : 'No adjustment'} · {x.adminAdjustedTime || 'Not set'}</small>
                <small>Admin-confirmed date/time: {x.confirmedDate ? new Date(x.confirmedDate).toLocaleDateString('en-IN') : 'Awaiting confirmation'} · {x.confirmedTime || 'Not set'}</small>
                <small>Payment: {x.paymentStatus || 'AwaitingPayment'} · Visit fee ₹{x.visitFeeAmount || 149}</small>
                {x.meetupInstructions && <small>Meetup instructions: {x.meetupInstructions}</small>}
                {x.adminRemarks && <small>Admin note: {x.adminRemarks}</small>}
                {x.meetupLocationUrl && <a href={x.meetupLocationUrl} target="_blank" rel="noreferrer">📍 Open meetup location in Google Maps ↗</a>}
                {x.status === 'AwaitingPayment' && x.paymentStatus !== 'Paid' && x.meetupLocationUrl && <div className="property-visit-payment">
                  <b>Pay ₹{x.visitFeeAmount || 149} by UPI</b>
                  {qrUrl ? <><img src={qrUrl} alt="UPI QR code for property visit fee" width="180" height="180" loading="lazy"/><small>Scan with any UPI app. Admin will verify the payment offline. No screenshot or transaction ID upload is required.</small></> : <small>UPI QR code will appear after Saha-yak configures its UPI ID.</small>}
                </div>}
              </div>
              <span className={`dashboard-status ${x.status.toLowerCase()}`}>{x.status}</span>
            </article>
          })}</div>}
        </div>
      </>}

      {(activeRole === 'Seller' || activeRole === 'Agent') && <div className="dashboard-panel">
        <div className="dashboard-panel-heading"><div><h3>{activeRole === 'Seller' ? 'Your property listings' : 'Your property workspace'}</h3><p>Listings submitted from this account, including items awaiting review.</p></div><button className="new-btn new-btn-primary" onClick={() => onNavigate('property')}>Add property +</button></div>
        {properties.length === 0 ? <div className="dashboard-empty"><span>🏡</span><b>No property listings yet</b><p>Create your first listing. New submissions are sent for review before publication.</p></div> : <div className="dashboard-list">
          {properties.map(item => <article className="dashboard-list-item" key={item.id}><div><b>{item.title}</b><small>{item.propertyType} · {item.locality}, {item.city} · {item.referenceId}</small></div><div className="dashboard-list-meta"><strong>₹{Number(item.price).toLocaleString('en-IN')}</strong><span className={'dashboard-status ' + item.status.toLowerCase()}>{item.status}</span></div></article>)}
        </div>}
      </div>}

      {(!workspaceLoading && (activeRole === 'Seller' || activeRole === 'Agent')) && <>
        <div className="dashboard-panel"><div className="dashboard-panel-heading"><div><h3>Property enquiries received</h3><p>People who contacted you about your published listings.</p></div></div>
          {propertyEnquiries.length === 0 ? <div className="dashboard-empty"><b>No enquiries received</b><p>New enquiries will appear here.</p></div> : <div className="dashboard-list">{propertyEnquiries.map(x => <article className="dashboard-list-item" key={x.id}><div><b>{x.propertyTitle} · {x.name}</b><small>{x.propertyReference} · {x.phone}</small><small>{x.message || 'No message'}</small></div><span className="dashboard-status">{x.status}</span></article>)}</div>}
        </div>
        <div className="dashboard-panel"><div className="dashboard-panel-heading"><div><h3>Property visit requests</h3><p>Visit requests for your listings.</p></div></div>
          {propertyVisits.length === 0 ? <div className="dashboard-empty"><b>No visit requests</b><p>New visit requests will appear here.</p></div> : <div className="dashboard-list">{propertyVisits.map(x => <article className="dashboard-list-item" key={x.id}><div><b>{x.propertyTitle} · {x.name}</b><small>{x.propertyReference} · {x.phone}</small><small>{x.preferredDate ? new Date(x.preferredDate).toLocaleDateString() : 'Date not set'} · {x.preferredTime}</small></div><span className="dashboard-status">{x.status}</span></article>)}</div>}
        </div>
      </>}
      {!workspaceLoading && !activeRole && <div className="dashboard-panel"><h3>No workspace roles found</h3><p>Complete your profile setup to choose Customer, Service Provider, Buyer, Seller or Agent.</p><button className="new-btn new-btn-primary" onClick={() => onNavigate('onboarding')}>Complete profile</button></div>}

      {isAdmin && <div className="dashboard-admin-banner"><b>Administrator access detected</b><p>Admin tools are intentionally kept separate from user workspaces and require dedicated permission checks.</p></div>}

      <div className="dashboard-quick-links"><button onClick={() => onNavigate('home')}>← Back to home</button><button onClick={() => onNavigate('services')}>Services</button><button onClick={() => onNavigate('property')}>Properties</button></div>
    </div>
  </section>
}
