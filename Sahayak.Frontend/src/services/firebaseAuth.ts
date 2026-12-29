import { getApp, getApps, initializeApp } from 'firebase/app'
import {
  browserLocalPersistence,
  getAuth,
  onAuthStateChanged,
  RecaptchaVerifier,
  setPersistence,
  signInWithPhoneNumber,
  signOut,
  updateProfile,
  type ConfirmationResult,
  type User
} from 'firebase/auth'

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID
}

const isConfigured = [firebaseConfig.apiKey, firebaseConfig.authDomain, firebaseConfig.projectId, firebaseConfig.appId].every(value => typeof value === 'string' && value.trim().length > 0)

let confirmation: ConfirmationResult | null = null
let verifier: RecaptchaVerifier | null = null
let persistenceReady: Promise<void> | null = null

function getFirebaseAuth() {
  if (!isConfigured) {
    throw new Error('Phone verification is not configured yet. Add the Firebase VITE_FIREBASE_* settings to the frontend environment and redeploy.')
  }
  const app = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig)
  const auth = getAuth(app)
  persistenceReady ??= setPersistence(auth, browserLocalPersistence).catch(() => undefined)
  return auth
}

export function subscribeToAuthState(callback: (user: User | null) => void) {
  if (!isConfigured) {
    callback(null)
    return () => undefined
  }
  const auth = getFirebaseAuth()
  let active = true
  const unsubscribe = onAuthStateChanged(auth, user => {
    if (active) callback(user)
  }, () => {
    if (active) callback(null)
  })
  return () => {
    active = false
    unsubscribe()
  }
}

export async function sendPhoneVerification(phone: string) {
  const auth = getFirebaseAuth()
  await persistenceReady
  if (!verifier) {
    verifier = new RecaptchaVerifier(auth, 'recaptcha-container', { size: 'invisible' })
  }
  try {
    confirmation = await signInWithPhoneNumber(auth, `+91${phone}`, verifier)
  } catch (error) {
    await verifier.clear()
    verifier = null
    throw error
  }
}

export async function verifyPhoneCode(code: string) {
  if (!confirmation) throw new Error('Please request a new verification code first.')
  const result = await confirmation.confirm(code)
  // Firebase authentication completes client-side; report successful login
  // without ever transmitting or logging the OTP.
  try {
    const rawApiBase = (import.meta.env.VITE_API_URL as string | undefined)?.trim() || (import.meta.env.DEV ? 'http://localhost:4000' : 'https://api.saha-yak.in')
    const apiBase = rawApiBase.replace(/\/+$|\/api$/, '')
    const idToken = await result.user.getIdToken()
    await fetch(`${apiBase}/api/auth-events/login`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${idToken}` }
    })
  } catch {
    // Telegram notification is best-effort and must not block sign-in.
  }
  confirmation = null
  if (verifier) {
    await verifier.clear()
    verifier = null
  }
  return result.user
}

export function getCurrentFirebaseUser() {
  if (!isConfigured || getApps().length === 0) return null
  return getAuth(getApp()).currentUser
}

export async function updateCurrentFirebaseUserPhoto(photoURL: string) {\n  const user = getCurrentFirebaseUser()\n  if (!user) throw new Error('Please sign in again before updating your profile photo.')\n  await updateProfile(user, { photoURL })\n  await user.reload()\n}\n\nexport async function signOutCurrentUser() {
  if (!isConfigured || getApps().length === 0) return
  await signOut(getAuth(getApp()))
}
