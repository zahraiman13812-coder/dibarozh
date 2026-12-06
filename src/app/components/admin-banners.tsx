'use client';

import Link from 'next/link';
import {ArrowUp,ArrowDown,Plus,Trash2,ExternalLink} from 'lucide-react';
import ImagePicker from './image-picker';
import {formatFaNumber} from '../lib/format';
import {isBannerHref,type SiteBanner} from '../lib/site-banners';

type Props={banners:SiteBanner[];onChange:(banners:SiteBanner[])=>void;onBusyChange:(busy:boolean)=>void;disabled?:boolean};

export default function AdminBanners({banners,onChange,onBusyChange,disabled=false}:Props){
  const update=(id:string,patch:Partial<SiteBanner>)=>onChange(banners.map(banner=>banner.id===id?{...banner,...patch}:banner));
  const move=(index:number,offset:number)=>{const next=[...banners];[next[index],next[index+offset]]=[next[index+offset],next[index]];onChange(next);};
  return <section className="panel form admin-banners">
    <div className="admin-banners-heading"><div><h2>بنرهای سایت</h2><p>برای هر بنر، عکس موبایل و دسکتاپ، عنوان و صفحهٔ مقصد را تعیین کنید. ترتیب زیر همان ترتیب نمایش در صفحهٔ اصلی است.</p></div><span className="admin-banner-count">{formatFaNumber(banners.filter(banner=>banner.enabled).length,0)} بنر فعال</span></div>
    {!banners.length&&<p className="admin-empty-texts">بنری ثبت نشده است. برای نمایش تصویر در بالای صفحهٔ اصلی، یک بنر اضافه کنید.</p>}
    {banners.map((banner,index)=><article className="admin-banner-editor" data-banner-id={banner.id} key={banner.id}>
      <div className="admin-banner-header"><h3>بنر {formatFaNumber(index+1,0)}: {banner.title||'بدون عنوان'}</h3><label className="check"><input type="checkbox" checked={banner.enabled} disabled={disabled} onChange={event=>update(banner.id,{enabled:event.target.checked})}/>نمایش این بنر در سایت</label></div>
      <div className="admin-banner-fields">
        <label className="diba-floating-field"><input placeholder=" " maxLength={200} required value={banner.title} disabled={disabled} onChange={event=>update(banner.id,{title:event.target.value})}/><span className="diba-floating-label">عنوان و متن جایگزین عکس</span></label>
        <label className="diba-floating-field"><input placeholder="/shop" dir="ltr" maxLength={2000} required value={banner.href} disabled={disabled} onChange={event=>update(banner.id,{href:event.target.value})}/><span className="diba-floating-label">پیوند صفحهٔ مقصد در سایت</span></label>
      </div>
      <small>نشانی مقصد را از صفحات همین سایت وارد کنید؛ مثلاً <bdi>/shop</bdi> یا <bdi>/shop?sale=1</bdi>.</small>
      <div className="admin-banner-images">
        <ImagePicker label={`عکس دسکتاپ بنر ${formatFaNumber(index+1,0)}`} value={banner.desktopImage} disabled={disabled} onBusyChange={onBusyChange} onChange={desktopImage=>update(banner.id,{desktopImage})}/>
        <ImagePicker label={`عکس موبایل بنر ${formatFaNumber(index+1,0)}`} value={banner.mobileImage} disabled={disabled} onBusyChange={onBusyChange} onChange={mobileImage=>update(banner.id,{mobileImage})}/>
      </div>
      <div className="admin-inline-actions">
        <button type="button" className="outline" disabled={disabled||index===0} onClick={()=>move(index,-1)} aria-label={`جابه‌جایی بنر ${formatFaNumber(index+1,0)} به بالا`}><ArrowUp size={16}/>بالاتر</button>
        <button type="button" className="outline" disabled={disabled||index===banners.length-1} onClick={()=>move(index,1)} aria-label={`جابه‌جایی بنر ${formatFaNumber(index+1,0)} به پایین`}><ArrowDown size={16}/>پایین‌تر</button>
        {isBannerHref(banner.href)&&<Link className="outline" href={banner.href} target="_blank" rel="noopener noreferrer"><ExternalLink size={16}/>مشاهده مقصد</Link>}
        <button type="button" className="outline admin-banner-delete" disabled={disabled} onClick={()=>onChange(banners.filter(item=>item.id!==banner.id))}><Trash2 size={16}/>حذف بنر</button>
      </div>
    </article>)}
    <button type="button" className="primary admin-add-banner" disabled={disabled||banners.length>=20} onClick={()=>onChange([...banners,{id:`banner-${crypto.randomUUID()}`,title:'بنر جدید',desktopImage:'/images/banners/desktop-special.webp',mobileImage:'/images/banners/special.webp',href:'/shop',enabled:false}])}><Plus size={18}/>افزودن بنر</button>
    <p className="admin-banner-help">حداکثر ۲۰ بنر قابل ثبت است. بنر جدید تا زمانی که نمایش آن را فعال و تغییرات را ذخیره نکنید، منتشر نمی‌شود.</p>
  </section>;
}
