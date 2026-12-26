import { useCallback, useEffect, useState } from 'react'
import { matrimonyAPI, type MatrimonyAdminProfile, type MatrimonyAdminSubscription } from '../services/api'

export default function AdminMatrimonyPage() {
  const [profiles, setProfiles] = useState<MatrimonyAdminProfile[]>([])
  const [payments, setPayments] = useState<MatrimonyAdminSubscription[]>([])
  const [tab, setTab] = useState<'profiles' | 'payments'>('profiles')
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState('')
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const load = useCallback(async () => {
    setLoading(true); setError('')
    try {
      const [p, s] = await Promise.all([matrimonyAPI.getAdminProfiles(), matrimonyAPI.getAdminSubscriptions()])
      setProfiles(p); setPayments(s)
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Unable to load Matrimony records.') }
    finally { setLoading(false) }
  }, [])
  useEffect(() => { void load() }, [load])
  const moderate = async (row: MatrimonyAdminProfile, verificationStatus: string, status = row.status) => {
    setBusy('profile-' + row.id); setError(''); setNotice('')
    try { await matrimonyAPI.moderateAdminProfile(row.id, verificationStatus, status); setNotice(row.displayName + ' profile updated.'); await load() }
    catch (cause) { setError(cause instanceof Error ? cause.message : 'Unable to update profile.') }
    finally { setBusy('') }
  }
  const review = async (row: MatrimonyAdminSubscription, status: 'Approved' | 'Rejected') => {
    setBusy('payment-' + row.id); setError(''); setNotice('')
    try { await matrimonyAPI.reviewAdminSubscription(row.id, status); setNotice(row.plan + ' membership payment ' + status.toLowerCase() + '.'); await load() }
    catch (cause) { setError(cause instanceof Error ? cause.message : 'Unable to review payment.') }
    finally { setBusy('') }
  }
  return <div className="dashboard-panel admin-accounts-panel">
    <div className="dashboard-panel-heading"><div><h3>Matrimony management</h3><p>Review member profiles and manually verify membership payments.</p></div><button className="new-btn new-btn-secondary" onClick={() => void load()}>Refresh</button></div>
    {error && <div className="dashboard-alert" role="alert">{error}</div>}
    {notice && <div className="dashboard-success" role="status">{notice}</div>}
    <div className="matrimony-tabs"><button className={tab === 'profiles' ? 'active' : ''} onClick={() => setTab('profiles')}>Profiles ({profiles.length})</button><button className={tab === 'payments' ? 'active' : ''} onClick={() => setTab('payments')}>Membership payments ({payments.length})</button></div>
    {loading ? <div className="dashboard-empty">Loading Matrimony records…</div> : tab === 'profiles' ? <div className="admin-data-table-wrap"><table className="admin-data-table">
      <thead><tr><th>Member</th><th>Age / location</th><th>Contact (admin only)</th><th>Verification</th><th>Actions</th></tr></thead>
      <tbody>{profiles.map(row => <tr key={row.id}>
        <td><b>{row.displayName}</b><small>{row.gender} · {row.education || 'Education not added'}</small></td>
        <td>{row.age} · {row.city}, {row.state}<small>{row.profession}</small></td>
        <td>{row.phone || '—'}</td>
        <td><span className="dashboard-status">{row.verificationStatus}</span><small>{row.status}</small></td>
        <td><div className="admin-account-actions">
          {row.verificationStatus !== 'Verified' && <button className="new-btn new-btn-primary" disabled={!!busy} onClick={() => void moderate(row, 'Verified')}>Verify</button>}
          {row.verificationStatus !== 'Rejected' && <button className="new-btn new-btn-secondary" disabled={!!busy} onClick={() => void moderate(row, 'Rejected')}>Reject</button>}
          {row.status !== 'Suspended' ? <button className="new-btn new-btn-secondary" disabled={!!busy} onClick={() => void moderate(row, row.verificationStatus, 'Suspended')}>Suspend</button> : <button className="new-btn new-btn-primary" disabled={!!busy} onClick={() => void moderate(row, row.verificationStatus, 'Active')}>Reactivate</button>}
        </div></td>
      </tr>)}</tbody>
    </table>{!profiles.length && <div className="dashboard-empty">No matrimonial profiles submitted yet.</div>}</div> : <div className="admin-data-table-wrap"><table className="admin-data-table">
      <thead><tr><th>Member</th><th>Plan</th><th>UPI reference</th><th>Proof</th><th>Status / action</th></tr></thead>
      <tbody>{payments.map(row => <tr key={row.id}>
        <td><b>{row.displayName}</b><small>{row.phone}</small></td>
        <td><b>{row.plan}</b><small>₹{row.amount.toLocaleString('en-IN')}</small></td>
        <td>{row.upiTransactionReference}</td>
        <td><a href={row.paymentScreenshotUrl} target="_blank" rel="noreferrer">View screenshot</a></td>
        <td><span className="dashboard-status">{row.status}</span>{row.status === 'Pending' && <div className="admin-account-actions"><button className="new-btn new-btn-primary" disabled={!!busy} onClick={() => void review(row, 'Approved')}>Approve</button><button className="new-btn new-btn-secondary" disabled={!!busy} onClick={() => void review(row, 'Rejected')}>Reject</button></div>}</td>
      </tr>)}</tbody>
    </table>{!payments.length && <div className="dashboard-empty">No membership payments submitted yet.</div>}</div>}
  </div>
}
