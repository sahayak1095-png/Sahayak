import { useState } from 'react'
import { useLanguage } from '../contexts/LanguageContext'
import { sendPhoneVerification, verifyPhoneCode } from '../services/firebaseAuth'
import { marketplaceAPI } from '../services/api'

type ModuleKey = 'everyday' | 'property'
type RoleKey = 'customer' | 'technician' | 'buyer' | 'owner' | 'agent'

const copy = {
  en: {
    eyebrow: 'ONE ACCOUNT. MORE WAYS TO GET THINGS DONE.',
    title: 'Welcome to Sahayak',
    intro: 'Create one account and choose the services you want to use. You can select one module or both.',
    phoneTitle: 'Start with your mobile number',
    phoneSub: 'We will use this number for account verification and updates.',
    phoneLabel: 'Mobile number',
    phonePlaceholder: 'Enter 10-digit mobile number',
    otpTitle: 'Verify your number',
    otpSub: 'Enter the 6-digit verification code sent to your mobile number.',
    otpLabel: 'One-time password',
    otpPlaceholder: '123456',
    demo: 'Your number is verified securely using Firebase phone authentication.',
    profileTitle: 'A little about you',
    profileSub: 'These details will be used across the modules you choose.',
    name: 'Full name',
    namePlaceholder: 'Your name',
    email: 'Email address (optional)',
    emailPlaceholder: 'you@example.com',
    city: 'City / town',
    cityPlaceholder: 'e.g. Bengaluru',
    moduleTitle: 'What would you like to use Sahayak for?',
    moduleSub: 'Choose Everyday Services, Property, or both. You can change these later.',
    everyday: 'Everyday Services',
    everydayDesc: 'Book trusted help for home and everyday tasks, or offer your services as a technician.',
    property: 'Property',
    propertyDesc: 'Discover properties, buy or sell, list your property, or work as an agent.',
    selected: 'Selected',
    roleTitle: 'Set up your roles',
    roleSub: 'Select all the roles that apply. Your account can support more than one role.',
    everydayRoles: 'Everyday Services roles',
    customer: 'Customer',
    customerDesc: 'I want to book services and get help.',
    technician: 'Technician / service partner',
    technicianDesc: 'I want to offer services and receive work requests.',
    propertyRoles: 'Property roles',
    buyer: 'Buyer',
    buyerDesc: 'I am looking to buy a property.',
    owner: 'Seller / property owner',
    ownerDesc: 'I want to list or sell a property I own.',
    agent: 'Agent / broker',
    agentDesc: 'I help clients buy, sell or find properties.',
    finishTitle: 'Your Sahayak account is ready to take shape',
    finishSub: 'Your verified mobile number and selected roles will be saved to your Sahayak account.',
    account: 'Account details',
    modules: 'Selected modules',
    roles: 'Selected roles',
    done: 'Your account has been saved',
    back: 'Back',
    continue: 'Continue',
    create: 'Review my setup',
    restart: 'Start again',
    home: 'Back to home',
    required: 'Please complete the required fields.',
    chooseModule: 'Select at least one module to continue.',
    chooseRole: 'Select at least one role for the module(s) you chose.',
    step: 'STEP',
    of: 'OF'
  },
  kn: {
    eyebrow: 'ಒಂದೇ ಖಾತೆ. ಇನ್ನಷ್ಟು ಸೇವೆಗಳು.',
    title: 'ಸಹಾಯಕಕ್ಕೆ ಸ್ವಾಗತ',
    intro: 'ಒಂದೇ ಖಾತೆ ರಚಿಸಿ. ನಿಮಗೆ ಬೇಕಾದ ಸೇವೆಗಳನ್ನು ಆಯ್ಕೆಮಾಡಿ. ಒಂದು ಅಥವಾ ಎರಡೂ ವಿಭಾಗಗಳನ್ನು ಆಯ್ಕೆ ಮಾಡಬಹುದು.',
    phoneTitle: 'ಮೊಬೈಲ್ ಸಂಖ್ಯೆಯಿಂದ ಪ್ರಾರಂಭಿಸಿ',
    phoneSub: 'ಖಾತೆ ಪರಿಶೀಲನೆ ಮತ್ತು ಅಪ್‌ಡೇಟ್‌ಗಳಿಗೆ ಈ ಸಂಖ್ಯೆಯನ್ನು ಬಳಸುತ್ತೇವೆ.',
    phoneLabel: 'ಮೊಬೈಲ್ ಸಂಖ್ಯೆ',
    phonePlaceholder: '10 ಅಂಕಿಯ ಮೊಬೈಲ್ ಸಂಖ್ಯೆ ನಮೂದಿಸಿ',
    otpTitle: 'ನಿಮ್ಮ ಸಂಖ್ಯೆಯನ್ನು ಪರಿಶೀಲಿಸಿ',
    otpSub: 'ನಿಮ್ಮ ಮೊಬೈಲ್ ಸಂಖ್ಯೆಗೆ ಬಂದ 6 ಅಂಕಿಯ ಪರಿಶೀಲನಾ ಕೋಡ್ ನಮೂದಿಸಿ.',
    otpLabel: 'ಒನ್-ಟೈಮ್ ಪಾಸ್‌ವರ್ಡ್',
    otpPlaceholder: '123456',
    demo: 'ನಿಮ್ಮ ಸಂಖ್ಯೆಯನ್ನು Firebase ಮೂಲಕ ಸುರಕ್ಷಿತವಾಗಿ ಪರಿಶೀಲಿಸಲಾಗುತ್ತದೆ.',
    profileTitle: 'ನಿಮ್ಮ ಬಗ್ಗೆ ಸ್ವಲ್ಪ ಮಾಹಿತಿ',
    profileSub: 'ನೀವು ಆಯ್ಕೆಮಾಡುವ ಎಲ್ಲಾ ವಿಭಾಗಗಳಲ್ಲಿ ಈ ವಿವರಗಳನ್ನು ಬಳಸಲಾಗುತ್ತದೆ.',
    name: 'ಪೂರ್ಣ ಹೆಸರು',
    namePlaceholder: 'ನಿಮ್ಮ ಹೆಸರು',
    email: 'ಇಮೇಲ್ (ಐಚ್ಛಿಕ)',
    emailPlaceholder: 'you@example.com',
    city: 'ನಗರ / ಊರು',
    cityPlaceholder: 'ಉದಾ. ಬೆಂಗಳೂರು',
    moduleTitle: 'ಸಹಾಯಕವನ್ನು ಯಾವುದಕ್ಕಾಗಿ ಬಳಸಲು ಬಯಸುತ್ತೀರಿ?',
    moduleSub: 'ದೈನಂದಿನ ಸೇವೆಗಳು, ಆಸ್ತಿ ಅಥವಾ ಎರಡನ್ನೂ ಆಯ್ಕೆಮಾಡಿ. ನಂತರವೂ ಬದಲಾಯಿಸಬಹುದು.',
    everyday: 'ದೈನಂದಿನ ಸೇವೆಗಳು',
    everydayDesc: 'ಮನೆ ಮತ್ತು ದೈನಂದಿನ ಕೆಲಸಗಳಿಗೆ ಸಹಾಯ ಬುಕ್ ಮಾಡಿ ಅಥವಾ ತಂತ್ರಜ್ಞರಾಗಿ ಸೇವೆ ನೀಡಿ.',
    property: 'ಆಸ್ತಿ',
    propertyDesc: 'ಆಸ್ತಿಗಳನ್ನು ಹುಡುಕಿ, ಖರೀದಿ ಅಥವಾ ಮಾರಾಟ ಮಾಡಿ, ಪಟ್ಟಿ ಮಾಡಿ ಅಥವಾ ಏಜೆಂಟ್ ಆಗಿ ಕೆಲಸ ಮಾಡಿ.',
    selected: 'ಆಯ್ಕೆಮಾಡಲಾಗಿದೆ',
    roleTitle: 'ನಿಮ್ಮ ಪಾತ್ರಗಳನ್ನು ಆಯ್ಕೆಮಾಡಿ',
    roleSub: 'ನಿಮಗೆ ಅನ್ವಯಿಸುವ ಎಲ್ಲಾ ಪಾತ್ರಗಳನ್ನು ಆಯ್ಕೆಮಾಡಿ. ಒಂದಕ್ಕಿಂತ ಹೆಚ್ಚು ಪಾತ್ರ ಇರಬಹುದು.',
    everydayRoles: 'ದೈನಂದಿನ ಸೇವೆಗಳ ಪಾತ್ರಗಳು',
    customer: 'ಗ್ರಾಹಕ',
    customerDesc: 'ನಾನು ಸೇವೆಗಳನ್ನು ಬುಕ್ ಮಾಡಲು ಬಯಸುತ್ತೇನೆ.',
    technician: 'ತಂತ್ರಜ್ಞ / ಸೇವಾ ಪಾಲುದಾರ',
    technicianDesc: 'ನಾನು ಸೇವೆ ನೀಡಿ ಕೆಲಸದ ವಿನಂತಿಗಳನ್ನು ಪಡೆಯಲು ಬಯಸುತ್ತೇನೆ.',
    propertyRoles: 'ಆಸ್ತಿ ವಿಭಾಗದ ಪಾತ್ರಗಳು',
    buyer: 'ಖರೀದಿದಾರ',
    buyerDesc: 'ನಾನು ಆಸ್ತಿ ಖರೀದಿಸಲು ಹುಡುಕುತ್ತಿದ್ದೇನೆ.',
    owner: 'ಮಾರಾಟಗಾರ / ಆಸ್ತಿ ಮಾಲೀಕ',
    ownerDesc: 'ನನ್ನ ಆಸ್ತಿಯನ್ನು ಪಟ್ಟಿ ಮಾಡಲು ಅಥವಾ ಮಾರಾಟ ಮಾಡಲು ಬಯಸುತ್ತೇನೆ.',
    agent: 'ಏಜೆಂಟ್ / ಬ್ರೋಕರ್',
    agentDesc: 'ಗ್ರಾಹಕರಿಗೆ ಆಸ್ತಿ ಖರೀದಿ, ಮಾರಾಟ ಅಥವಾ ಹುಡುಕಲು ಸಹಾಯ ಮಾಡುತ್ತೇನೆ.',
    finishTitle: 'ನಿಮ್ಮ ಸಹಾಯಕ ಖಾತೆ ಸಿದ್ಧವಾಗುತ್ತಿದೆ',
    finishSub: 'ನಿಮ್ಮ ಪರಿಶೀಲಿಸಿದ ಮೊಬೈಲ್ ಸಂಖ್ಯೆ ಮತ್ತು ಆಯ್ಕೆಮಾಡಿದ ಪಾತ್ರಗಳನ್ನು ನಿಮ್ಮ ಸಹಾಯಕ ಖಾತೆಯಲ್ಲಿ ಉಳಿಸಲಾಗುತ್ತದೆ.',
    account: 'ಖಾತೆ ವಿವರಗಳು',
    modules: 'ಆಯ್ಕೆಮಾಡಿದ ವಿಭಾಗಗಳು',
    roles: 'ಆಯ್ಕೆಮಾಡಿದ ಪಾತ್ರಗಳು',
    done: 'ನಿಮ್ಮ ಖಾತೆ ಉಳಿಸಲಾಗಿದೆ',
    back: 'ಹಿಂದೆ',
    continue: 'ಮುಂದುವರಿಸಿ',
    create: 'ನನ್ನ ಆಯ್ಕೆಯನ್ನು ಪರಿಶೀಲಿಸಿ',
    restart: 'ಮತ್ತೆ ಪ್ರಾರಂಭಿಸಿ',
    home: 'ಮುಖಪುಟಕ್ಕೆ ಹಿಂತಿರುಗಿ',
    required: 'ದಯವಿಟ್ಟು ಅಗತ್ಯವಿರುವ ವಿವರಗಳನ್ನು ಭರ್ತಿ ಮಾಡಿ.',
    chooseModule: 'ಮುಂದುವರಿಯಲು ಕನಿಷ್ಠ ಒಂದು ವಿಭಾಗ ಆಯ್ಕೆಮಾಡಿ.',
    chooseRole: 'ಆಯ್ಕೆಮಾಡಿದ ವಿಭಾಗಗಳಿಗೆ ಕನಿಷ್ಠ ಒಂದು ಪಾತ್ರ ಆಯ್ಕೆಮಾಡಿ.',
    step: 'ಹಂತ',
    of: '/'
  }
}

export default function NewAccountPage({ onNavigate }: { onNavigate: (page: string) => void }) {
  const { lang } = useLanguage()
  const t = copy[lang]
  const [step, setStep] = useState(0)
  const [phone, setPhone] = useState('')
  const [otp, setOtp] = useState('')
  const [name, setName] = useState('')
  const [modules, setModules] = useState<ModuleKey[]>([])
  const [roles, setRoles] = useState<RoleKey[]>([])
  const [error, setError] = useState('')
  const [isBusy, setIsBusy] = useState(false)
  const [isExistingAccount, setIsExistingAccount] = useState(false)

  const toggleModule = (value: ModuleKey) => {
    const removing = modules.includes(value)
    setModules(current => removing ? current.filter(item => item !== value) : [...current, value])
    if (removing) {
      setRoles(current => current.filter(role => value === 'everyday'
        ? role !== 'customer' && role !== 'technician'
        : role !== 'buyer' && role !== 'owner' && role !== 'agent'))
    }
    setError('')
  }

  const toggleRole = (value: RoleKey) => {
    setRoles(current => current.includes(value) ? current.filter(item => item !== value) : [...current, value])
    setError('')
  }

  const next = async () => {
    setError('')
    if (step === 0) {
      if (!/^\d{10}$/.test(phone)) { setError(t.required); return }
      setIsBusy(true)
      try {
        await sendPhoneVerification(phone)
        setStep(1)
      } catch (cause) {
        setError(cause instanceof Error ? cause.message : 'Unable to send the verification code. Please try again.')
      } finally {
        setIsBusy(false)
      }
      return
    }
    if (step === 1) {
      if (!/^\d{6}$/.test(otp)) { setError(t.required); return }
      setIsBusy(true)
      try {
        await verifyPhoneCode(otp)
        try {
          const profile = await marketplaceAPI.getMyProfile()
          const roleMap: Record<string, RoleKey> = { Customer: 'customer', Provider: 'technician', Buyer: 'buyer', Seller: 'owner', Agent: 'agent' }
          const savedRoles = profile.roles.map(role => roleMap[role]).filter((role): role is RoleKey => Boolean(role))
          setName(profile.displayName || '')
          setRoles(savedRoles)
          setModules([...(savedRoles.some(role => role === 'customer' || role === 'technician') ? ['everyday' as ModuleKey] : []), ...(savedRoles.some(role => role === 'buyer' || role === 'owner' || role === 'agent') ? ['property' as ModuleKey] : [])])
          setIsExistingAccount(true)
          setStep(savedRoles.length > 0 ? 5 : 2)
        } catch (profileError) {
          if (profileError instanceof Error && profileError.message === 'PROFILE_NOT_FOUND') {
            setIsExistingAccount(false)
            setStep(2)
          } else { throw profileError }
        }
      } catch (cause) {
        setError(cause instanceof Error ? cause.message : 'The verification code is invalid or expired.')
      } finally {
        setIsBusy(false)
      }
      return
    }
    if (step === 2) {
      if (!name.trim()) { setError(t.required); return }
      setStep(3)
      return
    }
    if (step === 3) {
      if (modules.length === 0) { setError(t.chooseModule); return }
      setStep(4)
      return
    }
    if (step === 4) {
      if (roles.length === 0) { setError(t.chooseRole); return }
      setIsBusy(true)
      try {
        const backendRoles = roles.map(role => ({ customer: 'Customer', technician: 'Provider', buyer: 'Buyer', owner: 'Seller', agent: 'Agent' }[role]))
        await marketplaceAPI.saveUser({ phone: '+91' + phone, displayName: name.trim(), preferredLanguage: lang, roles: backendRoles })
        setStep(5)
      } catch (cause) {
        setError(cause instanceof Error ? cause.message : t.required)
      } finally { setIsBusy(false) }
    }
  }

  const back = () => {
    setError('')
    setStep(current => Math.max(0, current - 1))
  }

  const roleOptions: { key: RoleKey; title: string; description: string; icon: string }[] = [
    { key: 'customer', title: t.customer, description: t.customerDesc, icon: '🛎️' },
    { key: 'technician', title: t.technician, description: t.technicianDesc, icon: '🧰' },
    { key: 'buyer', title: t.buyer, description: t.buyerDesc, icon: '🔎' },
    { key: 'owner', title: t.owner, description: t.ownerDesc, icon: '🏡' },
    { key: 'agent', title: t.agent, description: t.agentDesc, icon: '🤝' }
  ]

  const moduleNames = modules.map(item => item === 'everyday' ? t.everyday : t.property)
  const roleNames = roles.map(item => roleOptions.find(option => option.key === item)?.title ?? item)
  const progress = Math.round(((step + 1) / 6) * 100)

  return (
    <section className="page active account-page">
      <div className="account-hero">
        <div className="account-hero-glow" />
        <div className="account-container">
          <div className="account-intro">
            <span className="account-eyebrow"><span className="account-eyebrow-dot" />{t.eyebrow}</span>
            <h1>{t.title}</h1>
            <p>{t.intro}</p>
            <div className="account-trust">
              <span>🔒 {lang === 'kn' ? 'ಸುರಕ್ಷಿತ ಖಾತೆ' : 'One secure account'}</span>
              <span>✦ {lang === 'kn' ? 'ನಿಮ್ಮ ಆಯ್ಕೆ, ನಿಮ್ಮ ನಿಯಂತ್ರಣ' : 'Your choice, your control'}</span>
            </div>
          </div>

          <div className="account-card">
            <div className="account-progress-head">
              <span>{t.step} {Math.min(step + 1, 6)} {t.of} 6</span>
              <span>{progress}%</span>
            </div>
            <div className="account-progress"><span style={{ width: progress + '%' }} /></div>
            <div id="recaptcha-container" />

            {step === 0 && (
              <div className="account-step">
                <span className="account-step-icon">📱</span>
                <h2>{t.phoneTitle}</h2>
                <p>{t.phoneSub}</p>
                <label className="account-label" htmlFor="account-phone">{t.phoneLabel}</label>
                <div className="account-phone-field">
                  <span>+91</span>
                  <input id="account-phone" type="tel" inputMode="numeric" autoComplete="tel-national" maxLength={10} value={phone} onChange={event => setPhone(event.target.value.replace(/\D/g, '').slice(0, 10))} placeholder={t.phonePlaceholder} />
                </div>
              </div>
            )}

            {step === 1 && (
              <div className="account-step">
                <span className="account-step-icon">✉️</span>
                <h2>{t.otpTitle}</h2>
                <p>{t.otpSub} <strong>+91 {phone}</strong></p>
                <label className="account-label" htmlFor="account-otp">{t.otpLabel}</label>
                <input className="account-input account-otp-input" id="account-otp" type="text" inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={otp} onChange={event => setOtp(event.target.value.replace(/\D/g, '').slice(0, 6))} placeholder={t.otpPlaceholder} />
                <div className="account-demo-note">{t.demo}</div>
              </div>
            )}

            {step === 2 && (
              <div className="account-step">
                <span className="account-step-icon">👋</span>
                <h2>{t.profileTitle}</h2>
                <p>{t.profileSub}</p>
                <label className="account-label" htmlFor="account-name">{t.name}</label>
                <input className="account-input" id="account-name" value={name} onChange={event => setName(event.target.value)} placeholder={t.namePlaceholder} />
                <div className="account-profile-note">{lang === 'kn' ? 'ನಿಮ್ಮ ಹೆಸರು ಖಾತೆಯಲ್ಲಿ ಉಳಿಸಲಾಗುತ್ತದೆ. ನಿಮ್ಮ ಸ್ಥಳ ಮತ್ತು ಇತರ ವಿವರಗಳನ್ನು ನಂತರ ಸೇರಿಸಬಹುದು.' : 'Your name will be saved to your account. You can add your location and other details later.'}</div>
              </div>
            )}

            {step === 3 && (
              <div className="account-step">
                <span className="account-step-icon">🧭</span>
                <h2>{t.moduleTitle}</h2>
                <p>{t.moduleSub}</p>
                <div className="account-module-grid">
                  <button type="button" className={'account-choice account-module-choice' + (modules.includes('everyday') ? ' is-selected' : '')} onClick={() => toggleModule('everyday')} aria-pressed={modules.includes('everyday')}>
                    <span className="account-choice-icon">🛠️</span>
                    <span className="account-choice-copy"><strong>{t.everyday}</strong><small>{t.everydayDesc}</small></span>
                    <span className="account-choice-check">{modules.includes('everyday') ? '✓' : '+'}</span>
                  </button>
                  <button type="button" className={'account-choice account-module-choice' + (modules.includes('property') ? ' is-selected' : '')} onClick={() => toggleModule('property')} aria-pressed={modules.includes('property')}>
                    <span className="account-choice-icon">🏘️</span>
                    <span className="account-choice-copy"><strong>{t.property}</strong><small>{t.propertyDesc}</small></span>
                    <span className="account-choice-check">{modules.includes('property') ? '✓' : '+'}</span>
                  </button>
                </div>
                {modules.length > 0 && <p className="account-selection-note">{t.selected}: {moduleNames.join(' + ')}</p>}
              </div>
            )}

            {step === 4 && (
              <div className="account-step">
                <span className="account-step-icon">🧩</span>
                <h2>{t.roleTitle}</h2>
                <p>{t.roleSub}</p>
                {modules.includes('everyday') && (
                  <div className="account-role-group">
                    <h3>{t.everydayRoles}</h3>
                    <div className="account-role-grid">
                      {roleOptions.filter(option => option.key === 'customer' || option.key === 'technician').map(option => (
                        <button type="button" key={option.key} className={'account-choice account-role-choice' + (roles.includes(option.key) ? ' is-selected' : '')} onClick={() => toggleRole(option.key)} aria-pressed={roles.includes(option.key)}>
                          <span className="account-choice-icon">{option.icon}</span>
                          <span className="account-choice-copy"><strong>{option.title}</strong><small>{option.description}</small></span>
                          <span className="account-choice-check">{roles.includes(option.key) ? '✓' : '+'}</span>
                        </button>
                      ))}
                    </div>
                  </div>
                )}
                {modules.includes('property') && (
                  <div className="account-role-group">
                    <h3>{t.propertyRoles}</h3>
                    <div className="account-role-grid">
                      {roleOptions.filter(option => option.key === 'buyer' || option.key === 'owner' || option.key === 'agent').map(option => (
                        <button type="button" key={option.key} className={'account-choice account-role-choice' + (roles.includes(option.key) ? ' is-selected' : '')} onClick={() => toggleRole(option.key)} aria-pressed={roles.includes(option.key)}>
                          <span className="account-choice-icon">{option.icon}</span>
                          <span className="account-choice-copy"><strong>{option.title}</strong><small>{option.description}</small></span>
                          <span className="account-choice-check">{roles.includes(option.key) ? '✓' : '+'}</span>
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            {step === 5 && (
              <div className="account-step account-finish">
                <span className="account-finish-icon">✓</span>
                <h2>{isExistingAccount ? (lang === 'kn' ? 'ಮರಳಿ ಸ್ವಾಗತ' : 'Welcome back to Sahayak') : t.finishTitle}</h2>
                <p>{isExistingAccount ? (lang === 'kn' ? 'ನಿಮ್ಮ ಮೊಬೈಲ್ ಸಂಖ್ಯೆ ಪರಿಶೀಲಿಸಲಾಗಿದೆ. ನಿಮ್ಮ ಹಿಂದಿನ ಖಾತೆ ವಿವರಗಳನ್ನು ಲೋಡ್ ಮಾಡಲಾಗಿದೆ.' : 'Your mobile number is verified. We found your existing account and loaded your saved details.') : t.finishSub}</p>
                <div className="account-summary">
                  <div><span>{t.account}</span><strong>{name}</strong><small>+91 {phone}</small></div>
                  <div><span>{t.modules}</span><strong>{moduleNames.join(' + ')}</strong></div>
                  <div><span>{t.roles}</span><strong>{roleNames.join(', ')}</strong></div>
                </div>
                <span className="account-preview-status">{t.done}</span>
              </div>
            )}

            {error && <div className="account-error" role="alert" aria-live="polite">{error}</div>}
            <div className="account-actions">
              {step > 0 && step < 5 ? <button type="button" className="account-back" onClick={back}>← {t.back}</button> : <span />}
              {step < 4 && <button type="button" className="account-next" onClick={next} disabled={isBusy}>{isBusy ? (lang === 'kn' ? 'ದಯವಿಟ್ಟು ಕಾಯಿರಿ…' : 'Please wait…') : t.continue} <span>→</span></button>}
              {step === 4 && <button type="button" className="account-next" onClick={next} disabled={isBusy}>{isBusy ? (lang === 'kn' ? 'ಉಳಿಸಲಾಗುತ್ತಿದೆ…' : 'Saving…') : t.create} <span>→</span></button>}
              {step === 5 && <button type="button" className="account-next" onClick={() => { const destination = localStorage.getItem('sahayak-intended-page') || 'dashboard'; localStorage.removeItem('sahayak-intended-page'); onNavigate(destination) }}>{t.continue} <span>→</span></button>}
            </div>
            {step === 5 && <button type="button" className="account-home-link" onClick={() => { const destination = localStorage.getItem('sahayak-intended-page') || 'dashboard'; localStorage.removeItem('sahayak-intended-page'); onNavigate(destination) }}>{t.home} →</button>}
          </div>
        </div>
      </div>
    </section>
  )
}
