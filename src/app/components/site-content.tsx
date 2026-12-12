'use client';
import {storeApi} from '../lib/server-api';
import {createContext,useContext,useEffect,useState,type ReactNode} from 'react';
import {usePathname} from 'next/navigation';
import {textPageForPath} from '../lib/text-pages';
import {normalizeSiteTheme,defaultTheme,type SiteTheme} from '../lib/site-theme';
import type {SiteBanner} from '../lib/site-banners';
export type {SiteBanner} from '../lib/site-banners';
export type HomeCategory={id:string;name:string;image:string;active?:boolean};
export type SiteContent={texts:Record<string,string>;pageTexts?:Record<string,Record<string,string>>;images:Record<string,string>;links:Record<string,string>;categoryItems?:HomeCategory[];banners?:SiteBanner[];specialMode?:'auto'|'manual';specialProductIds?:string[];arrivalsMode?:'auto'|'manual';arrivalProductIds?:string[];arrivalPromoBanners?:SiteBanner[];shopMaxPrice?:number;showBenefits:boolean;hiddenSections:string[];theme?:SiteTheme};
export const defaults:SiteContent={texts:{},images:{},links:{},showBenefits:true,hiddenSections:[],theme:defaultTheme};
const normalizeContent=(value?:Partial<SiteContent>):SiteContent=>({...defaults,...value,theme:normalizeSiteTheme(value?.theme)});
const Context=createContext({content:defaults,save:async(value:SiteContent)=>{void value;},t:(s:string)=>s,sharedText:(s:string)=>s});
export function SiteContentProvider({children,initialContent}:{children:ReactNode;initialContent?:SiteContent}){
  const [content,setContent]=useState<SiteContent>(()=>normalizeContent(initialContent));
  const pathname=usePathname()||'/',page=textPageForPath(pathname);
  useEffect(()=>{let active=true;storeApi<Partial<SiteContent>>('content').then(value=>{if(active)setContent(normalizeContent(value));}).catch(()=>{});return()=>{active=false;};},[]);
  const save=async(value:SiteContent)=>{const next=normalizeContent(value);await storeApi('admin/content','POST',next);setContent(next);};
  const theme=normalizeSiteTheme(content.theme);
  const sharedText=(text:string)=>content.texts[text]??(text==='تمام حقوق برای دیبارژ محفوظ است.'?content.texts['تمام حقوق برای دیبارژ محفوظ است. · نسخه نمایشی فرانت‌اند']:undefined)??text;
  return <Context.Provider value={{content,save,t:text=>content.pageTexts?.[page]?.[text]??sharedText(text),sharedText}}><div className="site-content-root" style={{'--navy':theme.primary,'--accent':theme.accent,'--paper':theme.background,'--ink':theme.text,'--line':theme.line,'--button-radius':`${theme.buttonRadius}px`} as React.CSSProperties}>{children}</div></Context.Provider>;
}
export const useSiteContent=()=>useContext(Context);
export function safeLink(s:string){return /^https?:\/\/[^\s]+$/i.test(s)||(/^\/(?!\/)[^\s\\]*$/.test(s));}
export function safeSocialLink(network:'instagram'|'rubika',value:string){
  if(!value)return true;
  try{const url=new URL(value);return url.protocol==='https:'&&!url.username&&!url.password&&!url.port&&
    (network==='instagram'?['instagram.com','www.instagram.com']:['rubika.ir','www.rubika.ir']).includes(url.hostname);
  }catch{return false;}
}
