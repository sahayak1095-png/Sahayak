import './my-bookings-centre.css'
import { useCallback, useEffect, useMemo, useState } from 'react'
import Dialog from './Dialog'
import { activitiesAPI, dashboardAPI, eventEnquiriesAPI, requestsAPI, resortBookingsAPI, resortsAPI, type ActivityBooking, type DashboardPropertyActivity, type DashboardPropertyUnlock, type EventEnquiry, type ResortBooking, type ResortListing, type ServiceRequest } from '../services/api'

type BookingKind = 'Service' | 'Resort' | 'Activity' | 'Event enquiry' | 'Property visit' | 'Property unlock'
type BookingFilter = 'All' | 'Upcoming' | 'Pending' | 'Completed' | 'Cancelled'
type BookingCategory = 'All' | 'Services' | 'Properties' | 'Stays' | 'Activities' | 'Events'
interface BookingRecord {
  key: string
  reference: string
  kind: BookingKind
  title: string
  subtitle: string
  date: string
  location: string
  amount?: number
  status: string
  updatedAt: string
  detail: string[]
  mapDestination?: string
  mapUrl?: string
  raw: ServiceRequest | ResortBooking | ActivityBooking | EventEnquiry | DashboardPropertyActivity | DashboardPropertyUnlock
}

const dateLabel = (value?: string | null) => value ? new Date(value).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }) : 'Not scheduled'
const money = (value?: number) => value === undefined ? 'Amount not available' : '₹' + value.toLocaleString('en-IN', { maximumFractionDigits: 2 })
const isCancelled = (status: string) => /cancel/i.test(status)
const isCompleted = (status: string) => /completed|closed/i.test(status)
const isPending = (status: string) => /pending|awaiting|requested|new|verification/i.test(status)

function statusLabel(row: BookingRecord) {
  if (row.kind === 'Property unlock') {
    const item = row.raw as DashboardPropertyUnlock
    if (item.status === 'Approved') return 'Property unlocked'
    if (item.status === 'Rejected') return 'Unlock payment rejected'
    return 'Unlock payment pending approval'
  }
  if (row.kind === 'Property visit') {
    const item = row.raw as DashboardPropertyActivity
    const visitStatus = item.status || 'Requested'
    if (item.paymentStatus === 'Payment Approved') {
      return /confirm/i.test(visitStatus)
        ? 'Payment approved · Visit confirmed'
        : 'Payment approved · Visit requested'
    }
    if (item.paymentStatus === 'Payment Rejected') return 'Visit payment rejected'
    if (item.paymentStatus === 'Payment Pending') return 'Payment verification pending · Visit requested'
    return visitStatus
  }
  if (row.kind === 'Resort') {
    const item = row.raw as ResortBooking
    if (item.bookingStatus === 'Cancelled') return 'Cancelled'
    if (item.paymentStatus === 'Payment Rejected') return 'Payment rejected'
    if (item.paymentStatus === 'Payment Verification Pending') return 'Payment verification pending'
    if (item.bookingStatus === 'Confirmed' || item.paymentStatus === 'Payment Confirmed') return 'Confirmed'
    return item.bookingStatus || item.paymentStatus
  }
  return row.status || 'Pending'
}

function toRecords(services: ServiceRequest[], resorts: ResortBooking[], activities: ActivityBooking[], events: EventEnquiry[], visits: DashboardPropertyActivity[], unlocks: DashboardPropertyUnlock[], directory: ResortListing[]): BookingRecord[] {
  return [
    ...services.map(item => ({ key: 'service-' + item.id, reference: item.referenceId, kind: 'Service' as const, title: item.category, subtitle: item.selectedServices.join(', ') || 'Service request', date: item.preferredDate || item.submittedAt, location: [item.area, item.city].filter(Boolean).join(', '), status: item.status, updatedAt: item.updatedAt || item.submittedAt, detail: ['Services: ' + (item.selectedServices.join(', ') || 'Not specified'), 'Address: ' + [item.floor, item.building, item.street, item.area, item.city, item.pinCode].filter(Boolean).join(', '), 'Preferred time: ' + (item.preferredTime || 'Any time'), 'Notes: ' + (item.notes || 'None')], raw: item })),
    ...resorts.map(item => { const listing = directory.find(value => value.id === item.resortListingId); const confirmed = item.bookingStatus === 'Confirmed' || item.paymentStatus === 'Payment Confirmed'; const address = [listing?.address, listing?.locality, listing?.city].filter(Boolean).join(', '); const location = confirmed && address ? address : confirmed ? 'Location details unavailable' : 'Shared after payment confirmation'; return { key: 'resort-' + item.id, reference: item.referenceId, kind: 'Resort' as const, title: item.resortName, subtitle: item.unitName + ' · ' + item.nights + ' night(s) · ' + item.quantity + ' unit(s)', date: item.checkIn, location, amount: item.totalAmount, status: item.bookingStatus, updatedAt: item.updatedAt || item.createdAt, detail: ['Resort address: ' + location, 'Check-in: ' + dateLabel(item.checkIn), 'Check-out: ' + dateLabel(item.checkOut), 'Guests: ' + item.adults + ' adults · ' + item.children + ' children', 'Total: ' + money(item.totalAmount), 'Advance: ' + money(item.advanceAmount), 'Balance: ' + money(item.balanceAmount), 'Payment: ' + item.paymentStatus, 'Saha-yak note: ' + (item.adminNote || 'No additional note')], raw: item } }),
    ...activities.map(item => ({ key: 'activity-' + item.id, reference: item.referenceId, kind: 'Activity' as const, title: item.activity?.name || 'Activity booking', subtitle: item.slot + ' · ' + item.participants + ' participant(s)', date: item.activityDate, location: item.activity?.pickupLocation || 'Pickup details shared by host', amount: item.totalAmount, status: item.status, updatedAt: item.updatedAt || item.createdAt, detail: ['Date: ' + dateLabel(item.activityDate), 'Slot: ' + item.slot, 'Participants: ' + item.participants, 'Total: ' + money(item.totalAmount), 'Host: ' + (item.activity?.hostName || 'Saha-yak activity host'), 'Host note: ' + (item.adminNote || 'No additional note')], raw: item })),
    ...events.map(item => ({ key: 'event-' + item.id, reference: item.referenceId, kind: 'Event enquiry' as const, title: item.eventType, subtitle: item.eventCategory + ' · ' + (item.guestCount ? item.guestCount + ' guests' : 'Guest count not set'), date: item.eventDate, location: item.location, amount: item.confirmedAmount ?? undefined, status: item.status, updatedAt: item.updatedAt || item.createdAt, detail: ['Event: ' + item.eventType, 'Category: ' + item.eventCategory, 'Date: ' + dateLabel(item.eventDate), 'Preferred time: ' + item.eventTime, 'Location: ' + item.location, 'Guests: ' + (item.guestCount ?? 'Not specified'), 'Estimated budget: ' + (item.budget ? money(item.budget) : 'Not specified'), 'Confirmed amount: ' + (item.confirmedAmount ? money(item.confirmedAmount) : 'Awaiting quote'), 'Advance (15%): ' + (item.advanceAmount ? money(item.advanceAmount) : 'Awaiting quote'), 'Details: ' + item.details], raw: item })),
    ...visits.map(item => {
      const confirmed = /confirm/i.test(item.status || '') && item.paymentStatus === 'Payment Approved' && !!item.mapAddress?.trim()
      const fullAddress = [item.mapAddress, item.mapLocality, item.mapCity, item.mapPinCode].filter(Boolean).join(', ')
      const meetupReady = item.paymentStatus === 'Payment Approved' && !!item.meetupLocation && !!item.pickupInstructions && !!item.meetupDate && !!item.meetupTime
      const location = meetupReady ? item.meetupLocation! : confirmed ? fullAddress : 'Meetup details will appear after admin coordination'
      return { key: 'visit-' + item.id, reference: item.propertyReference, kind: 'Property visit' as const, title: item.propertyTitle, subtitle: 'Property visit · ' + (item.paymentStatus || 'Payment Pending'), date: item.meetupDate || item.preferredDate || item.createdAt, location, status: item.status, updatedAt: item.createdAt, mapDestination: meetupReady ? item.meetupLocation! : confirmed ? fullAddress : undefined, mapUrl: meetupReady ? item.meetupMapUrl || undefined : undefined, detail: ['Property: ' + item.propertyTitle, 'Reference: ' + item.propertyReference, 'Visit status: ' + item.status, 'Payment status: ' + item.paymentStatus, 'Meetup location: ' + (item.meetupLocation || 'Awaiting admin details'), 'Meetup map: ' + (item.meetupMapUrl || 'Not provided'), 'Pickup instructions: ' + (item.pickupInstructions || 'Awaiting admin details'), 'Confirmed date: ' + dateLabel(item.meetupDate), 'Confirmed time: ' + (item.meetupTime || 'Awaiting admin details'), 'Property address: ' + location, 'Requested date: ' + dateLabel(item.preferredDate), 'Preferred time: ' + (item.preferredTime || 'To be coordinated'), 'Message: ' + (item.message || 'None')], raw: item }
    }),
    ...unlocks.map(item => ({
      key: 'unlock-' + item.id,
      reference: item.propertyReference,
      kind: 'Property unlock' as const,
      title: item.propertyTitle,
      subtitle: 'Property details unlock · ' + money(item.amount),
      date: item.createdAt,
      location: 'Property details access',
      amount: item.amount,
      status: item.status,
      updatedAt: item.updatedAt || item.createdAt,
      detail: ['Property: ' + item.propertyTitle, 'Reference: ' + item.propertyReference, 'Unlock amount: ' + money(item.amount), 'Payment status: ' + (item.status === 'Approved' ? 'Approved — full details unlocked' : item.status === 'Rejected' ? 'Rejected' : 'Pending Admin approval'), 'Admin note: ' + (item.adminNote || 'None'), 'Submitted: ' + dateLabel(item.createdAt)],
      raw: item
    })),
  ]
}

export default function MyBookingsCentre() {
  const [rows, setRows] = useState<BookingRecord[]>([])
  const [filter, setFilter] = useState<BookingFilter>('All')
  const [category, setCategory] = useState<BookingCategory>('All')
  const [selected, setSelected] = useState<BookingRecord | null>(null)
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [errors, setErrors] = useState<string[]>([])
  const guestName = (localStorage.getItem('sahayak-guest-name') || '').trim()

  const load = useCallback(async (quiet = false) => {
    if (quiet) setRefreshing(true); else setLoading(true)
    const results = await Promise.allSettled([
      requestsAPI.getMine(),
      resortBookingsAPI.getMine(),
      activitiesAPI.getMine(),
      eventEnquiriesAPI.getMine(),
      dashboardAPI.getMyPropertyVisits(),
      dashboardAPI.getMyPropertyUnlocks(),
      resortsAPI.browse()
    ])
    const labels = ['Service bookings', 'Resort bookings', 'Activity bookings', 'Event enquiries', 'Property visits', 'Property unlocks', 'Resort directory']
    const failures = results.flatMap((result, index) => result.status === 'rejected' ? [labels[index] + ': ' + (result.reason instanceof Error ? result.reason.message : 'Unable to load')] : [])
    const services = results[0].status === 'fulfilled' ? results[0].value as ServiceRequest[] : []
    const resorts = results[1].status === 'fulfilled' ? results[1].value as ResortBooking[] : []
    const activities = results[2].status === 'fulfilled' ? results[2].value as ActivityBooking[] : []
    const events = results[3].status === 'fulfilled' ? results[3].value as EventEnquiry[] : []
    const visits = results[4].status === 'fulfilled' ? results[4].value as DashboardPropertyActivity[] : []
    const unlocks = results[5].status === 'fulfilled' ? results[5].value as DashboardPropertyUnlock[] : []
    const directory = results[6].status === 'fulfilled' ? results[6].value as ResortListing[] : []
    setRows(toRecords(services, resorts, activities, events, visits, unlocks, directory).sort((a, b) => new Date(b.updatedAt || b.date).getTime() - new Date(a.updatedAt || a.date).getTime()))
    setErrors(failures)
    setLoading(false); setRefreshing(false)
  }, [])

  useEffect(() => { void load() }, [load])
  useEffect(() => {
    const refresh = () => { void load(true) }
    window.addEventListener('sahayak-refresh-bookings', refresh)
    return () => window.removeEventListener('sahayak-refresh-bookings', refresh)
  }, [load])

  const counts = useMemo(() => ({
    All: rows.length,
    Upcoming: rows.filter(row => !isCancelled(statusLabel(row)) && !isCompleted(statusLabel(row)) && new Date(row.date).getTime() >= new Date(new Date().toDateString()).getTime()).length,
    Pending: rows.filter(row => isPending(statusLabel(row))).length,
    Completed: rows.filter(row => isCompleted(statusLabel(row))).length,
    Cancelled: rows.filter(row => isCancelled(statusLabel(row))).length
  }), [rows])
  const categoryCounts = useMemo(() => ({
    All: rows.length,
    Services: rows.filter(row => row.kind === 'Service').length,
    Properties: rows.filter(row => row.kind === 'Property visit' || row.kind === 'Property unlock').length,
    Stays: rows.filter(row => row.kind === 'Resort').length,
    Activities: rows.filter(row => row.kind === 'Activity').length,
    Events: rows.filter(row => row.kind === 'Event enquiry').length
  }), [rows])
  const visible = rows.filter(row => {
    const matchesCategory = category === 'All' || (category === 'Services' && row.kind === 'Service') || (category === 'Properties' && (row.kind === 'Property visit' || row.kind === 'Property unlock')) || (category === 'Stays' && row.kind === 'Resort') || (category === 'Activities' && row.kind === 'Activity') || (category === 'Events' && row.kind === 'Event enquiry')
    if (!matchesCategory) return false
    const status = statusLabel(row)
    if (filter === 'All') return true
    if (filter === 'Upcoming') return !isCancelled(status) && !isCompleted(status) && new Date(row.date).getTime() >= new Date(new Date().toDateString()).getTime()
    if (filter === 'Pending') return isPending(status)
    if (filter === 'Completed') return isCompleted(status)
    return isCancelled(status)
  })

  return <section className="customer-bookings-panel sy-my-bookings-centre" id="my-bookings-centre">
    <div className="customer-bookings-heading"><div><span className="customer-section-kicker">YOUR SAHA-YAK ACTIVITY</span><h3>{guestName ? `Hello, ${guestName} 👋` : 'My bookings'}</h3><p>Your service requests, property activity, stays, activities and event enquiries together in one place.</p></div><button type="button" className="customer-refresh-button" onClick={() => void load(true)} disabled={refreshing}><span className={refreshing ? 'is-spinning' : ''}>↻</span> {refreshing ? 'Updating…' : 'Refresh'}</button></div>
    <div className="sy-bookings-summary"><div><b>{rows.length}</b><span>Total activity</span></div><div><b>{counts.Pending}</b><span>Pending</span></div><div><b>{counts.Completed}</b><span>Completed</span></div><div><b>{categoryCounts.Properties}</b><span>Property requests</span></div></div>
    <div className="sy-bookings-category-filters" role="group" aria-label="Filter by booking type">
      {(['All', 'Services', 'Properties', 'Stays', 'Activities', 'Events'] as BookingCategory[]).map(value => <button type="button" key={value} className={category === value ? 'active' : ''} aria-pressed={category === value} onClick={() => setCategory(value)}>{value}<span>{categoryCounts[value]}</span></button>)}
    </div>
    <div className="sy-bookings-filters" role="group" aria-label="Filter bookings">
      {(['All', 'Upcoming', 'Pending', 'Completed', 'Cancelled'] as BookingFilter[]).map(value => <button type="button" key={value} className={filter === value ? 'active' : ''} aria-pressed={filter === value} onClick={() => setFilter(value)}>{value}<span>{counts[value]}</span></button>)}
    </div>
    {errors.length > 0 && <div className="dashboard-alert" role="status">{errors.join(' · ')}</div>}
    {loading ? <div className="sy-bookings-loading">{[1,2,3].map(value => <div className="sy-booking-skeleton" key={value}><i/><span/><span/><b/></div>)}</div> :
      visible.length ? <div className="sy-bookings-list">{visible.map(row => {
        const status = statusLabel(row)
        const state = isCancelled(status) ? 'cancelled' : isCompleted(status) ? 'completed' : isPending(status) ? 'pending' : 'active'
        return <article className="sy-unified-booking-card" key={row.key}>
          <div className="sy-unified-booking-main"><span className="sy-unified-booking-type">{row.kind}</span><span className={'sy-unified-booking-status ' + state}>{status}</span></div>
          <h4>{row.title}</h4><p>{row.subtitle}</p>
          <div className="sy-unified-booking-meta"><span><small>Booking ID</small><b>{row.reference}</b></span><span><small>Date</small><b>{dateLabel(row.date)}</b></span><span><small>Location</small><b>{row.location || 'Details pending'}</b></span>{row.amount !== undefined && <span><small>Amount</small><b>{money(row.amount)}</b></span>}</div>
          <div className="sy-unified-booking-actions"><button type="button" className="new-btn new-btn-secondary" onClick={() => setSelected(row)}>View details</button>{row.mapUrl ? <a href={row.mapUrl} target="_blank" rel="noreferrer">Open meetup map ↗</a> : row.mapDestination && <a href={'https://www.google.com/maps/dir/?api=1&destination=' + encodeURIComponent(row.mapDestination)} target="_blank" rel="noreferrer">Get exact directions ↗</a>}<a href="tel:8884721366">Contact support</a></div>
        </article>
      })}</div> : <div className="customer-filter-empty"><b>{filter === 'All' ? 'No bookings yet' : 'No ' + filter.toLowerCase() + ' bookings'}</b><span>Your service, property, stay, activity and event enquiries will appear here as soon as you make them.</span></div>}
    <Dialog open={!!selected} title={selected ? selected.kind + ' booking details' : 'Booking details'} onClose={() => setSelected(null)} className="sy-booking-detail-dialog">
      {selected && <div className="sy-booking-detail-content"><span className="sy-unified-booking-type">{selected.kind}</span><h3>{selected.title}</h3><b className={'sy-unified-booking-status ' + (isCancelled(statusLabel(selected)) ? 'cancelled' : isCompleted(statusLabel(selected)) ? 'completed' : 'pending')}>{statusLabel(selected)}</b><p className="sy-booking-detail-reference">{selected.reference}</p><div className="sy-booking-detail-grid">{selected.detail.map(line => { const split = line.indexOf(':'); return <div key={line}><small>{split > -1 ? line.slice(0, split) : 'Details'}</small><b>{split > -1 ? line.slice(split + 1).trim() : line}</b></div> })}</div><div className="sy-unified-booking-actions">{selected.mapUrl ? <a href={selected.mapUrl} target="_blank" rel="noreferrer">Open meetup map ↗</a> : selected.mapDestination && <a href={'https://www.google.com/maps/dir/?api=1&destination=' + encodeURIComponent(selected.mapDestination)} target="_blank" rel="noreferrer">Get exact directions ↗</a>}<a href="tel:8884721366">Call Saha-yak support</a><button type="button" className="new-btn new-btn-secondary" onClick={() => setSelected(null)}>Close</button></div></div>}
    </Dialog>
  </section>
}
