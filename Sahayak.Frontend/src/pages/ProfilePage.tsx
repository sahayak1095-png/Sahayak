import { useEffect, useRef, useState } from 'react'
import { useLanguage } from '../contexts/LanguageContext'
import { adminAPI, marketplaceAPI, type SavedAccountAddress, uploadProfilePhoto } from '../services/api'
import { getCurrentFirebaseUser, signOutCurrentUser, updateCurrentFirebaseUserPhoto } from '../services/firebaseAuth'

type AccountProfile = { displayName: string; phone: string; preferredLanguage: string; roles: string[] }
type SavedAddress = SavedAccountAddress

const roleOptions = [
  { value: 'Customer', label: 'Customer', description: 'Book home and everyday services' },
  { value: 'Provider', label: 'Service Provider', description: 'Apply to offer services; admin verification is required before going live.' },
  { value: 'Buyer', label: 'Property Buyer', description: 'Enquire about properties' },
  { value: 'Seller', label: 'Property Seller', description: 'List properties after seller verification' }
]

const emptyAddress: SavedAddress = { formattedAddress: '', city: '', houseNumber: '', road: '', neighbourhood: '', suburb: '', district: '', state: '', postcode: '', country: '' }

export default function ProfilePage({ onNavigate, onLocationChange }: { onNavigate: (page: string) => void; onLocationChange: (location: string) => void }) {
  const { lang } = useLanguage()
  const kn = lang === 'kn'
  const guestName = (localStorage.getItem('sahayak-guest-name') || '').trim()
  const photoInput = useRef<HTMLInputElement>(null)
  const [profile, setProfile] = useState<AccountProfile | null>(null)
  const [name, setName] = useState('')
  const [address, setAddress] = useState<SavedAddress | null>(null)
  const [addressDraft, setAddressDraft] = useState<SavedAddress>(emptyAddress)
  const [photoUrl, setPhotoUrl] = useState(getCurrentFirebaseUser()?.photoURL || '')
  const [isAdmin, setIsAdmin] = useState(false)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [uploadingPhoto, setUploadingPhoto] = useState(false)
  const [editingName, setEditingName] = useState(false)
  const [editingAddress, setEditingAddress] = useState(false)
  const [newRole, setNewRole] = useState('')
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')

  const openEditorHistory = () => {
    if (!window.history.state?.sahayakProfileEditor) {
      window.history.pushState({ ...(window.history.state || {}), sahayakPage: 'profile', sahayakProfileEditor: true }, '')
    }
  }
  const clearEditorHistory = () => {
    if (window.history.state?.sahayakProfileEditor) {
      window.history.replaceState({ sahayakPage: 'profile' }, '')
    }
  }

  useEffect(() => {
    const onPopState = (event: PopStateEvent) => {
      if (!event.state?.sahayakProfileEditor) {
        setEditingName(false)
        setEditingAddress(false)
      }
    }
    window.addEventListener('popstate', onPopState)
    return () => window.removeEventListener('popstate', onPopState)
  }, [])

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
        if (active) setPhotoUrl(user.photoURL || '')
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
              setAddressDraft({ ...emptyAddress, ...account.savedAddress })
              localStorage.setItem('sahayak-location-details', JSON.stringify(account.savedAddress))
            } else {
              const localAddress = JSON.parse(localStorage.getItem('sahayak-location-details') || 'null') as SavedAddress | null
              if (localAddress?.formattedAddress) {
                try {
                  const saved = await marketplaceAPI.saveMyAddress(localAddress)
                  if (active) {
                    setAddress(saved.savedAddress)
                    setAddressDraft({ ...emptyAddress, ...saved.savedAddress })
                  }
                } catch {
                  if (active) {
                    setAddress(localAddress)
                    setAddressDraft({ ...emptyAddress, ...localAddress })
                  }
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
      await marketplaceAPI.saveUser({ phone: profile.phone, displayName: name.trim(), preferredLanguage: lang, roles: profile.roles })
      setProfile(current => current ? { ...current, displayName: name.trim() } : current)
      setEditingName(false); clearEditorHistory()
      setMessage('Your profile name has been updated.')
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Unable to update your profile.')
    } finally { setSaving(false) }
  }

  const saveAddress = async () => {
    const formattedAddress = addressDraft.formattedAddress.trim()
    const city = addressDraft.city.trim()
    if (formattedAddress.length < 8 || formattedAddress.length > 1000 || !city || city.length > 120) {
      setError('Enter your complete address (at least 8 characters) and city.')
      return
    }
    setSaving(true); setError(''); setMessage('')
    try {
      const saved = await marketplaceAPI.saveMyAddress({ ...addressDraft, formattedAddress, city })
      setAddress(saved.savedAddress)
      setAddressDraft({ ...emptyAddress, ...saved.savedAddress })
      localStorage.setItem('sahayak-location-details', JSON.stringify(saved.savedAddress))
      onLocationChange(city)
      setEditingAddress(false); clearEditorHistory()
      setMessage('Your saved address has been updated.')
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Unable to save your address.')
    } finally { setSaving(false) }
  }

  const handlePhoto = async (file?: File) => {
    if (!file) return
    setError(''); setMessage('')
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) { setError('Choose a JPG, PNG or WebP image.'); return }
    if (file.size > 8 * 1024 * 1024) { setError('Choose an image smaller than 8 MB.'); return }
    setUploadingPhoto(true)
    try {
      const url = await uploadProfilePhoto(file)
      await updateCurrentFirebaseUserPhoto(url)
      setPhotoUrl(url)
      setMessage('Your profile photo has been updated.')
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Unable to update your profile photo.')
    } finally {
      setUploadingPhoto(false)
      if (photoInput.current) photoInput.current.value = ''
    }
  }

  const addRole = async () => {
    if (!profile || !newRole || profile.roles.includes(newRole)) return
    setSaving(true); setError(''); setMessage('')
    try {
      await marketplaceAPI.saveUser({ phone: profile.phone, displayName: profile.displayName, preferredLanguage: lang, roles: [...profile.roles, newRole] })
      setProfile(current => current ? { ...current, roles: [...current.roles, newRole] } : current)
      setNewRole('')
      setMessage(newRole === 'Provider'
        ? 'Service Provider role added. Complete the provider application and wait for admin verification before accepting work.'
        : newRole === 'Seller'
          ? 'Seller role added. Property listing access is subject to admin verification.'
          : 'The additional role has been added to your account.')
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
          <div className="profile-avatar-wrap">
            {photoUrl ? <img className="profile-avatar profile-avatar-image" src={photoUrl} alt="Profile" /> : <span className="profile-avatar">{(profile?.displayName || getCurrentFirebaseUser()?.phoneNumber || 'S').trim().charAt(0).toUpperCase()}</span>}
            {!isAdmin && <><input ref={photoInput} className="profile-photo-input" type="file" accept="image/jpeg,image/png,image/webp" onChange={event => void handlePhoto(event.target.files?.[0])} /><button type="button" className="profile-text-button profile-photo-button" onClick={() => photoInput.current?.click()} disabled={uploadingPhoto}>{uploadingPhoto ? <><span className="profile-inline-spinner" aria-hidden="true" /> Uploading…</> : photoUrl ? 'Change photo' : 'Add photo'}</button></>}
          </div>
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
              <div className="profile-panel-heading"><div><h2>Personal details</h2><p>Your verified mobile number is linked to this account.</p></div><button type="button" className="profile-text-button" onClick={() => { if (!editingName) openEditorHistory(); else clearEditorHistory(); setEditingName(value => !value); setEditingAddress(false); setName(profile.displayName); setError(''); setMessage('') }}>{editingName ? 'Cancel' : 'Edit name'}</button></div>
              <div className="profile-detail-grid">
                <div><small>FULL NAME</small>{editingName ? <input className="profile-input" value={name} onChange={event => setName(event.target.value)} minLength={2} maxLength={120} autoComplete="name" aria-label="Full name" /> : <strong>{profile.displayName || 'Not added'}</strong>}</div>
                <div><small>VERIFIED MOBILE</small><strong>{profile.phone || getCurrentFirebaseUser()?.phoneNumber || 'Not available'}</strong><span className="profile-verified">✓ Verified</span></div>
              </div>
              {editingName && <div className="profile-actions"><button type="button" className="new-btn new-btn-primary" onClick={saveName} disabled={saving}>{saving ? <><span className="profile-inline-spinner" aria-hidden="true" /> Saving…</> : 'Save changes'}</button></div>}
            </div>

            <div className="profile-panel">
              <div className="profile-panel-heading"><div><h2>Your roles</h2><p>One account can support multiple Saha-yak roles.</p></div></div>
              <div className="profile-role-list">{profile.roles.map(role => <span className="profile-role-chip" key={role}>{role}</span>)}</div>
              <div className="profile-add-role"><select value={newRole} onChange={event => setNewRole(event.target.value)} aria-label="Add another role"><option value="">Add another role…</option>{roleOptions.filter(role => !profile.roles.includes(role.value)).map(role => <option key={role.value} value={role.value}>{role.label}</option>)}</select><button type="button" className="new-btn new-btn-secondary" onClick={addRole} disabled={!newRole || saving}>{saving ? 'Saving…' : 'Add role'}</button></div>
              <small className="profile-note">Seller access requires admin verification before property listings are enabled. Service Providers must complete their application and receive admin verification before accepting work.</small>
            </div>

            <div className="profile-panel">
              <div className="profile-panel-heading"><div><h2>Saved address</h2><p>Update your full address and service city directly here.</p></div><button type="button" className="profile-text-button" onClick={() => { if (!editingAddress) openEditorHistory(); else clearEditorHistory(); setAddressDraft({ ...emptyAddress, ...(address || {}) }); setEditingAddress(value => !value); setEditingName(false); setError(''); setMessage('') }}>{editingAddress ? 'Cancel' : 'Edit address'}</button></div>
              {editingAddress ? (
                <div className="profile-address-form">
                  <label>Full address<textarea className="profile-input profile-address-textarea" value={addressDraft.formattedAddress} onChange={event => setAddressDraft(current => ({ ...current, formattedAddress: event.target.value }))} rows={3} maxLength={1000} placeholder="House / flat, street, area, landmark" required /></label>
                  <div className="profile-address-fields">
                    <label>House / flat<input className="profile-input" value={addressDraft.houseNumber || ''} onChange={event => setAddressDraft(current => ({ ...current, houseNumber: event.target.value }))} maxLength={120} /></label>
                    <label>Street / road<input className="profile-input" value={addressDraft.road || ''} onChange={event => setAddressDraft(current => ({ ...current, road: event.target.value }))} maxLength={200} /></label>
                    <label>Area / locality<input className="profile-input" value={addressDraft.neighbourhood || ''} onChange={event => setAddressDraft(current => ({ ...current, neighbourhood: event.target.value }))} maxLength={200} /></label>
                    <label>City / town<input className="profile-input" value={addressDraft.city} onChange={event => setAddressDraft(current => ({ ...current, city: event.target.value }))} maxLength={120} required /></label>
                    <label>District<input className="profile-input" value={addressDraft.district || ''} onChange={event => setAddressDraft(current => ({ ...current, district: event.target.value }))} maxLength={120} /></label>
                    <label>State<input className="profile-input" value={addressDraft.state || ''} onChange={event => setAddressDraft(current => ({ ...current, state: event.target.value }))} maxLength={120} /></label>
                    <label>PIN code<input className="profile-input" value={addressDraft.postcode || ''} onChange={event => setAddressDraft(current => ({ ...current, postcode: event.target.value }))} maxLength={20} inputMode="numeric" /></label>
                    <label>Country<input className="profile-input" value={addressDraft.country || ''} onChange={event => setAddressDraft(current => ({ ...current, country: event.target.value }))} maxLength={100} /></label>
                  </div>
                  <div className="profile-actions"><button type="button" className="new-btn new-btn-primary" onClick={saveAddress} disabled={saving}>{saving ? <><span className="profile-inline-spinner" aria-hidden="true" /> Saving…</> : 'Save address'}</button></div>
                </div>
              ) : (
                <>
                  <strong className="profile-address">{address?.formattedAddress || localStorage.getItem('sahayak-location') || 'No full address saved yet'}</strong>
                  <small className="profile-note">{address?.formattedAddress ? 'This address is saved to your Saha-yak account and syncs across devices.' : 'Add your complete address and city to keep your service area up to date.'}</small>
                </>
              )}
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
