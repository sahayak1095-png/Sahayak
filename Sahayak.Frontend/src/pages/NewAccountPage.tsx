import { useEffect, useRef, useState, type FormEvent } from 'react'
import { useLanguage } from '../contexts/LanguageContext'
import { getCurrentFirebaseUser, sendPhoneVerification, verifyPhoneCode } from '../services/firebaseAuth'
import { adminAPI, marketplaceAPI } from '../services/api'
import { isValidIndianMobile } from '../services/formValidation'

type RoleKey = 'customer' | 'technician' | 'buyer' | 'owner'

const copy = {
  en: {
    eyebrow: 'ONE ACCOUNT. MORE WAYS TO GET THINGS DONE.',
    title: 'Welcome to Saha-yak',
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
    propertyDesc: 'Discover properties, buy or sell, or list properties as an owner or agent.',
    selected: 'Selected',
    roleTitle: 'Set up your roles',
    roleSub: 'Select all the roles that apply. Your account can support more than one role.',
    everydayRoles: 'Everyday Services roles',
    customer: 'Customer',
    customerDesc: 'I want to book services and get help.',
    technician: 'Technician / service partner',
    technicianDesc: 'I want to offer services and receive work requests. Provider applications require admin verification.',
    userLogin: 'User Login', adminLogin: 'Admin Login', adminHeading: 'Administrator sign in',
    adminIntro: 'Use your authorised admin credentials to open the management dashboard.', username: 'Username', password: 'Password',
    usernamePlaceholder: 'Admin username', passwordPlaceholder: 'Admin password', signIn: 'Sign in securely', signingIn: 'Signing in…',
    propertyRoles: 'Property roles',
    buyer: 'Buyer',
    buyerDesc: 'I am looking to buy a property.',
    owner: 'Seller',
    ownerDesc: 'I want to list properties as an owner or agent.',
    finishTitle: 'Your Sahayak account is ready',
    finishSub: 'Your verified mobile number and selected roles will be saved to your Sahayak account.',
    account: 'Account details',
    modules: 'Selected modules',
    roles: 'Selected roles',
    done: 'Your account is ready',
    back: 'Back',
    continue: 'Continue',
    create: 'Create my account',
    restart: 'Start again',
    home: 'Back to home',
    required: 'Please complete the required fields.',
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
    technicianDesc: 'ನಾನು ಸೇವೆ ನೀಡಿ ಕೆಲಸದ ವಿನಂತಿಗಳನ್ನು ಪಡೆಯಲು ಬಯಸುತ್ತೇನೆ. ಕೆಲಸ ಸ್ವೀಕರಿಸಲು ನಿರ್ವಾಹಕರ ಪರಿಶೀಲನೆ ಅಗತ್ಯ.',
    userLogin: 'ಬಳಕೆದಾರರ ಲಾಗಿನ್', adminLogin: 'ನಿರ್ವಾಹಕರ ಲಾಗಿನ್', adminHeading: 'ನಿರ್ವಾಹಕರ ಸೈನ್ ಇನ್',
    adminIntro: 'ನಿರ್ವಹಣಾ ಡ್ಯಾಶ್‌ಬೋರ್ಡ್ ತೆರೆಯಲು ಅಧಿಕೃತ ನಿರ್ವಾಹಕ ವಿವರಗಳನ್ನು ಬಳಸಿ.', username: 'ಬಳಕೆದಾರ ಹೆಸರು', password: 'ಪಾಸ್‌ವರ್ಡ್',
    usernamePlaceholder: 'ನಿರ್ವಾಹಕರ ಬಳಕೆದಾರ ಹೆಸರು', passwordPlaceholder: 'ನಿರ್ವಾಹಕರ ಪಾಸ್‌ವರ್ಡ್', signIn: 'ಸುರಕ್ಷಿತವಾಗಿ ಸೈನ್ ಇನ್ ಮಾಡಿ', signingIn: 'ಸೈನ್ ಇನ್ ಆಗುತ್ತಿದೆ…',
    propertyRoles: 'ಆಸ್ತಿ ವಿಭಾಗದ ಪಾತ್ರಗಳು',
    buyer: 'ಖರೀದಿದಾರ',
    buyerDesc: 'ನಾನು ಆಸ್ತಿ ಖರೀದಿಸಲು ಹುಡುಕುತ್ತಿದ್ದೇನೆ.',
    owner: 'ಮಾರಾಟಗಾರ',
    ownerDesc: 'ನನ್ನ ಆಸ್ತಿಯನ್ನು ಪಟ್ಟಿ ಮಾಡಲು ಅಥವಾ ಮಾರಾಟ ಮಾಡಲು ಬಯಸುತ್ತೇನೆ.',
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
  const [phoneVerified, setPhoneVerified] = useState(false)
  const [name, setName] = useState(() => localStorage.getItem('sahayak-guest-name') || '')
  const [roles, setRoles] = useState<RoleKey[]>(() => {
    const intendedRole = localStorage.getItem('sahayak-intended-role') as RoleKey | null
    return intendedRole && ['customer', 'technician', 'buyer', 'owner'].includes(intendedRole) ? [intendedRole] : []
  })
  const [error, setError] = useState('')
  const [isBusy, setIsBusy] = useState(false)
  const [isExistingAccount, setIsExistingAccount] = useState(false)
  const [resendSeconds, setResendSeconds] = useState(30)
  const [loginMode, setLoginMode] = useState<'user' | 'admin'>('user')
  const loginTouchStart = useRef<{ x: number; y: number } | null>(null)
  const switchLoginMode = (mode: 'user' | 'admin') => { setLoginMode(mode); setError('') }
  const [adminUsername, setAdminUsername] = useState('')
  const [adminPassword, setAdminPassword] = useState('')
  const otpInputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (step !== 1 || resendSeconds <= 0) return
    const timer = window.setTimeout(() => setResendSeconds(value => Math.max(0, value - 1)), 1000)
    return () => window.clearTimeout(timer)
  }, [step, resendSeconds])

  useEffect(() => {
    if (step === 1) otpInputRef.current?.focus()
  }, [step])

  // Each wizard step is a browser-history entry, so Android/browser Back
  // closes the active step while preserving the values already entered.
  useEffect(() => {
    const state = window.history.state ?? {}
    if (state.sahayakPage === 'onboarding' && !Number.isInteger(state.sahayakAccountStep)) {
      window.history.replaceState({ ...state, sahayakPage: 'onboarding', sahayakAccountStep: 0, sahayakAccountFlow: true }, '')
    }
    const onBack = (event: PopStateEvent) => {
      const target = event.state
      if (target?.sahayakPage !== 'onboarding') return
      const nextStep = Number.isInteger(target.sahayakAccountStep) ? Math.max(0, Math.min(3, target.sahayakAccountStep)) : 0
      setError('')
      setStep(nextStep)
      if (nextStep === 0) { setPhoneVerified(false); setOtp('') }
    }
    window.addEventListener('popstate', onBack)
    return () => window.removeEventListener('popstate', onBack)
  }, [])

  const advanceStep = (nextStep: number) => {
    const state = window.history.state ?? {}
    if (state.sahayakPage === 'onboarding') {
      window.history.pushState({ ...state, sahayakPage: 'onboarding', sahayakAccountStep: nextStep, sahayakAccountFlow: true }, '')
    }
    setStep(nextStep)
  }

  const submitAdminLogin = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setError('')
    setIsBusy(true)
    try {
      const result = await adminAPI.login(adminUsername.trim(), adminPassword)
      if (!result.token) throw new Error('The server did not return a valid admin session.')
      adminAPI.saveSession(result.token, result.expiresAt)
      localStorage.removeItem('sahayak-intended-page')
      setLoginMode('admin')
      setAdminUsername('')
      setAdminPassword('')
      window.dispatchEvent(new Event('sahayak-admin-authenticated'))
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Unable to sign in as administrator.')
    } finally {
      setIsBusy(false)
    }
  }

  const resendCode = async () => {
    if (resendSeconds > 0 || isBusy) return
    setError('')
    setIsBusy(true)
    try {
      await sendPhoneVerification(phone)
      setPhoneVerified(false)
      setOtp('')
      setResendSeconds(30)
    } catch (cause) {
      const message = cause instanceof Error ? cause.message : ''
      setError(message || (lang === 'kn' ? 'ಕೋಡ್ ಕಳುಹಿಸಲು ಸಾಧ್ಯವಾಗಲಿಲ್ಲ. ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ.' : 'Could not resend the code. Please try again.'))
    } finally {
      setIsBusy(false)
    }
  }

  const toggleRole = (value: RoleKey) => {
    setRoles(current => current.includes(value) ? current.filter(item => item !== value) : [...current, value])
    setError('')
  }

  const next = async () => {
    setError('')
    if (step === 0) {
      if (!isValidIndianMobile(phone)) { setError(lang === 'kn' ? 'ಮಾನ್ಯವಾದ 10 ಅಂಕಿಯ ಭಾರತೀಯ ಮೊಬೈಲ್ ಸಂಖ್ಯೆಯನ್ನು ನಮೂದಿಸಿ.' : 'Enter a valid 10-digit Indian mobile number starting with 6, 7, 8 or 9.'); return }
      setIsBusy(true)
      try {
        await sendPhoneVerification(phone)
        setPhoneVerified(false)
        setOtp('')
        advanceStep(1)
      } catch (cause) {
        setError(cause instanceof Error ? cause.message : 'Unable to send the verification code. Please try again.')
      } finally {
        setIsBusy(false)
      }
      return
    }
    if (step === 1) {
      if (!phoneVerified && !/^\d{6}$/.test(otp)) { setError(lang === 'kn' ? '6 ಅಂಕಿಯ OTP ನಮೂದಿಸಿ.' : 'Enter the 6-digit verification code.'); return }
      setIsBusy(true)
      try {
        // If OTP verification succeeded but the profile API failed, retry using
        // the existing Firebase session instead of trying to confirm the OTP twice.
        const verifiedUser = phoneVerified ? getCurrentFirebaseUser() : await verifyPhoneCode(otp)
        if (!verifiedUser) throw new Error('Your verified session expired. Request a new verification code and try again.')
        setPhoneVerified(true)
        // Admin accounts do not need a marketplace profile or customer role.
        // Check the refreshed Firebase token before attempting profile lookup.
        const tokenResult = await verifiedUser.getIdTokenResult(true)
        if (tokenResult.claims.admin === true) {
          localStorage.removeItem('sahayak-intended-page')
          onNavigate('dashboard')
          return
        }
        try {
          const profile = await marketplaceAPI.getMyProfile()
          const roleMap: Record<string, RoleKey> = { Customer: 'customer', Provider: 'technician', Buyer: 'buyer', Seller: 'owner', Agent: 'owner' }
          const savedRoles = profile.roles.map(role => roleMap[role]).filter((role): role is RoleKey => Boolean(role))
          setName(profile.displayName || '')
          setRoles(savedRoles)
          setIsExistingAccount(true)
          // Phone verification has already authenticated this existing customer.
          // Continue to the originally requested destination instead of showing account creation again.
          const destination = localStorage.getItem('sahayak-intended-page') || 'dashboard'
          localStorage.removeItem('sahayak-intended-page')
          onNavigate(destination)
        } catch (profileError) {
          if (profileError instanceof Error && profileError.message === 'PROFILE_NOT_FOUND') {
            setIsExistingAccount(false)
            advanceStep(2)
          } else { throw profileError }
        }
      } catch (cause) {
        const code = cause && typeof cause === 'object' && 'code' in cause ? String((cause as { code?: string }).code) : ''
        const friendly = code.includes('invalid-verification-code')
          ? (lang === 'kn' ? 'ತಪ್ಪಾದ OTP. ದಯವಿಟ್ಟು ಮತ್ತೆ ಪರಿಶೀಲಿಸಿ.' : 'That code doesn’t look right. Check it and try again.')
          : code.includes('code-expired')
            ? (lang === 'kn' ? 'ಈ OTP ಅವಧಿ ಮುಗಿದಿದೆ. ಹೊಸ ಕೋಡ್ ಪಡೆಯಿರಿ.' : 'This code has expired. Request a new code and try again.')
            : ''
        setError(friendly || (cause instanceof Error ? cause.message : (lang === 'kn' ? 'ಪರಿಶೀಲನೆ ವಿಫಲವಾಗಿದೆ. ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ.' : 'Verification failed. Please try again.')))
      } finally {
        setIsBusy(false)
      }
      return
    }
    if (step === 2) {
      if (name.trim().length < 2 || name.trim().length > 100) { setError(lang === 'kn' ? 'ನಿಮ್ಮ ಹೆಸರನ್ನು 2 ರಿಂದ 100 ಅಕ್ಷರಗಳೊಳಗೆ ನಮೂದಿಸಿ.' : 'Enter your name using 2 to 100 characters.'); return }
      if (roles.length === 0) { setError(lang === 'kn' ? 'ಕನಿಷ್ಠ ಒಂದು ಖಾತೆ ಪಾತ್ರವನ್ನು ಆಯ್ಕೆಮಾಡಿ.' : 'Select at least one account role to continue.'); return }
      setIsBusy(true)
      try {
        const backendRoles = roles.map(role => ({ customer: 'Customer', technician: 'Provider', buyer: 'Buyer', owner: 'Seller' }[role]))
        await marketplaceAPI.saveUser({ phone: '+91' + phone, displayName: name.trim(), preferredLanguage: lang, roles: backendRoles })
        advanceStep(3)
      } catch (cause) {
        setError(cause instanceof Error ? cause.message : t.required)
      } finally { setIsBusy(false) }
    }
  }

  const back = () => {
    setError('')
    if (step > 0 && window.history.state?.sahayakPage === 'onboarding' && Number.isInteger(window.history.state?.sahayakAccountStep)) {
      window.history.back()
      return
    }
    setStep(current => Math.max(0, current - 1))
  }

  const roleOptions: { key: RoleKey; title: string; description: string; icon: string }[] = [
    { key: 'customer', title: t.customer, description: t.customerDesc, icon: '🛎️' },
    { key: 'technician', title: t.technician, description: t.technicianDesc, icon: '🧰' },
    { key: 'buyer', title: t.buyer, description: t.buyerDesc, icon: '🔎' },
    { key: 'owner', title: t.owner, description: t.ownerDesc, icon: '🏡' },
  ]

  const moduleNames = [...(roles.some(role => role === 'customer' || role === 'technician') ? [t.everyday] : []), ...(roles.some(role => role === 'buyer' || role === 'owner') ? [t.property] : [])]
  const roleNames = roles.map(item => roleOptions.find(option => option.key === item)?.title ?? item)
  const progress = Math.round(((step + 1) / 4) * 100)

  return (
    <section className={`page active account-page${loginMode === 'admin' || step <= 1 ? ' account-page-compact-login' : ''}`}>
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
            <div
              className="account-login-switch"
              role="group"
              aria-label="Choose login type"
              onTouchStart={event => { const touch = event.touches[0]; loginTouchStart.current = { x: touch.clientX, y: touch.clientY } }}
              onTouchEnd={event => {
                const start = loginTouchStart.current
                const touch = event.changedTouches[0]
                loginTouchStart.current = null
                if (!start) return
                const dx = touch.clientX - start.x
                const dy = touch.clientY - start.y
                if (Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(dy)) switchLoginMode(dx < 0 ? 'admin' : 'user')
              }}
            >
              <span className={`account-login-switch-thumb ${loginMode === 'admin' ? 'is-admin' : ''}`} aria-hidden="true" />
              <button type="button" className={loginMode === 'user' ? 'is-active' : ''} aria-pressed={loginMode === 'user'} onClick={() => switchLoginMode('user')}>
                <span aria-hidden="true">👤</span> {t.userLogin}
              </button>
              <button type="button" className={loginMode === 'admin' ? 'is-active' : ''} aria-pressed={loginMode === 'admin'} onClick={() => switchLoginMode('admin')}>
                <span aria-hidden="true">🔐</span> {t.adminLogin}
              </button>
            </div>
            {loginMode === 'admin' ? (
              <form className="account-step" onSubmit={submitAdminLogin}>
                <h2 className="account-step-heading-with-icon"><span className="account-step-heading-icon" aria-hidden="true">🔐</span><span>{t.adminHeading}</span></h2>
                <p>{t.adminIntro}</p>
                <label className="account-label" htmlFor="admin-username">{t.username}</label>
                <input className="account-input" id="admin-username" name="username" autoComplete="username" required value={adminUsername} onChange={event => setAdminUsername(event.target.value)} placeholder={t.usernamePlaceholder} />
                <label className="account-label" htmlFor="admin-password">{t.password}</label>
                <input className="account-input" id="admin-password" name="password" type="password" autoComplete="current-password" required value={adminPassword} onChange={event => setAdminPassword(event.target.value)} placeholder={t.passwordPlaceholder} />
                <div className="account-actions">
                  <button type="submit" className="account-next" disabled={isBusy || !adminUsername.trim() || !adminPassword}>{isBusy ? t.signingIn : t.signIn} <span>→</span></button>
                </div>
              </form>
            ) : <>
            <div className="account-progress-head">
              <span>{t.step} {Math.min(step + 1, 4)} {t.of} 4</span>
              <span>{progress}%</span>
            </div>
            <div className="account-progress"><span style={{ width: progress + '%' }} /></div>
            <div id="recaptcha-container" />

            {step === 0 && (
              <div className="account-step">
                <h2 className="account-step-heading-with-icon"><span className="account-step-heading-icon" aria-hidden="true">👤</span><span>{t.phoneTitle}</span></h2>
                <p>{t.phoneSub}</p>
                <label className="account-label" htmlFor="account-phone">{t.phoneLabel}</label>
                <div className="account-phone-field">
                  <span>+91</span>
                  <input id="account-phone" type="tel" inputMode="numeric" autoComplete="tel-national" maxLength={10} value={phone} onChange={event => { setPhone(event.target.value.replace(/\D/g, '').slice(0, 10)); setPhoneVerified(false) }} placeholder={t.phonePlaceholder} />
                </div>
              </div>
            )}

            {step === 1 && (
              <div className="account-step">
                <span className="account-step-icon">✉️</span>
                <h2>{t.otpTitle}</h2>
                <p>{t.otpSub} <strong>+91 {phone}</strong></p>
                <label className="account-label" htmlFor="account-otp">{t.otpLabel}</label>
                <input ref={otpInputRef} className="account-input account-otp-input" id="account-otp" type="text" inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={otp} onChange={event => setOtp(event.target.value.replace(/\D/g, '').slice(0, 6))} placeholder={t.otpPlaceholder} />
                <div className="account-otp-resend-row">
                  <span>{lang === 'kn' ? 'ಕೋಡ್ ಬಂದಿಲ್ಲವೇ?' : 'Didn’t receive the code?'}</span>
                  <button type="button" onClick={resendCode} disabled={resendSeconds > 0 || isBusy}>
                    {resendSeconds > 0 ? `${lang === 'kn' ? 'ಮತ್ತೆ ಕಳುಹಿಸಿ' : 'Resend code'} (${resendSeconds}s)` : (lang === 'kn' ? 'ಮತ್ತೆ ಕಳುಹಿಸಿ' : 'Resend code')}
                  </button>
                </div>
                {isBusy && (
                  <div className="account-otp-loading" role="status" aria-live="polite">
                    <span className="account-otp-spinner" aria-hidden="true" />
                    <span>
                      <strong>{lang === 'kn' ? 'ನಿಮ್ಮ ಮೊಬೈಲ್ ಸಂಖ್ಯೆಯನ್ನು ಪರಿಶೀಲಿಸಲಾಗುತ್ತಿದೆ…' : 'Verifying your mobile number…'}</strong>
                      <small>{lang === 'kn' ? 'OTP ಪರಿಶೀಲಿಸಿ ನಿಮ್ಮ ಖಾತೆಯ ವಿವರಗಳನ್ನು ಲೋಡ್ ಮಾಡಲಾಗುತ್ತಿದೆ. ದಯವಿಟ್ಟು ಕಾಯಿರಿ.' : 'Please wait while we securely verify your OTP and load your account.'}</small>
                    </span>
                  </div>
                )}
              </div>
            )}

            {step === 2 && (
              <div className="account-step">
                <span className="account-step-icon">👋</span>
                <h2>{isExistingAccount ? (lang === 'kn' ? 'ನಿಮ್ಮ ಖಾತೆ ಈಗಾಗಲೇ ಇದೆ' : 'Your account already exists') : (lang === 'kn' ? 'ನಿಮ್ಮ ಖಾತೆಯನ್ನು ಸಿದ್ಧಪಡಿಸೋಣ' : 'Let’s set up your account')}</h2>
                <p>{isExistingAccount ? (lang === 'kn' ? 'ನಿಮ್ಮ ಹಿಂದಿನ ವಿವರಗಳು ಮತ್ತು ಪಾತ್ರಗಳನ್ನು ಲೋಡ್ ಮಾಡಲಾಗಿದೆ. ಹೊಸ ಪಾತ್ರ ಸೇರಿಸಲು ಆಯ್ಕೆಮಾಡಿ; ನಿಮ್ಮ ಹಳೆಯ ಪಾತ್ರಗಳು ಉಳಿಯುತ್ತವೆ.' : 'We found your existing Sahayak profile and loaded your saved roles. Select any additional role below; your existing roles will be kept.') : (lang === 'kn' ? 'ನಿಮ್ಮ ಹೆಸರು ನಮೂದಿಸಿ ಮತ್ತು ಸಹಾಯಕದಲ್ಲಿ ಏನು ಮಾಡಲು ಬಯಸುತ್ತೀರಿ ಎಂದು ಆಯ್ಕೆಮಾಡಿ.' : 'Add your name and choose what you want to do on Sahayak. You can select more than one.')}</p>
                <label className="account-label" htmlFor="account-name">{t.name}</label>
                <input className="account-input" id="account-name" autoComplete="name" value={name} onChange={event => setName(event.target.value)} placeholder={t.namePlaceholder} />
                <div className="account-profile-note">{isExistingAccount ? (lang === 'kn' ? 'ಈ ಮೊಬೈಲ್ ಸಂಖ್ಯೆಗೆ ಈಗಾಗಲೇ ಖಾತೆ ಇದೆ. ಆಯ್ಕೆಮಾಡಿದ ಹೊಸ ಪಾತ್ರಗಳನ್ನು ಮಾತ್ರ ಸೇರಿಸಲಾಗುತ್ತದೆ.' : 'An account is already registered with this mobile number. Any new roles you select will be added to that account.') : (lang === 'kn' ? 'ನಿಮ್ಮ ಪರಿಶೀಲಿಸಿದ ಮೊಬೈಲ್ ಸಂಖ್ಯೆ ನಿಮ್ಮ ಖಾತೆಗೆ ಸಂಪರ್ಕಿಸಲಾಗಿದೆ. ಉಳಿದ ವಿವರಗಳನ್ನು ನಂತರ ಸೇರಿಸಬಹುದು.' : 'Your verified mobile number is already linked. You can add other profile details later.')}</div>
                <div className="account-role-group">
                  <h3>{lang === 'kn' ? 'ನೀವು ಏನು ಮಾಡಲು ಬಯಸುತ್ತೀರಿ?' : 'What would you like to do?'}</h3>
                  <div className="account-role-grid">
                    {roleOptions.map(option => (
                      <button type="button" key={option.key} className={'account-choice account-role-choice' + (roles.includes(option.key) ? ' is-selected' : '')} onClick={() => toggleRole(option.key)} aria-pressed={roles.includes(option.key)}>
                        <span className="account-choice-icon">{option.icon}</span>
                        <span className="account-choice-copy"><strong>{option.title}</strong><small>{option.description}</small></span>
                        <span className="account-choice-check">{roles.includes(option.key) ? '✓' : '+'}</span>
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {step === 3 && (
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
              {step > 0 && step < 3 ? <button type="button" className="account-back" onClick={back}>← {t.back}</button> : <span />}
              {step < 2 && <button type="button" className="account-next" onClick={next} disabled={isBusy}>{isBusy ? (lang === 'kn' ? 'ದಯವಿಟ್ಟು ಕಾಯಿರಿ…' : 'Please wait…') : t.continue} <span>→</span></button>}
              {step === 2 && <button type="button" className="account-next" onClick={next} disabled={isBusy}>{isBusy ? (lang === 'kn' ? 'ಉಳಿಸಲಾಗುತ್ತಿದೆ…' : 'Saving…') : (isExistingAccount ? (lang === 'kn' ? 'ಲಾಗಿನ್' : 'Login') : t.create)} <span>→</span></button>}
              {step === 3 && <button type="button" className="account-next" onClick={() => { const destination = localStorage.getItem('sahayak-intended-page') || 'dashboard'; localStorage.removeItem('sahayak-intended-page'); onNavigate(destination) }}>{t.continue} <span>→</span></button>}
            </div>
            {step === 3 && <button type="button" className="account-home-link" onClick={() => { localStorage.removeItem('sahayak-intended-page'); onNavigate('home') }}>{t.home} →</button>}
            </>}
          </div>
        </div>
      </div>
    </section>
  )
}
