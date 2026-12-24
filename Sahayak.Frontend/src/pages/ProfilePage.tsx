import { useEffect, useState } from 'react'
import { useLanguage } from '../contexts/LanguageContext'
import { adminAPI, marketplaceAPI, type SavedAccountAddress } from '../services/api'
import { getCurrentFirebaseUser, signOutCurrentUser } from '../services/firebaseAuth'

type AccountProfile = { displayName: string; phone: string; preferredLanguage: string; roles: string[] }
type SavedAddress = SavedAccountAddress

const roleOptions = [
  { value: 'Customer', label: 'Customer', description: 'Book home and everyday services' },
  { value: 'Provider', label: 'Service Provider', description: 'Offer services and receive work' },
  { value: 'Buyer', label: 'Property Buyer', description: 'Enquire about properties' },
  { value: 'Seller', label: 'Property Seller', description: 'List and manage your properties' },
  { value: 'Agent', label: 'Property Agent', description: 'Help clients find properties' }
]

export default function ProfilePage({ onNavigate }: { onNavigate: (page: string) => void }) {
  const { lang } = useLanguage()
  const kn = lang === 'kn'
  const guestName = (localStorage.getItem('sahayak-guest-name') || '').trim()
  const [profile, setProfile] = useState<AccountProfile | null>(null)
  const [name, setName] = useState('')
  const [address, setAddress] = useState<SavedAddress | null>(null)
  const [isAdmin, setIsAdmin] = useState(false)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [editing, setEditing] = useState(false)
  const [newRole, setNewRole] = useState('')
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')

  useEffect(() => {
    let active = true
    const load = async () => {
      try {
        const user = getCurrentFirebaseUser()
        if (!user && adminAPI.isSignedIn()) {
          if (active) setIsAdmin(true)
          try {
            const saved = JSON.parse(localStorage.getItem('sahayak-location-details') || 'null')
            if (active) setAddress(saved)
          } catch { if (active) setAddress(null) }
          return
        }
        if (!user) { onNavigate('onboarding'); return }
        const token = await user.getIdTokenResult(true)
        if (token.claims.admin === true) {
          if (active) setIsAdmin(true)
        } else {
          const account = await marketplaceAPI.getMyProfile()
          if (active) {
            setProfile(account)
            setName(account.displayName || '')
            if (account.savedAddress) {
              setAddress(account.savedAddress)
              localStorage.setItem('sahayak-location-details', JSON.stringify(account.savedAddress))
            } else {
              const localAddress = JSON.parse(localStorage.getItem('sahayak-location-details') || 'null') as SavedAddress | null
              if (localAddress?.formattedAddress) {
                try {
                  const saved = await marketplaceAPI.saveMyAddress(localAddress)
                  if (active) setAddress(saved.savedAddress)
                } catch {
                  if (active) setAddress(localAddress)
                }
              }
            }
          }
        }
        if (token.claims.admin === true) {
          try {
            const saved = JSON.parse(localStorage.getItem('sahayak-location-details') || 'null')
            if (active) setAddress(saved)
          } catch { if (active) setAddress(null) }
        }
      } catch (cause) {
        if (active) setError(cause instanceof Error && cause.message === 'PROFILE_NOT_FOUND'
          ? 'Your mobile is verified, but your Saha-yak profile has not been created yet.'
          : cause instanceof Error ? cause.message : 'Unable to load your profile.')
      } finally {
        if (active) setLoading(false)
      }
    }
    void load()
    return () => { active = false }
  }, [onNavigate])

  const saveName = async () => {
    if (!profile) return
    if (name.trim().length < 2 || name.trim().length > 120) { setError('Enter a name using 2 to 120 characters.'); return }
    setSaving(true); setError(''); setMessage('')
    try {
      await marketplaceAPI.saveUser({
        phone: profile.phone,
        displayName: name.trim(),
        preferredLanguage: lang,
        roles: profile.roles
      })
      setProfile(current => current ? { ...current, displayName: name.trim() } : current)
      setEditing(false)
      setMessage('Your profile name has been updated.')
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Unable to update your profile.')
    } finally { setSaving(false) }
  }

  const addRole = async () => {
    if (!profile || !newRole || profile.roles.includes(newRole)) return
    setSaving(true); setError(''); setMessage('')
    try {
      await marketplaceAPI.saveUser({
        phone: profile.phone,
        displayName: profile.displayName,
        preferredLanguage: lang,
        roles: [...profile.roles, newRole]
      })
      setProfile(current => current ? { ...current, roles: [...current.roles, newRole] } : current)
      setNewRole('')
      setMessage('The additional role has been added to your account.')
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Unable to add this role.')
    } finally { setSaving(false) }
  }

  const logout = async () => {
    try {
      if (adminAPI.isSignedIn() && !getCurrentFirebaseUser()) adminAPI.logout()
      else await signOutCurrentUser()
      onNavigate('home')
    } catch { setError('Unable to sign out. Please try again.') }
  }

  if (loading) return <section className="new-inner-page"><div className="profile-shell"><p>{kn ? 'ಪ್ರೊಫೈಲ್ ಲೋಡ್ ಆಗುತ್ತಿದೆ…' : 'Loading your profile…'}</p></div></section>

  return (
    <section className="new-inner-page">
      <div className="profile-shell">
        <div className="profile-heading">
          <div><span className="profile-eyebrow">SAHAYAK ACCOUNT</span><h1>{kn ? 'ನನ್ನ ಪ್ರೊಫೈಲ್' : 'My Profile'}</h1>{guestName && <p className="sahayak-profile-greeting">{kn ? `ನಮಸ್ಕಾರ, ${profile?.displayName || guestName}!` : `Hello, ${profile?.displayName || guestName}!`}</p>}<p>{kn ? 'ನಿಮ್ಮ ಖಾತೆ ಮತ್ತು ಸಂಪರ್ಕ ವಿವರಗಳನ್ನು ನಿರ್ವಹಿಸಿ.' : 'Manage your account, roles and contact details.'}</p></div>
          <span className="profile-avatar">{(profile?.displayName || getCurrentFirebaseUser()?.phoneNumber || 'S').trim().charAt(0).toUpperCase()}</span>
        </div>

        {error && <div className="profile-message error" role="alert">{error}</div>}
        {message && <div className="profile-message success" role="status">{message}</div>}

        {isAdmin ? (
          <div className="profile-panel">
            <span className="profile-admin-mark">✓</span><h2>Administrator account</h2>
            <p>Your account has administrator access. Admin tools are available in your dashboard.</p>
            <button className="new-btn new-btn-primary" onClick={() => onNavigate('dashboard')}>Open admin dashboard</button>
          </div>
        ) : profile ? (
          <>
            <div className="profile-panel">
              <div className="profile-panel-heading"><div><h2>Personal details</h2><p>Your verified mobile number is linked to this account.</p></div><button className="profile-text-button" onClick={() => { setEditing(value => !value); setName(profile.displayName); setError(''); setMessage('') }}>{editing ? 'Cancel' : 'Edit name'}</button></div>
              <div className="profile-detail-grid">
                <div><small>FULL NAME</small>{editing ? <input className="profile-input" value={name} onChange={event => setName(event.target.value)} minLength={2} maxLength={120} autoComplete="name" /> : <strong>{profile.displayName || 'Not added'}</strong>}</div>
                <div><small>VERIFIED MOBILE</small><strong>{profile.phone || getCurrentFirebaseUser()?.phoneNumber || 'Not available'}</strong><span className="profile-verified">✓ Verified</span></div>
              </div>
              {editing && <div className="profile-actions"><button className="new-btn new-btn-primary" onClick={saveName} disabled={saving}>{saving ? 'Saving…' : 'Save changes'}</button></div>}
            </div>

            <div className="profile-panel">
              <div className="profile-panel-heading"><div><h2>Your roles</h2><p>One account can support multiple Saha-yak roles.</p></div></div>
              <div className="profile-role-list">{profile.roles.map(role => <span className="profile-role-chip" key={role}>{role}</span>)}</div>
              <div className="profile-add-role"><select value={newRole} onChange={event => setNewRole(event.target.value)} aria-label="Add another role"><option value="">Add another role…</option>{roleOptions.filter(role => !profile.roles.includes(role.value)).map(role => <option key={role.value} value={role.value}>{role.label}</option>)}</select><button className="new-btn new-btn-secondary" onClick={addRole} disabled={!newRole || saving}>{saving ? 'Saving…' : 'Add role'}</button></div>
              <small className="profile-note">Existing roles are kept. Additional roles can be added here.</small>
            </div>

            <div className="profile-panel">
              <div className="profile-panel-heading"><div><h2>Saved location</h2><p>Your currently selected service area.</p></div><button className="profile-text-button" onClick={() => onNavigate('home')}>Change location</button></div>
              <strong className="profile-address">{address?.formattedAddress || localStorage.getItem('sahayak-location') || 'No full address saved yet'}</strong>
              <small className="profile-note">{address?.formattedAddress ? 'This address is saved to your Saha-yak account and syncs across devices.' : 'Choose a location from the header to set your service area.'}</small>
            </div>
          </>
        ) : (
          <div className="profile-panel"><h2>Complete your Saha-yak profile</h2><p>Your verified mobile number is ready, but account details and roles are not set up yet.</p><button className="new-btn new-btn-primary" onClick={() => onNavigate('onboarding')}>Complete profile setup</button></div>
        )}

        <div className="profile-footer-actions">
          {!isAdmin && profile && <button className="new-btn new-btn-primary" onClick={() => onNavigate('dashboard')}>Open dashboard</button>}
          <button className="new-btn new-btn-secondary" onClick={() => onNavigate('home')}>Back to home</button>
          <button className="profile-signout" onClick={logout}>Sign out</button>
        </div>
      </div>
    </section>
  )
}
