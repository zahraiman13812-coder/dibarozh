'use client';
import {useState} from 'react';
import Link from 'next/link';
import {PackageSearch} from 'lucide-react';
import {storeApi} from '../lib/server-api';
import {asciiDigits} from '../lib/phone.mjs';
import {orderPaymentLabel,displayOrderStatus} from '@/app/lib/orders';
import {type PaymentStatus} from '../lib/payment';
import {useSiteContent} from './site-content';
type Result={trackingCode:string;date:string;status:string;paymentStatus:PaymentStatus;isTest:boolean};
export default function OrderTracking({ready,signedIn}:{ready:boolean;signedIn:boolean}){
 const {t}=useSiteContent();
 const [code,setCode]=useState(''),[result,setResult]=useState<Result|null>(null),[busy,setBusy]=useState(false),[error,setError]=useState('');
 return <section className="panel form tracking-panel" aria-labelledby="tracking-title"><PackageSearch size={36} aria-hidden="true"/><h2 id="tracking-title">{t('پیگیری وضعیت سفارش')}</h2><p>{t('کد شش‌رقمی که پس از ثبت سفارش در حساب کاربری نمایش داده می‌شود را وارد کنید. این کد، کد داخلی دیبارژ است و کد رهگیری شرکت پست نیست.')}</p>
 {!ready?<p role="status">{t('در حال بررسی حساب کاربری…')}</p>:!signedIn?<><p>{t('برای حفظ حریم خصوصی، ابتدا وارد همان حسابی شوید که سفارش را ثبت کرده است.')}</p><Link className="primary" href="/account">{t('ورود به حساب کاربری')}</Link></>:<><form className="form" onSubmit={async e=>{e.preventDefault();if(busy)return;setResult(null);setError('');const normalized=asciiDigits(code.trim());if(!/^\d{6}$/.test(normalized)){setError(t('کد پیگیری شش‌رقمی وارد کنید.'));return;}setBusy(true);try{setResult(await storeApi<Result>('customer/tracking','POST',{code:normalized}));}catch(e){setError((e as Error).message);}finally{setBusy(false);}}}><label>{t('کد پیگیری سفارش')}<input type="text" inputMode="numeric" dir="ltr" autoComplete="off" required maxLength={6} disabled={busy} value={code} onChange={e=>{setCode(asciiDigits(e.target.value).replace(/[^0-9]/g,''));setResult(null);setError('');}}/></label><button className="primary" disabled={busy||code.length!==6}>{t(busy?'در حال بررسی…':'پیگیری سفارش')}</button></form>{error&&<p role="alert">{error}</p>}{result&&<div className="panel" role="status"><h3>{t('وضعیت سفارش')}: {t(displayOrderStatus(result.status)||'—')}</h3><p>{t('کد پیگیری')}: <bdi>{result.trackingCode}</bdi></p><p>{t('تاریخ ثبت')}: {result.date}</p><p>{t('وضعیت پرداخت')}: {t(orderPaymentLabel(result))}</p>{result.isTest&&<p>{t('این سفارش آزمایشی است و پرداخت واقعی ندارد.')}</p>}</div>}<Link className="outline" href="/account/orders">{t('سفارش‌های من')}</Link></>}
 <p>{t('برای راهنمایی، از آیکون پشتیبانی گوشه سایت استفاده کنید.')}</p></section>;
}
