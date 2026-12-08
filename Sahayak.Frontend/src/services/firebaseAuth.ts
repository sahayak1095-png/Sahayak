import { getApp, getApps, initializeApp } from 'firebase/app'
import {
  getAuth,
  RecaptchaVerifier,
  signInWithPhoneNumber,
  onAuthStateChanged,
  signOut,
  type User,
  type ConfirmationResult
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

function getFirebaseAuth() {
  if (!isConfigured) {
    throw new Error('Phone verification is not configured yet. Add the Firebase VITE_FIREBASE_* settings to the frontend environment and redeploy.')
  }

  const app = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig)
  return getAuth(app)
}

export async function sendPhoneVerification(phone: string) {
  const auth = getFirebaseAuth()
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
  if (!confirmation) {
    throw new Error('Please request a new verification code first.')
  }

  const result = await confirmation.confirm(code)
  // Mark this browser tab as verified before Firebase publishes the auth-state change.
  sessionStorage.setItem('sahayak-auth-session', 'verified')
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


export function subscribeToAuthState(callback: (user: User | null) => void) {
  return onAuthStateChanged(getFirebaseAuth(), callback)
}

export async function signOutFirebaseUser() {
  await signOut(getFirebaseAuth())
}
