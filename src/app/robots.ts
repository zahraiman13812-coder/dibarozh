import type {MetadataRoute} from 'next';
import {siteOrigin} from '../server/storefront';
export const dynamic='force-dynamic';
export default function robots():MetadataRoute.Robots{
  const base=siteOrigin();
  return {rules:{userAgent:'*',allow:'/',disallow:['/admin','/account','/tracking','/cart','/checkout','/payment','/favorites','/compare','/login','/register','/user','/search','/api/store/']},...(base?{sitemap:new URL('/sitemap.xml',base).href}:{})};
}
