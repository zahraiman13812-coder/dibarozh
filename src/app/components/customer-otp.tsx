'use client';
import {useEffect,useRef,useState} from 'react';
import {AnimatedBox} from '@/components/core/animated-box';
import {TextRoll} from '@/components/core/text-roll';
import {ShieldCheck,LockKeyhole} from 'lucide-react';
import {storeApi} from '../lib/server-api';
import {asciiDigits,normalizePhone} from '../lib/phone.mjs';
import {useSiteContent} from './site-content';

export default function CustomerOtp({onSaved,link=false}:{onSaved:()=>Promise<void>;link?:boolean}){
 const {t}=useSiteContent();
 const [identifier,setIdentifier]=useState(''),[challenge,setChallenge]=useState(''),[code,setCode]=useState(''),[busy,setBusy]=useState(false),[message,setMessage]=useState(''),[remaining,setRemaining]=useState(0);
 const until=useRef(0),inFlight=useRef(false);
 const prefix=link?'customer/otp/link-':'customer/otp/';
 useEffect(()=>{const timer=window.setInterval(()=>{setRemaining(Math.max(0,Math.ceil((until.current-Date.now())/1000)));},1000);return()=>window.clearInterval(timer);},[]);
 async function requestCode(){
  const phone=normalizePhone(identifier);
  if(!phone){setMessage('شماره موبایل ایران را درست وارد کنید.');return;}
  if(inFlight.current||Date.now()<until.current)return;
  inFlight.current=true;setBusy(true);setMessage('');
  try{const result=await storeApi<{challenge:string}>(prefix+'request','POST',{channel:'phone',identifier:phone});setIdentifier(phone);setChallenge(result.challenge);setCode('');until.current=Date.now()+60000;setRemaining(60);setMessage('کد ارسال شد. اعتبار کد ۵ دقیقه است.');}
  catch(e){setMessage((e as Error).message);}
  finally{inFlight.current=false;setBusy(false);}
 }
 async function verifyCode(){
  if(inFlight.current||!/^\d{6}$/.test(code))return;
  inFlight.current=true;setBusy(true);setMessage('');
  try{await storeApi(prefix+'verify','POST',{challenge,code});setChallenge('');setCode('');setMessage('تأیید شد.');try{await onSaved();}catch{setMessage('ورود انجام شد؛ برای نمایش حساب، صفحه را دوباره بارگذاری کنید.');}}
  catch(e){setMessage((e as Error).message);}
  finally{inFlight.current=false;setBusy(false);}
 }
 return <AnimatedBox className={link?'form otp-auth':'auth panel otp-auth'}><div className="otp-emblem"><ShieldCheck size={30}/></div><h1><TextRoll>{t(link?'تأیید شماره موبایل':'ورود به حساب')}</TextRoll></h1><p className="otp-intro">{t('ورود امن با کد یک‌بارمصرف؛ بدون نیاز به رمز عبور')}</p>{!link&&<div className="diba-otp-benefits"><span><LockKeyhole size={16}/> ورود و ثبت‌نام با یک کد</span><span><ShieldCheck size={16}/> دسترسی امن به سفارش‌ها</span></div>}
 <form className="form" onSubmit={async e=>{e.preventDefault();if(challenge)await verifyCode();else await requestCode();}}>
 {challenge?<><p>کد به شماره <b dir="ltr">{identifier}</b> ارسال شد.</p><label className="diba-floating-field"><input placeholder=" " dir="ltr" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" maxLength={6} required value={code} disabled={busy} onChange={e=>setCode(asciiDigits(e.target.value).replace(/\D/g,'').slice(0,6))}/><span className="diba-floating-label">{t('کد شش رقمی')}</span></label><button type="button" className="textbtn" disabled={busy||remaining>0} onClick={requestCode}>{remaining>0?`ارسال دوباره تا ${remaining} ثانیه`:'ارسال دوباره کد'}</button><button type="button" className="textbtn" disabled={busy} onClick={()=>{setChallenge('');setCode('');setMessage('');}}>{t('تغییر شماره موبایل')}</button></>:<label className="diba-floating-field"><input placeholder=" " type="tel" autoComplete="tel" inputMode="tel" maxLength={24} dir="ltr" required value={identifier} disabled={busy} onChange={e=>setIdentifier(asciiDigits(e.target.value))}/><span className="diba-floating-label">{t('شماره موبایل ایران')}</span></label>}
 <button className="primary full" disabled={busy||(!challenge&&remaining>0)||Boolean(challenge&&code.length!==6)}>{t(busy?'در حال بررسی…':challenge?'تأیید کد و ورود':remaining>0?`دریافت کد تا ${remaining} ثانیه`:link?'ارسال کد تأیید':'ورود و دریافت کد')}</button></form><p role="status" aria-live="polite">{t(message)}</p>{!link&&<p className="diba-otp-footer">با ورود به حساب، می‌توانید سفارش‌ها، نشانی‌ها و علاقه‌مندی‌های خود را مدیریت کنید.</p>}</AnimatedBox>;
}
