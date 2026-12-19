import { useLanguage } from '../contexts/LanguageContext'

export default function Footer() {
  const { t } = useLanguage()

  return (
    <footer>
      <div>{t('footer.text')}</div>
      <small className="sahayak-copyright">
        © 2026 Saha-yak. All Rights Reserved. The Saha-yak brand, logo, website design, and original platform content are protected by applicable intellectual property laws. No unauthorised copying, reproduction, modification, or commercial use is permitted without prior written permission. User- and partner-submitted listings and materials remain subject to their respective owners’ rights.
      </small>
    </footer>
  )
}
