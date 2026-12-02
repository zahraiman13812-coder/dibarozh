'use client';
import {storeApi} from '../lib/server-api';
import {createContext,useContext,useEffect,useState,type ReactNode} from 'react';
export type HomeCategory={id:string;name:string;image:string};
export type SiteContent={texts:Record<string,string>;images:Record<string,string>;links:Record<string,string>;categoryItems?:HomeCategory[];specialMode?:'auto'|'manual';specialProductIds?:string[];arrivalsMode?:'auto'|'manual';arrivalProductIds?:string[];phone:string;address:string;showBenefits:boolean;hiddenSections:string[];theme?:{primary:string;accent:string;background:string;text:string;buttonRadius:number;iconStyle:'outline'|'filled'}};
export const defaults:SiteContent={texts:{},images:{},links:{},phone:process.env.NEXT_PUBLIC_STORE_PHONE||'',address:process.env.NEXT_PUBLIC_STORE_ADDRESS||'',showBenefits:true,hiddenSections:[],theme:{primary:'#571732',accent:'#9f446a',background:'#fdf7f9',text:'#5d1b37',buttonRadius:8,iconStyle:'outline'}};
const Context=createContext({content:defaults,save:async(value:SiteContent)=>{void value;},t:(s:string)=>s});
export function SiteContentProvider({children}:{children:ReactNode}){const [content,setContent]=useState(defaults);useEffect(()=>{storeApi<Partial<SiteContent>>('content').then(v=>setContent({...defaults,...v})).catch(()=>{});},[]);const save=async(v:SiteContent)=>{await storeApi('admin/content','POST',v);setContent(v)};const theme=content.theme??defaults.theme!;return <Context.Provider value={{content,save,t:s=>content.texts[s]??s}}><div style={{'--navy':theme.primary,'--accent':theme.accent,'--paper':theme.background,'--ink':theme.text,'--button-radius':`${theme.buttonRadius}px`} as React.CSSProperties}>{children}</div></Context.Provider>}
export const useSiteContent=()=>useContext(Context);
export function safeLink(s:string){return /^https?:\/\/[^\s]+$/i.test(s)||(/^\/(?!\/)[^\s\\]*$/.test(s));}
