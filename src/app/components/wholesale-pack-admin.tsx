'use client';
import NumericInput from './numeric-input';
import {TextRoll} from '@/components/core/text-roll';

import {AnimatedSection,AnimatedCard} from '@/components/core/animated-box';
import {useEffect,useState} from 'react';
import {storeApi} from '../lib/server-api';
import MoneyInput from './money-input';
import type {CatalogProduct} from '../lib/catalog';
import type {Pack,PackMap} from '../lib/wholesale-packs.mjs';
export type {Pack} from '../lib/wholesale-packs.mjs';
export default function WholesalePackAdmin({products}:{products:CatalogProduct[]}){
 const [packs,setPacks]=useState<Record<string,Pack>>({}),[expected,setExpected]=useState<PackMap>({}),[ready,setReady]=useState(false),[busy,setBusy]=useState(false),[message,setMessage]=useState('');
 useEffect(()=>{let active=true;storeApi<Record<string,Pack>>('admin/wholesale-packs').then(v=>{if(active){setPacks(v);setExpected(v);setReady(true)}}).catch(e=>{if(active)setMessage(e.message)});return()=>{active=false}},[]);
 const fallback=(p:CatalogProduct):Pack=>({enabled:false,units:6,stock:0,price:p.price*6,description:''});
 const update=(p:CatalogProduct,v:Partial<Pack>)=>setPacks(old=>({...old,[p.id]:{...(old[p.id]??fallback(p)),...v}}));
 return <AnimatedSection className="panel form"><h2><TextRoll>مدیریت جین‌های فروش به همکار</TextRoll></h2><p>تعداد قطعه در هر جین، موجودی جین، قیمت کل هر جین و توضیحات ترکیب سایز و رنگ را تعیین کنید. فقط محصولات فعال نمایش داده می‌شوند. موجودی جین مستقل از موجودی تک‌فروشی است؛ کالاهای یکسان را دوبار در دو انبار حساب نکنید.</p><form className="form" onSubmit={async e=>{e.preventDefault();setBusy(true);try{const current=Object.fromEntries(Object.entries(packs).filter(([id])=>products.some(p=>p.id===id)));const saved=await storeApi<PackMap>('admin/wholesale-packs','POST',{expected,packs:current});setPacks(saved);setExpected(saved);setMessage('تنظیمات ذخیره شد.')}catch(e){setMessage((e as Error).message)}finally{setBusy(false)}}}><fieldset disabled={!ready||busy}>{products.map(p=>{const v=packs[p.id]??fallback(p);return <AnimatedCard className="order form wholesale-pack-card" key={p.id}><strong>{p.name}</strong><label><input type="checkbox" checked={v.enabled} onChange={e=>update(p,{enabled:e.target.checked})}/> نمایش در فروش همکاری</label><label className="diba-floating-field"><NumericInput placeholder=" "  min="1" max="100" required value={v.units} onChange={e=>update(p,{units:Number(e.target.value)})}/><span className="diba-floating-label">تعداد قطعه در جین</span></label><label className="diba-floating-field"><NumericInput placeholder=" "  min="0" max="100000" required value={v.stock} onChange={e=>update(p,{stock:Number(e.target.value)})}/><span className="diba-floating-label">موجودی (جین)</span></label><label className="diba-floating-field"><MoneyInput placeholder=" " min={1} required value={v.price||undefined} onValueChange={value=>update(p,{price:value??0})}/><span className="diba-floating-label">قیمت هر جین (تومان)</span></label><label className="diba-floating-field"><textarea placeholder=" " maxLength={1000} value={v.description} onChange={e=>update(p,{description:e.target.value})}/><span className="diba-floating-label">ترکیب سایز، رنگ و توضیحات</span></label></AnimatedCard>})}</fieldset><button className="primary" disabled={!ready||busy}>ذخیره جین‌ها</button></form><p role="status">{message}</p></AnimatedSection>
}
