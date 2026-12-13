'use client';

import {useCallback,useEffect,useState,type FormEvent,type ComponentProps} from 'react';
import Link from 'next/link';
import {Eye,EyeOff,ShieldCheck,ArrowRight,LogOut,LoaderCircle} from 'lucide-react';
import {storeApi,StoreApiError} from '../lib/server-api';
import type {CatalogProduct} from '../lib/catalog';
import AdminWorkspace from './admin-workspace';
import './admin-content.css';

type Props=ComponentProps<typeof AdminWorkspace>;

export default function AdminGate(){
  const [auth,setAuth]=useState(false),[checking,setChecking]=useState(true),[busy,setBusy]=useState(false);
  const [staffRole,setStaffRole]=useState<NonNullable<Props['role']>>('owner');
  const [password,setPassword]=useState(''),[visible,setVisible]=useState(false),[error,setError]=useState('');
  const [products,setProducts]=useState<CatalogProduct[]>([]),[orders,setOrders]=useState<Props['orders']>([]),[customers,setCustomers]=useState<Props['customers']>([]);
  const load=useCallback(async()=>{
    const access=await storeApi<{role:NonNullable<Props['role']>}>('admin/session');setStaffRole(access.role);
    const [catalog,allOrders,allCustomers]=await Promise.all([
      storeApi<CatalogProduct[]>(access.role==='support'?'catalog':'admin/catalog'),['owner','support','site_admin'].includes(access.role)?storeApi<Props['orders']>('admin/orders'):Promise.resolve([] as Props['orders']),['owner','support','site_admin'].includes(access.role)?storeApi<Props['customers']>('admin/customers'):Promise.resolve([] as Props['customers']),
    ]);
    setProducts(catalog);setOrders(allOrders);setCustomers(allCustomers);setAuth(true);
  },[]);
  useEffect(()=>{
    let active=true;
    const timer=window.setTimeout(()=>{
      setChecking(true);
      load().catch(cause=>{
        if(!active)return;
        if(cause instanceof StoreApiError&&cause.status===401){setAuth(false);setOrders([]);setCustomers([]);}
        else setError((cause as Error).message);
      }).finally(()=>{if(active)setChecking(false);});
    },0);
    return()=>{active=false;window.clearTimeout(timer);};
  },[load]);
  // Refresh only for roles already authorized to read orders. Never poll for public visitors.
  useEffect(()=>{
    if(!auth||!['owner','support','site_admin'].includes(staffRole))return;
    let active=true;let timer:number|undefined;let running=false;
    async function poll(){
      if(!active||running||document.visibilityState==='hidden')return;
      window.clearTimeout(timer);running=true;
      try{const current=await storeApi<Props['orders']>('admin/orders');if(active)setOrders(current);}
      catch{/* Keep last successful count during transient network failure. */}
      finally{running=false;if(active)timer=window.setTimeout(poll,30000);}
    }
    function visible(){if(document.visibilityState==='visible')void poll();}
    timer=window.setTimeout(poll,30000);
    document.addEventListener('visibilitychange',visible);
    return()=>{active=false;window.clearTimeout(timer);document.removeEventListener('visibilitychange',visible);};
  },[auth,staffRole]);
  const login=async(event:FormEvent<HTMLFormElement>)=>{
    event.preventDefault();if(busy)return;setBusy(true);setError('');
    try{await storeApi('admin/login','POST',{password});await load();setPassword('');setVisible(false);}
    catch(cause){setError((cause as Error).message);}
    finally{setBusy(false);}
  };
  const refreshOrders=async()=>{
    try{setOrders(await storeApi<Props['orders']>('admin/orders'));}
    catch(cause){setError((cause as Error).message);}
  };
  if(checking)return <main className="admin-login-page"><section className="admin-login-card admin-login-loading" aria-busy="true"><ShieldCheck size={36}/><p role="status">در حال بررسی ورود مدیر…</p></section></main>;
  if(!auth)return <main className="admin-login-page">
    <section className="admin-login-card">
      <div className="admin-login-emblem"><ShieldCheck size={30} aria-hidden="true"/></div>
      <p className="admin-login-brand">دیبارژ</p><h1>ورود مدیر دیبارژ</h1>
      <p className="admin-login-intro">برای مدیریت محصولات، سفارش‌ها و محتوای سایت وارد شوید.</p>
      <form className="form" onSubmit={login} aria-busy={busy}><p>کارکنان باید ابتدا با کد یک‌بارمصرف وارد حساب مشتری خود شوند. پس از تأیید دسترسی توسط مدیر، این صفحه را دوباره باز کنند.</p><Link className="outline" href="/account">ورود یا ثبت‌نام مشتری</Link><button type="button" className="outline" disabled={busy} onClick={async()=>{setBusy(true);setError('');try{await load()}catch(e){setError((e as Error).message)}finally{setBusy(false)}}}>بررسی دسترسی حساب مشتری</button>
        <label className="admin-password-label" htmlFor="admin-password">رمز مدیریت</label>
        <div className="admin-password-field">
          <input id="admin-password" name="password" type={visible?'text':'password'} required maxLength={512} value={password} autoComplete="current-password" disabled={busy} onChange={event=>setPassword(event.target.value)} aria-invalid={Boolean(error)} aria-describedby={error?'admin-login-error':undefined}/>
          <button type="button" className="admin-password-toggle" disabled={busy} aria-label={visible?'پنهان کردن رمز مدیریت':'نمایش رمز مدیریت'} aria-pressed={visible} onClick={()=>setVisible(current=>!current)}>{visible?<EyeOff size={20}/>:<Eye size={20}/>}</button>
        </div>
        <button className="primary admin-login-submit" disabled={busy}>{busy&&<LoaderCircle className="admin-loading-icon" size={18}/>} {busy?'در حال ورود…':'ورود به پنل مدیریت'}</button>
        <p id="admin-login-error" className="admin-login-error" role="alert" aria-live="polite">{error}</p>
      </form>
      <Link href="/" className="admin-login-back"><ArrowRight size={17}/>بازگشت به فروشگاه</Link>
    </section>
  </main>;
  return <>
    <div className="admin-session"><strong>مدیریت فروشگاه دیبارژ</strong><button className="outline" disabled={busy} onClick={async()=>{if(busy)return;setBusy(true);setError('');try{await storeApi('admin/logout','POST',{});setAuth(false);setOrders([]);setCustomers([]);}catch(cause){setError((cause as Error).message);}finally{setBusy(false);}}}><LogOut size={17}/>{busy?'در حال خروج…':'خروج از مدیریت'}</button>{error&&<span role="alert">{error}</span>}</div>
    <AdminWorkspace key={staffRole} role={staffRole} products={products} saveProducts={async (next,initialStock)=>{if(initialStock!==undefined){setProducts(await storeApi<typeof next>('admin/catalog','POST',{product:next[next.length-1],inventory:initialStock}));}else{await storeApi('admin/catalog','POST',next);setProducts(next);}}} orders={orders} onStatus={()=>{void refreshOrders();}} onDeleted={id=>{setOrders(current=>current.filter(order=>order.id!==id));void refreshOrders();}} customers={customers} ready/>
  </>;
}

