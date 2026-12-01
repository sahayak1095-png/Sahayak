import { useEffect, useState } from 'react'
import { LanguageProvider } from './contexts/LanguageContext'
import Navigation from './components/Navigation'
import HomePage from './pages/HomePage'
import ServicesPage from './pages/ServicesPage'
import PropertyPage from './pages/PropertyPage'
import ServiceRequestPage from './pages/ServiceRequestPage'
import NewAccountPage from './pages/NewAccountPage'
import Footer from './components/Footer'
import './new-experience.css'

function App() {
  const [currentPage, setCurrentPage] = useState('home')

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'auto' })
  }, [currentPage])

  return (
    <LanguageProvider>
      <div className="app">
        <Navigation currentPage={currentPage} onPageChange={setCurrentPage} />
        <main>
          {currentPage === 'home' && <HomePage onNavigate={setCurrentPage} />}
          {currentPage === 'services' && <ServicesPage onNavigate={setCurrentPage} />}
          {currentPage === 'request' && <ServiceRequestPage onNavigate={setCurrentPage} />}
          {currentPage === 'property' && <PropertyPage onNavigate={setCurrentPage} />}
          {currentPage === 'onboarding' && <NewAccountPage onNavigate={setCurrentPage} />}
        </main>
        <Footer />
      </div>
    </LanguageProvider>
  )
}

export default App
