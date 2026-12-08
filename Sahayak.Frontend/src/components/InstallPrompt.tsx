import { useEffect, useState } from 'react'
type InstallEvent = Event & { prompt:()=>Promise<void>; userChoice:Promise<{outcome:'accepted'|'dismissed'}> }
export default function InstallPrompt() {
 const [installEvent,setInstallEvent]=useState<InstallEvent|null>(null)
 const [installed,setInstalled]=useState(false)
 useEffect(()=>{const prompt=(event:Event)=>{event.preventDefault();setInstallEvent(event as InstallEvent)};const done=()=>{setInstalled(true);setInstallEvent(null)};window.addEventListener('beforeinstallprompt',prompt);window.addEventListener('appinstalled',done);return()=>{window.removeEventListener('beforeinstallprompt',prompt);window.removeEventListener('appinstalled',done)}},[])
 if(!installEvent||installed)return null
 return <div className="install-prompt"><div><b>Install Saha-yak</b><small>Get quicker access from your home screen.</small></div><button type="button" onClick={async()=>{await installEvent.prompt();const choice=await installEvent.userChoice;if(choice.outcome==='accepted')setInstalled(true);setInstallEvent(null)}}>Install</button><button type="button" aria-label="Dismiss install prompt" onClick={()=>setInstallEvent(null)}>×</button></div>
}
