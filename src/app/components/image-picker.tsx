'use client';

import {useId,useRef,useState} from 'react';
import Image from 'next/image';
import {ImagePlus,Upload,Check} from 'lucide-react';
import {Dialog,DialogHeader,DialogTitle,DialogClose,DialogContent} from '@/components/core/dialog';
import {cats} from '../lib/catalog';
import {formatFaNumber} from '../lib/format';
import {isImagePath} from '../lib/media-path';
import {storeApi} from '../lib/server-api';
import './admin-content.css';

type MediaItem={id:string;url:string;name:string;mimeType?:string;width?:number;height?:number;size?:number;createdAt?:string};
const builtIns:MediaItem[]=[
  {id:'logo',url:'/images/diba-rozh.png',name:'لوگوی دیبارژ'},
  ...(['special','winter','desktop-special','desktop-winter','desktop-sale'] as const).map((name,index)=>({id:name,url:`/images/banners/${name}.webp`,name:['بنر فروش ویژه موبایل','بنر زمستانی موبایل','بنر دسکتاپ فروش ویژه','بنر دسکتاپ زمستان','بنر دسکتاپ حراج'][index]})),
  ...cats.map(([id,name,file])=>({id:`category-${id}`,url:`/images/categories/${file}`,name:`دسته‌بندی ${name}`})),
  {id:'collection',url:'/images/collections/accessories.webp',name:'تصویر مجموعه اکسسوری'},
  {id:'instagram',url:'/images/social/instagram.webp',name:'نشان اینستاگرام'},
  {id:'rubika',url:'/images/social/rubika.png',name:'نشان روبیکا'},
  ...['google-maps','neshan','balad'].map((name,index)=>({id:`map-${name}`,url:`/images/maps/${name}.webp`,name:['نشان گوگل مپ','نشان نشان','نشان بلد'][index]})),
];

type Props={label:string;value:string;onChange:(value:string)=>void;onReset?:()=>void;optional?:boolean;disabled?:boolean;onBusyChange?:(busy:boolean)=>void};

export default function ImagePicker({label,value,onChange,onReset,optional=false,disabled=false,onBusyChange}:Props){
  const inputRef=useRef<HTMLInputElement>(null),descriptionId=useId();
  const [open,setOpen]=useState(false),[items,setItems]=useState<MediaItem[]>([]),[loading,setLoading]=useState(false),[uploading,setUploading]=useState(false),[query,setQuery]=useState(''),[notice,setNotice]=useState(''),[error,setError]=useState('');
  const all=[...items,...builtIns].filter(item=>!query.trim()||item.name.toLocaleLowerCase().includes(query.trim().toLocaleLowerCase()));
  const refresh=async()=>{
    setOpen(true);setLoading(true);setError('');
    try{const response=await storeApi<{items:MediaItem[]}>('admin/media');setItems(response.items);}
    catch(e){setError((e as Error).message||'دریافت تصاویر بارگذاری‌شده ناموفق بود.');}
    finally{setLoading(false);}
  };
  const upload=async(file:File)=>{
    setError('');setNotice('');
    if(!['image/jpeg','image/png','image/webp'].includes(file.type)){setError('فقط تصویر JPEG، PNG یا WebP قابل انتخاب است.');return;}
    if(file.size>15*1024*1024){setError('حجم تصویر باید حداکثر ۱۵ مگابایت باشد.');return;}
    setUploading(true);onBusyChange?.(true);
    try{
      const data=new FormData();data.append('file',file);
      const response=await fetch('/api/store/admin/media',{method:'POST',credentials:'same-origin',body:data});
      const result=await response.json();
      if(!response.ok)throw Error(result.error||'بارگذاری تصویر ناموفق بود.');
      if(!result.item||!isImagePath(result.item.url))throw Error('پاسخ بارگذاری تصویر معتبر نیست.');
      setItems(current=>[result.item,...current.filter(item=>item.id!==result.item.id)]);
      onChange(result.item.url);setOpen(false);setNotice('تصویر بارگذاری و انتخاب شد؛ برای اعمال در سایت، تغییرات این بخش را ذخیره کنید.');
    }catch(e){setError((e as Error).message||'ارتباط با سرور برقرار نشد. دوباره تلاش کنید.');}
    finally{setUploading(false);onBusyChange?.(false);if(inputRef.current)inputRef.current.value='';}
  };
  return <div className="admin-image-picker" aria-busy={uploading}>
    <span className="admin-image-label">{label}</span>
    <div className="admin-image-current">
      {isImagePath(value)?<Image src={value} alt={`پیش‌نمایش ${label}`} width={160} height={160} unoptimized/>:<span className="admin-image-empty"><ImagePlus size={28}/>تصویری انتخاب نشده</span>}
      <div className="admin-image-actions">
        <button type="button" className="outline" disabled={disabled||uploading} onClick={()=>inputRef.current?.click()}><Upload size={17}/>{uploading?'در حال بارگذاری…':'بارگذاری عکس'}</button>
        <button type="button" className="outline" disabled={disabled||uploading} aria-haspopup="dialog" onClick={refresh}><ImagePlus size={17}/>انتخاب از تصاویر موجود</button>
        {optional&&value&&<button type="button" className="outline" disabled={disabled||uploading} onClick={()=>onChange('')}>حذف تصویر</button>}
        {onReset&&<button type="button" className="outline" disabled={disabled||uploading} onClick={onReset}>بازگردانی تصویر پیش‌فرض</button>}
      </div>
    </div>
    <input ref={inputRef} className="admin-file-input" type="file" accept="image/jpeg,image/png,image/webp" aria-label={`بارگذاری ${label}`} aria-describedby={descriptionId} disabled={disabled||uploading} onChange={event=>{const file=event.target.files?.[0];if(file)void upload(file);}}/>
    <small id={descriptionId}>JPEG، PNG یا WebP؛ حداکثر ۱۵ مگابایت. تصویر پس از ذخیرهٔ این بخش روی سایت اعمال می‌شود.</small>
    {notice&&<p className="admin-image-notice" role="status">{notice}</p>}
    {error&&!open&&<p className="admin-image-error" role="alert">{error}</p>}
    {open&&<Dialog onClose={()=>{if(!uploading)setOpen(false)}}>
      <DialogHeader><DialogTitle>انتخاب تصویر برای {label}</DialogTitle><DialogClose/></DialogHeader>
      <DialogContent className="image-picker-browser">
        <label className="diba-floating-field"><input placeholder=" " value={query} onChange={event=>setQuery(event.target.value)}/><span className="diba-floating-label">جستجو در تصاویر</span></label>
        <button type="button" className="primary" disabled={uploading} onClick={()=>inputRef.current?.click()}><Upload size={17}/>{uploading?'در حال بارگذاری…':'بارگذاری عکس جدید'}</button>
        {loading&&<p role="status">در حال دریافت تصاویر بارگذاری‌شده…</p>}
        {error&&<div role="alert"><p className="admin-image-error">{error}</p><button type="button" className="outline" onClick={refresh}>تلاش مجدد</button></div>}
        <p>{formatFaNumber(all.length,0)} تصویر</p>
        <div className="image-picker-grid">{all.map(item=><button type="button" key={item.id} className={value===item.url?'image-picker-choice selected':'image-picker-choice'} aria-pressed={value===item.url} disabled={uploading} onClick={()=>{onChange(item.url);setOpen(false);setNotice('تصویر انتخاب شد؛ تغییرات این بخش را ذخیره کنید.')}}>
          <Image src={item.url} alt="" width={160} height={160} unoptimized/>
          <span>{item.name}</span>{value===item.url&&<Check size={18} aria-hidden="true"/>}
        </button>)}</div>
        {!all.length&&!loading&&<p>تصویری مطابق جستجو پیدا نشد.</p>}
      </DialogContent>
    </Dialog>}
  </div>
}
