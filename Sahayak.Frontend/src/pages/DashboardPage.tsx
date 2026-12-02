import { useEffect, useMemo, useState } from 'react'
import { marketplaceAPI, type PropertyListing } from '../services/api'
import { getCurrentFirebaseUser } from '../services/firebaseAuth'
import { useLanguage } from '../contexts/LanguageContext'
import AdminManagementPage from './AdminManagementPage'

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
  const [activeRole, setActiveRole] = useState<Role | ''>('')
  const [pendingRole, setPendingRole] = useState<Role | ''>('')
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [category, setCategory] = useState('Electrical')
  const [serviceAreas, setServiceAreas] = useState(selectedLocation)
  const [bio, setBio] = useState('')
  const [isAdmin, setIsAdmin] = useState(false)

  useEffect(() => {
    let active = true
    const load = async () => {
      try {
        const user = getCurrentFirebaseUser()
        if (!user) throw new Error('Please sign in with your mobile number to view your dashboard.')
        const [account, ownProperties, token] = await Promise.all([
          marketplaceAPI.getMyProfile(),
          marketplaceAPI.getMyProperties(),
          user.getIdTokenResult()
        ])
        if (!active) return
        setProfile({ displayName: account.displayName, phone: account.phone, roles: account.roles })
        setProperties(ownProperties)
        const allowed = account.roles.filter((role): role is Role => ['Customer', 'Provider', 'Buyer', 'Seller', 'Agent'].includes(role))
        setActiveRole(current => current && allowed.includes(current) ? current : allowed[0] || '')
        setIsAdmin(token.claims.admin === true)
      } catch (cause) {
        if (active) setError(cause instanceof Error ? cause.message : 'Unable to load your account.')
      } finally {
        if (active) setLoading(false)
      }
    }
    void load()
    return () => { active = false }
  }, [])

  const roles = useMemo(() => (profile?.roles || []).filter((role): role is Role => ['Customer', 'Provider', 'Buyer', 'Seller', 'Agent'].includes(role)), [profile])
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

  if (loading) return <section className="new-inner-page"><div className="dashboard-shell"><p>{kn ? 'ನಿಮ್ಮ ಖಾತೆಯನ್ನು ಲೋಡ್ ಮಾಡಲಾಗುತ್ತಿದೆ…' : 'Loading your Saha-yak account…'}</p></div></section>
  if (error && !profile) return <section className="new-inner-page"><div className="dashboard-shell"><div className="dashboard-alert" role="alert">{error}</div><button className="new-btn new-btn-primary" onClick={() => onNavigate('onboarding')}>Verify phone / sign in</button></div></section>

  const current = activeRole ? roleLabels[activeRole] : null
  if (isAdmin) return <AdminManagementPage />
  return <section className="new-inner-page">
    <div className="dashboard-shell">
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

      {current && <div className="dashboard-welcome"><span className="dashboard-welcome-icon">{activeRole === 'Provider' ? '🧰' : activeRole === 'Customer' ? '🛎️' : activeRole === 'Buyer' ? '🔎' : activeRole === 'Seller' ? '🏡' : '🤝'}</span><div><h2>{current.title}</h2><p>{current.intro}</p></div></div>}

      {activeRole === 'Customer' && <div className="dashboard-card-grid">
        <article className="dashboard-card"><span>🛠️</span><h3>Book a service</h3><p>Choose a service category, share the work details and submit a request.</p><button className="new-btn new-btn-primary" onClick={() => onNavigate('request')}>Create service request →</button></article>
        <article className="dashboard-card"><span>📍</span><h3>Service area</h3><p>Your selected area is <b>{selectedLocation}</b>. Change it from the location selector above.</p><button className="new-btn new-btn-secondary" onClick={() => onNavigate('services')}>Browse services →</button></article>
      </div>}

      {activeRole === 'Provider' && <div className="dashboard-panel">
        <h3>Set up your service partner profile</h3>
        <p>Tell customers and the Saha-yak team what services you provide. Your profile remains subject to verification.</p>
        <label>Primary service category<select value={category} onChange={event => setCategory(event.target.value)}>{['Electrical','Plumbing','AC & Appliance Repair','Home Cleaning','Carpentry','Painting & Home Maintenance','Vehicle Care','Gardening','Education & Personal Assistance','Moving & Shifting'].map(item => <option key={item}>{item}</option>)}</select></label>
        <label>Service areas <input value={serviceAreas} onChange={event => setServiceAreas(event.target.value)} placeholder="Kumta, Honnavar, Gokarna"/></label>
        <label>About your service<textarea rows={4} maxLength={1000} value={bio} onChange={event => setBio(event.target.value)} placeholder="Describe your experience, skills and availability."/></label>
        <button className="new-btn new-btn-primary" disabled={saving} onClick={() => void saveProvider()}>{saving ? 'Saving…' : 'Save provider profile'}</button>
        <p className="dashboard-note">Job assignment and provider earnings are not shown until those backend workflows are connected.</p>
      </div>}

      {activeRole === 'Buyer' && <div className="dashboard-card-grid">
        <article className="dashboard-card"><span>🏘️</span><h3>Find your next property</h3><p>Search published land, plots, homes and commercial listings in your preferred area.</p><button className="new-btn new-btn-primary" onClick={() => onNavigate('property')}>Explore properties →</button></article>
        <article className="dashboard-card"><span>📅</span><h3>Arrange a property visit</h3><p>Open a listing to enquire or request a visit when those actions are available.</p><button className="new-btn new-btn-secondary" onClick={() => onNavigate('property')}>Browse listings →</button></article>
      </div>}

      {(activeRole === 'Seller' || activeRole === 'Agent') && <div className="dashboard-panel">
        <div className="dashboard-panel-heading"><div><h3>{activeRole === 'Seller' ? 'Your property listings' : 'Your property workspace'}</h3><p>Listings submitted from this account, including items awaiting review.</p></div><button className="new-btn new-btn-primary" onClick={() => onNavigate('property')}>Add property +</button></div>
        {properties.length === 0 ? <div className="dashboard-empty"><span>🏡</span><b>No property listings yet</b><p>Create your first listing. New submissions are sent for review before publication.</p></div> : <div className="dashboard-list">
          {properties.map(item => <article className="dashboard-list-item" key={item.id}><div><b>{item.title}</b><small>{item.propertyType} · {item.locality}, {item.city} · {item.referenceId}</small></div><div className="dashboard-list-meta"><strong>₹{Number(item.price).toLocaleString('en-IN')}</strong><span className={'dashboard-status ' + item.status.toLowerCase()}>{item.status}</span></div></article>)}
        </div>}
      </div>}

      {!activeRole && <div className="dashboard-panel"><h3>No workspace roles found</h3><p>Complete your profile setup to choose Customer, Service Provider, Buyer, Seller or Agent.</p><button className="new-btn new-btn-primary" onClick={() => onNavigate('onboarding')}>Complete profile</button></div>}

      {isAdmin && <div className="dashboard-admin-banner"><b>Administrator access detected</b><p>Admin tools are intentionally kept separate from user workspaces and require dedicated permission checks.</p></div>}

      <div className="dashboard-quick-links"><button onClick={() => onNavigate('home')}>← Back to home</button><button onClick={() => onNavigate('services')}>Services</button><button onClick={() => onNavigate('property')}>Properties</button></div>
    </div>
  </section>
}
