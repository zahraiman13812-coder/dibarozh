import type {MetadataRoute} from 'next';
import {loadStorefront,siteOrigin,publicTitles} from '../server/storefront';
export const dynamic='force-dynamic';
export default async function sitemap():Promise<MetadataRoute.Sitemap>{
  const base=siteOrigin();
  if(!base)return [];
  const snapshot=await loadStorefront();
  if(!snapshot.available)return [];
  const paths=['/',...Object.keys(publicTitles).map(key=>`/${key}`),...snapshot.categories.map(category=>`/category/${encodeURIComponent(category.id)}`),...snapshot.products.map(product=>`/product/${encodeURIComponent(product.id)}`)];
  return [...new Set(paths)].map(path=>({url:new URL(path,base).href,changeFrequency:path==='/'?'daily':path.startsWith('/product/')?'weekly':'monthly',priority:path==='/'?1:path==='/shop'?.9:path.startsWith('/product/')?.8:.5}));
}
