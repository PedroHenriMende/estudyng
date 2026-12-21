import { createContext, useContext, useEffect, useId, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { ChevronDown, Moon, Palette as PaletteIcon, Sun } from 'lucide-react';
import { useStored } from './state';
import './design/appearance.css';

const legacyColors={forest:'#d9fa76',sage:'#76b9ab',ruby:'#e24c58',ocean:'#55a3ec',iris:'#ae78eb',amber:'#dfa356',
  teal:'#31bdbb',rose:'#dc69bd',slate:'#8194ad',coral:'#eb8066'} as const;
type Palette=keyof typeof legacyColors;
type Preferences={language:'pt'|'en';palette:Palette; color?:string;still:boolean};
const defaults:Preferences={language:'pt',palette:'forest',still:false};
const storage='estudyng.appearance.v1';
function load():Preferences {
  try {
    const saved=JSON.parse(localStorage.getItem(storage)??'null');
    const palette=Object.hasOwn(legacyColors,saved?.palette)?saved.palette as Palette:defaults.palette;
    const color=typeof saved?.color==='string'&&/^#[a-f\d]{6}$/i.test(saved.color)?saved.color:undefined;
    return {language:saved?.language==='en'?'en':'pt',palette,color,still:saved?.still===true};
  } catch {return defaults;}
}

type Theme='light'|'dark';
const Appearance=createContext({preferences:defaults,reduced:false,theme:'light' as Theme,setTheme:(_theme:Theme)=>{},
  t:(pt:string,_en:string)=>pt,update:(_change:Partial<Preferences>)=>{}});
export const useAppearance=()=>useContext(Appearance);

export function AppearanceProvider({children}:{children:ReactNode}) {
  const [preferences,setPreferences]=useState(load);
  const [savedTheme,setTheme]=useStored<Theme>('theme','light');
  const theme=savedTheme==='dark'?'dark':'light';
  const [systemReduced,setSystemReduced]=useState(()=>matchMedia('(prefers-reduced-motion: reduce)').matches);
  const reduced=systemReduced||preferences.still;
  useEffect(()=>{
    const media=matchMedia('(prefers-reduced-motion: reduce)');
    const update=()=>setSystemReduced(media.matches);
    media.addEventListener('change',update);
    return()=>media.removeEventListener('change',update);
  },[]);
  useEffect(()=>{
    const root=document.documentElement;
    root.dataset.palette=preferences.color?'custom':preferences.palette;
    if(preferences.color)root.style.setProperty('--identity-choice',preferences.color);
    else root.style.removeProperty('--identity-choice');
    document.documentElement.dataset.theme=theme;
    document.documentElement.dataset.motion=reduced?'off':'on';
    document.documentElement.lang=preferences.language==='en'?'en':'pt-BR';
    try {localStorage.setItem(storage,JSON.stringify(preferences));} catch {}
  },[preferences,reduced,theme]);
  return <Appearance.Provider value={{preferences,reduced,theme,setTheme,t:(pt,en)=>preferences.language==='en'?en:pt,
    update:change=>setPreferences(old=>({...old,...change}))}}>{children}</Appearance.Provider>;
}

export function ThemeToggle() {
  const {theme,setTheme,t}=useAppearance();
  const dark=theme==='dark';
  const label=dark?t('Ativar tema claro','Use light theme'):t('Ativar tema escuro','Use dark theme');
  return <button type="button" className="icon-btn theme-toggle" aria-label={label} title={label} onClick={()=>setTheme(dark?'light':'dark')}>
    {dark?<Sun size={18}/>:<Moon size={18}/>}
  </button>;
}

export function AppearanceMenu() {
  const {preferences,reduced,update,t}=useAppearance();
  const menu=useRef<HTMLDetailsElement>(null);
  const pickerId=useId();
  useEffect(()=>{
    function close(event:PointerEvent) {
      if(menu.current?.open&&!menu.current.contains(event.target as Node))menu.current.open=false;
    }
    document.addEventListener('pointerdown',close);
    return()=>document.removeEventListener('pointerdown',close);
  },[]);
  return <details className="appearance-menu" ref={menu} onKeyDown={event=>{
    if(event.key!=='Escape'||!event.currentTarget.open)return;
    event.stopPropagation();
    event.currentTarget.open=false;
    event.currentTarget.querySelector('summary')?.focus();
  }}>
    <summary aria-label={t('Aparência e idioma','Appearance and language')}>
      <i className="appearance-trigger-icon"><PaletteIcon size={17}/></i><span>{t('Preferências','Settings')}</span><ChevronDown size={14} className="appearance-chevron"/>
    </summary>
    <div className="appearance-options">
      <div className="appearance-color">
        <label htmlFor={pickerId}>{t('Cor do site','Site color')}</label>
        <input id={pickerId} type="color" value={preferences.color??legacyColors[preferences.palette]}
          onInput={event=>update({color:event.currentTarget.value})}/>
        <button className="btn tiny" type="button" onClick={()=>update({palette:'forest',color:undefined})}>{t('Restaurar cor original','Reset to original color')}</button>
      </div>
      <label className="appearance-motion"><input type="checkbox" checked={preferences.still} onChange={event=>update({still:event.target.checked})}/>{t('Desligar animações','Turn off animations')}</label>
      {reduced&&!preferences.still&&<small>{t('Movimento reduzido pelo sistema.','Reduced motion from your system.')}</small>}
      <label className="appearance-language">{t('Idioma','Language')}<select value={preferences.language} onChange={event=>update({language:event.target.value as Preferences['language']})}>
        <option value="pt">Português (Brasil)</option><option value="en">English</option>
      </select></label>
    </div>
  </details>;
}
