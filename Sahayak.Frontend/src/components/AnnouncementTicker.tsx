import { useLanguage } from '../contexts/LanguageContext'
import './AnnouncementTicker.css'

const messages: Record<string, { en: string; kn: string }> = {
  home: { en: 'Discover local services, property, stays, activities and experiences — all in one place.', kn: 'ಸ್ಥಳೀಯ ಸೇವೆಗಳು, ಆಸ್ತಿ, ವಾಸ್ತವ್ಯ ಮತ್ತು ಚಟುವಟಿಕೆಗಳನ್ನು ಒಂದೇ ಸ್ಥಳದಲ್ಲಿ ಅನ್ವೇಷಿಸಿ.' },
  services: { en: 'Find local professionals for repairs, cleaning, maintenance and everyday help.', kn: 'ರಿಪೇರಿ, ಸ್ವಚ್ಛತೆ, ನಿರ್ವಹಣೆ ಮತ್ತು ದೈನಂದಿನ ಸಹಾಯಕ್ಕಾಗಿ ಸ್ಥಳೀಯ ಸೇವಾ ವೃತ್ತಿಪರರನ್ನು ಹುಡುಕಿ.' },
  property: { en: 'Explore land, homes and investment opportunities. Verify details before making a decision.', kn: 'ಜಮೀನು, ಮನೆ ಮತ್ತು ಹೂಡಿಕೆ ಅವಕಾಶಗಳನ್ನು ಅನ್ವೇಷಿಸಿ. ನಿರ್ಧಾರಕ್ಕೂ ಮುನ್ನ ವಿವರಗಳನ್ನು ಪರಿಶೀಲಿಸಿ.' },
  resorts: { en: 'Compare resort stays and available experiences. Confirm inclusions and timings before booking.', kn: 'ರೆಸಾರ್ಟ್ ವಾಸ್ತವ್ಯ ಮತ್ತು ಅನುಭವಗಳನ್ನು ಹೋಲಿಸಿ. ಬುಕ್ಕಿಂಗ್ ಮೊದಲು ಸೌಲಭ್ಯ ಮತ್ತು ಸಮಯ ಪರಿಶೀಲಿಸಿ.' },
  activities: { en: 'Check activity details, available slots and safety instructions before confirming.', kn: 'ಚಟುವಟಿಕೆ ವಿವರಗಳು, ಲಭ್ಯ ಸ್ಲಾಟ್‌ಗಳು ಮತ್ತು ಸುರಕ್ಷತಾ ಸೂಚನೆಗಳನ್ನು ಪರಿಶೀಲಿಸಿ.' },
  events: { en: 'Discover venues and event experiences for your next celebration.', kn: 'ನಿಮ್ಮ ಮುಂದಿನ ಸಂಭ್ರಮಕ್ಕಾಗಿ ಸ್ಥಳಗಳು ಮತ್ತು ಕಾರ್ಯಕ್ರಮದ ಅನುಭವಗಳನ್ನು ಅನ್ವೇಷಿಸಿ.' },
  places: { en: 'Explore destinations across Uttara Kannada and plan your next visit.', kn: 'ಉತ್ತರ ಕನ್ನಡದ ಪ್ರವಾಸಿ ತಾಣಗಳನ್ನು ಅನ್ವೇಷಿಸಿ ಮತ್ತು ನಿಮ್ಮ ಮುಂದಿನ ಭೇಟಿಯನ್ನು ಯೋಜಿಸಿ.' },
  request: { en: 'Review your request details carefully before submitting.', kn: 'ಸಲ್ಲಿಸುವ ಮೊದಲು ನಿಮ್ಮ ವಿನಂತಿಯ ವಿವರಗಳನ್ನು ಪರಿಶೀಲಿಸಿ.' },
  dashboard: { en: 'Track your requests, bookings and updates from your dashboard.', kn: 'ನಿಮ್ಮ ಡ್ಯಾಶ್‌ಬೋರ್ಡ್‌ನಲ್ಲಿ ವಿನಂತಿಗಳು, ಬುಕ್ಕಿಂಗ್‌ಗಳು ಮತ್ತು ನವೀಕರಣಗಳನ್ನು ಗಮನಿಸಿ.' },
  profile: { en: 'Keep your contact details up to date so providers can reach you.', kn: 'ಸೇವಾ ಪೂರೈಕೆದಾರರು ಸಂಪರ್ಕಿಸಲು ನಿಮ್ಮ ಸಂಪರ್ಕ ವಿವರಗಳನ್ನು ನವೀಕರಿಸಿ.' },
  onboarding: { en: 'Create your account to manage bookings and requests in one place.', kn: 'ಬುಕ್ಕಿಂಗ್ ಮತ್ತು ವಿನಂತಿಗಳನ್ನು ಒಂದೇ ಸ್ಥಳದಲ್ಲಿ ನಿರ್ವಹಿಸಲು ಖಾತೆ ರಚಿಸಿ.' }
}

export default function AnnouncementTicker({ page }: { page: string }) {
  const { lang } = useLanguage()
  const message = messages[page] || messages.home
  const text = lang === 'kn' ? message.kn : message.en

  return (
    <div className="announcement-ticker" role="status" aria-label={lang === 'kn' ? 'ಪ್ರಮುಖ ಮಾಹಿತಿ' : 'Helpful information'}>
      <span className="announcement-ticker-label">{lang === 'kn' ? 'ಸಹಾಯಕ ಮಾಹಿತಿ' : 'SAHA-YAK INFO'}</span>
      <div className="announcement-ticker-window">
        <span className="announcement-ticker-track">{text}<span aria-hidden="true">　•　{text}</span></span>
      </div>
    </div>
  )
}
