'use client';
import {TextRoll} from '@/components/core/text-roll';



export default function GlobalError({reset}:{error:Error & {digest?:string};reset:()=>void}){
  return <html lang="fa" dir="rtl"><body style={{margin:0,fontFamily:'Tahoma,Arial,sans-serif',background:'#fff9fa',color:'#442c35'}}>
    <main style={{minHeight:'100vh',display:'grid',placeItems:'center',padding:20}}>
      <section style={{width:'min(100%,560px)',padding:28,border:'1px solid #efd9e1',borderRadius:18,background:'#fff',textAlign:'center'}}>
        <h1><TextRoll>فروشگاه موقتاً با مشکل روبه‌رو شده است</TextRoll></h1>
        <p>صفحه را دوباره بارگذاری کنید. در صورت تکرار خطا، تنظیمات محیطی و دیتابیس سرور را بررسی کنید.</p>
        <button onClick={()=>reset()} style={{padding:'12px 22px',border:0,borderRadius:10,background:'#873e59',color:'#fff',fontSize:16,cursor:'pointer'}}>تلاش دوباره</button>
      </section>
    </main>
  </body></html>;
}
