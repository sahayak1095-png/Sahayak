import { useEffect, useMemo, useState } from 'react'
import type { FormEvent } from 'react'
import { getCurrentFirebaseUser } from '../services/firebaseAuth'
import { matrimonyAPI, matrimonyPrivacyAPI, type MatrimonyInterest, type MatrimonyOwnProfile, type MatrimonyPaymentSettings, type MatrimonyPlan, type MatrimonyPublicProfile, type MatrimonySubscription } from '../services/api'
import { useLanguage } from '../contexts/LanguageContext'
import './matrimony.css'

interface MatrimonyPageProps { onNavigate: (page: string) => void }
type ProfileForm = {
  displayName: string; gender: string; dateOfBirth: string; heightCm: string; education: string;
  profession: string; city: string; state: string; nativePlace: string; languages: string;
  about: string; photoUrl: string; preferredAgeMin: string; preferredAgeMax: string;
  preferredCity: string; preferredEducation: string; consentAccepted: boolean;
}
const emptyForm: ProfileForm = {
  displayName: '', gender: '', dateOfBirth: '', heightCm: '', education: '', profession: '',
  city: '', state: 'Karnataka', nativePlace: '', languages: '', about: '', photoUrl: '',
  preferredAgeMin: '21', preferredAgeMax: '35', preferredCity: '', preferredEducation: '',
  consentAccepted: false
}
const fallbackPlans: MatrimonyPlan[] = [
  { name: 'Free', amount: 0, durationMonths: 0, interestLimit: 3 },
  { name: 'Basic', amount: 499, durationMonths: 3, interestLimit: 20 },
  { name: 'Premium', amount: 999, durationMonths: 6, interestLimit: 0 },
  { name: 'Elite', amount: 1999, durationMonths: 12, interestLimit: 0 }
]
const toForm = (p: MatrimonyOwnProfile): ProfileForm => ({
  displayName: p.displayName, gender: p.gender, dateOfBirth: p.dateOfBirth.slice(0, 10),
  heightCm: p.heightCm ? String(p.heightCm) : '', education: p.education, profession: p.profession,
  city: p.city, state: p.state, nativePlace: p.nativePlace,
  languages: (() => { try { return (JSON.parse(p.languagesJson) as string[]).join(', ') } catch { return '' } })(),
  about: p.about, photoUrl: p.photoUrl, preferredAgeMin: String(p.preferredAgeMin),
  preferredAgeMax: String(p.preferredAgeMax), preferredCity: p.preferredCity,
  preferredEducation: p.preferredEducation, consentAccepted: true
})

export default function MatrimonyPage({ onNavigate }: MatrimonyPageProps) {
  const { lang } = useLanguage()
  const kn = lang === 'kn'
  const signedIn = Boolean(getCurrentFirebaseUser())
  const [profile, setProfile] = useState<MatrimonyOwnProfile | null>(null)
  const [form, setForm] = useState<ProfileForm>(emptyForm)
  const [profiles, setProfiles] = useState<MatrimonyPublicProfile[]>([])
  const [interests, setInterests] = useState<MatrimonyInterest[]>([])
  const [subscriptions, setSubscriptions] = useState<MatrimonySubscription[]>([])
  const [plans, setPlans] = useState<MatrimonyPlan[]>(fallbackPlans)
  const [payment, setPayment] = useState<MatrimonyPaymentSettings>({ payeeName: '', upiId: '', qrImageUrl: '' })
  const [activeTab, setActiveTab] = useState<'matches' | 'profile' | 'interests' | 'membership'>('matches')
  const [cityFilter, setCityFilter] = useState('')
  const [minAge, setMinAge] = useState('')
  const [maxAge, setMaxAge] = useState('')
  const [busy, setBusy] = useState(false)
  const [loading, setLoading] = useState(true)
  const [notice, setNotice] = useState('')
  const [error, setError] = useState('')
  const [paymentPlan, setPaymentPlan] = useState('Basic')
  const [upiReference, setUpiReference] = useState('')
  const [paymentScreenshotUrl, setPaymentScreenshotUrl] = useState('')
  const [photoBusy, setPhotoBusy] = useState(false)
  const [proofBusy, setProofBusy] = useState(false)

  const refreshProfiles = async () => {
    const rows = await matrimonyAPI.getProfiles({ city: cityFilter, minAge: minAge ? Number(minAge) : undefined, maxAge: maxAge ? Number(maxAge) : undefined })
    setProfiles(rows)
  }
  const refreshAccount = async () => {
    if (!signedIn) return
    let own: MatrimonyOwnProfile | null = null
    try {
      own = await matrimonyAPI.getMine()
      setProfile(own)
      setForm(toForm(own))
    } catch (cause) {
      if (cause instanceof Error && cause.message === 'PROFILE_NOT_FOUND') { setProfile(null); setForm(emptyForm) }
      else throw cause
    }
    const [interestRows, membershipRows] = await Promise.all([matrimonyAPI.getInterests(), matrimonyAPI.getSubscriptions()])
    setInterests(interestRows)
    setSubscriptions(membershipRows)
    if (own?.verificationStatus === 'Verified' && own.status === 'Active') {
      const recommendations = await matrimonyAPI.getRecommendations()
      setProfiles(recommendations)
    }
  }
  useEffect(() => {
    let active = true
    Promise.all([matrimonyAPI.getPlans(), matrimonyAPI.getProfiles()])
      .then(async ([planResult, rows]) => {
        if (!active) return
        setPlans(planResult.plans)
        setPayment(planResult.payment)
        setProfiles(rows)
        if (signedIn) await refreshAccount()
      })
      .catch(cause => { if (active) setError(cause instanceof Error ? cause.message : 'Unable to load Matrimony.') })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [])
  const visibleProfiles = useMemo(() => profiles.filter(item => item.id !== profile?.id), [profiles, profile?.id])
  const setField = (key: keyof ProfileForm, value: string | boolean) => setForm(current => ({ ...current, [key]: value }))

  const saveProfile = async (event: FormEvent) => {
    event.preventDefault()
    setBusy(true); setError(''); setNotice('')
    try {
      const result = await matrimonyAPI.saveProfile({
        ...form, heightCm: form.heightCm ? Number(form.heightCm) : null,
        dateOfBirth: form.dateOfBirth, preferredAgeMin: Number(form.preferredAgeMin),
        preferredAgeMax: Number(form.preferredAgeMax),
        languages: form.languages.split(',').map(x => x.trim()).filter(Boolean)
      })
      setNotice(result.message || 'Profile submitted for review.')
      await refreshAccount()
      setActiveTab('profile')
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Unable to save your profile.') }
    finally { setBusy(false) }
  }

  const uploadPhoto = async (file?: File) => {
    if (!file) return
    setPhotoBusy(true); setError('')
    try { setField('photoUrl', await matrimonyAPI.uploadProfilePhoto(file)); setNotice('Profile photo uploaded.') }
    catch (cause) { setError(cause instanceof Error ? cause.message : 'Unable to upload profile photo.') }
    finally { setPhotoBusy(false) }
  }
  const uploadProof = async (file?: File) => {
    if (!file) return
    setProofBusy(true); setError('')
    try { setPaymentScreenshotUrl(await matrimonyAPI.uploadPaymentScreenshot(file)); setNotice('Payment screenshot uploaded.') }
    catch (cause) { setError(cause instanceof Error ? cause.message : 'Unable to upload payment screenshot.') }
    finally { setProofBusy(false) }
  }
  const sendInterest = async (id: number) => {
    if (!signedIn) { onNavigate('onboarding'); return }
    setBusy(true); setError(''); setNotice('')
    try { await matrimonyAPI.sendInterest(id); setNotice('Interest sent successfully.'); await refreshAccount() }
    catch (cause) { setError(cause instanceof Error ? cause.message : 'Unable to send interest.') }
    finally { setBusy(false) }
  }
  const respondInterest = async (id: number, status: 'Accepted' | 'Declined') => {
    setBusy(true); setError('')
    try { await matrimonyAPI.updateInterest(id, status); await refreshAccount(); setNotice(status === 'Accepted' ? 'Interest accepted. Contact details are now shared with both members.' : 'Interest declined.') }
    catch (cause) { setError(cause instanceof Error ? cause.message : 'Unable to update interest.') }
    finally { setBusy(false) }
  }
  const submitPayment = async (event: FormEvent) => {
    event.preventDefault(); setBusy(true); setError(''); setNotice('')
    try {
      await matrimonyAPI.submitSubscription({ plan: paymentPlan, upiTransactionReference: upiReference, paymentScreenshotUrl })
      setNotice('Membership payment submitted. It will activate after admin verification.')
      setUpiReference(''); setPaymentScreenshotUrl(''); await refreshAccount()
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Unable to submit membership payment.') }
    finally { setBusy(false) }
  }

  const currentMembership = subscriptions.find(x => x.status === 'Approved' && x.expiresAt && new Date(x.expiresAt) > new Date())
  const pendingMembership = subscriptions.find(x => x.status === 'Pending')
  const field = (label: string, key: keyof ProfileForm, type = 'text', required = false) => <label className="matrimony-field">{label}<input type={type} required={required} value={String(form[key])} onChange={e => setField(key, e.target.value)} /></label>

  return (
    <div className="matrimony-page">
      <section className="matrimony-hero">
        <span className="matrimony-eyebrow">{kn ? 'ಕರ್ನಾಟಕದಾದ್ಯಂತ • ಉತ್ತರ ಕನ್ನಡಕ್ಕೆ ವಿಶೇಷ ಗಮನ' : 'KARNATAKA-WIDE • UTTARA KANNADA ROOTED'}</span>
        <div className="matrimony-heart" aria-hidden="true">♡</div>
        <h1>{kn ? 'ನಿಮ್ಮ ಜೀವನ ಸಂಗಾತಿಯನ್ನು ಹುಡುಕಿ' : 'A meaningful connection starts here.'}</h1>
        <p>{kn ? 'ಗೌಪ್ಯತೆ, ಪರಸ್ಪರ ಒಪ್ಪಿಗೆ ಮತ್ತು ವಿಶ್ವಾಸಕ್ಕೆ ಆದ್ಯತೆ ನೀಡುವ ಮ್ಯಾಟ್ರಿಮೋನಿ ಅನುಭವ.' : 'Discover compatible matches with privacy, mutual consent and trust at the heart of every connection.'}</p>
        <span className="matrimony-launch-note">Profiles are reviewed before appearing publicly. Contact details stay private until an interest is accepted.</span>
        {!signedIn && <button className="new-btn new-btn-primary" onClick={() => onNavigate('onboarding')}>Sign in to create your profile</button>}
      </section>

      <section className="matrimony-content">
        {error && <div className="dashboard-alert" role="alert">{error}</div>}
        {notice && <div className="dashboard-success" role="status">{notice}</div>}
        <div className="matrimony-tabs" role="tablist" aria-label="Matrimony sections">
          <button className={activeTab === 'matches' ? 'active' : ''} onClick={() => setActiveTab('matches')}>Find matches</button>
          <button className={activeTab === 'profile' ? 'active' : ''} onClick={() => setActiveTab('profile')}>My profile</button>
          <button className={activeTab === 'interests' ? 'active' : ''} onClick={() => setActiveTab('interests')}>Interests {interests.length > 0 && <small>{interests.length}</small>}</button>
          <button className={activeTab === 'membership' ? 'active' : ''} onClick={() => setActiveTab('membership')}>Membership</button>
        </div>

        {loading ? <div className="dashboard-empty">Loading Matrimony…</div> : activeTab === 'matches' ? <>
          <div className="matrimony-filter-row">
            <input aria-label="Filter by city" placeholder="City or town" value={cityFilter} onChange={e => setCityFilter(e.target.value)} />
            <input aria-label="Minimum age" type="number" min="18" max="100" placeholder="Min age" value={minAge} onChange={e => setMinAge(e.target.value)} />
            <input aria-label="Maximum age" type="number" min="18" max="100" placeholder="Max age" value={maxAge} onChange={e => setMaxAge(e.target.value)} />
            <button className="new-btn new-btn-secondary" onClick={() => void refreshProfiles()}>Search</button>
          </div>
          <div className="matrimony-profile-grid">
            {visibleProfiles.map(item => <article className="matrimony-match-card" key={item.id}>
              {item.photoUrl ? <img src={item.photoUrl} alt="" loading="lazy" /> : <div className="matrimony-avatar" aria-hidden="true">{item.displayName.slice(0,1).toUpperCase()}</div>}
              <div className="matrimony-match-info">
                <h3>{item.displayName}</h3><p>{item.age} years · {item.city}, {item.state}</p>
                <p>{item.education}{item.profession ? ' · ' + item.profession : ''}</p>
                <p className="matrimony-match-about">{item.about}</p>
                {item.heightCm && <small>{(item.heightCm / 30.48).toFixed(1)} ft · </small>}
                <button className="new-btn new-btn-primary" disabled={busy || !signedIn || profile?.verificationStatus !== 'Verified'} onClick={() => void sendInterest(item.id)}>
                  {!signedIn ? 'Sign in to connect' : profile?.verificationStatus !== 'Verified' ? 'Verify your profile first' : 'Send interest'}
                </button>
              </div>
            </article>)}
          </div>
          {!visibleProfiles.length && <div className="dashboard-empty">No verified profiles match these filters yet. Try another city or age range.</div>}
        </> : activeTab === 'profile' ? !signedIn ? <div className="dashboard-empty">Sign in with your mobile number to create a matrimonial profile.<button className="new-btn new-btn-primary" onClick={() => onNavigate('onboarding')}>Sign in</button></div> : <>
          {profile && <div className="matrimony-profile-status"><b>{profile.verificationStatus}</b><span>{profile.verificationStatus === 'Verified' ? 'Your profile is visible to members.' : 'Your profile is private until an admin approves it.'}</span></div>}
          {profile && <div className="matrimony-privacy-controls">
            <div><b>Profile visibility</b><p>{profile.status === 'Active' ? 'Your profile can appear in search after approval.' : 'Your profile is hidden from search.'}</p></div>
            <button type="button" className="new-btn new-btn-secondary" disabled={busy} onClick={async () => { setBusy(true); try { const result = await matrimonyPrivacyAPI.setVisibility(profile.status !== 'Active'); setProfile(current => current ? { ...current, status: result.status } : current); setNotice(result.status === 'Active' ? 'Profile visibility enabled.' : 'Your profile is now hidden.'); } catch (cause) { setError(cause instanceof Error ? cause.message : 'Unable to change visibility.'); } finally { setBusy(false); } }}>{profile.status === 'Active' ? 'Hide profile' : 'Make visible'}</button>
            <button type="button" className="new-btn new-btn-secondary" disabled={busy} onClick={async () => { if (!window.confirm('Delete your matrimonial profile and all interests? Payment records will be retained for accounting.')) return; setBusy(true); try { await matrimonyPrivacyAPI.deleteProfile(); setProfile(null); setForm(emptyForm); setInterests([]); setNotice('Your matrimonial profile was deleted.'); setActiveTab('profile'); } catch (cause) { setError(cause instanceof Error ? cause.message : 'Unable to delete profile.'); } finally { setBusy(false); } }}>Delete profile</button>
          </div>}
          <form className="matrimony-profile-form" onSubmit={saveProfile}>
            <h2>{profile ? 'Edit your matrimonial profile' : 'Create your matrimonial profile'}</h2>
            <div className="matrimony-form-grid">
              {field('Display name', 'displayName', 'text', true)}
              <label className="matrimony-field">Gender<select required value={form.gender} onChange={e => setField('gender', e.target.value)}><option value="">Select</option><option>Woman</option><option>Man</option><option>Other</option></select></label>
              {field('Date of birth (18+ only)', 'dateOfBirth', 'date', true)}
              {field('Height (cm)', 'heightCm', 'number')}
              {field('Education', 'education')}
              {field('Profession', 'profession')}
              {field('Current city', 'city', 'text', true)}
              {field('State', 'state', 'text', true)}
              {field('Native place', 'nativePlace')}
              {field('Languages (comma separated)', 'languages')}
              {field('Preferred partner city', 'preferredCity')}
              {field('Preferred education', 'preferredEducation')}
              {field('Preferred minimum age', 'preferredAgeMin', 'number', true)}
              {field('Preferred maximum age', 'preferredAgeMax', 'number', true)}
            </div>
            <label className="matrimony-field">About you<textarea rows={4} maxLength={1600} value={form.about} onChange={e => setField('about', e.target.value)} /></label>
            <div className="matrimony-photo-upload">
              {form.photoUrl && <img src={form.photoUrl} alt="Your profile" />}
              <label className="matrimony-field">Profile photo (optional)<input type="file" accept="image/jpeg,image/png,image/webp" disabled={photoBusy} onChange={e => void uploadPhoto(e.target.files?.[0])} /></label>
              {photoBusy && <small>Uploading photo…</small>}
            </div>
            <label className="matrimony-consent"><input type="checkbox" checked={form.consentAccepted} onChange={e => setField('consentAccepted', e.target.checked)} required /> I confirm I am at least 18 years old, the information is accurate, and I agree to the Matrimony privacy and safety terms. I understand my profile will be reviewed before publication.</label>
            <button className="new-btn new-btn-primary" disabled={busy || photoBusy}>{busy ? 'Saving…' : 'Submit profile for review'}</button>
          </form>
        </> : activeTab === 'interests' ? !signedIn ? <div className="dashboard-empty">Sign in to manage your interests.</div> : <div className="matrimony-interest-list">
          {interests.map(item => <article key={item.id} className="matrimony-interest-row">
            {item.photoUrl ? <img src={item.photoUrl} alt="" /> : <div className="matrimony-avatar">{item.displayName.slice(0,1)}</div>}
            <div><b>{item.displayName}, {item.age}</b><p>{item.city} · {item.direction} · {item.status}</p>
              {item.contactPhone && <a href={'tel:' + item.contactPhone}>Call {item.contactPhone}</a>}
            </div>
            {item.direction === 'Received' && item.status === 'Pending' && <div className="matrimony-interest-actions"><button className="new-btn new-btn-primary" disabled={busy} onClick={() => void respondInterest(item.id,'Accepted')}>Accept</button><button className="new-btn new-btn-secondary" disabled={busy} onClick={() => void respondInterest(item.id,'Declined')}>Decline</button></div>}
          </article>)}
          {!interests.length && <div className="dashboard-empty">No interests yet. Complete your profile and explore matches.</div>}
        </div> : <>
          {!profile && <div className="dashboard-alert">Create your matrimonial profile before purchasing a membership. <button type="button" className="new-btn new-btn-secondary" onClick={() => setActiveTab('profile')}>Create profile</button></div>}
          {currentMembership && <div className="matrimony-profile-status"><b>{currentMembership.plan} active</b><span>Valid until {new Date(currentMembership.expiresAt!).toLocaleDateString('en-IN')}</span></div>}
          {pendingMembership && <div className="dashboard-alert">Your {pendingMembership.plan} payment is awaiting admin verification.</div>}
          <div className="matrimony-plans">
            {plans.map(plan => <article className={`matrimony-plan ${plan.name === 'Premium' ? 'is-featured' : ''}`} key={plan.name}>
              {plan.name === 'Premium' && <span className="matrimony-plan-badge">Recommended</span>}
              <h3>{plan.name}</h3><strong>₹{plan.amount.toLocaleString('en-IN')}</strong><small>{plan.durationMonths ? plan.durationMonths + ' months' : 'Forever'}</small>
              <p>{plan.interestLimit ? plan.interestLimit + ' interests' : 'Unlimited interests'}</p>
              {plan.name === 'Free' ? <small>3 interests, profile and basic discovery</small> : <button className="new-btn new-btn-primary" disabled={!signedIn || !profile || busy || Boolean(pendingMembership) || Boolean(currentMembership)} onClick={() => setPaymentPlan(plan.name)}>Choose {plan.name}</button>}
            </article>)}
          </div>
          {profile && paymentPlan !== 'Free' && payment.upiId && !pendingMembership && !currentMembership && <form className="matrimony-payment-form" onSubmit={submitPayment}>
            <h3>Pay for {paymentPlan}</h3>
            <p>Pay ₹{plans.find(x => x.name === paymentPlan)?.amount.toLocaleString('en-IN')} to {payment.payeeName || 'Saha-yak'} using UPI, then upload the payment proof.</p>
            <b>{payment.upiId}</b>
            {payment.qrImageUrl && <img src={payment.qrImageUrl} alt="Saha-yak membership UPI QR code" />}
            <label className="matrimony-field">UPI transaction reference<input required maxLength={100} value={upiReference} onChange={e => setUpiReference(e.target.value)} /></label>
            <label className="matrimony-field">Payment screenshot<input required type="file" accept="image/jpeg,image/png,image/webp" disabled={proofBusy} onChange={e => void uploadProof(e.target.files?.[0])} /></label>
            {paymentScreenshotUrl && <small>Screenshot uploaded successfully.</small>}
            <button className="new-btn new-btn-primary" disabled={busy || proofBusy || !paymentScreenshotUrl}>Submit payment for verification</button>
          </form>}
          {!payment.upiId && <div className="dashboard-alert">Online membership payments will be enabled after Saha-yak configures the Matrimony UPI payment details.</div>}
          {subscriptions.length > 0 && <div className="matrimony-interest-list">{subscriptions.map(item => <article key={item.id}><div><b>{item.plan} · ₹{item.amount}</b><p>{item.status}{item.expiresAt ? ' · Expires ' + new Date(item.expiresAt).toLocaleDateString('en-IN') : ''}</p>{item.adminNote && <small>{item.adminNote}</small>}</div></article>)}</div>}
        </>
        }
      </section>
      <section className="matrimony-content">
        <div className="matrimony-section-heading"><span className="matrimony-eyebrow">PRIVACY BY DESIGN</span><h2>Your personal details stay protected.</h2><p>Profiles are private until approved. Mobile numbers are never shown on public cards. They are shared only with the two members after an interest is accepted. You can report concerns to Saha-yak support.</p></div>
      </section>
    </div>
  )
}
