'use client';
import {useEffect,useState} from 'react';
import Link from 'next/link';
type Receipt={status:string;code:string;mode:string;fee:number;total:number;final:number;link:string|null};
const fa=(n:number)=>n.toLocaleString('fa-IR');
export default function BluPal(){
  const [receipt,setReceipt]=useState<Receipt>();
  const [error,setError]=useState('');
  useEffect(()=>{
    let id=new URLSearchParams(location.search).get('order');
    try{
      if(id)sessionStorage.setItem('bluOrder',id);
      else id=sessionStorage.getItem('bluOrder');
    }catch{}
    let stopped=false,timer:ReturnType<typeof setTimeout>;
    async function check(){
      if(stopped)return;
      if(!id){setError('برای دیدن نتیجه، سفارش را از حساب کاربری انتخاب کنید.');return;}
      try{
        const res=await fetch('/api/blupal/status?order='+encodeURIComponent(id),{cache:'no-store'});
        if(stopped)return;
        if([400,401,404].includes(res.status)){setError('وارد حساب خریدار شوید و سفارش را انتخاب کنید.');return;}
        if(!res.ok)throw Error();
        const value:Receipt=await res.json();
        if(stopped)return;
        setReceipt(value);setError('');
        if(value.status!=='pending')return;
      }catch{if(stopped)return;setError('استعلام انجام نشد. در حال تلاش دوباره هستیم. اگر پرداخت کرده‌اید دوباره واریز نکنید.');}
      timer=setTimeout(check,12000);
    }
    timer=setTimeout(check,0);
    return ()=>{stopped=true;clearTimeout(timer);};
  },[]);
  const pending=receipt?.status==='pending';
  return <main dir="rtl" style={{maxWidth:500,margin:'8vh auto',padding:20,lineHeight:2}}>
    <section className="panel" style={{padding:24,display:'grid',gap:12}}>
      <small>دیبارژ  /  بلوپل {receipt?.mode==='sandbox'?' • آزمایشی':''}</small>
      {error&&<p role="alert">{error}</p>}
      {!receipt&&!error&&<p>در حال بررسی فاکتور…</p>}
      {receipt&&<>
        <h1 aria-live="polite">{pending?'در انتظار پرداخت':receipt.status==='succeeded'?'پرداخت تأیید شد':receipt.status==='expired'?'فاکتور منقضی شد':'پرداخت لغو شد'}</h1>
        <p>کد پیگیری سفارش  {receipt.code}</p>
        <p>مبلغ سفارش  {fa(receipt.total-receipt.fee)} تومان<br/>کارمزد ۳٪  {fa(receipt.fee)} تومان<br/>مبلغ افزودهٔ بلوپل  {fa(receipt.final-receipt.total*10)} ریال</p>
        <strong>مبلغ دقیق فاکتور  {fa(receipt.final)} ریال<br/>{fa(receipt.final/10)} تومان</strong>
        {pending&&receipt.link&&!error&&<>
          <a className="primary full" href={receipt.link} target="_blank" rel="noopener noreferrer">پرداخت در بلوپل</a>
          <p>درگاه در صفحهٔ جدید باز می‌شود. بعد از واریز به همین صفحه برگردید. نتیجه خودکار بررسی می‌شود.</p>
        </>}
      </>}
      <Link href="/account">سفارش‌های من</Link>
    </section>
  </main>;
}
