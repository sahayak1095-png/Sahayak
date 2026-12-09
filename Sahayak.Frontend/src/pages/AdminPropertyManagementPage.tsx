import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react'
import { dashboardAPI, type AdminPropertyEnquiry, type AdminPropertyListing, type AdminPropertyVisit } from '../services/api'
import { showToast } from '../services/uiFeedback'

type PropertyFilter = 'All' | 'Pending' | 'Published' | 'Rejected' | 'NeedsChanges'
type PropertyTab = 'listings' | 'enquiries' | 'visits'

export default function AdminPropertyManagementPage() {
  const [items, setItems] = useState<AdminPropertyListing[]>([])
  const [enquiries, setEnquiries] = useState<AdminPropertyEnquiry[]>([])
  const [visits, setVisits] = useState<AdminPropertyVisit[]>([])
  const [tab, setTab] = useState<PropertyTab>('listings')
  const [filter, setFilter] = useState<PropertyFilter>('Pending')
  const [search, setSearch] = useState('')
  const [loading, setLoading] = useState(true)
  const [busyId, setBusyId] = useState<number | null>(null)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [editingVisit, setEditingVisit] = useState<AdminPropertyVisit | null>(null)
  const [visitDraft, setVisitDraft] = useState({ name: '', phone: '', preferredDate: '', preferredTime: '', adminAdjustedDate: '', adminAdjustedTime: '', confirmedDate: '', confirmedTime: '', meetupLocationUrl: '', meetupInstructions: '', paymentStatus: 'AwaitingPayment' as 'AwaitingPayment' | 'Paid' | 'Rejected', adminRemarks: '', status: 'Requested' as 'Requested' | 'AwaitingPayment' | 'Confirmed' | 'Rejected' | 'Cancelled' | 'Completed' })

  const load = useCallback(async () => {
    setLoading(true); setError('')
    try {
      const [propertyRows, enquiryRows, visitRows] = await Promise.all([
        dashboardAPI.getAdminProperties(),
        dashboardAPI.getAdminPropertyEnquiries().catch(() => []),
        dashboardAPI.getAdminPropertyVisits().catch(() => [])
      ])
      setItems(propertyRows); setEnquiries(enquiryRows); setVisits(visitRows)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Unable to load property management data.')
    } finally { setLoading(false) }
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
      showToast(`${item.referenceId} ${status === 'Published' ? 'published' : status === 'Rejected' ? 'rejected' : 'marked for changes'}.`, 'success')
    } catch (cause) {
      const message = cause instanceof Error ? cause.message : 'Unable to update this listing.'
      setError(message); showToast(message, 'error')
    }
    finally { setBusyId(null) }
  }

  const updateEnquiry = async (item: AdminPropertyEnquiry, status: 'New' | 'Contacted' | 'Closed') => {
    setBusyId(item.id); setError(''); setNotice('')
    try {
      await dashboardAPI.updateAdminPropertyEnquiryStatus(item.id, status)
      setEnquiries(current => current.map(x => x.id === item.id ? { ...x, status } : x))
      setNotice(`Enquiry for ${item.propertyReference} updated to ${status}.`)
      showToast(`Enquiry ${item.propertyReference} moved to ${status}.`, 'success')
    } catch (cause) {
      const message = cause instanceof Error ? cause.message : 'Unable to update enquiry.'
      setError(message); showToast(message, 'error')
    }
    finally { setBusyId(null) }
  }

  const openVisitEditor = (item: AdminPropertyVisit) => {
    setEditingVisit(item)
    setVisitDraft({
      name: item.name, phone: item.phone,
      preferredDate: item.preferredDate ? item.preferredDate.slice(0, 10) : '',
      preferredTime: item.preferredTime || '',
      adminAdjustedDate: item.adminAdjustedDate ? item.adminAdjustedDate.slice(0, 10) : '',
      adminAdjustedTime: item.adminAdjustedTime || '',
      confirmedDate: item.confirmedDate ? item.confirmedDate.slice(0, 10) : '',
      confirmedTime: item.confirmedTime || '',
      meetupLocationUrl: item.meetupLocationUrl || '',
      meetupInstructions: item.meetupInstructions || '',
      paymentStatus: (item.paymentStatus || 'AwaitingPayment') as 'AwaitingPayment' | 'Paid' | 'Rejected',
      adminRemarks: item.adminRemarks || '',
      status: item.status as 'Requested' | 'AwaitingPayment' | 'Confirmed' | 'Rejected' | 'Cancelled' | 'Completed'
    })
  }

  const saveVisit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!editingVisit) return
    setBusyId(editingVisit.id); setError(''); setNotice('')
    try {
      await dashboardAPI.updateAdminPropertyVisit(editingVisit.id, {
        ...visitDraft,
        preferredDate: visitDraft.preferredDate,
        confirmedDate: visitDraft.confirmedDate || null
      })
      setNotice(`Visit request #${editingVisit.id} updated.`)
      showToast(`Visit request #${editingVisit.id} saved successfully.`, 'success')
      setEditingVisit(null)
      await load()
    } catch (cause) {
      const message = cause instanceof Error ? cause.message : 'Unable to save visit details.'
      setError(message); showToast(message, 'error')
    }
    finally { setBusyId(null) }
  }

  return <div className="dashboard-panel admin-accounts-panel">
    <div className="dashboard-panel-heading"><div><h3>Property management</h3><p>Review listings, customer enquiries and property visit requests.</p></div><button className="new-btn new-btn-secondary" onClick={() => void load()} disabled={loading || busyId !== null}>{loading ? 'Refreshing…' : '↻ Refresh'}</button></div>
    <div className="admin-property-tabs" role="tablist" aria-label="Property management sections">
      <button role="tab" aria-selected={tab === 'listings'} className={tab === 'listings' ? 'active' : ''} onClick={() => setTab('listings')}>Listings <span>{items.length}</span></button>
      <button role="tab" aria-selected={tab === 'enquiries'} className={tab === 'enquiries' ? 'active' : ''} onClick={() => setTab('enquiries')}>Enquiries <span>{enquiries.length}</span></button>
      <button role="tab" aria-selected={tab === 'visits'} className={tab === 'visits' ? 'active' : ''} onClick={() => setTab('visits')}>Visit requests <span>{visits.length}</span></button>
    </div>
    {error && <div className="dashboard-alert" role="alert">{error}</div>}
    {notice && <div className="dashboard-success" role="status">{notice}</div>}
    {tab === 'listings' ? <>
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
      {loading ? <p className="dashboard-empty">Loading property listings…</p> : visible.length === 0 ? <div className="dashboard-empty"><b>No matching property listings</b><p>Try another status or search.</p></div> :
        <div className="dashboard-list">{visible.map(item => <article className="dashboard-list-item admin-account-row" key={item.id}>
          <div className="admin-account-main"><span className="admin-account-avatar">⌂</span><div className="admin-account-info">
            <b>{item.title}</b><small>{item.propertyType} · {item.listingType} · {item.locality}, {item.city}</small>
            <small>{item.referenceId} · Owner: {item.ownerName} {item.ownerPhone ? `· ${item.ownerPhone}` : ''}</small>
            <small>₹{Number(item.price).toLocaleString('en-IN')}{item.landArea ? ` · ${item.landArea} ${item.landAreaUnit || ''}` : ''}</small>
          </div></div>
          <div className="admin-account-controls"><span className={`dashboard-status ${item.status.toLowerCase()}`}>{item.status === 'NeedsChanges' ? 'Needs changes' : item.status}</span>
            <div className="admin-account-actions">
              {item.status !== 'Published' && <button className="new-btn new-btn-primary" disabled={busyId !== null} aria-busy={busyId === item.id} onClick={() => void moderate(item, 'Published')}>{busyId === item.id ? 'Saving…' : 'Publish'}</button>}
              {item.status !== 'Rejected' && <button className="new-btn new-btn-secondary" disabled={busyId !== null} aria-busy={busyId === item.id} onClick={() => void moderate(item, 'Rejected')}>{busyId === item.id ? 'Saving…' : 'Reject'}</button>}
              {item.status === 'Pending' && <button className="new-btn new-btn-secondary" disabled={busyId !== null} aria-busy={busyId === item.id} onClick={() => void moderate(item, 'NeedsChanges')}>{busyId === item.id ? 'Saving…' : 'Needs changes'}</button>}
            </div>
          </div>
        </article>)}</div>}
    </> : tab === 'enquiries' ? <>
      <div className="dashboard-panel-heading"><div><h3>Property enquiries</h3><p>Customer messages and contact details for listed properties.</p></div></div>
      {loading ? <p className="dashboard-empty">Loading enquiries…</p> : enquiries.length ? <div className="dashboard-list">{enquiries.map(item => <article className="dashboard-list-item admin-account-row" key={item.id}>
        <div className="admin-account-info"><b>{item.propertyTitle}</b><small>{item.propertyReference} · {item.name} · {item.phone}</small><small>{item.message || 'No message provided'}</small><small>Received {new Date(item.createdAt).toLocaleString('en-IN')}</small></div>
        <div className="admin-account-controls"><select aria-label={`Enquiry status ${item.id}`} value={item.status} disabled={busyId === item.id} onChange={e => void updateEnquiry(item, e.target.value as 'New' | 'Contacted' | 'Closed')}>{['New', 'Contacted', 'Closed'].map(x => <option key={x}>{x}</option>)}</select></div>
      </article>)}</div> : <div className="dashboard-empty"><b>No property enquiries yet</b><p>Customer enquiries will appear here.</p></div>}
    </> : <>
      <div className="dashboard-panel-heading"><div><h3>Property visit requests</h3><p>Coordinate requested visits with property owners and customers.</p></div></div>
      {loading ? <p className="dashboard-empty">Loading visit requests…</p> : visits.length ? <div className="dashboard-list">{visits.map(item => <article className="dashboard-list-item admin-account-row" key={item.id}>
        <div className="admin-account-info">
          <b>{item.propertyTitle}</b>
          <small>{item.propertyType} · {item.propertyLocality}, {item.propertyCity} · {item.propertyReference}</small>
          <small>Buyer: {item.name} · {item.phone}</small>
          <small>Requested: {new Date(item.preferredDate).toLocaleDateString('en-IN')} · {item.preferredTime}</small>
          <small>Confirmed: {item.confirmedDate ? new Date(item.confirmedDate).toLocaleDateString('en-IN') : 'Not set'} · {item.confirmedTime || 'Not set'}</small>
          <small>Payment: {item.paymentStatus} · Visit fee ₹{item.visitFeeAmount}</small>
          {item.meetupLocationUrl && <a href={item.meetupLocationUrl} target="_blank" rel="noreferrer">Open meetup location ↗</a>}
        </div>
        <div className="admin-account-controls"><span className={`dashboard-status ${item.status.toLowerCase()}`}>{item.status}</span><button className="new-btn new-btn-primary" disabled={busyId !== null} onClick={() => openVisitEditor(item)}>Edit visit</button></div>
      </article>)}</div> : <div className="dashboard-empty"><b>No property visits requested yet</b><p>Visit requests will appear here.</p></div>}
      {editingVisit && <form className="dashboard-panel property-visit-admin-editor" onSubmit={saveVisit}>
        <div className="dashboard-panel-heading"><div><h3>Edit property visit #{editingVisit.id}</h3><p>{editingVisit.propertyTitle} · {editingVisit.propertyReference}</p></div><button type="button" className="new-btn new-btn-secondary" onClick={() => setEditingVisit(null)}>Close</button></div>
        <div className="request-fields-grid">
          <label className="request-field"><span>Buyer name</span><input required value={visitDraft.name} onChange={e => setVisitDraft(x => ({...x,name:e.target.value}))}/></label>
          <label className="request-field"><span>Buyer mobile</span><input required maxLength={20} value={visitDraft.phone} onChange={e => setVisitDraft(x => ({...x,phone:e.target.value}))}/></label>
          <label className="request-field"><span>Buyer requested date (original)</span><input type="date" value={visitDraft.preferredDate} readOnly disabled /></label>
          <label className="request-field"><span>Buyer requested time (original)</span><input value={visitDraft.preferredTime} readOnly disabled /></label>
          <label className="request-field"><span>Admin-adjusted date</span><input type="date" value={visitDraft.adminAdjustedDate} onChange={e => setVisitDraft(x => ({...x,adminAdjustedDate:e.target.value}))}/></label>
          <label className="request-field"><span>Admin-adjusted time</span><input value={visitDraft.adminAdjustedTime} onChange={e => setVisitDraft(x => ({...x,adminAdjustedTime:e.target.value}))} placeholder="Optional proposed time"/></label>
          <label className="request-field"><span>Confirmed visit date</span><input type="date" value={visitDraft.confirmedDate} onChange={e => setVisitDraft(x => ({...x,confirmedDate:e.target.value}))}/></label>
          <label className="request-field"><span>Confirmed visit time</span><input value={visitDraft.confirmedTime} onChange={e => setVisitDraft(x => ({...x,confirmedTime:e.target.value}))} placeholder="e.g. 10:30 AM"/></label>
          <label className="request-field request-field-wide"><span>Google Maps meetup link</span><input type="url" value={visitDraft.meetupLocationUrl} onChange={e => setVisitDraft(x => ({...x,meetupLocationUrl:e.target.value}))} placeholder="https://maps.google.com/..."/></label>
          <label className="request-field request-field-wide"><span>Meetup instructions</span><textarea rows={2} maxLength={1000} value={visitDraft.meetupInstructions} onChange={e => setVisitDraft(x => ({...x,meetupInstructions:e.target.value}))}/></label>
          <label className="request-field"><span>Payment status</span><select value={visitDraft.paymentStatus} onChange={e => setVisitDraft(x => ({...x,paymentStatus:e.target.value as typeof x.paymentStatus}))}><option value="AwaitingPayment">Awaiting payment</option><option value="Paid">Paid (verified offline)</option><option value="Rejected">Payment rejected</option></select></label>
          <label className="request-field"><span>Visit status</span><select value={visitDraft.status} onChange={e => setVisitDraft(x => ({...x,status:e.target.value as typeof x.status}))}>{['Requested','AwaitingPayment','Confirmed','Rejected','Cancelled','Completed'].map(x => <option key={x} value={x}>{x}</option>)}</select></label>
          <label className="request-field request-field-wide"><span>Admin remarks (visible to buyer)</span><textarea rows={2} maxLength={1000} value={visitDraft.adminRemarks} onChange={e => setVisitDraft(x => ({...x,adminRemarks:e.target.value}))}/></label>
        </div>
        <p className="dashboard-note">The buyer's original requested date/time is preserved. Admin-adjusted and final confirmed schedules are stored separately. Mark payment as Paid only after checking the UPI credit in your bank or UPI app.</p>
        <button type="submit" className="new-btn new-btn-primary" disabled={busyId !== null} aria-busy={busyId === editingVisit.id}>{busyId === editingVisit.id ? 'Saving…' : 'Save all visit changes'}</button>
      </form>}
    </>}
  </div>
}
