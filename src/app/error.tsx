'use client';
import Link from 'next/link';
import {TextRoll} from '@/components/core/text-roll';



export default function ErrorPage({reset}:{error:Error & {digest?:string};reset:()=>void}){
  return <main className="container" dir="rtl" role="alert" style={{minHeight:'60vh',display:'grid',placeItems:'center'}}>
    <section className="panel" style={{width:'min(100%,560px)',textAlign:'center'}}>
      <h1><TextRoll>مشکلی در بارگذاری این صفحه پیش آمد</TextRoll></h1>
      <p>لطفاً دوباره تلاش کنید. اگر مشکل ادامه داشت، تنظیمات سرور و اتصال پایگاه داده باید بررسی شود.</p>
      <button className="primary" onClick={()=>reset()}>تلاش دوباره</button>
      <Link className="outline" href="/" style={{marginInlineStart:8}}>بازگشت به صفحه اصلی</Link>
    </section>
  </main>;
}
