import { useEffect, useState } from 'react'
import { LanguageProvider } from './contexts/LanguageContext'
import Navigation from './components/Navigation'
import AnnouncementTicker from './components/AnnouncementTicker'
import HomePage from './pages/HomePage'
import ServicesPage from './pages/ServicesPage'
import PropertyPage from './pages/PropertyPage'
import ResortPage from './pages/ResortPage'
import ActivitiesPage from './pages/ActivitiesPage'
import EventsPage from './pages/EventsPage'
import PlacesPage from './pages/PlacesPage'
import ServiceRequestPage from './pages/ServiceRequestPage'
import NewAccountPage from './pages/NewAccountPage'
import DashboardPage from './pages/DashboardPage'
import ProfilePage from './pages/ProfilePage'
import Footer from './components/Footer'
import ToastHost from './components/ToastHost'
import GlobalFormValidation from './components/GlobalFormValidation'
import GlobalKeyboardSupport from './components/GlobalKeyboardSupport'
import InstallPrompt from './components/InstallPrompt'
import WelcomeSetup from './components/WelcomeSetup'
import VisitorCheckInPopup from './components/VisitorCheckInPopup'
import SahayakLoading from './components/SahayakLoading'
import { subscribeToAuthState } from './services/firebaseAuth'
import { adminAPI } from './services/api'
import type { User } from 'firebase/auth'
import './welcome-onboarding.css'

function App() {
  const [currentPage, setCurrentPage] = useState(() => adminAPI.isSignedIn() ? 'dashboard' : 'home')
  const [pageHistory, setPageHistory] = useState<string[]>([])
  const [selectedLocation, setSelectedLocation] = useState(() => localStorage.getItem('sahayak-location') || 'Bengaluru')
  const [authReady, setAuthReady] = useState(false)
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null)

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
    setCurrentPage(firebaseUser ? intendedPage : 'onboarding')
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
      setCurrentPage(typeof page === 'string' ? page : 'home')
      setPageHistory(history => history.slice(0, -1))
    }
    window.addEventListener('popstate', onPopState)
    return () => window.removeEventListener('popstate', onPopState)
  }, [])

  const navigate = (page: string) => {
    if (page === currentPage) return
    if (['request', 'dashboard'].includes(page)) {
      if (!authReady) {
        localStorage.setItem('sahayak-intended-page', page)
        return
      }
      if (!firebaseUser && !(page === 'dashboard' && adminAPI.isSignedIn())) {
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

  useEffect(() => {
    const handleVisitorCheckInComplete = () => {
      setPageHistory(history => [...history, currentPage])
      window.history.pushState({ sahayakPage: 'places' }, '')
      setCurrentPage('places')
    }
    window.addEventListener('sahayak-visitor-checkin-complete', handleVisitorCheckInComplete)
    return () => window.removeEventListener('sahayak-visitor-checkin-complete', handleVisitorCheckInComplete)
  }, [currentPage])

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
        <VisitorCheckInPopup />
        <Navigation currentPage={currentPage} onPageChange={navigate} selectedLocation={selectedLocation} onLocationChange={setSelectedLocation} />
        <AnnouncementTicker page={currentPage} />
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
          {currentPage === 'profile' && <ProfilePage onNavigate={navigate} />}
        </main>
        <Footer />
      </div>
    </LanguageProvider>
  )
}

export default App
