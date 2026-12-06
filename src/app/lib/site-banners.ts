import {isSafeImageSource} from './catalog-tools.mjs';

export type SiteBanner={id:string;title:string;desktopImage:string;mobileImage:string;href:string;enabled:boolean};
type BannerContent={banners?:SiteBanner[];images?:Record<string,string>;links?:Record<string,string>};

export function isBannerHref(value:unknown):value is string{
  return typeof value==='string'&&value.length<=2000&&/^\/(?!\/)/.test(value)&&!/[\s\\\u0000-\u001f\u007f]/.test(value)&&!/%(?:2f|5c)/i.test(value.split(/[?#]/,1)[0]);
}

export function isSiteBanner(value:unknown):value is SiteBanner{
  if(!value||typeof value!=='object'||Array.isArray(value))return false;
  const banner=value as SiteBanner;
  return typeof banner.id==='string'&&/^[a-z0-9][a-z0-9_-]{0,99}$/i.test(banner.id)&&
    typeof banner.title==='string'&&!!banner.title.trim()&&banner.title.length<=200&&
    isSafeImageSource(banner.desktopImage)&&isSafeImageSource(banner.mobileImage)&&
    isBannerHref(banner.href)&&typeof banner.enabled==='boolean';
}

const legacyBanners:SiteBanner[]=[
  {id:'legacy-special',title:'فروش ویژه پوشاک زنانه',desktopImage:'/images/banners/desktop-special.webp',mobileImage:'/images/banners/special.webp',href:'/shop?sale=1',enabled:true},
  {id:'legacy-winter',title:'کالکشن زمستانه زنانه',desktopImage:'/images/banners/desktop-winter.webp',mobileImage:'/images/banners/winter.webp',href:'/category/winter',enabled:true},
  {id:'legacy-sale',title:'تخفیف‌های ویژه دیبارژ',desktopImage:'/images/banners/desktop-sale.webp',mobileImage:'/images/banners/special.webp',href:'/shop?sale=1',enabled:true},
];

/** Undefined preserves the previous hero images; an explicit empty list hides all banners. */
export function getSiteBanners(content:BannerContent):SiteBanner[]{
  if(Array.isArray(content.banners))return content.banners.map(banner=>({...banner}));
  return legacyBanners.map(banner=>{
    const desktopImage=content.images?.[banner.desktopImage],mobileImage=content.images?.[banner.mobileImage];
    const desktopHref=content.links?.[`banner:${banner.desktopImage.split('/').pop()}`],mobileHref=content.links?.[`banner:${banner.mobileImage.split('/').pop()}`];
    const legacyHref=isBannerHref(desktopHref)?desktopHref:mobileHref;
    return {...banner,desktopImage:isSafeImageSource(desktopImage)?desktopImage!:banner.desktopImage,mobileImage:isSafeImageSource(mobileImage)?mobileImage!:banner.mobileImage,href:isBannerHref(legacyHref)?legacyHref:banner.href};
  });
}
