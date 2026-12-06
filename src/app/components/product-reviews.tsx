'use client';

import Link from 'next/link';
import {useEffect,useState,type FormEvent} from 'react';
import {Star,MessageCircle} from 'lucide-react';
import {TextRoll} from '@/components/core/text-roll';
import {AnimatedGroup} from '@/components/core/animated-group';
import {AnimatedBox,AnimatedSection,AnimatedCard} from '@/components/core/animated-box';
import {formatFaNumber} from '../lib/format';
import {storeApi,StoreApiError} from '../lib/server-api';
import {useSiteContent} from './site-content';

type Review={id:string;name:string;rating:number;body:string;date:string};

export default function ProductReviews({productId}:{productId:string}){
  const {t}=useSiteContent();
  const [reviews,setReviews]=useState<Review[]>([]);
  const [ready,setReady]=useState(false),[busy,setBusy]=useState(false);
  const [name,setName]=useState(''),[body,setBody]=useState(''),[rating,setRating]=useState(0);
  const [message,setMessage]=useState(''),[loadError,setLoadError]=useState('');
  const [needsLogin,setNeedsLogin]=useState(false),[refresh,setRefresh]=useState(0);

  useEffect(()=>{
    let active=true;
    storeApi<Review[]>('reviews?productId='+encodeURIComponent(productId))
      .then(items=>{if(active){setReviews(items);setLoadError('');setReady(true);}})
      .catch(error=>{if(active){setLoadError((error as Error).message);setReady(true);}});
    return()=>{active=false;};
  },[productId,refresh]);

  const average=reviews.length?reviews.reduce((sum,review)=>sum+review.rating,0)/reviews.length:0;
  async function submit(event:FormEvent<HTMLFormElement>){
    event.preventDefault();
    if(busy)return;
    if(!rating||!name.trim()||!body.trim()){
      setMessage('لطفاً نام، امتیاز و متن نظر را وارد کنید.');
      return;
    }
    setBusy(true);setNeedsLogin(false);setMessage('');
    try{
      await storeApi<{id:string;status:'pending'}>('reviews','POST',{productId,name:name.trim(),body:body.trim(),rating});
      setName('');setBody('');setRating(0);
      setMessage('دیدگاه شما ثبت شد و پس از تأیید مدیر در سایت نمایش داده می‌شود.');
    }catch(error){
      setNeedsLogin(error instanceof StoreApiError&&error.status===401);
      setMessage((error as Error).message);
    }finally{setBusy(false);}
  }

  return <AnimatedSection className="section panel product-reviews" aria-labelledby="reviews-heading">
    <div className="section-title"><div><span className="eyebrow">{t('CUSTOMER REVIEWS')}</span><h2 id="reviews-heading"><TextRoll><MessageCircle size={22}/> {t('دیدگاه کاربران')}</TextRoll></h2></div><span>{formatFaNumber(reviews.length,0)} {t('دیدگاه')}</span></div>
    <div className="reviews-grid">
      <AnimatedGroup preset="box" className="reviews-list">
        <AnimatedBox className="review-summary"><Star size={28} fill="currentColor"/><strong>{reviews.length?formatFaNumber(average,1):'—'}</strong><span>{t('از ۵')}</span></AnimatedBox>
        {!ready&&<p role="status">{t('در حال دریافت دیدگاه‌ها…')}</p>}
        {loadError&&<div><p role="alert">{loadError}</p><button type="button" className="outline" onClick={()=>setRefresh(value=>value+1)}>{t('تلاش دوباره')}</button></div>}
        {ready&&!loadError&&(reviews.length?reviews.map(review=><AnimatedCard className="review-item" key={review.id}>
          <div className="review-meta"><strong>{review.name}</strong><time dateTime={review.date}>{new Date(review.date).toLocaleDateString('fa-IR')}</time></div>
          <div className="review-stars" aria-label={`${formatFaNumber(review.rating,0)} از ۵`}>{[1,2,3,4,5].map(value=><Star key={value} size={17} fill={value<=review.rating?'currentColor':'none'}/>)}</div><p>{review.body}</p>
        </AnimatedCard>):<p className="review-empty">{t('هنوز دیدگاهی ثبت نشده؛ اولین نفر باشید.')}</p>)}
      </AnimatedGroup>
      <form className="form review-form" onSubmit={submit}>
        <h3><TextRoll>{t('تجربه خریدتان را بنویسید')}</TextRoll></h3>
        <fieldset disabled={busy}><legend>{t('امتیاز شما')}</legend><div className="review-stars">{[1,2,3,4,5].map(value=><label key={value} className="review-star"><input type="radio" name="rating" value={value} checked={rating===value} onChange={()=>setRating(value)} required aria-label={`${formatFaNumber(value,0)} ستاره`}/><Star size={29} fill={value<=rating?'currentColor':'none'}/></label>)}</div></fieldset>
        <label className="diba-floating-field"><input placeholder=" " required maxLength={60} value={name} disabled={busy} onChange={event=>setName(event.target.value)}/><span className="diba-floating-label">{t('نام')}</span></label>
        <label className="diba-floating-field"><textarea placeholder=" " required maxLength={1000} rows={4} value={body} disabled={busy} onChange={event=>setBody(event.target.value)}/><span className="diba-floating-label">{t('متن دیدگاه')}</span></label>
        <button className="primary" disabled={busy}>{t(busy?'در حال ثبت…':'ثبت دیدگاه')}</button>
        <small>{t('برای ثبت دیدگاه وارد حساب خود شوید. دیدگاه‌ها پس از تأیید مدیر منتشر می‌شوند.')}</small>
        <p role="status" aria-live="polite">{t(message)}</p>
        {needsLogin&&<Link className="outline" href="/account">{t('ورود به حساب کاربری')}</Link>}
      </form>
    </div>
  </AnimatedSection>;
}
