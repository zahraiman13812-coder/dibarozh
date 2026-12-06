'use client';

import {useEffect,useState,type FormEvent} from 'react';
import Link from 'next/link';
import {Package,Download,Truck} from 'lucide-react';
import {formatFaCurrency,formatFaNumber} from '@/app/lib/format';
import {TextRoll} from '@/components/core/text-roll';
import {AnimatedGroup} from '@/components/core/animated-group';
import {AnimatedBox,AnimatedSection,AnimatedCard} from '@/components/core/animated-box';
import {useSiteContent} from './components/site-content';
import StoreImage from './components/store-image';
import {storeApi} from './lib/server-api';
import {matchesProduct} from './lib/shopping.mjs';
import type {Pack} from './components/wholesale-pack-admin';
import {packQuantityValid} from './lib/wholesale-packs.mjs';

type Product={id:string;name:string;image:string;price:number;cat:string};
type SavedRequest={id:string;date:string;shop:string;phone:string;city:string;note:string;status?:string;lines:{name:string;size:string;color:string;qty:number;unit:number;units?:number}[];total:number};
const money=(value:number)=>formatFaCurrency(value);

export default function Wholesale({products,cats,selectedId}:{products:Product[];cats:string[][];sizes:string[];colors:string[];selectedId:string}){
  const {t}=useSiteContent();
  const [shopping,setShopping]=useState(false),[busy,setBusy]=useState(false);
  const [packs,setPacks]=useState<Record<string,Pack>>({}),[ready,setReady]=useState(false);
  const [error,setError]=useState(''),[refresh,setRefresh]=useState(0);
  const [category,setCategory]=useState(''),[query,setQuery]=useState(''),[qty,setQty]=useState(1);
  const [shop,setShop]=useState(''),[phone,setPhone]=useState(''),[city,setCity]=useState(''),[note,setNote]=useState('');
  const [message,setMessage]=useState(''),[saved,setSaved]=useState<SavedRequest[]>([]);

  useEffect(()=>{
    let active=true;
    storeApi<Record<string,Pack>>('wholesale/packs')
      .then(value=>{if(active){setPacks(value);setReady(true);setError('');}})
      .catch(cause=>{if(active)setError((cause as Error).message);});
    return()=>{active=false;};
  },[refresh]);

  const available=products.filter(product=>packs[product.id]?.enabled);
  const selected=available.find(product=>product.id===selectedId);
  const pack=selected?packs[selected.id]:undefined;
  const valid=!!pack&&packQuantityValid(qty,pack.stock);
  const filtered=available.filter(product=>(!category||product.cat===category)&&matchesProduct(product.name,query));

  function download(request:SavedRequest){
    const body=[`پیش‌فاکتور همکاری دیبارژ #${request.id}`,request.date,request.shop,request.phone,request.city,
      ...request.lines.map(line=>`${line.name} | ${line.size} | ${line.color} | ${formatFaNumber(line.qty,0)} × ${money(line.unit)}`),
      `جمع: ${money(request.total)}`,request.note,'این درخواست نیازمند تأیید فروشنده است؛ موجودی رزرو و وجهی پرداخت نشده است.'].join('\n');
    const url=URL.createObjectURL(new Blob(['\uFEFF',body],{type:'text/plain;charset=utf-8'}));
    const anchor=document.createElement('a');anchor.href=url;anchor.download='diba-wholesale-'+request.id+'.txt';anchor.click();
    window.setTimeout(()=>URL.revokeObjectURL(url),1000);
  }

  async function submit(event:FormEvent<HTMLFormElement>){
    event.preventDefault();
    if(busy||!valid||!selected||!shop.trim()||!phone.trim()||!city.trim())return;
    setBusy(true);setMessage('');
    try{
      const request=await storeApi<SavedRequest>('wholesale-requests','POST',{productId:selected.id,qty,shop:shop.trim(),phone:phone.trim(),city:city.trim(),note:note.trim()});
      setSaved(previous=>[request,...previous]);
      setMessage('درخواست همکاری برای فروشگاه ثبت شد. پیش‌فاکتور را از بخش پایین دریافت کنید؛ نهایی‌شدن سفارش نیازمند تأیید فروشنده است.');
    }catch(cause){setMessage((cause as Error).message);}
    finally{setBusy(false);}
  }

  return <div className="wholesale">
    <AnimatedSection className="wholesale-intro panel"><Package size={42}/><div><h2><TextRoll>{t('خرید عمده از دیبارژ')}</TextRoll></h2><p>{t('سفارش به صورت جین؛ ترکیب و قیمت هر جین توسط فروشگاه تعیین می‌شود.')}</p></div></AnimatedSection>
    {!selectedId&&!shopping&&<AnimatedSection className="panel wholesale-guide"><h2><TextRoll>{t('همکاری با فروشگاه‌ها و بوتیک‌ها')}</TextRoll></h2><p>{t('محصولات همکاری به صورت جین عرضه می‌شوند. تعداد قطعات، ترکیب سایز و رنگ و قیمت هر جین در صفحه محصول مشخص است.')}</p><ol><li>{t('محصول و تعداد جین مورد نیاز را انتخاب کنید.')}</li><li>{t('اطلاعات فروشگاه خود را وارد کنید و درخواست همکاری ثبت کنید.')}</li><li>{t('پس از دریافت پیش‌فاکتور، برای تأیید موجودی، هزینه ارسال و نهایی کردن خرید با فروشنده هماهنگ کنید.')}</li></ol><button className="primary" onClick={()=>setShopping(true)}>{t('خرید و مشاهده محصولات همکاری')}</button></AnimatedSection>}
    <p className="message">{t('درخواست برای مدیر فروشگاه ثبت می‌شود؛ پیش‌فاکتور به معنی پرداخت یا رزرو موجودی نیست.')}</p>
    {error&&<div><p role="alert">{error}</p><button className="outline" type="button" onClick={()=>setRefresh(value=>value+1)}>{t('تلاش دوباره')}</button></div>}
    {!ready&&!error&&<p role="status">{t('در حال دریافت محصولات همکاری…')}</p>}
    {ready&&!selectedId&&shopping&&<>
      <div className="wholesale-filter"><input aria-label={t('جستجوی محصول عمده')} placeholder={t('جستجوی محصول')} value={query} onChange={event=>setQuery(event.target.value)}/><select aria-label={t('دسته‌بندی')} value={category} onChange={event=>setCategory(event.target.value)}><option value="">{t('همه دسته‌بندی‌ها')}</option>{cats.map(item=><option key={item[0]} value={item[0]}>{t(item[1])}</option>)}</select></div>
      <AnimatedGroup preset="scale" className="wholesale-grid">{filtered.map(product=>{const value=packs[product.id];return <AnimatedCard className="product reference-product wholesale-card" key={product.id}>
        <div className="reference-product-media"><Link className="reference-product-image" href={`/wholesale/${product.id}`}><StoreImage src={product.image} alt={product.name}/></Link><Link className="product-delivery" href="/shipping" aria-label={t('ارسال سفارش')}><Truck size={21} strokeWidth={1.5}/></Link></div>
        <Link className="reference-product-title" href={`/wholesale/${product.id}`} title={product.name}><h3>{product.name}</h3></Link><p className="wholesale-pack-summary">{formatFaNumber(value.units,0)} {t('عدد در هر جین')} · {value.stock>0?t('موجود'):t('ناموجود')}</p>
        <div className="product-price"><div className="price-current"><strong>{formatFaNumber(value.price,0)}</strong><span>{t('تومان')}</span></div><small className="wholesale-price-caption">{t('قیمت هر جین')}</small></div>
      </AnimatedCard>;})}</AnimatedGroup>
      {!filtered.length&&<p>{t(available.length?'محصولی با این فیلترها پیدا نشد.':'هنوز محصول همکاری فعال نشده است.')}</p>}
    </>}
    {selectedId&&<>
      <Link className="outline" href="/wholesale" onClick={()=>setShopping(true)}>{t('بازگشت به محصولات همکاری')}</Link>
      {ready&&(!selected||!pack)&&<p>{t('این محصول برای همکاری فعال نیست.')}</p>}
      {selected&&pack&&<AnimatedSection className="section panel wholesale-order">
        <AnimatedBox className="wholesale-selected"><StoreImage src={selected.image} alt={selected.name}/><div><h3><TextRoll>{selected.name}</TextRoll></h3><p>{money(pack.price)} / {t('جین')}</p><p>{formatFaNumber(pack.units,0)} {t('عدد در جین')} · {t('موجودی')} {formatFaNumber(pack.stock,0)} {t('جین')}</p><p>{pack.description}</p></div></AnimatedBox>
        <form className="form" onSubmit={submit}>
          <label className="diba-floating-field"><input placeholder=" " type="number" min="1" max={pack.stock} step="1" required value={qty||''} disabled={busy} onChange={event=>setQty(Number(event.target.value))}/><span className="diba-floating-label">{t('تعداد جین')}</span></label>
          <AnimatedBox className="wholesale-total"><span>{t('تعداد قطعه')}: {formatFaNumber(qty*pack.units,0)}</span><strong>{money(qty*pack.price)}</strong></AnimatedBox>
          <label className="diba-floating-field"><input placeholder=" " required maxLength={120} value={shop} disabled={busy} onChange={event=>setShop(event.target.value)}/><span className="diba-floating-label">{t('نام فروشگاه')}</span></label>
          <label className="diba-floating-field"><input placeholder=" " type="tel" inputMode="tel" minLength={11} maxLength={20} autoComplete="tel" required value={phone} disabled={busy} onChange={event=>setPhone(event.target.value)}/><span className="diba-floating-label">{t('شماره همراه')}</span></label>
          <label className="diba-floating-field"><input placeholder=" " required maxLength={120} value={city} disabled={busy} onChange={event=>setCity(event.target.value)}/><span className="diba-floating-label">{t('شهر')}</span></label>
          <label className="diba-floating-field"><textarea placeholder=" " maxLength={2000} value={note} disabled={busy} onChange={event=>setNote(event.target.value)}/><span className="diba-floating-label">{t('توضیحات')}</span></label>
          <button className="primary" disabled={!valid||busy}>{t(busy?'در حال ثبت…':'ثبت درخواست همکاری')}</button>
        </form>
        <p role="status" aria-live="polite">{t(message)}</p>
      </AnimatedSection>}
    </>}
    {saved.length>0&&<AnimatedSection className="section panel"><h2><TextRoll>{t('پیش‌فاکتور درخواست‌های ثبت‌شده')}</TextRoll></h2>{saved.map(request=><AnimatedBox className="wholesale-total" key={request.id}><div><strong>{request.shop}</strong><p>{request.date} · {t('شماره درخواست')}: <bdi>{request.id.slice(-8)}</bdi></p></div><strong>{money(request.total)}</strong><button className="outline" onClick={()=>download(request)}><Download size={17}/>{t('دریافت پیش‌فاکتور')}</button></AnimatedBox>)}</AnimatedSection>}
  </div>;
}
