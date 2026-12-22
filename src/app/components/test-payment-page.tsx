'use client';

import {useCallback,useEffect,useRef,useState} from 'react';
import Link from 'next/link';
import {useRouter} from 'next/navigation';
import {FlaskConical,CheckCircle,ArrowRight} from 'lucide-react';
import {storeApi,StoreApiError} from '../lib/server-api';
import {formatFaCurrency,formatFaNumber} from '../lib/format';
import {shortOrderId} from '../lib/orders';
import {checkoutRequestKey,paymentStatusLabels,type PaymentOrder} from '../lib/payment';
import {updateCart} from '../lib/cart-store';
import {SiteContentProvider,useSiteContent,type SiteContent} from './site-content';
import StoreImage from './store-image';
import CustomerOtp from './customer-otp';

type Outcome='success'|'failed'|'cancelled';

export default function TestPaymentPage({orderId,initialContent}:{orderId:string;initialContent?:SiteContent}){
  return <SiteContentProvider initialContent={initialContent}><PaymentContent key={orderId} orderId={orderId}/></SiteContentProvider>;
}

function PaymentContent({orderId}:{orderId:string}){
  const {t}=useSiteContent();
  const router=useRouter();
  const [order,setOrder]=useState<PaymentOrder|null>(null),[loading,setLoading]=useState(true);
  const [error,setError]=useState(''),[needsLogin,setNeedsLogin]=useState(false),[busy,setBusy]=useState(false);
  const submitting=useRef(false),restoring=useRef(false);
  const load=useCallback(async()=>{
    try{
      const value=await storeApi<PaymentOrder>('customer/payment?id='+encodeURIComponent(orderId));
      if(!value.isTest)throw Error('این سفارش پرداخت آزمایشی ندارد.');
      setOrder(value);setNeedsLogin(false);setError('');
    }catch(cause){setOrder(null);setNeedsLogin(cause instanceof StoreApiError&&cause.status===401);setError((cause as Error).message);}
    finally{setLoading(false);}
  },[orderId]);
  useEffect(()=>{const timer=window.setTimeout(()=>void load(),0);return()=>window.clearTimeout(timer);},[load]);
  useEffect(()=>{
    if(order?.paymentStatus!=='pending'||!order.paymentExpiresAt)return;
    const timeout=window.setTimeout(()=>void load(),Math.max(1000,Date.parse(order.paymentExpiresAt)-Date.now()+1000));
    return()=>window.clearTimeout(timeout);
  },[load,order?.paymentStatus,order?.paymentExpiresAt]);

  async function simulate(outcome:Outcome){
    if(!order||order.paymentStatus!=='pending'||submitting.current)return;
    submitting.current=true;setBusy(true);setError('');
    try{
      const result=await storeApi<PaymentOrder>('customer/payment','POST',{orderId:order.id,outcome});
      setOrder(result);
    }catch(cause){
      const message=(cause as Error).message;
      await load();
      setError(message);
    }finally{submitting.current=false;setBusy(false);}
  }

  function restoreCart(){
    if(!order||restoring.current)return;
    restoring.current=true;
    try{
      updateCart(current=>[...current,...order.items]);
      try{sessionStorage.removeItem(checkoutRequestKey);}catch{}
      router.push('/cart');
    }catch{setError('مرورگر اجازه ذخیره سبد خرید را نمی‌دهد. از فروشگاه دوباره اقلام را انتخاب کنید.');restoring.current=false;}
  }

  const complete=order&&order.paymentStatus!=='pending';
  const successful=order?.paymentStatus==='succeeded';
  return <main className="payment-page">
    <div className="payment-page-top"><Link href="/" aria-label={t('بازگشت به فروشگاه')}><StoreImage src="/images/diba-rozh.png" alt={t('دیبارژ')} sizes="76px"/></Link><Link href="/account/orders" className="outline"><ArrowRight size={17}/>{t('سفارش‌های من')}</Link></div>
    <section className="payment-panel" aria-labelledby="payment-title">
      <div className="payment-heading"><FlaskConical size={36} aria-hidden="true"/><div><h1 id="payment-title">{t('درگاه پرداخت آزمایشی دیبارژ')}</h1><p>{t('محیط شبیه‌سازی خرید')}</p></div></div>
      <p className="test-mode-note">{t('این صفحه فقط شبیه‌سازی پرداخت است. هیچ وجهی جابه‌جا نمی‌شود و اطلاعات بانکی دریافت نمی‌شود.')}</p>
      {loading&&<p role="status">{t('در حال دریافت سفارش…')}</p>}
      {error&&!needsLogin&&<div className="payment-error" role="alert"><p>{t(error)}</p><button className="outline" type="button" disabled={busy} onClick={()=>{setLoading(true);void load();}}>{t('بررسی دوباره وضعیت')}</button></div>}
      {needsLogin&&<><p>{t('برای مشاهده و تکمیل این پرداخت آزمایشی وارد حساب مالک سفارش شوید.')}</p><CustomerOtp onSaved={load}/></>}
      {order&&!needsLogin&&<>
        <p><span className="test-order-badge">{t('سفارش آزمایشی')}</span> {t('شماره سفارش')}: <bdi>{shortOrderId(order.id)}</bdi></p>
        {order.trackingCode&&<p className="account-tracking-code">{t('کد پیگیری شش‌رقمی سفارش')}: <bdi dir="ltr">{order.trackingCode}</bdi> · <Link href="/tracking">{t('پیگیری سفارش')}</Link></p>}
        {complete&&<div className="payment-outcome" role="status">
          {successful&&<CheckCircle size={30} aria-hidden="true"/>}
          <h2>{t(paymentStatusLabels[order.paymentStatus])}</h2>
          <p>{t(successful?'نتیجه موفق آزمایشی برای این سفارش ثبت شد. هیچ پرداخت واقعی انجام نشده است.':'این پرداخت آزمایشی نهایی نشد و اقلام رزروشده آزاد شدند.')}</p>
          {order.paymentReference&&<p>{t('کد مرجع پرداخت آزمایشی')}: <code>{order.paymentReference}</code></p>}
          {order.paidAt&&<p>{t('زمان ثبت نتیجه')}: {new Date(order.paidAt).toLocaleString('fa-IR',{timeZone:'Asia/Tehran'})}</p>}
        </div>}
        <div className="payment-layout">
          <div><h2>{t('اقلام سفارش')}</h2><ul className="payment-lines">{order.items.map((item,index)=><li key={`${item.id}/${item.size}/${item.color}/${index}`}><strong>{item.name}</strong><p>{item.kind==='wholesale'?`${formatFaNumber(item.qty,0)} جین · ${formatFaNumber(item.units??1,0)} قطعه در هر جین${item.packDescription?' · '+item.packDescription:''}`:`${t('سایز')}: ${item.size} · ${t('رنگ')}: ${t(item.color)} · ${t('تعداد')}: ${formatFaNumber(item.qty,0)}`}</p><span>{formatFaCurrency(item.price*item.qty)}</span></li>)}</ul></div>
          <aside className="payment-totals" aria-label={t('خلاصه مبلغ آزمایشی')}><p>{t('مجموع کالاها')}<strong>{formatFaCurrency(order.subtotal)}</strong></p><p>{t('تخفیف')}<strong>{formatFaCurrency(order.discount)}</strong></p><p>{t('هزینه ارسال')}<strong>{formatFaCurrency(order.shipping)}</strong></p><p className="payment-total">{t('مبلغ آزمایشی')}<strong>{formatFaCurrency(order.total)}</strong></p>
            {order.paymentStatus==='pending'&&<><p>{t('برای آزمون روند خرید، یک نتیجه را انتخاب کنید.')}</p><div className="payment-actions"><button className="primary" disabled={busy} onClick={()=>void simulate('success')}>{t('شبیه‌سازی پرداخت موفق')}</button><button className="outline" disabled={busy} onClick={()=>void simulate('failed')}>{t('شبیه‌سازی پرداخت ناموفق')}</button><button className="textbtn" disabled={busy} onClick={()=>void simulate('cancelled')}>{t('لغو پرداخت آزمایشی')}</button></div>{order.paymentExpiresAt&&<small>{t('مهلت پرداخت آزمایشی')}: {new Date(order.paymentExpiresAt).toLocaleString('fa-IR',{timeZone:'Asia/Tehran'})}</small>}</>}
          </aside>
        </div>
        {busy&&<p role="status">{t('در حال ثبت نتیجه آزمایشی…')}</p>}
        {order.trackingCode&&<p className="account-tracking-code">{t('کد پیگیری شش‌رقمی سفارش')}: <bdi dir="ltr">{order.trackingCode}</bdi> · <Link href="/tracking">{t('پیگیری سفارش')}</Link></p>}
        {complete&&<div className="order-payment-actions"><Link className="primary" href="/account/orders">{t('مشاهده سفارش در حساب')}</Link>{!successful&&order.paymentStatus!=='expired'&&<button type="button" className="outline" onClick={restoreCart}>{t('خرید دوباره با همین اقلام')}</button>}<Link className="textbtn" href="/shop">{t('بازگشت به فروشگاه')}</Link></div>}
      </>}
    </section>
  </main>;
}
