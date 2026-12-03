"use client";
import {useEffect,useState} from 'react';
import type {FormEvent} from 'react';
import Link from 'next/link';
import {ShieldCheck,UserRound,ArrowLeft,Lock,KeyRound,LogOut} from 'lucide-react';
type Profile={id:string;email:string;createdAt:string;emailVerified:boolean;plan:string};
export default function AccountPage(){
 const [profile,setProfile]=useState<Profile|null>(null),[ready,setReady]=useState(false),[available,setAvailable]=useState(false),[enabled,setEnabled]=useState(false),[mode,setMode]=useState<'login'|'register'>('login'),[email,setEmail]=useState(''),[password,setPassword]=useState(''),[busy,setBusy]=useState(false),[notice,setNotice]=useState(''),[error,setError]=useState('');
 useEffect(()=>{let active=true;fetch('/api/account',{cache:'no-store'}).then(async r=>{const data=await r.json();if(!r.ok)throw new Error(data.error||'Account service unavailable');if(active){setProfile(data.profile);setEnabled(data.registrationEnabled);setAvailable(true);}}).catch(e=>{if(active)setError(String(e.message));}).finally(()=>{if(active)setReady(true);});return()=>{active=false;};},[]);
 async function submit(action:'login'|'register'|'logout'){
  setBusy(true);setError('');setNotice('');
  try{const r=await fetch('/api/account',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(action==='logout'?{action}:{action,email,password}),cache:'no-store'});const d=await r.json();if(!r.ok)throw new Error(d.error||'Request failed');if(action==='register'){setNotice(d.message);setMode('login');}else{setProfile(d.profile);if(action==='logout')setEmail('');}}catch(e){setError(e instanceof Error?e.message:'Request failed');}finally{setPassword('');setBusy(false);}
 }
 function onSubmit(e:FormEvent<HTMLFormElement>){e.preventDefault();void submit(mode);}
 const input='mt-2 w-full rounded-xl border border-slate-700 bg-[#070d17] p-4 text-white outline-none focus:border-emerald-500';
 return <main className="min-h-screen bg-[#070d17] text-white px-6 py-10"><div className="mx-auto max-w-4xl">
 <Link href="/" className="inline-flex items-center gap-2 text-slate-400"><ArrowLeft size={18}/> Security dashboard</Link>
 <header className="my-10"><div className="flex items-center gap-3 text-emerald-400"><ShieldCheck size={30}/> OPENCRYPTO SHIELD</div><h1 className="mt-4 text-4xl font-bold">{profile?'Your security workspace':'Developer account'}</h1><p className="mt-3 text-slate-400">Manage your experimental security platform account.</p></header>
 {!ready&&<p role="status">Checking account service…</p>}
 {error&&<p role="alert" className="mb-4 rounded-xl border border-red-800 bg-red-950 p-4 text-red-200">{error}</p>}
 {notice&&<p role="status" className="mb-4 rounded-xl border border-emerald-800 p-4 text-emerald-300">{notice}</p>}
 {ready&&!available&&<div className="rounded-2xl border border-slate-800 bg-[#101a29] p-6">Account service is not available. The public scanner remains accessible.</div>}
 {ready&&available&&!profile&&<div className="max-w-lg rounded-2xl border border-slate-800 bg-[#101a29] p-6 md:p-8">
 <div className="mb-6 flex gap-3"><button onClick={()=>{setMode('login');setPassword('');}} disabled={busy} className={'flex-1 rounded-xl p-3 '+(mode==='login'?'bg-emerald-500 text-black':'border border-slate-700')}>Sign in</button>{enabled&&<button onClick={()=>{setMode('register');setPassword('');}} disabled={busy} className={'flex-1 rounded-xl p-3 '+(mode==='register'?'bg-emerald-500 text-black':'border border-slate-700')}>Register</button>}</div>
 <form onSubmit={onSubmit}><label className="block text-sm text-slate-300">Email<input className={input} type="email" autoComplete="username" maxLength={254} required value={email} onChange={e=>setEmail(e.target.value)}/></label><label className="mt-5 block text-sm text-slate-300">Password<input className={input} type="password" autoComplete={mode==='register'?'new-password':'current-password'} minLength={12} maxLength={256} required value={password} onChange={e=>setPassword(e.target.value)}/></label><p className="mt-3 text-xs text-slate-400">At least 12 characters. Use a unique password. Never use your wallet seed phrase.</p><button disabled={busy} className="mt-6 w-full rounded-xl bg-emerald-500 p-4 font-bold text-black disabled:opacity-50">{busy?'Processing…':mode==='register'?'Create account':'Sign in'}</button></form>
 <p className="mt-5 text-xs text-amber-300">Alpha accounts have no email verification or password recovery. Do not use an account for sensitive or paid services.</p></div>}
 {profile&&<><div className="grid gap-4 sm:grid-cols-2"><div className="rounded-2xl border border-slate-800 bg-[#101a29] p-6"><UserRound className="mb-4 text-emerald-400"/><p className="text-sm text-slate-400">Account email (unverified)</p><p className="mt-3 break-all font-bold">{profile.email}</p><p className="mt-2 text-xs text-slate-400">Created {profile.createdAt.slice(0,10)}</p></div><div className="rounded-2xl border border-slate-800 bg-[#101a29] p-6"><KeyRound className="mb-4 text-emerald-400"/><p className="text-sm text-slate-400">Account plan</p><p className="mt-3 text-2xl font-bold">{profile.plan}</p><p className="mt-2 text-xs text-slate-400">Developer keys are still administered separately. No paid subscriptions.</p></div></div><div className="mt-5 flex flex-wrap gap-3"><Link className="rounded-xl bg-emerald-500 px-5 py-3 font-semibold text-black" href="/">Open scanner</Link><Link className="rounded-xl border border-slate-700 px-5 py-3" href="/developers">Developer API</Link><button disabled={busy} onClick={()=>void submit('logout')} className="flex items-center gap-2 rounded-xl border border-slate-700 px-5 py-3"><LogOut size={18}/> Sign out</button></div></>}
 <div className="mt-10 flex gap-2 text-xs text-slate-400"><Lock size={16}/> Account sessions use HTTP-only cookies. No wallet access is required.</div>
 </div></main>;
}
