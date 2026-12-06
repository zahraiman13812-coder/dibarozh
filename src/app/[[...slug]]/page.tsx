import {notFound} from 'next/navigation';
import type {Metadata} from 'next';
import Store from '../store';
import {loadStorefront,siteOrigin,recognizedRoute,publicTitles,privateTitles} from '../../server/storefront';
import {db} from '../../server/db';
export const dynamic='force-dynamic';
type Props={params:Promise<{slug?:string[]}>;searchParams:Promise<Record<string,string|string[]|undefined>>};

export async function generateMetadata({params,searchParams}:Props):Promise<Metadata>{
  const [{slug=[]},query,snapshot]=await Promise.all([params,searchParams,loadStorefront()]);
  if(!recognizedRoute(slug,snapshot))notFound();
  const [route,sub]=slug;
  const product=route==='product'?snapshot.products.find(item=>item.id===sub):undefined;
  const category=route==='category'?snapshot.categories.find(item=>item.id===sub):undefined;
  const scope=route||'home';
  const translate=(text:string)=>snapshot.content.pageTexts?.[scope]?.[text]??snapshot.content.texts[text]??text;
  const name=product?.name||category?.name||(route?publicTitles[route]||privateTitles[route]||'محصول':'فروشگاه پوشاک بانوان');
  const title=`${translate(name)} | دیبارژ`;
  const description=(product?.desc||`${translate(name)} | فروشگاه پوشاک بانوان دیبارژ`).slice(0,300);
  const base=siteOrigin();
  const path='/'+slug.map(encodeURIComponent).join('/');
  const isPublic=!route||Boolean(publicTitles[route])||route==='product'||route==='category';
  const canonical=base&&isPublic?new URL(path,base).href:undefined;
  const image=product?(snapshot.content.images[product.image]||product.image):(snapshot.content.images['/images/diba-rozh.png']||'/images/diba-rozh.png');
  return {
    title,description,
    robots:{index:isPublic&&snapshot.available&&!Object.keys(query).length,follow:isPublic},
    ...(canonical?{alternates:{canonical}}:{}),
    openGraph:{title,description,siteName:'دیبارژ',locale:'fa_IR',type:'website',...(canonical?{url:canonical}:{}),...(base?{images:[{url:new URL(image,base).href,alt:product?.name||'دیبارژ'}]}:{})},
    twitter:{card:'summary_large_image',title,description,...(base?{images:[new URL(image,base).href]}:{})},
  };
}

export default async function Page({params,searchParams}:Props){
  const [{slug=[]},query,snapshot]=await Promise.all([params,searchParams,loadStorefront()]);
  if(!recognizedRoute(slug,snapshot))notFound();
  const base=siteOrigin();
  const product=slug[0]==='product'?snapshot.products.find(item=>item.id===slug[1]):undefined;
  let structuredData:Record<string,unknown>|undefined;
  if(base&&product&&snapshot.available){
    let availability:string|undefined;
    try{const stock=await db().query('SELECT coalesce(sum(quantity),0)::text AS quantity FROM shop_inventory WHERE product_id=$1',[product.id]);availability=Number(stock.rows[0]?.quantity)>0?'https://schema.org/InStock':'https://schema.org/OutOfStock';}catch{/* do not invent availability during a database outage */}
    structuredData={'@context':'https://schema.org','@type':'Product',name:product.name,description:product.desc,sku:product.id,image:new URL(snapshot.content.images[product.image]||product.image,base).href,offers:{'@type':'Offer',url:new URL(`/product/${encodeURIComponent(product.id)}`,base).href,priceCurrency:'IRR',price:product.price*10,...(availability?{availability}:{}),seller:{'@type':'Organization',name:'دیبارژ'}}};
  }
  return <>{structuredData&&<script type="application/ld+json" dangerouslySetInnerHTML={{__html:JSON.stringify(structuredData).replace(/</g,'\\u003c')}}/>}<Store key={slug.join('/')+JSON.stringify(query)} path={slug} initialProducts={snapshot.products} initialContent={snapshot.content}/></>;
}
