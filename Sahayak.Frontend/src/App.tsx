import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import { LanguageProvider } from './contexts/LanguageContext'
import Navigation from './components/Navigation'
import HomePage from './pages/HomePage'
const ServicesPage = lazy(() => import('./pages/ServicesPage'))
const PropertyPage = lazy(() => import('./pages/PropertyPage'))
const ResortPage = lazy(() => import('./pages/ResortPage'))
const ActivitiesPage = lazy(() => import('./pages/ActivitiesPage'))
const EventsPage = lazy(() => import('./pages/EventsPage'))
const PlacesPage = lazy(() => import('./pages/PlacesPage'))
const ServiceRequestPage = lazy(() => import('./pages/ServiceRequestPage'))
const NewAccountPage = lazy(() => import('./pages/NewAccountPage'))
const DashboardPage = lazy(() => import('./pages/DashboardPage'))
const ProfilePage = lazy(() => import('./pages/ProfilePage'))
import Footer from './components/Footer'
import ToastHost from './components/ToastHost'
import GlobalFormValidation from './components/GlobalFormValidation'
import GlobalKeyboardSupport from './components/GlobalKeyboardSupport'
import InstallPrompt from './components/InstallPrompt'
import WelcomeSetup from './components/WelcomeSetup'
import SahayakLoading from './components/SahayakLoading'
import { getCurrentFirebaseUser, subscribeToAuthState } from './services/firebaseAuth'
import { adminAPI } from './services/api'
import type { User } from 'firebase/auth'
import './welcome-onboarding.css'

function App() {
  const [currentPage, setCurrentPage] = useState(() => adminAPI.isSignedIn() ? 'dashboard' : 'home')
  const currentPageRef = useRef(currentPage)
  currentPageRef.current = currentPage
  const [pageHistory, setPageHistory] = useState<string[]>([])
  const [selectedLocation, setSelectedLocation] = useState(() => localStorage.getItem('sahayak-location') || 'Bengaluru')
  const [authReady, setAuthReady] = useState(false)
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null)
  const [showBrandIntro, setShowBrandIntro] = useState(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return false
    if (sessionStorage.getItem('sahayak-brand-intro-seen')) return false
    return true
  })
  const hadFirebaseSession = useRef(false)

  useEffect(() => {
    if (!showBrandIntro) return
    sessionStorage.setItem('sahayak-brand-intro-seen', '1')
    const timer = window.setTimeout(() => setShowBrandIntro(false), 5000)
    return () => window.clearTimeout(timer)
  }, [showBrandIntro])

  useEffect(() => {
    const handleAdminAuthenticated = () => {
      window.history.pushState({ sahayakPage: 'dashboard' }, '')
      setCurrentPage('dashboard')
    }
    window.addEventListener('sahayak-admin-authenticated', handleAdminAuthenticated)
    return () => window.removeEventListener('sahayak-admin-authenticated', handleAdminAuthenticated)
  }, [])

  useEffect(() => {
    return subscribeToAuthState(user => {
      if (hadFirebaseSession.current && !user) {
        sessionStorage.removeItem('sahayak-welcome-session-complete')
        localStorage.removeItem('sahayak-welcome-complete')
      }
      hadFirebaseSession.current = Boolean(user)
      setFirebaseUser(user)
      setAuthReady(true)
    })
  }, [])

  useEffect(() => {
    localStorage.setItem('sahayak-location', selectedLocation)
  }, [selectedLocation])

  useEffect(() => {
    if (!authReady || currentPage === 'onboarding') return
    const intendedPage = localStorage.getItem('sahayak-intended-page')
    if (!intendedPage) return
    localStorage.removeItem('sahayak-intended-page')
    setCurrentPage(firebaseUser || adminAPI.isSignedIn() ? intendedPage : 'onboarding')
  }, [authReady, firebaseUser, currentPage])

  useEffect(() => {
    if (!window.history.state?.sahayakPage) window.history.replaceState({ sahayakPage: currentPage }, '')
    const onPopState = (event: PopStateEvent) => {
      const page = event.state?.sahayakPage
      // Keep authenticated username/password admins inside the admin workspace.
      // The login/onboarding screen must not reappear when Android/browser Back
      // pops the history entry that existed before successful admin sign-in.
      if (adminAPI.isSignedIn() && page === 'onboarding') {
        window.history.replaceState({ sahayakPage: 'dashboard' }, '')
        setCurrentPage('dashboard')
        return
      }
      // Wizard steps and dialogs are history entries within the same page.
      // Keep the page-level stack intact when Back only closes one of those.
      if (typeof page === 'string' && page === currentPageRef.current) return
      setCurrentPage(typeof page === 'string' ? page : 'home')
      setPageHistory(history => history.slice(0, -1))
    }
    window.addEventListener('popstate', onPopState)
    return () => window.removeEventListener('popstate', onPopState)
  }, [])

  const navigate = (page: string) => {
    if (page === currentPage) return
    if (page === 'request') localStorage.setItem('sahayak-intended-role', 'customer')
    if (['request', 'dashboard'].includes(page)) {
      if (!authReady) {
        localStorage.setItem('sahayak-intended-page', page)
        return
      }
      if (!firebaseUser && !getCurrentFirebaseUser() && !adminAPI.isSignedIn()) {
        localStorage.setItem('sahayak-intended-page', page)
        setPageHistory(history => [...history, currentPage])
        window.history.pushState({ sahayakPage: 'onboarding' }, '')
        setCurrentPage('onboarding')
        return
      }
    }
    setPageHistory(history => [...history, currentPage])
    window.history.pushState({ sahayakPage: page }, '')
    setCurrentPage(page)
  }

  const goHome = () => {
    setPageHistory([])
    window.history.pushState({ sahayakPage: 'home' }, '')
    setCurrentPage('home')
  }

  const goBack = () => {
    if (pageHistory.length > 0) window.history.back()
    else goHome()
  }

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'auto' })
  }, [currentPage])

  return (
    <LanguageProvider>
      <div className="app page-transition">
        <ToastHost />
        <GlobalFormValidation />
        <GlobalKeyboardSupport />
        <InstallPrompt />
        <WelcomeSetup selectedLocation={selectedLocation} onLocationChange={setSelectedLocation} />
        <Navigation currentPage={currentPage} onPageChange={navigate} selectedLocation={selectedLocation} onLocationChange={setSelectedLocation} />
        <Suspense fallback={<SahayakLoading variant="overlay" message="Loading this section…" detail="Preparing your Saha-yak experience" />}>
        <main key={currentPage} className="app-page-transition">
          {currentPage !== 'home' && <div className="page-back-row"><button type="button" className="page-back-button" onClick={goBack} aria-label="Go back to previous page"><span aria-hidden="true">←</span><span>Back</span></button><button type="button" className="page-home-button" onClick={goHome} aria-label="Go directly to home page"><span aria-hidden="true">⌂</span><span>Home</span></button></div>}
          {currentPage === 'home' && <HomePage onNavigate={navigate} selectedLocation={selectedLocation} />}
          {currentPage === 'services' && <ServicesPage onNavigate={navigate} selectedLocation={selectedLocation} />}
          {currentPage === 'request' && <ServiceRequestPage onNavigate={navigate} selectedLocation={selectedLocation} />}
          {currentPage === 'property' && <PropertyPage onNavigate={navigate} selectedLocation={selectedLocation} />}
          {currentPage === 'resorts' && <ResortPage selectedLocation={selectedLocation} onNavigate={navigate} />}
          {currentPage === 'activities' && <ActivitiesPage onNavigate={navigate} />}
          {currentPage === 'events' && <EventsPage selectedLocation={selectedLocation} />}
          {currentPage === 'places' && <PlacesPage selectedLocation={selectedLocation} />}
          {currentPage === 'onboarding' && (authReady ? <NewAccountPage onNavigate={navigate} /> : <SahayakLoading variant="overlay" message="Preparing secure sign-in…" detail="Getting your Saha-yak account ready" />)}
          {currentPage === 'dashboard' && <DashboardPage onNavigate={navigate} selectedLocation={selectedLocation} />}
          {currentPage === 'profile' && <ProfilePage onNavigate={navigate} onLocationChange={setSelectedLocation} />}
        </main>
        </Suspense>
        <Footer />
        {showBrandIntro && (
          <div className="sahayak-brand-intro" role="status" aria-label="Welcome to Saha-yak">
            <div className="sahayak-brand-intro-orbit sahayak-brand-intro-orbit-one" />
            <div className="sahayak-brand-intro-orbit sahayak-brand-intro-orbit-two" />
            <img src="/sahayak-icon.svg" alt="Saha-yak" className="sahayak-brand-intro-logo" />
            <div className="sahayak-brand-intro-name">Saha-yak</div>
            <div className="sahayak-brand-intro-tagline">Your Place. Your People.</div>
          </div>
        )}
      </div>
    </LanguageProvider>
  )
}

export default App
