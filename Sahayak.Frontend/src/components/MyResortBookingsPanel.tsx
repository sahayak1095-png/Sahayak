import { useCallback, useEffect, useState } from 'react'
import { resortBookingsAPI, type ResortBooking, type ResortPaymentSettings } from '../services/api'
import BookingTimeline from './BookingTimeline'
import LoadingSkeleton from './LoadingSkeleton'

const money = (value: number) => '₹' + value.toLocaleString('en-IN', { maximumFractionDigits: 2 })
const date = (value: string) => new Date(value).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })

export default function MyResortBookingsPanel() {
  const [rows, setRows] = useState<ResortBooking[]>([])
  const [payment, setPayment] = useState<ResortPaymentSettings | null>(null)
  const [references, setReferences] = useState<Record<number, string>>({})
  const [busyId, setBusyId] = useState<number | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  const load = useCallback(async (quiet = false) => {
    if (!quiet) setLoading(true)
    try {
      const [bookings, settings] = await Promise.all([resortBookingsAPI.getMine(), resortBookingsAPI.paymentSettings()])
      setRows(bookings); setPayment(settings); setError('')
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Unable to load your resort bookings.')
    } finally { setLoading(false) }
  }, [])

  useEffect(() => {
    void load()
    const refresh = window.setInterval(() => {
      if (document.visibilityState === 'visible') void load(true)
    }, 20000)
    return () => window.clearInterval(refresh)
  }, [load])

  const submitPayment = async (row: ResortBooking) => {
    const reference = (references[row.id] || '').trim()
    if (!/^[A-Za-z0-9-]{6,100}$/.test(reference)) { setError('Enter a valid UPI transaction reference (6–100 letters or numbers).'); return }
    setBusyId(row.id); setError(''); setNotice('')
    try {
      const updated = await resortBookingsAPI.submitPayment(row.id, { upiTransactionReference: reference })
      setRows(current => current.map(item => item.id === row.id ? updated : item))
      setNotice('Payment details submitted. We will update this booking after verification.')
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Unable to submit payment.') }
    finally { setBusyId(null) }
  }

  const cancel = async (row: ResortBooking) => {
    if (!window.confirm('Cancel booking ' + row.referenceId + '?')) return
    setBusyId(row.id); setError(''); setNotice('')
    try {
      const updated = await resortBookingsAPI.cancel(row.id)
      setRows(current => current.map(item => item.id === row.id ? updated : item))
      setNotice('Your booking has been cancelled.')
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Unable to cancel booking.') }
    finally { setBusyId(null) }
  }

  return <section className="customer-bookings-panel resort-my-bookings" id="my-resort-bookings">
    <div className="customer-bookings-heading"><div><span className="customer-section-kicker">YOUR STAYS</span><h3>My resort bookings</h3><p>See your stay details, payment status and confirmation here. This section refreshes automatically.</p></div><button type="button" className="customer-refresh-button" onClick={() => void load()} disabled={loading} aria-busy={loading}>↻ Refresh</button></div>
    {error && <div className="dashboard-alert" role="alert">{error}</div>}
    {notice && <div className="dashboard-success" role="status" aria-live="polite">{notice}</div>}
    {loading ? <LoadingSkeleton rows={3} card /> : rows.length ? <div className="resort-my-bookings-list">
      {rows.map(row => {
        const canPay = ['Awaiting Payment', 'Payment Rejected'].includes(row.bookingStatus)
        const canCancel = row.bookingStatus === 'Awaiting Payment' && !row.upiTransactionReference
        const confirmed = row.paymentStatus === 'Payment Confirmed' || row.bookingStatus === 'Confirmed'
        const statusClass = confirmed ? 'confirmed' : row.bookingStatus === 'Cancelled' ? 'cancelled' : row.paymentStatus === 'Payment Rejected' ? 'rejected' : 'pending'
        return <article className="resort-my-booking-card sy-motion-card" key={row.id}>
          <div className="resort-my-booking-top"><div><span className="customer-section-kicker">BOOKING REFERENCE</span><strong>{row.referenceId}</strong></div><span className={'resort-my-booking-status ' + statusClass}>{confirmed ? 'Booking confirmed' : row.bookingStatus}</span></div>
          <h4>{row.resortName}</h4><p className="resort-my-booking-unit">{row.unitName} · {row.quantity} unit(s)</p>
          <div className="resort-my-booking-details">
            <div><small>Check-in</small><b>{date(row.checkIn)}</b></div><div><small>Check-out</small><b>{date(row.checkOut)}</b></div>
            <div><small>Duration</small><b>{row.nights} night(s)</b></div><div><small>Guests</small><b>{row.adults} adults · {row.children} children</b></div>
          </div>
          <div className="resort-my-booking-payment">
            <div><small>Total stay amount</small><b>{money(row.totalAmount)}</b></div>
            <div><small>Advance {row.advancePercentageSnapshot}%</small><b>{money(row.advanceAmount)}</b></div>
            <div><small>Balance</small><b>{money(row.balanceAmount)}</b></div>
          </div>
          <BookingTimeline
            steps={['Booking requested', 'Advance submitted', 'Payment verified', 'Booking confirmed']}
            currentStep={confirmed ? 3 : row.paymentStatus === 'Payment Verification Pending' || Boolean(row.upiTransactionReference) ? 1 : 0}
            terminal={row.bookingStatus === 'Cancelled' ? 'cancelled' : row.paymentStatus === 'Payment Rejected' ? 'rejected' : undefined}
            status={row.bookingStatus === 'Cancelled' ? 'This booking was cancelled.' : row.paymentStatus === 'Payment Rejected' ? 'Payment was not verified. Please review the note and resubmit.' : undefined}
            label={`Progress for resort booking ${row.referenceId}`}
          />
          <div className="resort-my-booking-status-note" role="status">{confirmed ? 'Your payment has been verified by Saha-yak. Your booking is confirmed.' : row.paymentStatus === 'Payment Verification Pending' ? 'Payment received for verification. Please wait while our team checks it.' : row.paymentStatus === 'Payment Rejected' ? 'Payment could not be verified. Review the note below and contact our team if you need help.' : row.bookingStatus === 'Cancelled' ? 'This booking was cancelled.' : 'Complete the advance payment steps below to request confirmation.'}</div>
          {row.adminNote && <p className="resort-my-booking-admin-note"><b>Note from Saha-yak:</b> {row.adminNote}</p>}
          {row.upiTransactionReference && <p className="resort-my-booking-reference"><small>UPI transaction reference:</small> {row.upiTransactionReference}</p>}
          {canPay && <div className="resort-customer-payment">
            <h5>{row.paymentStatus === 'Payment Rejected' ? 'Resubmit your payment' : 'Pay booking advance'}</h5>
            <p>Pay the advance amount shown above using the QR or UPI ID. Then enter your UPI transaction reference and submit it for admin verification.</p>
            {payment?.qrImageUrl ? <img className="resort-payment-qr" src={payment.qrImageUrl} alt="Saha-yak UPI QR code" /> : <div className="dashboard-alert">Payment QR is not configured yet. Please contact Saha-yak.</div>}
            {payment?.upiId && <p><b>UPI ID:</b> {payment.upiId} · <b>Payee:</b> {payment.payeeName}</p>}
            <label>UPI transaction reference<input aria-label={'UPI reference for ' + row.referenceId} placeholder="Enter the UPI reference from your payment app" minLength={6} maxLength={100} pattern="[A-Za-z0-9-]{6,100}" value={references[row.id] || ''} onChange={event => setReferences(value => ({ ...value, [row.id]: event.target.value }))} /></label>
            <button type="button" className="new-btn new-btn-primary" disabled={busyId === row.id || !(references[row.id] || '').trim() || !payment?.qrImageUrl} aria-busy={busyId === row.id} onClick={() => void submitPayment(row)}>{busyId === row.id ? 'Submitting…' : row.paymentStatus === 'Payment Rejected' ? 'Resubmit payment for verification' : 'I have paid – submit for verification'}</button>
          </div>}
          {canCancel && <button type="button" className="new-btn new-btn-secondary" disabled={busyId === row.id} aria-busy={busyId === row.id} onClick={() => void cancel(row)}>Cancel booking</button>}
        </article>
      })}
    </div> : <div className="dashboard-empty">You have no resort bookings yet. Browse Stays, choose a property and select View booking options to make a booking.</div>}
  </section>
}
