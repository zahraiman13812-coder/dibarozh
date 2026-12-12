import type {MetadataRoute} from 'next';
import {loadStorefront,siteOrigin,publicTitles,isDemoProduct} from '../server/storefront';
export const dynamic='force-dynamic';
export default async function sitemap():Promise<MetadataRoute.Sitemap>{
  const base=siteOrigin();
  if(!base)return [];
  const snapshot=await loadStorefront();
  if(!snapshot.available)return [];
  const realProducts=snapshot.products.filter(product=>!isDemoProduct(product));
  const paths=['/',...Object.keys(publicTitles).map(key=>`/${key}`),...snapshot.categories.filter(category=>realProducts.some(product=>product.cat===category.id)).map(category=>`/category/${encodeURIComponent(category.id)}`),...realProducts.map(product=>`/product/${encodeURIComponent(product.id)}`),...realProducts.filter(product=>snapshot.packs[product.id]?.enabled).map(product=>`/wholesale/${encodeURIComponent(product.id)}`)];
  return [...new Set(paths)].map(path=>({url:new URL(path,base).href}));
}
