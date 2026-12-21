import { useLanguage } from '../contexts/LanguageContext'

export default function Footer() {
  const { t } = useLanguage()

  return (
    <footer className="sahayak-compact-footer">
      <div className="sahayak-footer-tagline">{t('footer.text')}</div>
      <small className="sahayak-copyright">
        © 2026 Saha-yak. All rights reserved.
      </small>
    </footer>
  )
}
