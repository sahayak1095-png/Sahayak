import { useCallback, useEffect, useState } from 'react'
import { resortEnquiriesAPI, type ResortEnquiry } from '../services/api'

export default function AdminResortEnquiriesPage() {
  const [rows, setRows] = useState<ResortEnquiry[]>([])
  const [busyId, setBusyId] = useState<number | null>(null)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const load = useCallback(async () => {
    setError('')
    try { setRows(await resortEnquiriesAPI.getAdmin()) }
    catch (cause) { setError(cause instanceof Error ? cause.message : 'Unable to load resort enquiries.') }
  }, [])
  useEffect(() => { void load() }, [load])
  const updateStatus = async (row: ResortEnquiry, status: string) => {
    setBusyId(row.id); setError(''); setNotice('')
    try {
      const updated = await resortEnquiriesAPI.updateAdmin(row.id, status)
      setRows(current => current.map(item => item.id === row.id ? updated : item))
      setNotice('Enquiry ' + row.referenceId + ' updated.')
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Unable to update enquiry.') }
    finally { setBusyId(null) }
  }
  const remove = async (row: ResortEnquiry) => {
    if (row.status === 'Confirmed') { setError('Confirmed bookings cannot be deleted. Cancel the booking first.'); return }
    if (!window.confirm('Delete enquiry ' + row.referenceId + ' for ' + row.resortName + '? This cannot be undone.')) return
    setBusyId(row.id); setError(''); setNotice('')
    try {
      await resortEnquiriesAPI.removeAdmin(row.id)
      setRows(current => current.filter(item => item.id !== row.id))
      setNotice('Enquiry ' + row.referenceId + ' deleted.')
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Unable to delete enquiry.') }
    finally { setBusyId(null) }
  }
  return <div className="dashboard-panel admin-accounts-panel">
    <div className="dashboard-panel-heading"><div><h3>Resort & homestay enquiries</h3><p>Review guest requirements, check availability and contact the customer.</p></div><button className="new-btn new-btn-secondary" type="button" onClick={() => void load()}>Refresh</button></div>
    {error && <div className="dashboard-alert" role="alert">{error}</div>}
    {notice && <div className="dashboard-success" role="status">{notice}</div>}
    {!rows.length ? <div className="dashboard-empty">No resort enquiries yet.</div> : <div className="admin-data-table-wrap"><table className="admin-data-table">
      <thead><tr><th>Enquiry / stay</th><th>Customer</th><th>Dates</th><th>Guests / rooms</th><th>Preference / budget</th><th>Status / actions</th></tr></thead>
      <tbody>{rows.map(row => <tr key={row.id}>
        <td><b>{row.referenceId}</b><small>{row.resortName}</small><small>Submitted {new Date(row.createdAt).toLocaleString('en-IN')}</small></td>
        <td><b>{row.name}</b><small><a href={'tel:' + row.phone}>{row.phone}</a></small>{row.message && <small>{row.message}</small>}</td>
        <td><b>{new Date(row.checkIn).toLocaleDateString('en-IN')}</b><small>to {new Date(row.checkOut).toLocaleDateString('en-IN')}</small></td>
        <td>{row.adults} adults · {row.children} children<small>{row.rooms} room(s)</small></td>
        <td>{row.roomPreference}<small>{row.budget || 'Budget not specified'}</small></td>
        <td><select aria-label={'Update ' + row.referenceId} value={row.status} disabled={busyId === row.id} onChange={e => void updateStatus(row, e.target.value)}>{['New','Contacted','Available','Unavailable','Confirmed','Cancelled'].map(value => <option key={value}>{value}</option>)}</select><button type="button" className="new-btn new-btn-secondary" disabled={busyId === row.id || row.status === 'Confirmed'} onClick={() => void remove(row)}>Delete</button></td>
      </tr>)}</tbody>
    </table></div>}
  </div>
}
