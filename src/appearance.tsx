import { createContext, useContext, useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import { Settings2 } from 'lucide-react';
import './design/appearance.css';

type Preferences={language:'pt'|'en';palette:'forest'|'sage'|'ruby';still:boolean};
const defaults:Preferences={language:'pt',palette:'forest',still:false};
const storage='estudyng.appearance.v1';
function load():Preferences {
  try {
    const saved=JSON.parse(localStorage.getItem(storage)??'null');
    return {language:saved?.language==='en'?'en':'pt',palette:saved?.palette==='ruby'||saved?.palette==='sage'?saved.palette:'forest',still:saved?.still===true};
  } catch {return defaults;}
}

const Appearance=createContext({preferences:defaults,reduced:false,t:(pt:string,_en:string)=>pt,update:(_change:Partial<Preferences>)=>{}});
export const useAppearance=()=>useContext(Appearance);

export function AppearanceProvider({children}:{children:ReactNode}) {
  const [preferences,setPreferences]=useState(load);
  const [systemReduced,setSystemReduced]=useState(()=>matchMedia('(prefers-reduced-motion: reduce)').matches);
  const reduced=systemReduced||preferences.still;
  useEffect(()=>{
    const media=matchMedia('(prefers-reduced-motion: reduce)');
    const update=()=>setSystemReduced(media.matches);
    media.addEventListener('change',update);
    return()=>media.removeEventListener('change',update);
  },[]);
  useEffect(()=>{
    document.documentElement.dataset.palette=preferences.palette;
    document.documentElement.dataset.motion=reduced?'off':'on';
    document.documentElement.lang=preferences.language==='en'?'en':'pt-BR';
    try {localStorage.setItem(storage,JSON.stringify(preferences));} catch {}
  },[preferences,reduced]);
  return <Appearance.Provider value={{preferences,reduced,t:(pt,en)=>preferences.language==='en'?en:pt,
    update:change=>setPreferences(old=>({...old,...change}))}}>{children}</Appearance.Provider>;
}

export function AppearanceMenu() {
  const {preferences,reduced,update,t}=useAppearance();
  return <details className="appearance-menu">
    <summary aria-label={t('Aparência e idioma','Appearance and language')}><Settings2 size={18}/><span>{t('Preferências','Settings')}</span></summary>
    <div className="appearance-options">
      <label><input type="checkbox" checked={preferences.still} onChange={event=>update({still:event.target.checked})}/>{t('Desligar animações','Turn off animations')}</label>
      {reduced&&!preferences.still&&<small>{t('Movimento reduzido pelo sistema.','Reduced motion from your system.')}</small>}
      <label>{t('Cor','Color')}<select value={preferences.palette} onChange={event=>update({palette:event.target.value as Preferences['palette']})}>
        <option value="forest">{t('Verde floresta','Forest green')}</option><option value="sage">{t('Verde sálvia','Sage green')}</option><option value="ruby">{t('Vermelho rubi','Ruby red')}</option>
      </select></label>
      <label>{t('Idioma','Language')}<select value={preferences.language} onChange={event=>update({language:event.target.value as Preferences['language']})}>
        <option value="pt">Português (Brasil)</option><option value="en">English</option>
      </select></label>
    </div>
  </details>;
}
