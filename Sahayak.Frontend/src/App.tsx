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
import { getCurrentFirebaseUser } from './services/firebaseAuth'
import './new-experience.css'

function App() {
  const [currentPage, setCurrentPage] = useState('home')
  const [selectedLocation, setSelectedLocation] = useState(() => localStorage.getItem('sahayak-location') || 'Bengaluru')

  useEffect(() => {
    localStorage.setItem('sahayak-location', selectedLocation)
  }, [selectedLocation])

  const navigate = (page: string) => {
    if (['request', 'dashboard'].includes(page) && !getCurrentFirebaseUser()) {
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
      <div className="app">
        <NotificationCenter />
        <Navigation currentPage={currentPage} onPageChange={navigate} selectedLocation={selectedLocation} onLocationChange={setSelectedLocation} />
        <main>
          {currentPage === 'home' && <HomePage onNavigate={navigate} />}
          {currentPage === 'services' && <ServicesPage onNavigate={navigate} />}
          {currentPage === 'request' && <ServiceRequestPage onNavigate={navigate} selectedLocation={selectedLocation} />}
          {currentPage === 'property' && <PropertyPage onNavigate={navigate} selectedLocation={selectedLocation} />}
          {currentPage === 'onboarding' && <NewAccountPage onNavigate={navigate} />}
          {currentPage === 'dashboard' && <DashboardPage onNavigate={navigate} selectedLocation={selectedLocation} />}
          {currentPage === 'profile' && <ProfilePage onNavigate={navigate} />}
        </main>
        <Footer />
      </div>
    </LanguageProvider>
  )
}

export default App
