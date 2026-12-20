import {admit} from '@/server/aq-admission.mjs';
import {settleAq,validTransaction} from '@/server/aqayepardakht';
import {readLimitedBody,RequestProblem} from '@/server/http';

export const runtime='nodejs';
export const dynamic='force-dynamic';
function result(message:string,status=200){
  return new Response(`<!doctype html><html lang="fa" dir="rtl"><meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1"><title>نتیجه پرداخت دیبارژ</title>
  <body style="font:18px/2 Tahoma,sans-serif;text-align:center;padding:10vh 5%;color:#142642">
  <main><h1>دیبارژ</h1><p>${message}</p><a href="/account/orders">مشاهده سفارش‌ها در حساب کاربری</a></main></body></html>`,
  {status,headers:{'Content-Type':'text/html; charset=utf-8','Cache-Control':'private, no-store','X-Robots-Tag':'noindex','Referrer-Policy':'no-referrer',...(status===429?{'Retry-After':'5'}:{})}});
}
async function handle(request:Request){
  const release=admit('callback');
  if(!release)return result('سامانه در حال بررسی پرداخت‌هاست. چند ثانیه دیگر وضعیت سفارش را بررسی کنید؛ دوباره پرداخت نکنید.',429);
  try{
    let params:URLSearchParams;
    if(request.method==='POST'){
      if(!/^application\/x-www-form-urlencoded(?:;|$)/i.test(request.headers.get('content-type')||''))return result('نوع درخواست نامعتبر است.',415);
      params=new URLSearchParams(new TextDecoder().decode(await readLimitedBody(request,8192,5000)));
    }else{
      const url=new URL(request.url);
      if(url.search.length>8192)return result('درخواست بیش از حد طولانی است.',400);
      params=url.searchParams;
    }
    const tx=params.get('transid')||'';
    if(!validTransaction(tx)||params.getAll('transid').length!==1)
      return result('اطلاعات بازگشت از درگاه ناقص است.',400);
    const state=await settleAq(tx);
    if(state==='succeeded')return result('پرداخت موفق بود. سفارش شما ثبت شد.');
    if(state==='review')return result('این تراکنش نیاز به بررسی پشتیبانی دارد. اگر وجه کسر شده است دوباره پرداخت نکنید.');
    if(state==='refunded')return result('بازپرداخت این سفارش ثبت شده است.');
    if(state==='failed')return result('پرداخت ناموفق بود. سفارش لغو شد.');
  }catch(error){
    if(error instanceof RequestProblem&&error.status<500)return result('اطلاعات تراکنش معتبر نیست.',error.status);
    console.warn('Aqayepardakht verification pending');
  }finally{release();}
  return result('پرداخت هنوز تأیید نشده است. پس از چند ثانیه صفحه را تازه‌سازی کنید. اگر وجه کسر شده، دوباره پرداخت نکنید و وضعیت سفارش را از پشتیبانی پیگیری کنید.');
}
export const GET=handle;
export const POST=handle;
