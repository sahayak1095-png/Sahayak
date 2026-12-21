import { useLanguage } from '../contexts/LanguageContext'

export default function Footer() {
  const { t } = useLanguage()

  return (
    <footer className="sahayak-compact-footer">
      <div className="sahayak-footer-brand">
        <strong>Saha-yak</strong>
        <span>{t('footer.text')}</span>
      </div>
      <div className="sahayak-footer-highlights">Services · Properties · Local professionals</div>
      <small className="sahayak-copyright">© 2026 Saha-yak. All rights reserved.</small>
    </footer>
  )
}
