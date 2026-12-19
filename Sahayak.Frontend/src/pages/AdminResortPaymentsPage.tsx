import { useEffect, useState } from 'react'
import { resortBookingsAPI, resortsAPI, type ResortBooking, type ResortPaymentSettings } from '../services/api'

const blank: ResortPaymentSettings = { payeeName: 'Saha-yak', upiId: '', qrImageUrl: '' }

export default function AdminResortPaymentsPage() {
  const [rows, setRows] = useState<ResortBooking[]>([])
  const [settings, setSettings] = useState<ResortPaymentSettings>(blank)
  const [busy, setBusy] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  const load = async () => {
    setError('')
    try {
      const [bookings, payment] = await Promise.all([
        resortBookingsAPI.getAdmin(),
        resortBookingsAPI.paymentSettings()
      ])
      setRows(bookings)
      setSettings({ ...blank, ...payment })
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Unable to load resort payments.')
    }
  }

  useEffect(() => { void load() }, [])

  const save = async () => {
    if (busy || uploading) return
    if (!settings.payeeName.trim()) {
      setError('Enter the payee name before saving.')
      return
    }
    setBusy(true)
    setError('')
    setNotice('')
    try {
      const saved = await resortBookingsAPI.savePaymentSettings({
        payeeName: settings.payeeName.trim(),
        upiId: settings.upiId.trim(),
        qrImageUrl: settings.qrImageUrl.trim()
      })
      setSettings({ ...blank, ...saved })
      setNotice('Payment settings saved successfully.')
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Unable to save payment settings.')
    } finally {
      setBusy(false)
    }
  }

  const upload = async (file?: File) => {
    if (!file) return
    setUploading(true)
    setError('')
    setNotice('')
    try {
      const url = await resortsAPI.uploadAdminMedia(file)
      setSettings(value => ({ ...value, qrImageUrl: url }))
      setNotice('QR image uploaded. Save payment settings to apply it.')
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'QR upload failed.')
    } finally {
      setUploading(false)
    }
  }

  const verify = async (row: ResortBooking, status: 'Payment Confirmed' | 'Payment Rejected') => {
    const reason = status === 'Payment Rejected' ? (window.prompt('Reason for rejection:') || '') : ''
    if (status === 'Payment Rejected' && !reason.trim()) return
    setBusy(true)
    setError('')
    setNotice('')
    try {
      const updated = await resortBookingsAPI.verifyAdmin(row.id, status, reason)
      setRows(value => value.map(item => item.id === row.id ? updated : item))
      setNotice(row.referenceId + ' updated.')
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Unable to verify payment.')
    } finally {
      setBusy(false)
    }
  }

  const pending = rows.filter(row => row.paymentStatus === 'Payment Verification Pending')
  const confirmed = rows.filter(row => row.paymentStatus === 'Payment Confirmed')
  const collected = confirmed.reduce((total, row) => total + row.advanceAmount, 0)

  return (
    <section className="admin-resort-payments">
      <div className="dashboard-panel-heading">
        <div><h3>Resort payments</h3><p>Verify UPI advance payments and track confirmed resort bookings.</p></div>
        <button type="button" className="new-btn new-btn-secondary" onClick={() => void load()}>Refresh</button>
      </div>

      {error && <div className="dashboard-alert" role="alert">{error}</div>}
      {notice && <div className="dashboard-success" role="status" aria-live="polite">{notice}</div>}

      <div className="dashboard-card-grid admin-overview-grid">
        <article className="dashboard-card"><small>Pending verification</small><strong>{pending.length}</strong></article>
        <article className="dashboard-card"><small>Confirmed payments</small><strong>{confirmed.length}</strong></article>
        <article className="dashboard-card"><small>Total advance collected</small><strong>₹{collected.toLocaleString('en-IN')}</strong></article>
      </div>

      <div className="dashboard-panel">
        <div className="dashboard-panel-heading">
          <div><h3>Common Saha-yak UPI QR</h3><p>One QR is used for every resort and stay booking.</p></div>
        </div>
        <form onSubmit={event => { event.preventDefault(); void save() }}>
          <div className="admin-resort-form-grid">
            <label>Payee name
              <input value={settings.payeeName} onChange={event => setSettings(value => ({ ...value, payeeName: event.target.value }))} autoComplete="off" />
            </label>
            <label>UPI ID
              <input value={settings.upiId} onChange={event => setSettings(value => ({ ...value, upiId: event.target.value }))} autoComplete="off" />
            </label>
            <label>Upload common QR
              <input type="file" accept="image/png,image/jpeg,image/webp" onChange={event => void upload(event.target.files?.[0])} />
            </label>
          </div>
          {uploading && <p role="status">Uploading QR…</p>}
          {settings.qrImageUrl && <img className="resort-payment-qr" src={settings.qrImageUrl} alt="Saha-yak UPI QR" />}
          <button type="submit" className="new-btn new-btn-primary" disabled={busy || uploading}>
            {busy ? 'Saving payment settings…' : 'Save payment settings'}
          </button>
        </form>
      </div>

      <div className="dashboard-panel">
        <div className="dashboard-panel-heading"><div><h3>Pending payment verification</h3><p>Check transaction references before confirming.</p></div></div>
        {pending.length ? <div className="admin-data-table-wrap"><table className="admin-data-table">
          <thead><tr><th>Booking / stay</th><th>Customer</th><th>Dates</th><th>Advance / balance</th><th>UPI reference</th><th>Action</th></tr></thead>
          <tbody>{pending.map(row => <tr key={row.id}>
            <td><b>{row.referenceId}</b><small>{row.resortName} · {row.unitName}</small></td>
            <td>{row.customerName}<small>{row.phone}</small></td>
            <td>{new Date(row.checkIn).toLocaleDateString('en-IN')} – {new Date(row.checkOut).toLocaleDateString('en-IN')}<small>{row.quantity} unit(s), {row.adults + row.children} guests</small></td>
            <td><b>₹{row.advanceAmount.toLocaleString('en-IN')}</b><small>Total ₹{row.totalAmount.toLocaleString('en-IN')} · Balance ₹{row.balanceAmount.toLocaleString('en-IN')}</small></td>
            <td>{row.upiTransactionReference || '—'}{row.paymentScreenshotUrl && <small><a href={row.paymentScreenshotUrl} target="_blank" rel="noreferrer">View screenshot</a></small>}</td>
            <td><div className="admin-account-controls">
              <button type="button" className="new-btn new-btn-primary" disabled={busy} onClick={() => void verify(row, 'Payment Confirmed')}>Confirm</button>
              <button type="button" className="new-btn new-btn-secondary" disabled={busy} onClick={() => void verify(row, 'Payment Rejected')}>Reject</button>
            </div></td>
          </tr>)}</tbody>
        </table></div> : <div className="dashboard-empty">No payments awaiting verification.</div>}
      </div>

      <div className="dashboard-panel">
        <div className="dashboard-panel-heading"><div><h3>Confirmed payments</h3><p>Confirmed bookings remain visible for tracking.</p></div></div>
        {confirmed.length ? <div className="admin-data-table-wrap"><table className="admin-data-table">
          <thead><tr><th>Booking</th><th>Customer</th><th>Advance %</th><th>Received</th><th>Outstanding balance</th></tr></thead>
          <tbody>{confirmed.map(row => <tr key={row.id}>
            <td><b>{row.referenceId}</b><small>{row.resortName}</small></td>
            <td>{row.customerName}<small>{row.phone}</small></td>
            <td>{row.advancePercentageSnapshot}%</td>
            <td>₹{row.advanceAmount.toLocaleString('en-IN')}</td>
            <td>₹{row.balanceAmount.toLocaleString('en-IN')}</td>
          </tr>)}</tbody>
        </table></div> : <div className="dashboard-empty">No confirmed resort payments yet.</div>}
      </div>
    </section>
  )
}
