import { getApp, getApps, initializeApp } from 'firebase/app'
import {
  getAuth,
  RecaptchaVerifier,
  signInWithPhoneNumber,
  type ConfirmationResult
} from 'firebase/auth'
import { getStorage, ref, uploadBytesResumable, getDownloadURL } from 'firebase/storage'

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET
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


/** Upload one listing photo to the signed-in user's private upload path. */
export async function uploadPropertyImage(file: File, onProgress?: (percent: number) => void): Promise<string> {
  const user = getCurrentFirebaseUser()
  if (!user) throw new Error('Please verify your mobile number and sign in before uploading photos.')
  const bucket = firebaseConfig.storageBucket
  if (typeof bucket !== 'string' || !bucket.trim()) {
    throw new Error('Property photo storage is not configured. Set VITE_FIREBASE_STORAGE_BUCKET in the frontend environment.')
  }
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
    throw new Error('Use JPG, PNG or WebP photos.')
  }
  if (file.size > 8 * 1024 * 1024) throw new Error('Each photo must be 8 MB or smaller.')
  const extension = file.type === 'image/png' ? 'png' : file.type === 'image/webp' ? 'webp' : 'jpg'
  const storage = getStorage(getApps().length > 0 ? getApp() : initializeApp(firebaseConfig), `gs://${bucket}`)
  const fileRef = ref(storage, `property-listings/${user.uid}/${crypto.randomUUID()}.${extension}`)
  const task = uploadBytesResumable(fileRef, file, { contentType: file.type })
  await new Promise<void>((resolve, reject) => {
    task.on('state_changed',
      snapshot => onProgress?.(Math.round(snapshot.bytesTransferred / snapshot.totalBytes * 100)),
      reject,
      () => resolve()
    )
  })
  return getDownloadURL(task.snapshot.ref)
}
