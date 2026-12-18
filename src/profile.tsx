import { BookOpen, Gamepad2, ImagePlus, Leaf, Orbit, Rocket, Sparkles, UserRound, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import type { Account } from './auth';
import { api } from './state';
import './profile.css';

const icons = [
  {id:'sparkles',label:'Estrelas',icon:Sparkles}, {id:'book',label:'Livro',icon:BookOpen},
  {id:'rocket',label:'Foguete',icon:Rocket}, {id:'planet',label:'Planeta',icon:Orbit},
  {id:'leaf',label:'Folha',icon:Leaf}, {id:'gamepad',label:'Controle',icon:Gamepad2}
];

export function AccountAvatar({avatar,icon}: {avatar?:string|null;icon?:string|null}) {
  const Icon=icons.find(item=>item.id===icon)?.icon??UserRound;
  return <span className="account-avatar" aria-hidden="true">{avatar
    ? <img src={avatar} alt="" width={64} height={64}/>
    : <Icon size={18}/>}</span>;
}

async function resizeAvatar(file:File) {
  if (!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>5*1024*1024)
    throw new Error('Escolha uma imagem JPG, PNG ou WebP de até 5 MB.');
  const source=await createImageBitmap(file);
  try {
    const side=Math.min(source.width,source.height);
    const canvas=document.createElement('canvas');
    canvas.width=canvas.height=160;
    const context=canvas.getContext('2d');
    if (!context||!side) throw new Error('Não foi possível abrir a imagem.');
    context.fillStyle='#253828';
    context.fillRect(0,0,160,160);
    context.drawImage(source,(source.width-side)/2,(source.height-side)/2,side,side,0,0,160,160);
    return canvas.toDataURL('image/jpeg',.84);
  } finally { source.close(); }
}

export function ProfileDialog({account,close,onSave}: {account:Account;close:()=>void;onSave:(user:Account)=>void}) {
  const dialog=useRef<HTMLDialogElement>(null);
  const [name,setName]=useState(account.name);
  const [avatar,setAvatar]=useState<string|null>(account.avatar??null);
  const [icon,setIcon]=useState<string|null>(account.avatarIcon??null);
  const [reading,setReading]=useState(false);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState('');
  const [notice,setNotice]=useState('');

  useEffect(()=>{if (dialog.current&&!dialog.current.open) dialog.current.showModal();},[]);

  function dismiss() { if (!busy) { dialog.current?.close();close(); } }

  async function read(file:File) {
    setReading(true);setError('');setNotice('');
    try { setAvatar(await resizeAvatar(file)); }
    catch (reason) { setError(reason instanceof Error ? reason.message : 'Não foi possível abrir a imagem.'); }
    finally { setReading(false); }
  }

  async function save(event:FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy||reading) return;
    setBusy(true);setError('');setNotice('');
    try {
      const updated=await api<{user:Account}>('auth/profile',{name,avatar,avatarIcon:icon});
      onSave(updated.user);setName(updated.user.name);setNotice('Perfil atualizado.');
    } catch (reason) { setError(reason instanceof Error?reason.message:'Não foi possível salvar o perfil.'); }
    finally { setBusy(false); }
  }

  return <dialog className="profile-dialog" ref={dialog} aria-labelledby="profile-title" onCancel={event=>{
    event.preventDefault();dismiss();
  }}>
    <header><h2 id="profile-title">Editar perfil</h2><button className="profile-close" type="button" aria-label="Fechar perfil" disabled={busy} onClick={dismiss}><X size={21}/></button></header>
    <form onSubmit={save} aria-busy={busy||reading}>
      <fieldset disabled={busy||reading}>
        <div className="profile-picture">
          <AccountAvatar avatar={avatar} icon={icon}/>
          <div className="profile-photo-actions">
            <label className="profile-upload"><ImagePlus size={17}/> Escolher foto<input type="file" accept="image/png,image/jpeg,image/webp" aria-label="Escolher foto" onChange={event=>{
              const file=event.currentTarget.files?.[0];event.currentTarget.value='';if (file) void read(file);
            }}/></label>
            {avatar&&<button className="btn tiny" type="button" onClick={()=>{setAvatar(null);setNotice('');}}>Remover foto</button>}
          </div>
        </div>
        <div className="profile-icons" role="group" aria-label="Ícone de perfil">
          {icons.map(choice=><button key={choice.id} type="button" aria-label={choice.label} title={choice.label}
            aria-pressed={!avatar&&icon===choice.id} onClick={()=>{setIcon(choice.id);setAvatar(null);setNotice('');}}><choice.icon size={19}/></button>)}
        </div>
        <label className="auth-field">Nome de exibição<input name="name" value={name} onChange={event=>{setName(event.target.value);setNotice('');}} minLength={2} maxLength={80} autoComplete="name" required/></label>
        <label className="auth-field">E-mail da conta<input value={account.email} readOnly/></label>
        {error&&<p className="error-text" role="alert">{error}</p>}
        <p className="profile-message" role="status">{reading?'Processando foto…':notice}</p>
        <button className="auth-submit" type="submit">{busy?'Salvando…':'Salvar perfil'}</button>
      </fieldset>
    </form>
  </dialog>;
}
