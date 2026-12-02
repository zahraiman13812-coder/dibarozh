import {readDocument} from '../server/db';
import type {MetadataRoute} from 'next';import {cats,defaultProducts} from './lib/catalog';
export const dynamic='force-dynamic';
export default async function sitemap():Promise<MetadataRoute.Sitemap>{const base=process.env.SITE_URL;if(!base)return [];const products=await readDocument('catalog',defaultProducts).catch(()=>defaultProducts);return ['/','/shop','/about','/contact','/faq','/shipping','/returns','/privacy','/terms','/size-guide','/wholesale',...cats.map(c=>`/category/${c[0]}`),...products.map(p=>`/product/${p.id}`)].map(path=>({url:new URL(path,base).href}));}
