'use client';
import {useEffect,useState} from 'react';
import {MapPin} from 'lucide-react';
import StoreImage from './store-image';
import {useSiteContent} from './site-content';
import {storeApi} from '../lib/server-api';
type Contact={address:string;google?:string;neshan?:string;balad?:string;published?:boolean};
const maps=[{key:'google',label:'گوگل مپ',image:'google-maps',hosts:['google.com','www.google.com','maps.google.com','maps.app.goo.gl','goo.gl']},{key:'neshan',label:'نشان',image:'neshan',hosts:['neshan.org','www.neshan.org','map.neshan.org','nshn.ir']},{key:'balad',label:'بلد',image:'balad',hosts:['balad.ir','www.balad.ir']}] as const;
function safeMap(value:string|undefined,hosts:readonly string[]){try{const u=new URL(value||'');return u.protocol==='https:'&&!u.username&&!u.password&&hosts.includes(u.hostname)?u.href:''}catch{return ''}}
export default function PublicContact({shared=false}:{shared?:boolean}){
 const {t:pageText,sharedText}=useSiteContent();const t=shared?sharedText:pageText;
 const [contact,setContact]=useState<Contact|null>(null);
 useEffect(()=>{let active=true;storeApi<Contact>('contact').then(v=>{if(active)setContact(v)}).catch(()=>{});return()=>{active=false}},[]);
 if(!contact?.published)return null;
 const address=typeof contact.address==='string'?contact.address.trim():'';
 const links=maps.map(m=>({...m,url:safeMap(contact[m.key],m.hosts)||(m.key==='google'&&address?`https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(address)}`:'')})).filter(m=>m.url);
 if(!address&&!links.length)return null;
 return <div className="public-contact">

 {address&&<div className="contact-info-row"><MapPin size={20} aria-hidden="true"/><div><strong>{t("آدرس فروشگاه")}</strong><span>{address}</span></div></div>}
 {links.length>0&&<div className="contact-directions"><strong>{t("مسیریابی فروشگاه")}</strong><div className="map-links">{links.map(m=><a key={m.key} href={m.url} target="_blank" rel="noopener noreferrer" aria-label={`مسیریابی با ${m.label}`}><StoreImage src={`/images/maps/${m.image}.webp`} alt="" sizes="32px"/><span>{m.label}</span></a>)}</div></div>}
 </div>
}
