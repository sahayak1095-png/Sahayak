import { useEffect, useState } from 'react'
import { LanguageProvider } from './contexts/LanguageContext'
import Navigation from './components/Navigation'
import HomePage from './pages/HomePage'
import ServicesPage from './pages/ServicesPage'
import PropertyPage from './pages/PropertyPage'
import ServiceRequestPage from './pages/ServiceRequestPage'
import NewAccountPage from './pages/NewAccountPage'
import DashboardPage from './pages/DashboardPage'
import Footer from './components/Footer'
import { getCurrentFirebaseUser, signOutFirebaseUser, subscribeToAuthState } from './services/firebaseAuth'
import './new-experience.css'

function App() {
  const [currentPage, setCurrentPage] = useState('onboarding')
  const [authReady, setAuthReady] = useState(false)
  const [isAuthenticated, setIsAuthenticated] = useState(false)
  const [selectedLocation, setSelectedLocation] = useState(() => localStorage.getItem('sahayak-location') || 'Bengaluru')

  useEffect(() => {
    const unsubscribe = subscribeToAuthState(user => {
      if (user && sessionStorage.getItem('sahayak-auth-session') === 'verified') {
        setIsAuthenticated(true)
        setAuthReady(true)
        return
      }
      if (user) {
        void signOutFirebaseUser().finally(() => {
          sessionStorage.removeItem('sahayak-auth-session')
          setIsAuthenticated(false)
          setAuthReady(true)
        })
        return
      }
      sessionStorage.removeItem('sahayak-auth-session')
      setIsAuthenticated(false)
      setAuthReady(true)
    })
    return unsubscribe
  }, [])

  useEffect(() => {
    localStorage.setItem('sahayak-location', selectedLocation)
  }, [selectedLocation])

  const navigate = (page: string) => {
    if (page !== 'onboarding' && (!isAuthenticated || !getCurrentFirebaseUser())) {
      localStorage.setItem('sahayak-intended-page', page)
      setCurrentPage('onboarding')
      return
    }
    setCurrentPage(page)
  }

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'auto' })
  }, [currentPage])

  return (
    <LanguageProvider>
      {!authReady ? <div className="auth-gate-loading" role="status">Preparing secure sign-in…</div> : !isAuthenticated ? <NewAccountPage onNavigate={navigate} /> : <div className="app">
        <Navigation currentPage={currentPage} onPageChange={navigate} selectedLocation={selectedLocation} onLocationChange={setSelectedLocation} />
        <main>
          {currentPage === 'home' && <HomePage onNavigate={navigate} />}
          {currentPage === 'services' && <ServicesPage onNavigate={navigate} />}
          {currentPage === 'request' && <ServiceRequestPage onNavigate={navigate} selectedLocation={selectedLocation} />}
          {currentPage === 'property' && <PropertyPage onNavigate={navigate} selectedLocation={selectedLocation} />}
          {currentPage === 'onboarding' && <NewAccountPage onNavigate={navigate} />}
          {currentPage === 'dashboard' && <DashboardPage onNavigate={navigate} selectedLocation={selectedLocation} />}
        </main>
        <Footer />
      </div>}
    </LanguageProvider>
  )
}

export default App
