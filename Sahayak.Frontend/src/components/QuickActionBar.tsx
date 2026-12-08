import { useLanguage } from '../contexts/LanguageContext'
export default function QuickActionBar({ onNavigate, page }: { onNavigate:(page:string)=>void; page:string }) {
 const {lang}=useLanguage(); const kn=lang==='kn'
 if (page==='onboarding' || page==='request' || page==='dashboard') return null
 return <nav className="quick-action-bar" aria-label={kn?'ತ್ವರಿತ ಕ್ರಿಯೆಗಳು':'Quick actions'}><button type="button" onClick={()=>onNavigate('services')}>⌂ <span>{kn?'ಸೇವೆಗಳು':'Services'}</span></button><button type="button" className="quick-action-primary" onClick={()=>onNavigate('request')}>＋ <span>{kn?'ಸೇವೆ ಬುಕ್ ಮಾಡಿ':'Book a service'}</span></button><button type="button" onClick={()=>onNavigate('property')}>▦ <span>{kn?'ಆಸ್ತಿ':'Properties'}</span></button></nav>
}
