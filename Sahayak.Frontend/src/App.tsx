import { useEffect, useState } from 'react'
import { LanguageProvider } from './contexts/LanguageContext'
import Navigation from './components/Navigation'
import HomePage from './pages/HomePage'
import ServicesPage from './pages/ServicesPage'
import PropertyPage from './pages/PropertyPage'
import ServiceRequestPage from './pages/ServiceRequestPage'
import NewAccountPage from './pages/NewAccountPage'
import DashboardPage from './pages/DashboardPage'
import ProfilePage from './pages/ProfilePage'
import Footer from './components/Footer'
import NotificationCenter from './components/NotificationCenter'
import ToastHost from './components/ToastHost'
import QuickActionBar from './components/QuickActionBar'
import InstallPrompt from './components/InstallPrompt'
import { subscribeToAuthState } from './services/firebaseAuth'
import type { User } from 'firebase/auth'

function App() {
  const [currentPage, setCurrentPage] = useState('home')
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
    if (!authReady) return
    const intendedPage = localStorage.getItem('sahayak-intended-page')
    if (!intendedPage) return
    localStorage.removeItem('sahayak-intended-page')
    setCurrentPage(firebaseUser ? intendedPage : 'onboarding')
  }, [authReady, firebaseUser])

  const navigate = (page: string) => {
    if (['request', 'dashboard'].includes(page)) {
      if (!authReady) {
        localStorage.setItem('sahayak-intended-page', page)
        return
      }
      if (!firebaseUser) {
        localStorage.setItem('sahayak-intended-page', page)
        setCurrentPage('onboarding')
        return
      }
    }
    setCurrentPage(page)
  }

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'auto' })
  }, [currentPage])

  return (
    <LanguageProvider>
      <div className="app page-transition">
        <NotificationCenter onNavigate={navigate} />
        <ToastHost />
        <InstallPrompt />
        <Navigation currentPage={currentPage} onPageChange={navigate} selectedLocation={selectedLocation} onLocationChange={setSelectedLocation} />
        <div className="development-status" role="status" aria-label="Application development is in progress">
          <div className="development-status-track">
            <span className="development-status-message"><span className="development-status-dot" aria-hidden="true" /> Saha-yak application development is in progress — We are continuously improving your experience.</span>
            <span className="development-status-message" aria-hidden="true"><span className="development-status-dot" /> Saha-yak application development is in progress — We are continuously improving your experience.</span>
          </div>
        </div>
        <main key={currentPage} className="app-page-transition">
          {currentPage === 'home' && <HomePage onNavigate={navigate} selectedLocation={selectedLocation} />}
          {currentPage === 'services' && <ServicesPage onNavigate={navigate} selectedLocation={selectedLocation} />}
          {currentPage === 'request' && <ServiceRequestPage onNavigate={navigate} selectedLocation={selectedLocation} />}
          {currentPage === 'property' && <PropertyPage onNavigate={navigate} selectedLocation={selectedLocation} />}
          {currentPage === 'onboarding' && <NewAccountPage onNavigate={navigate} />}
          {currentPage === 'dashboard' && <DashboardPage onNavigate={navigate} selectedLocation={selectedLocation} />}
          {currentPage === 'profile' && <ProfilePage onNavigate={navigate} />}
        </main>
        <QuickActionBar onNavigate={navigate} page={currentPage} />
        <Footer />
      </div>
    </LanguageProvider>
  )
}

export default App
