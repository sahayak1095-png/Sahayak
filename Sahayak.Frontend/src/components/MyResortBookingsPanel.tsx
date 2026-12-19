import { useEffect, useState } from 'react'
import { resortBookingsAPI, type ResortBooking, type ResortPaymentSettings } from '../services/api'

export default function MyResortBookingsPanel() {
  const [rows, setRows] = useState<ResortBooking[]>([])
  const [payment, setPayment] = useState<ResortPaymentSettings | null>(null)
  const [references, setReferences] = useState<Record<number, string>>({})
  const [busyId, setBusyId] = useState<number | null>(null)
  const [error, setError] = useState('')
  const load = async () => {
    try {
      const [bookings, settings] = await Promise.all([resortBookingsAPI.getMine(), resortBookingsAPI.paymentSettings()])
      setRows(bookings); setPayment(settings); setError('')
    } catch (e) { setError(e instanceof Error ? e.message : 'Unable to load resort bookings.') }
  }
  useEffect(() => { void load() }, [])
  const submitPayment = async (row: ResortBooking) => {
    const reference = (references[row.id] || '').trim()
    if (!/^[A-Za-z0-9-]{6,100}$/.test(reference)) { setError('Enter a valid UPI transaction reference (6–100 letters or numbers).'); return }
    setBusyId(row.id); setError('')
    try {
      const updated = await resortBookingsAPI.submitPayment(row.id, { upiTransactionReference: reference })
      setRows(current => current.map(item => item.id === row.id ? updated : item))
    } catch (e) { setError(e instanceof Error ? e.message : 'Unable to submit payment.') }
    finally { setBusyId(null) }
  }
  const cancel = async (row: ResortBooking) => {
    if (!window.confirm('Cancel booking ' + row.referenceId + '?')) return
    setBusyId(row.id); setError('')
    try {
      const updated = await resortBookingsAPI.cancel(row.id)
      setRows(current => current.map(item => item.id === row.id ? updated : item))
    } catch (e) { setError(e instanceof Error ? e.message : 'Unable to cancel booking.') }
    finally { setBusyId(null) }
  }
  return <section className="customer-bookings-panel">
    <div className="customer-bookings-heading"><div><span className="customer-section-kicker">YOUR STAYS</span><h3>Resort bookings</h3><p>Track your booking and UPI payment verification status.</p></div><button className="customer-refresh-button" onClick={() => void load()}>↻ Refresh</button></div>
    {error && <div className="dashboard-alert">{error}</div>}
    {rows.length ? <div className="customer-table-wrap"><table className="customer-bookings-table"><thead><tr><th>Booking</th><th>Stay / unit</th><th>Dates</th><th>Amount</th><th>Payment status & action</th></tr></thead><tbody>
      {rows.map(row => {
        const canPay = ['Awaiting Payment', 'Payment Rejected'].includes(row.bookingStatus)
        const canCancel = row.bookingStatus === 'Awaiting Payment' && !row.upiTransactionReference
        return <tr key={row.id}>
          <td><b className="customer-table-reference">{row.referenceId}</b><small>{new Date(row.createdAt).toLocaleDateString('en-IN')}</small></td>
          <td><b>{row.resortName}</b><small>{row.unitName} · {row.quantity} unit(s)</small></td>
          <td>{new Date(row.checkIn).toLocaleDateString('en-IN')} – {new Date(row.checkOut).toLocaleDateString('en-IN')}</td>
          <td><b>₹{row.totalAmount.toLocaleString('en-IN')}</b><small>Advance ₹{row.advanceAmount.toLocaleString('en-IN')} · Balance ₹{row.balanceAmount.toLocaleString('en-IN')}</small></td>
          <td><span className="dashboard-status">{row.paymentStatus}</span>{row.adminNote && <small>{row.adminNote}</small>}
            {canPay && payment?.qrImageUrl && <div className="resort-customer-payment"><img className="resort-payment-qr" src={payment.qrImageUrl} alt="Saha-yak UPI QR"/>{payment.upiId && <small>UPI: {payment.upiId}</small>}<input aria-label={'UPI reference for '+row.referenceId} placeholder="UPI transaction reference" minLength={6} maxLength={100} pattern="[A-Za-z0-9-]{6,100}" value={references[row.id] || ''} onChange={e => setReferences(v => ({...v,[row.id]:e.target.value}))}/><button className="new-btn new-btn-primary" disabled={busyId===row.id || !(references[row.id]||'').trim()} onClick={() => void submitPayment(row)}>{busyId===row.id?'Submitting…':row.paymentStatus==='Payment Rejected'?'Resubmit payment':'Submit payment'}</button></div>}
            {canCancel && <button className="new-btn new-btn-secondary" disabled={busyId===row.id} onClick={() => void cancel(row)}>Cancel booking</button>}
          </td>
        </tr>
      })}
    </tbody></table></div> : <div className="dashboard-empty">No resort bookings yet. Explore stays and choose Book Now.</div>}
  </section>
}
