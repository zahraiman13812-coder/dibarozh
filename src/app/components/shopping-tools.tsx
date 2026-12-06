'use client';
import {formatFaCurrency} from '@/app/lib/format';
import {TextRoll} from '@/components/core/text-roll';

import {Dialog,DialogContent,DialogHeader,DialogTitle,DialogClose,DialogTrigger} from '@/components/core/dialog';
import {Carousel,CarouselContent,CarouselItem,CarouselNavigation,CarouselIndicator} from '@/components/core/carousel';
import {AnimatedBackground} from '@/components/core/animated-background';
import {AnimatedGroup} from '@/components/core/animated-group';
import {AnimatedSection} from '@/components/core/animated-box';
import {storeApi} from '../lib/server-api';
import {useSiteContent} from './site-content';
import CartPurchaseControl from './cart-purchase-control';
import StoreImage from './store-image';
import Link from 'next/link';
import {useEffect,useState} from 'react';
import type {ReactNode} from 'react';
import {Search,Maximize2,Minus,Plus} from 'lucide-react';
import {matchesProduct} from '../lib/shopping.mjs';
import {fieldsFor,chartFor,measurementLabels,type CatalogProduct} from '../lib/catalog';
export type Product={id:string;cat:string;name:string;image:string;price:number;desc:string;images?:string[]};
const money=(n:number)=>formatFaCurrency(n);
export function Modal({title,close,children}:{title:string;close:()=>void;children:ReactNode}){const {t}=useSiteContent();return <Dialog onClose={close}><DialogHeader><DialogTitle>{t(title)}</DialogTitle><DialogClose label={t('بستن')}/></DialogHeader><DialogContent>{children}</DialogContent></Dialog>}
export function LiveSearch({products,open}:{products:Product[];open:boolean}){const {t}=useSiteContent();const [q,setQ]=useState(''),[focus,setFocus]=useState(false);const hits=q.trim()?products.filter(p=>matchesProduct(p.name,q)).slice(0,5):[];return <form className={'search live-search '+(open?'open':'')} action="/shop" onFocus={()=>setFocus(true)} onBlur={e=>{if(!e.currentTarget.contains(e.relatedTarget))setFocus(false)}} onKeyDown={e=>{if(e.key==='Escape')setFocus(false)}}><input name="q" value={q} onChange={e=>{setQ(e.target.value);setFocus(true)}} placeholder={t("دنبال چه چیزی می‌گردید؟")} aria-label={t("جستجو")} autoComplete="off"/><button aria-label={t("جستجو")}><Search size={21}/></button>{focus&&q.trim()&&<div className="search-results"><p role="status">{hits.length?`${hits.length.toLocaleString('fa')} پیشنهاد`:t("محصولی پیدا نشد")}</p>{hits.map(p=><Link key={p.id} href={`/product/${p.id}`} onClick={()=>{setFocus(false);setQ('')}}><StoreImage src={p.image} alt=""/><span>{p.name}<small>{money(p.price)}</small></span></Link>)}<button type="submit" className="outline full">{""+t("مشاهده همه نتایج")+""}</button></div>}</form>}
export function Gallery({product}:{product:Product}){const {t}=useSiteContent();const images=Array.from(new Set([product.image,...(product.images||[])])).slice(0,21),[index,setIndex]=useState(0),[zoom,setZoom]=useState(false),[scale,setScale]=useState(1);const select=(i:number)=>{setIndex(i);setScale(1)};return <div className="product-gallery"><Carousel index={index} count={images.length} onIndexChange={select}><CarouselContent>{images.map((image,i)=><CarouselItem key={image} value={i}><DialogTrigger className="gallery-main" onClick={()=>{setZoom(true);setScale(1)}} label={t('بزرگ‌نمایی تصویر')}><StoreImage className="detail-photo" sizes="(max-width: 768px) 100vw, 50vw" src={image} alt={product.name}/><span><Maximize2 size={18}/> {t('بزرگ‌نمایی')}</span></DialogTrigger></CarouselItem>)}</CarouselContent><CarouselNavigation alwaysShow/><CarouselIndicator/></Carousel>{images.length>1&&<AnimatedBackground as="div" enableHover className="gallery-thumbs">{images.map((image,i)=><button type="button" key={image} aria-label={`تصویر ${i+1}`} aria-pressed={index===i} onClick={()=>select(i)}><StoreImage src={image} alt=""/></button>)}</AnimatedBackground>}{zoom&&<Modal title={product.name} close={()=>setZoom(false)}><div className="zoom-controls"><button className="outline" onClick={()=>setScale(s=>Math.max(1,s-.5))} disabled={scale===1} aria-label={t('کوچک‌نمایی')}><Minus/></button><span>{scale}×</span><button className="outline" onClick={()=>setScale(s=>Math.min(3,s+.5))} disabled={scale===3} aria-label={t('بزرگ‌نمایی')}><Plus/></button></div><Carousel index={index} count={images.length} onIndexChange={select}><CarouselContent swipe={scale===1}>{images.map((image,i)=><CarouselItem key={image} value={i}><div className="zoom-frame"><StoreImage src={image} alt={product.name} sizes="100vw" style={{width:`${scale*100}%`,maxWidth:'none'}}/></div></CarouselItem>)}</CarouselContent><CarouselNavigation alwaysShow/><CarouselIndicator/></Carousel></Modal>}</div>}
export function QuickView({product,sizes,colors,close,add,quantity,adjust,available,initialSize,initialColor,onSelectionChange,loading=false}:{
  product:Product;
  sizes:string[];
  colors:string[];
  close:()=>void;
  add:(size:string,color:string)=>void;
  quantity:(size:string,color:string)=>number;
  adjust:(size:string,color:string,delta:1|-1)=>void;
  available:(size:string,color:string)=>number;
  initialSize?:string;
  initialColor?:string;
  onSelectionChange?:(size:string,color:string)=>void;
  loading?:boolean;
}){
  const {t}=useSiteContent();
  const [size,setSize]=useState(initialSize&&sizes.includes(initialSize)?initialSize:sizes[0]||'');
  const [color,setColor]=useState(initialColor&&colors.includes(initialColor)?initialColor:colors[0]||'');
  const select=(nextSize:string,nextColor:string)=>{
    setSize(nextSize);
    setColor(nextColor);
    onSelectionChange?.(nextSize,nextColor);
  };
  return <Modal title={t("مشاهده سریع محصول")} close={close}>
    <div className="quick-grid"><Gallery product={product}/><div className="form">
      <h3><TextRoll>{product.name}</TextRoll></h3>
      <strong>{money(product.price)}</strong><p>{product.desc}</p>
      <label className="diba-floating-field"><select value={size} onChange={event=>select(event.target.value,color)}>{sizes.map(value=><option key={value}>{value}</option>)}</select><span className="diba-floating-label">{t("سایز")}</span></label>
      <label className="diba-floating-field"><select value={color} onChange={event=>select(size,event.target.value)}>{colors.map(value=><option key={value} value={value}>{t(value)}</option>)}</select><span className="diba-floating-label">{t("رنگ")}</span></label>
      <CartPurchaseControl productName={product.name} quantity={quantity(size,color)} available={size&&color?available(size,color):0} loading={loading} onAdd={()=>add(size,color)} onChange={delta=>adjust(size,color,delta)}/>
      <Link className="outline full" href={`/product/${product.id}?${new URLSearchParams({size,color}).toString()}`} onClick={close}>{t("جزئیات کامل محصول")}</Link>
    </div></div>
  </Modal>;
}
export function SizeFinder({product,onSelect}:{product:CatalogProduct;onSelect:(size:string)=>void}){const {t}=useSiteContent();const [open,setOpen]=useState(false),[values,setValues]=useState<Record<string,string>>({}),[result,setResult]=useState<string|null>(null),[submitted,setSubmitted]=useState(false);const fields=fieldsFor(product);useEffect(()=>{if(open)storeApi<{measurements?:Record<string,number>}>('customer/data').then(d=>{if(d.measurements)setValues(Object.fromEntries(Object.entries(d.measurements).map(([k,v])=>[k,String(v)])))}).catch(()=>{})},[open]);if(!fields.length)return null;return <><button className="outline" onClick={()=>setOpen(true)}>{""+t("سایز مناسب من چیست؟")+""}</button>{open&&<Modal title={t("راهنمای هوشمند سایز")} close={()=>setOpen(false)}><form className="form" onSubmit={e=>{e.preventDefault();setResult(chartFor(product).find(row=>fields.every(k=>Number(values[k])>0&&Number(values[k])<=(row.limits[k]??0)))?.size??null);setSubmitted(true)}}><p>{""+t("اندازه‌ها را به سانتی‌متر وارد کنید.")+" "}{product.sizeChart?t("بر اساس جدول ثبت‌شده محصول"):t("جدول فعلی نمونه و تقریبی است.")}</p>{fields.map(k=><label key={k}>{t(measurementLabels[k])}<input type="number" inputMode="decimal" min="1" max="250" step="0.1" required value={values[k]||''} onChange={e=>{setValues(v=>({...v,[k]:e.target.value}));setSubmitted(false)}}/></label>)}<button className="primary">{""+t("محاسبه سایز پیشنهادی")+""}</button>{submitted&&<p className="message" role="status">{result?`سایز پیشنهادی: ${result} (تقریبی)`:t("اندازه شما خارج از جدول است؛ با پشتیبانی تماس بگیرید.")}</p>}{submitted&&result&&<button type="button" className="outline" onClick={()=>{onSelect(result);setOpen(false)}}>{""+t("انتخاب سایز")+" "}{result}</button>}</form></Modal>}</>}

const looks=[{title:'استایل روزمره',image:'/images/categories/set.webp',cats:['kat','jeans','sneakers']},{title:'استایل زمستانی',image:'/images/categories/winter.webp',cats:['winter','jeans','sneakers']},{title:'استایل رسمی',image:'/images/categories/shomiz.webp',cats:['shomiz','fabric-pants','kat']}];
export function StyleGallery({products}:{products:Product[]}){const {t}=useSiteContent();const [selected,setSelected]=useState(0);const look=looks[selected];return <AnimatedSection className="section style-gallery"><div className="section-title"><div><span className="eyebrow">{""+t("DIBAROJ LOOKBOOK")+""}</span><h2><TextRoll>{""+t("گالری استایل دیبارژ")+""}</TextRoll></h2></div></div><AnimatedBackground as="div" enableHover className="look-tabs">{looks.map((l,i)=><button key={l.title} className={selected===i?'current':'outline'} aria-pressed={selected===i} onClick={()=>setSelected(i)}>{t(l.title)}</button>)}</AnimatedBackground><div className="look-grid"><StoreImage className="look-image" sizes="(max-width: 768px) 100vw, 50vw" src={look.image} alt={t(look.title)}/><div><h3><TextRoll>{""+t("این استایل را بساز")+""}</TextRoll></h3><AnimatedGroup preset="box" className="look-products">{look.cats.map(cat=>products.find(p=>p.cat===cat)).filter((p):p is Product=>Boolean(p)).map(p=><Link key={p.id} href={`/product/${p.id}`}><StoreImage src={p.image} alt=""/><span>{p.name}<small>{money(p.price)}</small></span></Link>)}</AnimatedGroup></div></div></AnimatedSection>}
