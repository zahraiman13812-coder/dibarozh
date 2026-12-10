import {isSafeImageSource} from './catalog-tools.mjs';

export type SiteBanner={id:string;title:string;desktopImage:string;mobileImage:string;href:string;enabled:boolean};
type BannerContent={arrivalPromoBanners?:SiteBanner[];banners?:SiteBanner[];images?:Record<string,string>;links?:Record<string,string>};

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
  {id:'hero-clothing',title:'پوشاک و اکسسوری',desktopImage:'/images/banners/hero-clothing-accessories.webp',mobileImage:'/images/banners/hero-clothing-accessories.webp',href:'/shop',enabled:true},
  {id:'hero-style',title:'استایل خاص شما',desktopImage:'/images/banners/hero-your-style.webp',mobileImage:'/images/banners/hero-your-style.webp',href:'/shop',enabled:true},
  {id:'hero-arrivals',title:'جدیدترین انتخاب‌ها',desktopImage:'/images/banners/hero-new-arrivals.webp',mobileImage:'/images/banners/hero-new-arrivals.webp',href:'/shop',enabled:true},
  {id:'hero-chic',title:'همیشه شیک بپوش',desktopImage:'/images/banners/hero-always-chic.webp',mobileImage:'/images/banners/hero-always-chic.webp',href:'/shop',enabled:true},
  {id:'promo-women',title:'فروش ویژه پوشاک زنانه',desktopImage:'/images/banners/promo-womens-sale.webp',mobileImage:'/images/banners/promo-womens-sale.webp',href:'/shop?sale=1',enabled:true},
  {id:'promo-winter',title:'کالکشن زمستانه',desktopImage:'/images/banners/promo-winter-collection.webp',mobileImage:'/images/banners/promo-winter-collection.webp',href:'/category/winter',enabled:true},
];

/** Undefined preserves the previous hero images; an explicit empty list hides all banners. */
export function getSiteBanners(content:BannerContent):SiteBanner[]{
  if(Array.isArray(content.banners))return content.banners.map(banner=>({...banner}));
  return legacyBanners.map(banner=>{
    const oldDesktop=banner.id==='hero-clothing'?'/images/banners/desktop-special.webp':undefined;
    const oldMobile=banner.id==='hero-clothing'?'/images/banners/special.webp':undefined;
    const desktopImage=content.images?.[banner.desktopImage]??(oldDesktop?content.images?.[oldDesktop]:undefined),mobileImage=content.images?.[banner.mobileImage]??(oldMobile?content.images?.[oldMobile]:undefined);
    const desktopHref=content.links?.[`banner:${banner.desktopImage.split('/').pop()}`],mobileHref=content.links?.[`banner:${banner.mobileImage.split('/').pop()}`];
    const oldHref=oldDesktop?content.links?.[`banner:${oldDesktop.split('/').pop()}`]:undefined;
    const legacyHref=isBannerHref(desktopHref)?desktopHref:isBannerHref(mobileHref)?mobileHref:oldHref;
    return {...banner,desktopImage:isSafeImageSource(desktopImage)?desktopImage!:banner.desktopImage,mobileImage:isSafeImageSource(mobileImage)?mobileImage!:banner.mobileImage,href:isBannerHref(legacyHref)?legacyHref:banner.href};
  });
}

/** Keep two editable slots even if the primary carousel or promo list is empty. */
export function getArrivalPromoBanners(content:BannerContent,editing=false):SiteBanner[]{
 const saved=(content.arrivalPromoBanners??getSiteBanners(content).filter(b=>b.id.startsWith('promo-'))).slice(0,2).map(b=>({...b}));
 if(!editing)return saved;
 const defaults=[{id:'arrival-promo-1',title:'فروش ویژه پوشاک زنانه',desktopImage:'/images/banners/desktop-sale.webp',mobileImage:'/images/banners/special.webp',href:'/shop?sale=1',enabled:false},{id:'arrival-promo-2',title:'کالکشن زمستانه',desktopImage:'/images/banners/desktop-winter.webp',mobileImage:'/images/banners/winter.webp',href:'/category/winter',enabled:false}];
 while(saved.length<2){const next=defaults.find(b=>!saved.some(s=>s.id===b.id))!;saved.push({...next});}
 return saved;
}
