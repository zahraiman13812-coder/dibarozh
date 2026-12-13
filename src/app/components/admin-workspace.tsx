'use client';

import {useEffect,useRef,useState} from 'react';
import Link from 'next/link';
import {LayoutDashboard,Package,ShoppingBag,FileText,Link2,Settings,Users,Handshake,MessageSquare,ExternalLink,Images,Menu,X,Bell} from 'lucide-react';
import {TextRoll} from '@/components/core/text-roll';
import {AnimatedBackground} from '@/components/core/animated-background';
import {AnimatedSection,AnimatedCard} from '@/components/core/animated-box';
import {formatFaCurrency,formatFaNumber} from '@/app/lib/format';
import AdminExtras from './admin-extras';
import AdminOperations,{operationTabs} from './admin-operations';
import {AdminCatalog} from './catalog-panel';
import ImagePicker from './image-picker';
import AdminBanners from './admin-banners';
import AdminOrders from './admin-orders';
import StaffManagement from './admin-staff-management';
import AdminSupport from './admin-support';
import {AdminSecurityStatus} from './admin-seo';
import {newPaidOrderCount,type AdminOrder} from '../lib/orders';
import {getSiteBanners,getArrivalPromoBanners,isSiteBanner} from '../lib/site-banners';
import {defaultTheme} from '../lib/site-theme';
import {useSiteContent,safeSocialLink,defaults,type SiteContent} from './site-content';
import {textPages,pageImages} from '../lib/text-pages';
import {isImagePath} from '../lib/media-path';
import {storeApi} from '../lib/server-api';
import type {InitialStock} from '../lib/initial-stock.mjs';
import {cats,type CatalogProduct} from '../lib/catalog';
import './admin-content.css';

type Customer={email:string;name:string;phone:string;address:string};
type StoreContact={address:string;published?:boolean;google?:string;neshan?:string;balad?:string};
type Props={role?:'owner'|'products'|'warehouse'|'support'|'site_admin';products:CatalogProduct[];saveProducts:(products:CatalogProduct[],initialStock?:InitialStock[])=>Promise<void>;orders:AdminOrder[];customers:Customer[];ready:boolean;onStatus?:(id:string,status:string)=>void;onDeleted?:(id:string)=>void};
type Review={id:string;productId:string;name:string;body:string;rating:number;status:'pending'|'approved'|'rejected';createdAt:string};
type WholesaleRequest={id:string;shop:string;phone:string;city:string;total:number;note:string;lines:{name:string;qty:number;units?:number;size:string;color:string;price?:number}[];createdAt?:string;status?:string};

const tabs=[['dashboard','داشبورد و عملیات'],['products','همه محصولات'],['edit-product','ویرایش محصول'],['add-product','افزودن محصول'],['categories','دسته‌بندی‌ها'],['merchandising','تخفیف ویژه و تازه‌ها'],['orders','مدیریت سفارش‌ها'],['texts','محتوای صفحات'],['banners','بنرهای سایت'],['links','شبکه‌های اجتماعی'],['contact','تنظیمات فروشگاه'],['customers','مشتریان'],['wholesale-packs','مدیریت جین‌های همکاری'],['wholesale','درخواست‌های همکاری'],['reviews','نظرات مشتریان'],['support-chat','پیام‌های پشتیبانی'],['shipping-settings','ارسال و تعرفه‌ها'],['security','امنیت و ظاهر سایت'],['staff','مدیریت دسترسی و کارکنان']];
const adminGroups=[
  {label:'نمای کلی',ids:['dashboard']},
  {label:'محصولات و انبار',ids:['products','add-product','categories','inventory','merchandising','wholesale-packs']},
  {label:'سفارش‌ها و مشتریان',ids:['orders','customers','wholesale','reviews','support-chat']},
  {label:'بازاریابی و محتوا',ids:['banners','texts','links','coupons']},
  {label:'مالی و تنظیمات',ids:['expenses','shipping-settings','contact','security']},
  {label:'کارکنان و دسترسی‌ها',ids:['staff']},
];
const tabIcons={dashboard:LayoutDashboard,products:Package,'add-product':Package,categories:Package,merchandising:Package,orders:ShoppingBag,texts:FileText,banners:Images,links:Link2,contact:Settings,customers:Users,wholesale:Handshake,reviews:MessageSquare,'support-chat':MessageSquare,security:Settings,staff:Users};
const sections=[['hero','بنر اصلی'],['categories','دسته‌بندی‌ها'],['wholesale','فروش به همکار'],['special','تخفیف‌های ویژه'],['arrivals','تازه‌ها'],['looks','استایل خودت رو بساز'],['brand','معرفی برند']];
const defaultCategories=cats.map(([id,name,file])=>({id,name,image:`/images/categories/${file}`,active:true}));
const socialNetworks=[['instagram','اینستاگرام','https://www.instagram.com/your-shop'],['rubika','روبیکا','https://rubika.ir/your-shop']] as const;
const editableTextPages=textPages.filter(item=>item.id!=='payment');
const reviewStatuses={pending:'در انتظار بررسی',approved:'تأییدشده',rejected:'ردشده'};

  const roleTabs:Record<'owner'|'products'|'warehouse'|'support'|'site_admin',string[]>={
    owner:[...tabs,...operationTabs].map(([id])=>id),
    products:['products','add-product','edit-product','categories','merchandising','wholesale-packs','reviews','banners','texts','links','contact','shipping-settings'],
    warehouse:['inventory'],
    site_admin:['orders','customers','products','add-product','edit-product','inventory','reviews','support-chat'],
    support:['orders','customers','wholesale','reviews','support-chat'],
  };

export default function AdminWorkspace({role='owner',products,saveProducts,orders,customers,ready,onStatus,onDeleted}:Props){
  const visibleTabs=roleTabs[role];
  const newOrderCount=newPaidOrderCount(orders);
  const initialTab=role==='warehouse'?'inventory':(role==='support'||role==='site_admin')?'orders':role==='products'?'products':'dashboard';
  const visibleGroups=adminGroups.map(group=>({...group,ids:group.ids.filter(id=>visibleTabs.includes(id))})).filter(group=>group.ids.length);
  const visibleOptions=[...tabs,...operationTabs].filter(([id])=>visibleTabs.includes(id));
  const {content,save}=useSiteContent();
  const mobileMenu=useRef<HTMLDialogElement>(null);
  const [menuOpen,setMenuOpen]=useState(false);
  useEffect(()=>{
    const desktop=window.matchMedia('(min-width: 901px)');
    const closeOnDesktop=()=>{if(desktop.matches)mobileMenu.current?.close();};
    desktop.addEventListener('change',closeOnDesktop);
    return()=>desktop.removeEventListener('change',closeOnDesktop);
  },[]);
  const [draft,setDraft]=useState<SiteContent>(content),[previousContent,setPreviousContent]=useState(content);
  const [tab,setTab]=useState(initialTab),[editId,setEditId]=useState<string|null>(null),[pageId,setPageId]=useState('home'),[query,setQuery]=useState('');
  const [notice,setNotice]=useState(''),[saving,setSaving]=useState(false),[uploads,setUploads]=useState(0),[loading,setLoading]=useState(false);
  const [storeContact,setStoreContact]=useState<StoreContact>({address:''}),[contactLoaded,setContactLoaded]=useState(false);
  const [currentPassword,setCurrentPassword]=useState(''),[newPassword,setNewPassword]=useState(''),[securityNotice,setSecurityNotice]=useState('');
  const [pendingSupport,setPendingSupport]=useState(0);
  useEffect(()=>{
    if(!visibleTabs.includes('support-chat'))return;
    let active=true;let timer:number|undefined;
    async function refresh(){
      try{const result=await storeApi<{count:number}>('admin/support/pending');if(active)setPendingSupport(result.count);}
      catch{if(active)setPendingSupport(0);}
      finally{if(active)timer=window.setTimeout(refresh,15000);}
    }
    void refresh();return()=>{active=false;window.clearTimeout(timer);};
  },[visibleTabs]);
  const [reviews,setReviews]=useState<Review[]>([]),[requests,setRequests]=useState<WholesaleRequest[]>([]);
  // A background content refresh must not replace unsaved administrator input.
  if(previousContent!==content){
    if(JSON.stringify(draft)===JSON.stringify(previousContent))setDraft(content);
    setPreviousContent(content);
  }
  const dirty=JSON.stringify(draft)!==JSON.stringify(content);
  const uploadingChanged=(uploading:boolean)=>setUploads(current=>Math.max(0,current+(uploading?1:-1)));
  const categories=draft.categoryItems??defaultCategories;
  const banners=getSiteBanners(draft);
  const savedCategories=content.categoryItems??defaultCategories;
  const page=editableTextPages.find(item=>item.id===pageId)??editableTextPages[0];
  const pageOverrides=pageId==='common'?draft.texts:(draft.pageTexts?.[pageId]??{});
  const textKeys=Array.from(new Set([...page.textKeys,...Object.keys(pageOverrides)])).filter(key=>!(['common','contact'].includes(pageId)&&key==='شماره تماس')&&!/آزمایشی/.test(key));
  const filteredTexts=textKeys.filter(text=>!query.trim()||[text,pageOverrides[text]??draft.texts[text]??text].some(value=>value.includes(query.trim())));
  const previewPath=pageId==='product'&&products[0]?`/product/${products[0].id}`:pageId==='category'&&savedCategories[0]?`/category/${savedCategories[0].id}`:page.previewPath;

  useEffect(()=>{
    const params=new URLSearchParams(window.location.search);
    const requested=params.get('tab');
    if(!requested||!visibleTabs.includes(requested))return;
    const timer=window.setTimeout(()=>{setEditId(requested==='edit-product'?params.get('id'):null);setTab(requested);},0);
    return()=>window.clearTimeout(timer);
  },[visibleTabs]);

  useEffect(()=>{
    if(!['contact','reviews','wholesale'].includes(tab))return;
    let active=true;
    const timer=window.setTimeout(()=>{
      setLoading(true);
      if(tab==='contact'){
        setContactLoaded(false);
        storeApi<StoreContact>('admin/contact').then(value=>{if(active){setStoreContact(value);setContactLoaded(true);}}).catch(error=>{if(active)setNotice(error.message);}).finally(()=>{if(active)setLoading(false);});
      }
      if(tab==='reviews')storeApi<{items:Review[]}>('admin/reviews').then(value=>{if(active)setReviews(value.items);}).catch(error=>{if(active)setNotice(error.message);}).finally(()=>{if(active)setLoading(false);});
      if(tab==='wholesale')storeApi<{items:WholesaleRequest[]}>('admin/wholesale-requests').then(value=>{if(active)setRequests(value.items);}).catch(error=>{if(active)setNotice(error.message);}).finally(()=>{if(active)setLoading(false);});
    },0);
    return()=>{active=false;window.clearTimeout(timer);};
  },[tab]);

  const navigate=(id:string)=>{if(!visibleTabs.includes(id))return;setEditId(id==='edit-product'?new URLSearchParams(window.location.search).get('id'):null);setTab(id);setNotice('');if(id!=='edit-product')window.history.pushState({},'',`/admin?tab=${encodeURIComponent(id)}`);};
  const store=async()=>{
    if(saving||uploads>0)return;
    const links={instagram:(draft.links.instagram??'').trim(),rubika:(draft.links.rubika??'').trim()};
    if(!safeSocialLink('instagram',links.instagram)||!safeSocialLink('rubika',links.rubika)){
      setNotice('لینک اینستاگرام باید با https://instagram.com و لینک روبیکا با https://rubika.ir شروع شود.');return;
    }
    if(Object.values(draft.images).some(value=>value&&!isImagePath(value))||categories.some(category=>!category.name.trim()||!isImagePath(category.image))){setNotice('نام دسته‌بندی یا تصویر انتخاب‌شده معتبر نیست.');return;}
    if(draft.arrivalPromoBanners&&(draft.arrivalPromoBanners.length>2||draft.arrivalPromoBanners.some(banner=>!isSiteBanner(banner)))){setNotice('اطلاعات بنرهای تازه‌های دیبارژ معتبر نیست.');return;}
    if(draft.banners&&(draft.banners.length>20||draft.banners.some(banner=>!isSiteBanner(banner))||new Set(draft.banners.map(banner=>banner.id)).size!==draft.banners.length)){setNotice('عنوان، تصویر یا نشانی یکی از بنرها معتبر نیست. نشانی مقصد باید از صفحات همین سایت باشد.');return;}
    setSaving(true);setNotice('');
    const next={...draft,links};
    try{await save(next);setDraft(next);setNotice('تغییرات ذخیره شد و در سایت قابل مشاهده است.');}
    catch(error){setNotice((error as Error).message||'ذخیره‌سازی ناموفق بود. تغییرات شما در فرم باقی مانده است.');}
    finally{setSaving(false);}
  };
  const field=(kind:'texts'|'images'|'links',key:string,value:string)=>setDraft(current=>({...current,[kind]:{...current[kind],[key]:value}}));
  const resetField=(kind:'texts'|'images'|'links',key:string)=>setDraft(current=>{const values={...current[kind]};delete values[key];return {...current,[kind]:values};});
  const editText=(key:string,value:string)=>{
    if(pageId==='common'){field('texts',key,value);return;}
    setDraft(current=>({...current,pageTexts:{...current.pageTexts,[pageId]:{...current.pageTexts?.[pageId],[key]:value}}}));
  };
  const resetText=(key:string)=>{
    if(pageId==='common'){resetField('texts',key);return;}
    setDraft(current=>{const values={...current.pageTexts?.[pageId]};delete values[key];return {...current,pageTexts:{...current.pageTexts,[pageId]:values}};});
  };
  const saveContact=async()=>{
    setSaving(true);
    try{await storeApi('admin/contact','POST',{address:storeContact.address,published:storeContact.published===true,google:storeContact.google??'',neshan:storeContact.neshan??'',balad:storeContact.balad??''});setNotice('اطلاعات تماس فروشگاه ذخیره شد.');}
    catch(error){setNotice((error as Error).message||'ذخیره اطلاعات تماس ناموفق بود.');}
    finally{setSaving(false);}
  };
  const moderate=async(id:string,status:Review['status'])=>{
    setSaving(true);
    try{await storeApi('admin/reviews','POST',{id,status});setReviews(current=>current.map(review=>review.id===id?{...review,status}:review));setNotice('وضعیت دیدگاه ذخیره شد.');}
    catch(error){setNotice((error as Error).message);}
    finally{setSaving(false);}
  };

  const navigation=<AnimatedBackground as="nav" enableHover className="admin-nav-groups" aria-label="مدیریت">{visibleGroups.map(group=><section className="admin-nav-group" key={group.label}><h3>{group.label}</h3><div>{group.ids.map(id=>{
        const label=[...tabs,...operationTabs].find(([key])=>key===id)?.[1];
        if(!label)return null;
        const Icon=tabIcons[id as keyof typeof tabIcons]||Settings;
        return <button key={id} type="button" aria-current={tab===id?'page':undefined} className={tab===id?'active':''} onClick={()=>{navigate(id);mobileMenu.current?.close();}}><Icon size={18}/><span>{label}</span>{id==='support-chat'&&pendingSupport>0&&<span className="diba-admin-chat-count" aria-label={`${pendingSupport} گفتگو منتظر پاسخ`}>{pendingSupport>99?'۹۹+':pendingSupport.toLocaleString('fa-IR')}</span>}</button>;
      })}</div></section>)}</AnimatedBackground>;

  return <div className="admin-workspace">
    <aside className="admin-sidebar">
      <div className="admin-brand"><span>د</span><div><h2><TextRoll>مدیریت دیبارژ</TextRoll></h2><p>مرکز کنترل فروشگاه</p></div></div>
      <button type="button" className="admin-menu-toggle" aria-label="باز کردن منوی مدیریت" aria-haspopup="dialog" aria-controls="admin-mobile-drawer" aria-expanded={menuOpen} onClick={()=>{mobileMenu.current?.showModal();setMenuOpen(true);}}><Menu size={24} aria-hidden="true"/><span>منوی مدیریت</span></button>
      {navigation}
      <dialog ref={mobileMenu} id="admin-mobile-drawer" className="admin-mobile-drawer" aria-labelledby="admin-drawer-title" onClose={()=>setMenuOpen(false)} onClick={event=>{if(event.target===event.currentTarget)event.currentTarget.close();}}>
        <div className="admin-drawer-body">
          <div className="admin-drawer-heading"><h2 id="admin-drawer-title">مدیریت دیبارژ</h2><button type="button" className="admin-drawer-close" aria-label="بستن منوی مدیریت" onClick={()=>mobileMenu.current?.close()}><X size={24} aria-hidden="true"/></button></div>
          {navigation}
          <Link href="/" className="admin-drawer-store" onClick={()=>mobileMenu.current?.close()}>بازگشت به فروشگاه</Link>
        </div>
      </dialog>
      <Link href="/" className="outline">بازگشت به فروشگاه</Link>
    </aside>
    <main className="admin-main">
      <div className="admin-top"><div><small>پنل مدیریت</small><h1><TextRoll>{visibleOptions.find(item=>item[0]===tab)?.[1]}</TextRoll></h1></div><div className="admin-top-actions">{visibleTabs.includes('orders')&&<button type="button" className="admin-order-bell" title="سفارش‌های جدید پرداخت‌شده" aria-label={`سفارش‌های جدید پرداخت‌شده: ${formatFaNumber(newOrderCount,0)}`} onClick={()=>navigate('orders')}><Bell size={23} strokeWidth={1.8} aria-hidden="true"/><span className="admin-order-bell-count" aria-live="polite" hidden={!newOrderCount}>{newOrderCount>99?'۹۹+':formatFaNumber(newOrderCount,0)}</span></button>}<Link href="/" className="outline" target="_blank" rel="noopener noreferrer"><ExternalLink size={16}/>مشاهده سایت</Link></div></div>
      {!ready?<p role="status">در حال بارگذاری…</p>:!visibleTabs.includes(tab)?<p role="alert">دسترسی به این بخش مجاز نیست.</p>:<>
        {operationTabs.some(item=>item[0]===tab)&&<AdminOperations key={tab} tab={tab} products={products}/>}
        {role==='owner'&&tab==='staff'&&<StaffManagement/>}
        {tab==='support-chat'&&<AdminSupport/>}
        {tab==='orders'&&<AdminOrders orders={orders} onStatus={onStatus} canDelete={role==='owner'} onDeleted={onDeleted}/>}
        {['dashboard','products','add-product','edit-product'].includes(tab)&&<AdminCatalog key={tab} products={products} editId={editId} categories={savedCategories.map(category=>[category.id,category.name,category.image])} save={saveProducts} orders={orders} view={tab as 'dashboard'|'products'|'add-product'|'edit-product'} navigate={navigate} onStatus={onStatus}/>}
        {['shipping-settings','wholesale-packs'].includes(tab)&&<AdminExtras key={tab} tab={tab} products={products}/>}

        {tab==='banners'&&<p className="admin-tab-description">بنرهای اصلی سایت از کارت‌های بالای تازه‌های دیبارژ مستقل هستند.</p>}{tab==='banners'&&<AdminBanners banners={banners} disabled={saving||uploads>0} onBusyChange={uploadingChanged} onChange={next=>setDraft(current=>({...current,banners:next}))}/>}

        {tab==='banners'&&<AnimatedSection className="panel form"><h2>دو بنر بالای تازه‌های دیبارژ</h2><p>عنوان، لینک و تصویر هر کارت را مستقل از بنرهای اصلی تنظیم کنید. برای انتشار، نمایش کارت را فعال کنید و دکمه ذخیره تغییرات محتوا را بزنید. بخش تازه‌ها نیز باید فعال باشد.</p>{getArrivalPromoBanners(draft,true).map((banner,index)=><fieldset key={banner.id} className="form"><legend>کارت {index+1}</legend><label className="check"><input type="checkbox" checked={banner.enabled} onChange={e=>setDraft(current=>({...current,arrivalPromoBanners:getArrivalPromoBanners(current,true).map((b,i)=>i===index?{...b,enabled:e.target.checked}:b)}))}/>نمایش کارت</label><label className="diba-floating-field"><input placeholder=" " maxLength={200} value={banner.title} onChange={e=>setDraft(current=>({...current,arrivalPromoBanners:getArrivalPromoBanners(current,true).map((b,i)=>i===index?{...b,title:e.target.value}:b)}))}/><span className="diba-floating-label">متن بنر</span></label><label className="diba-floating-field"><input placeholder="/shop" dir="ltr" value={banner.href} onChange={e=>setDraft(current=>({...current,arrivalPromoBanners:getArrivalPromoBanners(current,true).map((b,i)=>i===index?{...b,href:e.target.value}:b)}))}/><span className="diba-floating-label">لینک مقصد</span></label><button type="button" className="outline" disabled={saving||uploads>0} onClick={()=>setDraft(current=>({...current,arrivalPromoBanners:getArrivalPromoBanners(current,true).map((b,i)=>i===index?{...b,mobileImage:b.desktopImage}:b)}))}>استفاده از تصویر دسکتاپ برای موبایل</button>{(['desktopImage','mobileImage'] as const).map(key=><ImagePicker key={key} label={key==='desktopImage'?'تصویر دسکتاپ':'تصویر موبایل'} disabled={saving||uploads>0} value={banner[key]} onBusyChange={uploadingChanged} onChange={value=>setDraft(current=>({...current,arrivalPromoBanners:getArrivalPromoBanners(current,true).map((b,i)=>i===index?{...b,[key]:value}:b)}))}/>)}</fieldset>)}<button className="primary" disabled={!dirty||saving||uploads>0} onClick={store}>ذخیره تغییرات محتوا</button></AnimatedSection>}
        {tab==='categories'&&<AnimatedSection className="panel form">
          <h2><TextRoll>دسته‌بندی‌های فروشگاه</TextRoll></h2>
          <p>نام، تصویر و ترتیب نمایش هر دسته‌بندی را تعیین کنید. برای حذف دسته‌های دارای محصول، ابتدا محصولات را به دسته دیگری منتقل کنید.</p><button type="button" className="primary" disabled={categories.length>=60} onClick={()=>setDraft(current=>({...current,categoryItems:[{id:`custom-${crypto.randomUUID().slice(0,8)}`,name:'دسته‌بندی جدید',image:'/images/categories/kat.webp'},...(current.categoryItems??defaultCategories)]}))}>+ افزودن دسته‌بندی جدید</button>
          {categories.map((category,index)=><div className="admin-category-editor" key={category.id}>
            <label className="diba-floating-field"><input placeholder=" " maxLength={60} value={category.name} onChange={event=>setDraft(current=>({...current,categoryItems:(current.categoryItems??defaultCategories).map((item,i)=>i===index?{...item,name:event.target.value}:item)}))}/><span className="diba-floating-label">نام دسته‌بندی</span></label>
            <ImagePicker onBusyChange={uploadingChanged} label={`عکس ${category.name}`} value={category.image} onChange={value=>setDraft(current=>({...current,categoryItems:(current.categoryItems??defaultCategories).map((item,i)=>i===index?{...item,image:value}:item)}))}/>
            <label className="check"><input type="checkbox" checked={category.active!==false} onChange={event=>setDraft(current=>({...current,categoryItems:(current.categoryItems??defaultCategories).map(item=>item.id===category.id?{...item,active:event.target.checked}:item)}))}/>دسته‌بندی فعال باشد</label><small>{category.active===false?'غیرفعال؛ محصولات در فروشگاه نمایش داده نمی‌شوند.':'فعال'}</small><div className="admin-inline-actions">
              <button type="button" className="outline" disabled={index===0} onClick={()=>setDraft(current=>{const items=[...(current.categoryItems??defaultCategories)];[items[index-1],items[index]]=[items[index],items[index-1]];return {...current,categoryItems:items};})}>بالاتر</button>
              <button type="button" className="outline" disabled={index===categories.length-1} onClick={()=>setDraft(current=>{const items=[...(current.categoryItems??defaultCategories)];[items[index+1],items[index]]=[items[index],items[index+1]];return {...current,categoryItems:items};})}>پایین‌تر</button>
              <button type="button" className="outline" disabled={products.some(product=>product.cat===category.id)} title={products.some(product=>product.cat===category.id)?'ابتدا محصولات این دسته را منتقل کنید':undefined} onClick={()=>{if(confirm('دسته‌بندی حذف شود؟ برای ثبت، ذخیره تغییرات را بزنید.'))setDraft(current=>({...current,categoryItems:(current.categoryItems??defaultCategories).filter(item=>item.id!==category.id)}));}}>حذف دسته‌بندی</button>
            </div>
          </div>)}
          
        </AnimatedSection>}

        {tab==='merchandising'&&<AnimatedSection className="panel form">
          <h2><TextRoll>انتخاب محصولات تخفیف ویژه و تازه‌ها</TextRoll></h2><p>محصولات هر بخش را به صورت خودکار یا با انتخاب دستی نمایش دهید.</p>
          {([{key:'special',title:'تخفیف‌های ویژه',mode:draft.specialMode??'auto',ids:draft.specialProductIds??[]},{key:'arrivals',title:'تازه‌های دیبارژ',mode:draft.arrivalsMode??'auto',ids:draft.arrivalProductIds??[]}] as const).map(section=><fieldset key={section.key} className="form"><legend>{section.title}</legend>
            <label className="diba-floating-field"><select aria-label={`نحوه نمایش ${section.title}`} value={section.mode} onChange={event=>setDraft(current=>({...current,[section.key==='special'?'specialMode':'arrivalsMode']:event.target.value as 'auto'|'manual'}))}><option value="auto">{section.key==='special'?'خودکار: محصولات دارای پیشنهاد ویژه':'خودکار: جدیدترین محصولات'}</option><option value="manual">دستی: انتخاب توسط مدیر</option></select><span className="diba-floating-label">نحوه نمایش</span></label>
            {section.mode==='manual'&&<>{!products.length&&<p>ابتدا محصولی اضافه کنید.</p>}{products.map(product=><label className="check" key={product.id}><input type="checkbox" checked={section.ids.includes(product.id)} onChange={event=>setDraft(current=>{const key=section.key==='special'?'specialProductIds':'arrivalProductIds';return {...current,[key]:event.target.checked?[...(current[key]??[]),product.id]:(current[key]??[]).filter(id=>id!==product.id)};})}/>{product.name}</label>)}</>}
          </fieldset>)}
        </AnimatedSection>}

        {tab==='texts'&&<p className="admin-tab-description">برای ویرایش درباره ما یا تماس با ما، صفحه مربوطه را از فهرست «صفحه موردنظر برای ویرایش» انتخاب کنید و متن‌ها را ذخیره کنید. آدرس و لینک‌های نقشه در تنظیمات فروشگاه قابل تغییرند.</p>}{tab==='texts'&&<AnimatedSection className="panel form">
          <h2><TextRoll>مدیریت متن‌ها، صفحه به صفحه</TextRoll></h2>
          <div className="admin-page-selector">
            <label className="diba-floating-field"><select aria-label="صفحه موردنظر برای ویرایش" value={pageId} onChange={event=>{setPageId(event.target.value);setQuery('');}}>{editableTextPages.map(item=><option key={item.id} value={item.id}>{item.label}</option>)}</select><span className="diba-floating-label">صفحه موردنظر برای ویرایش</span></label>
            <label className="diba-floating-field"><input placeholder=" " value={query} onChange={event=>setQuery(event.target.value)}/><span className="diba-floating-label">جستجو در متن‌های همین صفحه</span></label>
          </div>
          <div className="admin-page-context">
            <h3>در حال ویرایش: {page.label}</h3><p>نشانی صفحه: <code>{page.path}</code></p>
            <p>{pageId==='common'?'تغییرات این بخش در همهٔ صفحات استفاده می‌شود، مگر اینکه برای یک صفحه متن اختصاصی ثبت کرده باشید.':'تغییرات متن در این بخش فقط در همین صفحه اعمال می‌شود. بازنشانی، متن مشترک یا پیش‌فرض را دوباره نمایش می‌دهد.'}</p>
            <Link href={previewPath} target="_blank" rel="noopener noreferrer">مشاهده صفحه در سایت<ExternalLink size={15}/></Link>
          </div>
          <div className="admin-inline-actions"><p>{formatFaNumber(filteredTexts.length,0)} متن</p><button type="button" className="primary" disabled={saving||uploads>0||!dirty} onClick={store}>{saving?'در حال ذخیره…':'ذخیره تغییرات محتوا'}</button></div>
          {!filteredTexts.length&&<p className="admin-empty-texts">متنی مطابق جستجو در این صفحه پیدا نشد.</p>}
          {filteredTexts.map(text=><div className="admin-text-editor" key={`${pageId}:${text}`}>
            <p className="admin-text-original"><strong>متن اصلی:</strong> {text}</p>
            <label className="diba-floating-field"><textarea placeholder=" " rows={2} maxLength={10000} value={pageOverrides[text]??draft.texts[text]??text} onChange={event=>editText(text,event.target.value)}/><span className="diba-floating-label">متن در {page.label}</span></label>
            <div className="admin-inline-actions"><small>{Object.hasOwn(pageOverrides,text)?'متن اختصاصی ثبت شده':'متن پیش‌فرض / مشترک'}</small><button type="button" className="outline" disabled={!Object.hasOwn(pageOverrides,text)} onClick={()=>resetText(text)}>بازنشانی این متن</button></div>
          </div>)}
          {pageImages[pageId]?.length>0&&<div className="admin-section-images"><h3>تصاویر {page.label}</h3>{pageImages[pageId].map(({key,label})=><ImagePicker onBusyChange={uploadingChanged} key={key} label={label} value={draft.images[key]||key} onChange={value=>field('images',key,value)} onReset={()=>resetField('images',key)}/>)}</div>}
          {pageId==='product'&&<p className="message">عکس، نام و توضیحات اختصاصی هر محصول از بخش «همه محصولات» و دکمهٔ «ویرایش» تغییر می‌کند.</p>}
          {pageId==='category'&&<p className="message">عکس و نام هر دسته از بخش «دسته‌بندی‌ها» تغییر می‌کند.</p>}
        </AnimatedSection>}

        {tab==='contact'&&<AnimatedSection className="panel form"><h2>سقف فیلتر قیمت فروشگاه</h2><p>حداکثر بازه قیمت در فروشگاه (تومان). با خالی گذاشتن، سقف بر اساس گران‌ترین محصول تعیین می‌شود.</p><label className="diba-floating-field"><input type="number" min={1} max={1000000000000} step={1} placeholder=" " value={draft.shopMaxPrice??''} onChange={e=>setDraft(current=>({...current,shopMaxPrice:e.target.value?Number(e.target.value):undefined}))}/><span className="diba-floating-label">حداکثر بازه قیمت (تومان)</span></label><button className="primary" disabled={!dirty||saving||uploads>0} onClick={store}>ذخیره سقف قیمت</button></AnimatedSection>}
        {tab==='links'&&<AnimatedSection className="panel form">
          <h2><TextRoll>لینک شبکه‌های اجتماعی</TextRoll></h2><p>نشانی کامل صفحه فروشگاه را وارد کنید. خالی گذاشتن هر مورد، لینک آن شبکه را غیرفعال می‌کند.</p>
          {socialNetworks.map(([key,label,placeholder])=><label key={key} className="diba-floating-field"><input type="url" dir="ltr" placeholder={placeholder} maxLength={2000} value={draft.links[key]??''} onChange={event=>field('links',key,event.target.value)}/><span className="diba-floating-label">لینک {label}</span></label>)}
        </AnimatedSection>}

        {tab==='contact'&&<AnimatedSection className="panel form">
          <h2><TextRoll>آدرس عمومی فروشگاه</TextRoll></h2>
          {loading?<p role="status">در حال دریافت اطلاعات…</p>:<fieldset disabled={!contactLoaded||saving} className="form">
            
            <label className="diba-floating-field"><textarea placeholder=" " maxLength={1000} value={storeContact.address} onChange={event=>setStoreContact(current=>({...current,address:event.target.value}))}/><span className="diba-floating-label">آدرس فروشگاه</span></label>
            <label className="check"><input type="checkbox" checked={storeContact.published===true} onChange={event=>setStoreContact(current=>({...current,published:event.target.checked}))}/>نمایش عمومی آدرس فروشگاه و پیوندهای مسیریابی</label>
            <p>پیوند اشتراک‌گذاری مکان دقیق فروشگاه را از مسیریاب کپی کنید.</p>
            {([['google','گوگل مپ'],['neshan','نشان'],['balad','بلد']] as const).map(([key,label])=><label className="diba-floating-field" key={key}><input type="url" dir="ltr" placeholder=" " maxLength={2000} value={storeContact[key]??''} onChange={event=>setStoreContact(current=>({...current,[key]:event.target.value}))}/><span className="diba-floating-label">لینک مکان در {label}</span></label>)}
            <button type="button" className="primary" onClick={saveContact}>ذخیره اطلاعات تماس</button>
          </fieldset>}
          <hr/><h3>نمایش بخش‌های سایت</h3>
          <label className="check"><input type="checkbox" checked={draft.showBenefits} onChange={event=>setDraft(current=>({...current,showBenefits:event.target.checked}))}/>نمایش مزایای خرید در پایین سایت</label>
          {sections.map(([key,label])=><label className="check" key={key}><input type="checkbox" checked={!draft.hiddenSections.includes(key)} onChange={event=>setDraft(current=>({...current,hiddenSections:event.target.checked?current.hiddenSections.filter(item=>item!==key):[...current.hiddenSections,key]}))}/>{label}</label>)}
          <ImagePicker onBusyChange={uploadingChanged} label="لوگوی فروشگاه" value={draft.images['/images/diba-rozh.png']||'/images/diba-rozh.png'} onChange={value=>field('images','/images/diba-rozh.png',value)} onReset={()=>resetField('images','/images/diba-rozh.png')}/>
        </AnimatedSection>}

        {tab==='security'&&<AnimatedSection className="panel form">
          <h2><TextRoll>ظاهر سایت و امنیت ورود</TextRoll></h2><AdminSecurityStatus/><h3>رنگ‌بندی سایت</h3>
          {(['primary','accent','background','text','line'] as const).map(key=><label key={key}>{({primary:'رنگ اصلی و دکمه‌ها',accent:'رنگ تأکیدی',background:'پس‌زمینه',text:'رنگ متن',line:'رنگ خط و کادر'} as const)[key]}<input type="color" value={draft.theme?.[key]??defaults.theme![key]} onChange={event=>setDraft(current=>({...current,theme:{...defaults.theme!,...current.theme,[key]:event.target.value}}))}/></label>)}
          <label>گردی گوشه دکمه‌ها<input type="range" min="0" max="32" value={draft.theme?.buttonRadius??8} onChange={event=>setDraft(current=>({...current,theme:{...defaults.theme!,...current.theme,buttonRadius:Number(event.target.value)}}))}/></label>
          <label className="diba-floating-field"><select aria-label="سبک آیکون‌ها" value={draft.theme?.iconStyle??'outline'} onChange={event=>setDraft(current=>({...current,theme:{...defaults.theme!,...current.theme,iconStyle:event.target.value as 'outline'|'filled'}}))}><option value="outline">خطی</option><option value="filled">توپر</option></select><span className="diba-floating-label">سبک آیکون‌ها</span></label>
          <button type="button" className="outline" onClick={()=>setDraft(current=>({...current,theme:{...defaultTheme,...current.theme,primary:defaultTheme.primary,accent:defaultTheme.accent,background:defaultTheme.background,text:defaultTheme.text,line:defaultTheme.line}}))}>اعمال پالت سرمه‌ای پیشنهادی</button><small>رنگ‌های پیشنهادی را انتخاب کنید و سپس «ذخیره تغییرات» را بزنید؛ گردی دکمه‌ها و سبک آیکون حفظ می‌شود.</small><hr/><h3>تغییر رمز مدیر</h3>
          <form className="form" onSubmit={async event=>{event.preventDefault();setSaving(true);try{await storeApi('admin/password','POST',{currentPassword,newPassword});setCurrentPassword('');setNewPassword('');setSecurityNotice('رمز مدیر تغییر کرد.');}catch(error){setSecurityNotice((error as Error).message);}finally{setSaving(false);}}}>
            <label className="diba-floating-field"><input required placeholder=" " type="password" autoComplete="current-password" value={currentPassword} onChange={event=>setCurrentPassword(event.target.value)}/><span className="diba-floating-label">رمز فعلی</span></label>
            <label className="diba-floating-field"><input required placeholder=" " type="password" minLength={12} maxLength={128} autoComplete="new-password" value={newPassword} onChange={event=>setNewPassword(event.target.value)}/><span className="diba-floating-label">رمز جدید؛ حداقل ۱۲ کاراکتر</span></label>
            <button className="primary" disabled={saving}>تغییر رمز مدیر</button><p role="status">{securityNotice}</p>
          </form>
        </AnimatedSection>}

        {tab==='customers'&&<AnimatedSection className="panel form">{!customers.length&&<p>مشتری‌ای ثبت نشده است.</p>}{customers.map(customer=><AnimatedCard className="order" key={customer.email}><strong>{customer.name||customer.email}</strong><p>{customer.email} | {customer.phone}</p><p>{customer.address}</p></AnimatedCard>)}</AnimatedSection>}
        {tab==='wholesale'&&<AnimatedSection className="panel form">{loading?<p role="status">در حال دریافت درخواست‌ها…</p>:!requests.length&&<p>درخواست همکاری ثبت نشده است.</p>}{requests.map(request=><AnimatedCard className="order" key={request.id}><h3><TextRoll>{request.shop}</TextRoll></h3><p>{request.phone} | {request.city}</p><strong>{formatFaCurrency(request.total)}</strong>{request.createdAt&&<p>{new Date(request.createdAt).toLocaleDateString('fa-IR')}</p>}<p>{request.note}</p><label className="diba-floating-field"><select aria-label="وضعیت پیگیری درخواست" value={request.status||'جدید'} disabled={saving} onChange={async event=>{const status=event.target.value;setSaving(true);try{await storeApi('admin/wholesale-requests','POST',{id:request.id,status});setRequests(current=>current.map(item=>item.id===request.id?{...item,status}:item));setNotice('وضعیت درخواست همکاری ذخیره شد.');}catch(error){setNotice((error as Error).message);}finally{setSaving(false);}}}>{['جدید','در حال بررسی','پاسخ داده شده','بسته شده'].map(status=><option key={status}>{status}</option>)}</select><span className="diba-floating-label">وضعیت پیگیری درخواست</span></label>{request.lines.map((line,index)=><p key={index}>{line.name} | {line.size} | {line.color} × {formatFaNumber(line.qty,0)}</p>)}</AnimatedCard>)}</AnimatedSection>}
        {tab==='reviews'&&<AnimatedSection className="panel form">{loading?<p role="status">در حال دریافت دیدگاه‌ها…</p>:!reviews.length&&<p>دیدگاهی ثبت نشده است.</p>}{reviews.map(review=><AnimatedCard className="order" key={review.id}><strong>{review.name} — {formatFaNumber(review.rating,0)}/۵</strong><p>{products.find(product=>product.id===review.productId)?.name||review.productId}</p><p>{review.body}</p><p>وضعیت: {reviewStatuses[review.status]}</p><div className="admin-inline-actions"><button type="button" className="primary" disabled={saving||review.status==='approved'} onClick={()=>moderate(review.id,'approved')}>تأیید و انتشار</button><button type="button" className="outline" disabled={saving||review.status==='rejected'} onClick={()=>moderate(review.id,'rejected')}>رد دیدگاه</button><button type="button" className="outline" disabled={saving||review.status==='pending'} onClick={()=>moderate(review.id,'pending')}>بازگشت به انتظار بررسی</button><button type="button" className="outline admin-danger" disabled={saving} onClick={async()=>{if(!confirm('این دیدگاه برای همیشه حذف شود؟'))return;setSaving(true);try{await storeApi('admin/reviews','POST',{id:review.id,action:'delete'});setReviews(current=>current.filter(item=>item.id!==review.id));setNotice('دیدگاه حذف شد.');}catch(error){setNotice((error as Error).message);}finally{setSaving(false);}}}>حذف دائمی دیدگاه</button></div></AnimatedCard>)}</AnimatedSection>}

        {['categories','merchandising','texts','banners','links','contact','security'].includes(tab)&&<div className="admin-save"><button type="button" className="primary" disabled={saving||uploads>0||!dirty} onClick={store}>{uploads>0?'در حال بارگذاری عکس…':saving?'در حال ذخیره…':'ذخیره تغییرات'}</button><button type="button" className="outline" disabled={saving||uploads>0||!dirty} onClick={()=>{setDraft(content);setNotice('تغییرات ذخیره‌نشده کنار گذاشته شد.');}}>لغو تغییرات</button>{dirty&&<span className="admin-dirty-badge">تغییرات ذخیره‌نشده دارید</span>}</div>}
        <p className="message" role="status" aria-live="polite">{notice}</p>
      </>}
    </main>
  </div>;
}
