import {activeCategories,visibleCatalog} from '../app/lib/category-visibility.mjs';
import {cache} from 'react';
import {readDocument} from './db';
import {cleanSiteContent,validBanners,isRecord} from './validation.mjs';
import {cats,defaultProducts,type CatalogProduct} from '../app/lib/catalog';
import type {SiteContent} from '../app/components/site-content';
import {defaultTheme,normalizeSiteTheme} from '../app/lib/site-theme';
import {validWholesalePacks,type PackMap} from '../app/lib/wholesale-packs.mjs';
import {getSiteBanners} from '../app/lib/site-banners';

const defaultContent:SiteContent={texts:{},images:{},links:{},pageTexts:{},showBenefits:true,hiddenSections:[],theme:defaultTheme};
/** Resolve legacy hero overrides before dropping obsolete navigation link fields. */
export function publicSiteContent(saved:Record<string,unknown>):SiteContent{
  const legacySource={...saved,banners:validBanners(saved.banners)?saved.banners:undefined} as Partial<SiteContent>;
  return {...defaultContent,...cleanSiteContent(saved),banners:getSiteBanners(legacySource),theme:normalizeSiteTheme(isRecord(saved.theme)?saved.theme:undefined)} as SiteContent;
}
export function catalogFallback():CatalogProduct[]{return process.env.NODE_ENV==='production'?[]:defaultProducts;}
export function isDemoProduct(product:CatalogProduct){return product.desc.includes('تصویر و مشخصات این محصول نمایشی است.');}
export const loadStorefront=cache(async()=>{
  try{
    const [products,saved,rawPacks]=await Promise.all([
      readDocument<CatalogProduct[]>('catalog',catalogFallback()),
      readDocument<Record<string,unknown>>('content',{}),
      readDocument<unknown>('wholesale_packs',{}),
    ]);
    const content=publicSiteContent(saved);
    const allCategories=content.categoryItems??cats.map(([id,name,image])=>({id,name,image:`/images/categories/${image}`,active:true}));
    const categories=activeCategories(allCategories);
    const publishedProducts=visibleCatalog(products,allCategories);
    const packs:PackMap=validWholesalePacks(rawPacks)?Object.fromEntries(Object.entries(rawPacks).filter(([,pack])=>pack.enabled)):{};
    return {products:publishedProducts,content,categories,packs,available:true};
  }catch{
    return {products:catalogFallback(),content:defaultContent,packs:{} as PackMap,categories:cats.map(([id,name,image])=>({id,name,image:`/images/categories/${image}`})),available:false};
  }
});

export function siteOrigin():URL|undefined{
  try{
    if(!process.env.SITE_URL)return;
    const url=new URL(process.env.SITE_URL);
    if(!['http:','https:'].includes(url.protocol)||url.username||url.password)return;
    return new URL(url.origin);
  }catch{return;}
}

export const publicTitles:Record<string,string>={shop:'فروشگاه',about:'درباره ما',contact:'تماس با ما',faq:'سوالات متداول',shipping:'ارسال سفارش',returns:'بازگشت کالا',privacy:'حریم خصوصی',terms:'شرایط استفاده','size-guide':'راهنمای سایز',wholesale:'فروش به همکار'};
export const privateTitles:Record<string,string>={tracking:'پیگیری سفارش',admin:'مدیریت محصولات',compare:'مقایسه محصولات',cart:'سبد خرید',checkout:'تکمیل سفارش',account:'حساب کاربری',favorites:'علاقه‌مندی‌ها',login:'ورود',register:'عضویت',user:'حساب کاربری',search:'جستجوی محصولات'};
export const isPublicRoute=(route:string)=>Object.prototype.hasOwnProperty.call(publicTitles,route);
export function recognizedRoute(slug:string[],snapshot:Awaited<ReturnType<typeof loadStorefront>>){
  if(slug.length===0)return true;
  const [route,sub]=slug;
  if(slug.length===1)return isPublicRoute(route)||Object.prototype.hasOwnProperty.call(privateTitles,route);
  if(slug.length!==2)return false;
  if(route==='account')return ['profile','orders','addresses','measurements','styles'].includes(sub);
  if(route==='product')return !snapshot.available||snapshot.products.some(product=>product.id===sub);
  if(route==='wholesale')return !snapshot.available||Boolean(snapshot.packs[sub]?.enabled&&snapshot.products.some(product=>product.id===sub));
  if(route==='category')return !snapshot.available||snapshot.categories.some(category=>category.id===sub);
  return false;
}
