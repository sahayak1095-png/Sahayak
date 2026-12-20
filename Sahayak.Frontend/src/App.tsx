import { useEffect, useState } from 'react'
import { LanguageProvider } from './contexts/LanguageContext'
import Navigation from './components/Navigation'
import HomePage from './pages/HomePage'
import ServicesPage from './pages/ServicesPage'
import PropertyPage from './pages/PropertyPage'
import ResortPage from './pages/ResortPage'
import ActivitiesPage from './pages/ActivitiesPage'
import EventsPage from './pages/EventsPage'
import ServiceRequestPage from './pages/ServiceRequestPage'
import NewAccountPage from './pages/NewAccountPage'
import DashboardPage from './pages/DashboardPage'
import ProfilePage from './pages/ProfilePage'
import Footer from './components/Footer'
import ToastHost from './components/ToastHost'
import GlobalFormValidation from './components/GlobalFormValidation'
import InstallPrompt from './components/InstallPrompt'
import WelcomeSetup from './components/WelcomeSetup'
import SahayakLoading from './components/SahayakLoading'
import { subscribeToAuthState } from './services/firebaseAuth'
import type { User } from 'firebase/auth'
import './welcome-onboarding.css'

function App() {
  const [currentPage, setCurrentPage] = useState('home')
  const [, setPageHistory] = useState<string[]>([])
  const [selectedLocation, setSelectedLocation] = useState(() => localStorage.getItem('sahayak-location') || 'Bengaluru')
  const [authReady, setAuthReady] = useState(false)
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null)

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

  const navigate = (page: string) => {
    if (page === currentPage) return
    if (['request', 'dashboard'].includes(page)) {
      if (!authReady) {
        localStorage.setItem('sahayak-intended-page', page)
        return
      }
      if (!firebaseUser) {
        localStorage.setItem('sahayak-intended-page', page)
        setPageHistory(history => [...history, currentPage])
        setCurrentPage('onboarding')
        return
      }
    }
    setPageHistory(history => [...history, currentPage])
    setCurrentPage(page)
  }

  const goHome = () => {
    setPageHistory([])
    setCurrentPage('home')
  }

  const goBack = () => {
    setPageHistory(history => {
      const previousPage = history[history.length - 1] || 'home'
      setCurrentPage(previousPage)
      return history.slice(0, -1)
    })
  }

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'auto' })
  }, [currentPage])

  return (
    <LanguageProvider>
      <div className="app page-transition">
        <ToastHost />
        <GlobalFormValidation />
        <InstallPrompt />
        <WelcomeSetup selectedLocation={selectedLocation} onLocationChange={setSelectedLocation} />
        <Navigation currentPage={currentPage} onPageChange={navigate} selectedLocation={selectedLocation} onLocationChange={setSelectedLocation} />
        <div className="development-status" role="region" aria-label="Saha-yak platform highlights">
          <div className="development-status-track">
            <div className="development-status-group">
              <span className="development-status-message"><span className="development-status-tag">SAHA-YAK</span><span className="development-status-spark" aria-hidden="true">✦</span> Discover useful local services around you.</span>
              <span className="development-status-message"><span className="development-status-spark" aria-hidden="true">⌂</span> Explore properties and investment opportunities.</span>
              <span className="development-status-message"><span className="development-status-spark" aria-hidden="true">↗</span> Connect with professionals and local communities.</span>
            </div>
            <div className="development-status-group" aria-hidden="true">
              <span className="development-status-message"><span className="development-status-tag">SAHA-YAK</span><span className="development-status-spark">✦</span> Discover useful local services around you.</span>
              <span className="development-status-message"><span className="development-status-spark">⌂</span> Explore properties and investment opportunities.</span>
              <span className="development-status-message"><span className="development-status-spark">↗</span> Connect with professionals and local communities.</span>
            </div>
          </div>
        </div>
        <main key={currentPage} className="app-page-transition">
          {currentPage !== 'home' && <div className="page-back-row"><button type="button" className="page-back-button" onClick={goBack} aria-label="Go back to previous page"><span aria-hidden="true">←</span><span>Back</span></button><button type="button" className="page-home-button" onClick={goHome} aria-label="Go directly to home page"><span aria-hidden="true">⌂</span><span>Home</span></button></div>}
          {currentPage === 'home' && <HomePage onNavigate={navigate} selectedLocation={selectedLocation} />}
          {currentPage === 'services' && <ServicesPage onNavigate={navigate} selectedLocation={selectedLocation} />}
          {currentPage === 'request' && <ServiceRequestPage onNavigate={navigate} selectedLocation={selectedLocation} />}
          {currentPage === 'property' && <PropertyPage onNavigate={navigate} selectedLocation={selectedLocation} />}
          {currentPage === 'resorts' && <ResortPage selectedLocation={selectedLocation} />}
          {currentPage === 'activities' && <ActivitiesPage onNavigate={navigate} />}
          {currentPage === 'events' && <EventsPage selectedLocation={selectedLocation} />}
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
