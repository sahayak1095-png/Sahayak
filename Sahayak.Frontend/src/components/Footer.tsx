import { useLanguage } from '../contexts/LanguageContext'

export default function Footer() {
  const { t } = useLanguage()

  return (
    <footer className="sahayak-footer">
      <div className="sahayak-footer-brand">
        <strong>Saha-yak</strong>
        <span>{t('footer.text')}</span>
      </div>
      <div className="sahayak-footer-highlights" aria-label="About Saha-yak">
        <span>✦ Local services</span>
        <span>⌂ Properties &amp; investments</span>
        <span>↗ Local professionals &amp; communities</span>
      </div>
      <small className="sahayak-copyright">© 2026 Saha-yak. All rights reserved.</small>
    </footer>
  )
}
