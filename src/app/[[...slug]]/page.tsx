import {notFound,redirect} from 'next/navigation';
import type {Metadata} from 'next';
import Store from '../store';
import {loadStorefront,siteOrigin,recognizedRoute,publicTitles,privateTitles,isPublicRoute,isDemoProduct} from '../../server/storefront';
import {availableImage,fallbackImage} from '../lib/available-image';
import {getSeo} from '../../server/seo';
import {db} from '../../server/db';
export const dynamic='force-dynamic';
type Props={params:Promise<{slug?:string[]}>;searchParams:Promise<Record<string,string|string[]|undefined>>};

export async function generateMetadata({params,searchParams}:Props):Promise<Metadata>{
  const [{slug=[]},query,snapshot]=await Promise.all([params,searchParams,loadStorefront()]);
  if(slug.length===1&&slug[0]==='support')redirect('/?support=1');
  if(!recognizedRoute(slug,snapshot))notFound();
  const [route,sub]=slug;
  const product=route==='product'?snapshot.products.find(item=>item.id===sub):undefined;
  const category=route==='category'?snapshot.categories.find(item=>item.id===sub):undefined;
  const scope=route||'home';
  const translate=(text:string)=>snapshot.content.pageTexts?.[scope]?.[text]??snapshot.content.texts[text]??text;
  const wholesaleProduct=route==='wholesale'&&sub?snapshot.products.find(item=>item.id===sub):undefined;
  const pack=wholesaleProduct?snapshot.packs[wholesaleProduct.id]:undefined;
  const displayProduct=product||wholesaleProduct;
  const name=displayProduct?.name||category?.name||(route?publicTitles[route]||privateTitles[route]||'محصول':'فروشگاه پوشاک بانوان');
  const seo=!route?await getSeo().catch(()=>null):null;
  const defaultTitle=wholesaleProduct?`${wholesaleProduct.name} | فروش عمده دیبارژ`:!route?'فروشگاه دیبارژ | خرید اینترنتی پوشاک زنانه دیبارژ':route==='shop'?'فروشگاه دیبارژ | خرید آنلاین لباس زنانه':`${translate(name)} | فروشگاه دیبارژ`;
  const categoryDescription=category?`مدل‌های ${category.name} زنانه دیبارژ، بررسی مشخصات، سایزبندی و قیمت محصولات این دسته.`:undefined;
  const descriptions:Record<string,string>={about:'با فروشگاه پوشاک بانوان دیبارژ و مجموعه محصولات آن آشنا شوید.',contact:'راه‌های ارتباط با فروشگاه دیبارژ و پیگیری سفارش و پشتیبانی.',faq:'پاسخ به پرسش‌های متداول درباره سفارش، سایزبندی، ارسال و خرید از دیبارژ.',shipping:'راهنمای روش‌ها و شرایط ارسال سفارش‌های فروشگاه دیبارژ.',returns:'راهنمای شرایط بازگشت و تعویض کالا در فروشگاه دیبارژ.',privacy:'سیاست حریم خصوصی و نحوه استفاده از اطلاعات مشتریان دیبارژ.',terms:'شرایط استفاده از فروشگاه اینترنتی دیبارژ و خرید محصولات.','size-guide':'راهنمای اندازه‌گیری و انتخاب سایز پوشاک بانوان در دیبارژ.',wholesale:'معرفی خرید عمده پوشاک بانوان و همکاری با فروشگاه دیبارژ.'};
  const defaultDescription=(wholesaleProduct&&pack?`${wholesaleProduct.name}؛ خرید عمده، هر جین ${pack.units} قطعه. ${pack.description||wholesaleProduct.desc}`:product?.desc?`${product.name}؛ ${product.desc} | خرید از فروشگاه دیبارژ`:categoryDescription||(route&&descriptions[route])||`${translate(name)} در فروشگاه اینترنتی دیبارژ؛ مشاهده مدل‌های پوشاک زنانه، مشخصات، سایزبندی و قیمت محصولات.`).slice(0,300);
  const title=seo?.title||defaultTitle,description=seo?.description||defaultDescription;
  const base=siteOrigin();
  const path='/'+slug.map(encodeURIComponent).join('/');
  const isPublic=!route||isPublicRoute(route)||route==='product'||route==='category';
  const canonical=base&&isPublic?new URL(path,base).href:undefined;
  const candidateImage=displayProduct?(snapshot.content.images[displayProduct.image]||displayProduct.image):(snapshot.content.images['/images/diba-rozh.png']||'/images/diba-rozh.png');
  const image=availableImage(candidateImage)?candidateImage:fallbackImage;
  const indexable=Boolean(base)&&isPublic&&snapshot.available&&!Object.keys(query).length&&(!displayProduct||!isDemoProduct(displayProduct))&&(!category||snapshot.products.some(item=>item.cat===category.id&&!isDemoProduct(item)));
  return {
    title,description,
    ...(!route&&seo?.googleVerification?{verification:{google:seo.googleVerification}}:{}),
    robots:{index:indexable,follow:isPublic},
    ...(canonical?{alternates:{canonical}}:{}),
    openGraph:{title,description,siteName:'دیبارژ',locale:'fa_IR',type:'website',...(canonical?{url:canonical}:{}),...(base?{images:[{url:new URL(image,base).href,alt:displayProduct?.name||'دیبارژ'}]}:{})},
    twitter:{card:'summary_large_image',title,description,...(base?{images:[new URL(image,base).href]}:{})},
  };
}

export default async function Page({params,searchParams}:Props){
  const [{slug=[]},query,snapshot]=await Promise.all([params,searchParams,loadStorefront()]);
  if(slug.length===1&&slug[0]==='support')redirect('/?support=1');
  if(!recognizedRoute(slug,snapshot))notFound();
  const base=siteOrigin();
  const wholesale=slug[0]==='wholesale'&&slug.length===2;
  const product=slug[0]==='product'||wholesale?snapshot.products.find(item=>item.id===slug[1]):undefined;
  const pack=wholesale&&product?snapshot.packs[product.id]:undefined;
  const category=slug[0]==='category'?snapshot.categories.find(item=>item.id===slug[1]):undefined;
  let structuredData:Record<string,unknown>|undefined;
  const productImage=product&&(snapshot.content.images[product.image]||product.image);
  if(base&&product&&productImage&&availableImage(productImage)&&snapshot.available&&!isDemoProduct(product)&&(!wholesale||pack)){
    let availability:string|undefined;
    if(pack)availability=pack.stock>0?'https://schema.org/InStock':'https://schema.org/OutOfStock';
    else try{const stock=await db().query('SELECT coalesce(sum(quantity),0)::text AS quantity FROM shop_inventory WHERE product_id=$1',[product.id]);availability=Number(stock.rows[0]?.quantity)>0?'https://schema.org/InStock':'https://schema.org/OutOfStock';}catch{/* do not invent availability during a database outage */}
    structuredData={'@context':'https://schema.org','@type':'Product',name:pack?`${product.name} - جین ${pack.units} عددی`:product.name,description:pack?`${product.desc}؛ ${pack.units} قطعه در هر جین. ${pack.description}`:product.desc,sku:pack?`${product.id}-wholesale`:product.id,image:new URL(productImage,base).href,offers:{'@type':'Offer',url:new URL(`/${wholesale?'wholesale':'product'}/${encodeURIComponent(product.id)}`,base).href,priceCurrency:'IRR',price:(pack?pack.price:product.price)*10,...(availability?{availability}:{}),seller:{'@type':'Organization',name:'دیبارژ'}}};
  }
  const homeSchema=base&&snapshot.available&&slug.length===0?{'@context':'https://schema.org','@graph':[{'@type':'Organization','@id':new URL('/#organization',base).href,name:'دیبارژ',alternateName:['فروشگاه دیبارژ','Diba Rozh'],url:base.href,logo:new URL('/icon.png',base).href},{'@type':'WebSite','@id':new URL('/#website',base).href,name:'فروشگاه دیبارژ',url:base.href,inLanguage:'fa-IR',publisher:{'@id':new URL('/#organization',base).href}}]}:undefined;
  const breadcrumbSchema=base&&slug.length===2&&(product||category)?{'@context':'https://schema.org','@type':'BreadcrumbList',itemListElement:[{'@type':'ListItem',position:1,name:'فروشگاه دیبارژ',item:base.href},{'@type':'ListItem',position:2,name:wholesale?'فروش به همکار':product?'محصولات':'دسته‌بندی‌ها',item:new URL(wholesale?'/wholesale':'/shop',base).href},{'@type':'ListItem',position:3,name:product?.name||category?.name,item:new URL('/'+slug.map(encodeURIComponent).join('/'),base).href}]}:undefined;
  const jsonLd=[homeSchema,breadcrumbSchema,structuredData].filter(Boolean);
  return <>{jsonLd.map((item,index)=><script key={index} type="application/ld+json" dangerouslySetInnerHTML={{__html:JSON.stringify(item).replace(/</g,'\\u003c')}}/>)}<Store key={slug.join('/')+JSON.stringify(query)} path={slug} initialProducts={snapshot.products} initialPacks={snapshot.available?snapshot.packs:undefined} initialContent={snapshot.content} initialSupportOpen={query.support==='1'}/></>;
}
