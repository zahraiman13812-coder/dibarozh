'use client';
import {AnimatedGroup} from '@/components/core/animated-group';
import {AnimatedBox} from '@/components/core/animated-box';
import {useEffect,useState} from 'react';
import {Phone,MapPin} from 'lucide-react';
import StoreImage from './store-image';
import {storeApi} from '../lib/server-api';
type Contact={phone:string;address:string;google?:string;neshan?:string;balad?:string;published?:boolean};
export default function PublicContact(){const [contact,setContact]=useState<Contact|null>(null);useEffect(()=>{let active=true;storeApi<Contact>('contact').then(v=>{if(active)setContact(v)}).catch(()=>{});return()=>{active=false}},[]);if(!contact?.published)return null;const number=contact.phone.replace(/[۰-۹]/g,c=>String('۰۱۲۳۴۵۶۷۸۹'.indexOf(c))).replace(/[٠-٩]/g,c=>String('٠١٢٣٤٥٦٧٨٩'.indexOf(c))).replace(/[\s()-]/g,'');return <AnimatedBox className="public-contact">{contact.phone&&(/^\+?\d{7,15}$/.test(number)?<a href={`tel:${number}`}><Phone size={18}/><span dir="ltr">{contact.phone}</span></a>:<p>{contact.phone}</p>)}{contact.address&&<p><MapPin size={18}/>{contact.address}</p>}<AnimatedGroup preset="box" className="map-links">{([{key:'google',label:'گوگل مپ',image:'google-maps'},{key:'neshan',label:'نشان',image:'neshan'},{key:'balad',label:'بلد',image:'balad'}] as const).map(m=>{const url=contact[m.key];return url&&/^https:\/\//.test(url)?<a key={m.key} href={url} target="_blank" rel="noopener noreferrer"><StoreImage src={`/images/maps/${m.image}.webp`} alt="" sizes="32px"/>{m.label}</a>:null})}</AnimatedGroup></AnimatedBox>}
