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
  const [staffMode,setStaffMode]=useState(false),[username,setUsername]=useState(''),[staffRole,setStaffRole]=useState('owner');
  const [password,setPassword]=useState(''),[visible,setVisible]=useState(false),[error,setError]=useState('');
  const [products,setProducts]=useState<CatalogProduct[]>([]),[orders,setOrders]=useState<Props['orders']>([]),[customers,setCustomers]=useState<Props['customers']>([]);
  const load=useCallback(async()=>{
    const access=await storeApi<{role:string}>('admin/session');setStaffRole(access.role);
    const [catalog,allOrders,allCustomers]=await Promise.all([
      storeApi<CatalogProduct[]>('catalog'),access.role==='owner'||access.role==='support'?storeApi<Props['orders']>('admin/orders'):Promise.resolve([] as Props['orders']),access.role==='owner'||access.role==='support'?storeApi<Props['customers']>('admin/customers'):Promise.resolve([] as Props['customers']),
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
  const login=async(event:FormEvent<HTMLFormElement>)=>{
    event.preventDefault();if(busy)return;setBusy(true);setError('');
    try{await storeApi(staffMode?'admin/staff-login':'admin/login','POST',staffMode?{username,password}:{password});await load();setPassword('');setVisible(false);}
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
      <form className="form" onSubmit={login} aria-busy={busy}><button type="button" className="outline" onClick={()=>setStaffMode(v=>!v)}>{staffMode?'ورود مدیر اصلی':'ورود کارکنان'}</button>{staffMode&&<label>نام کاربری<input required value={username} autoComplete="username" onChange={e=>setUsername(e.target.value)}/></label>}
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
    {staffRole==='owner'?<StaffManagement/>:<p className="panel" role="status">سطح دسترسی: {staffRole==='products'?'مدیر محصولات':staffRole==='warehouse'?'انباردار':'پشتیبانی'}. فقط عملیات مجاز در سرور پذیرفته می‌شوند.</p>}
    <AdminWorkspace role={staffRole as 'owner'|'products'|'warehouse'|'support'} products={products} saveProducts={async next=>{await storeApi('admin/catalog','POST',next);setProducts(next);}} orders={orders} onStatus={()=>{void refreshOrders();}} customers={customers} ready/>
  </>;
}

function StaffManagement(){
 const [items,setItems]=useState<{id:string;username:string;role:string;active:boolean}[]>([]);
 const [username,setUsername]=useState(''),[password,setPassword]=useState(''),[role,setRole]=useState('products'),[notice,setNotice]=useState('');
 const refresh=()=>storeApi<typeof items>('admin/staff').then(setItems).catch(e=>setNotice(e.message));
 useEffect(()=>{void refresh()},[]);
 return <section className="panel form" dir="rtl"><h2>مدیریت دسترسی کارکنان</h2><p>ساخت حساب مستقل با دسترسی محدود؛ رمز هر حساب حداقل ۱۲ کاراکتر است.</p><form className="form" onSubmit={async e=>{e.preventDefault();try{await storeApi('admin/staff','POST',{username,password,role});setPassword('');setUsername('');setNotice('حساب ایجاد شد.');await refresh()}catch(e){setNotice((e as Error).message)}}}><input aria-label="نام کاربری لاتین" placeholder="نام کاربری لاتین" required value={username} onChange={e=>setUsername(e.target.value)}/><input aria-label="رمز عبور" placeholder="رمز حداقل ۱۲ کاراکتری" type="password" minLength={12} required value={password} onChange={e=>setPassword(e.target.value)}/><select aria-label="نقش" value={role} onChange={e=>setRole(e.target.value)}><option value="products">مدیر محصولات</option><option value="warehouse">انباردار</option><option value="support">پشتیبانی سفارش‌ها</option></select><button className="primary">افزودن کارمند</button></form>{items.map(item=><div key={item.id} className="order"><strong>{item.username}</strong> — {item.role} — {item.active?'فعال':'غیرفعال'} {item.active&&<button className="outline" onClick={async()=>{if(!confirm('دسترسی این کارمند غیرفعال شود؟'))return;try{await storeApi('admin/staff/disable','POST',{id:item.id});await refresh()}catch(e){setNotice((e as Error).message)}}}>غیرفعال‌سازی</button>}</div>)}<p role="status">{notice}</p></section>
}
