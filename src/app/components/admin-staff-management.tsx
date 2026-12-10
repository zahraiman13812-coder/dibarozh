'use client';

import {useCallback,useEffect,useState} from 'react';
import {storeApi} from '../lib/server-api';

export default function StaffManagement(){
 const [items,setItems]=useState<{id:string;username:string;role:string;active:boolean}[]>([]);
 const [identifier,setIdentifier]=useState(''),[role,setRole]=useState('products'),[notice,setNotice]=useState('');
 const refresh=useCallback(()=>storeApi<typeof items>('admin/staff').then(setItems).catch(e=>setNotice(e.message)),[]);
 useEffect(()=>{void refresh()},[refresh]);
 return <section className="panel form" dir="rtl"><h2>مدیریت دسترسی کارکنان</h2><p>فقط مشتریانی که قبلاً ثبت‌نام کرده و شماره موبایل خود را با کد یک‌بارمصرف تأیید کرده‌اند می‌توانند دسترسی دریافت کنند.</p><form className="form" onSubmit={async e=>{e.preventDefault();try{await storeApi('admin/staff','POST',{identifier,role});setIdentifier('');setNotice('دسترسی مشتری تأییدشده ثبت شد.');await refresh()}catch(e){setNotice((e as Error).message)}}}><input aria-label="شماره موبایل مشتری" placeholder="شماره موبایل مشتری" required value={identifier} onChange={e=>setIdentifier(e.target.value)}/><select aria-label="نقش" value={role} onChange={e=>setRole(e.target.value)}><option value="products">مدیر محصولات</option><option value="warehouse">انباردار</option><option value="support">پشتیبانی سفارش‌ها</option></select><button className="primary">اعطای دسترسی به مشتری</button></form>{items.map(item=><div key={item.id} className="order"><strong>{item.username}</strong> — {item.role} — {item.active?'فعال':'غیرفعال'} {item.active&&<button className="outline" onClick={async()=>{if(!confirm('دسترسی این کارمند غیرفعال شود؟'))return;try{await storeApi('admin/staff/disable','POST',{id:item.id});await refresh()}catch(e){setNotice((e as Error).message)}}}>غیرفعال‌سازی</button>}</div>)}<p role="status">{notice}</p></section>
}
