'use client';
import NumericInput from './numeric-input';
import {TextRoll} from '@/components/core/text-roll';

import {AnimatedBox} from '@/components/core/animated-box';
import {useState,useEffect} from 'react';
import {measurementLabels} from '../lib/catalog';
import {storeApi} from '../lib/server-api';
import {useSiteContent} from './site-content';
export default function CustomerExtras({view}:{view:string}){const {t}=useSiteContent();const [measurements,setMeasurements]=useState<Record<string,number>>({}),[styles,setStyles]=useState<{name:string;items:{id:string;size:string;color:string}[]}[]>([]),[msg,setMsg]=useState('');useEffect(()=>{storeApi<{measurements?:Record<string,number>;styles?:typeof styles}>('customer/data').then(d=>{setMeasurements(d.measurements||{});setStyles(d.styles||[])}).catch(e=>setMsg(e.message))},[]);return <div className="form">{view==='measurements'?<form className="form" onSubmit={async e=>{e.preventDefault();try{await storeApi('customer/data','POST',{measurements});setMsg('اندازه‌ها ذخیره شدند.')}catch(e){setMsg((e as Error).message)}}}><h2><TextRoll>{t("اندازه‌های من (سانتی‌متر)")}</TextRoll></h2>{Object.entries(measurementLabels).map(([k,label])=><label key={k}>{t(label)}<NumericInput  min="1" max="250" step="0.1" value={measurements[k]||''} onChange={e=>setMeasurements(m=>({...m,[k]:Number(e.target.value)}))}/></label>)}<button className="primary">{t("ذخیره اندازه‌ها")}</button></form>:<><h2><TextRoll>{t("استایل‌های من")}</TextRoll></h2>{!styles.length&&<p>{t("هنوز استایلی ذخیره نکرده‌اید.")}</p>}{styles.map((s,i)=><AnimatedBox className="panel" key={i}><strong>{s.name}</strong>{s.items.map((x,j)=><p key={j}>{x.id} — {x.size} — {x.color}</p>)}<button className="outline" onClick={async()=>{try{const next=styles.filter((_,j)=>j!==i);await storeApi('customer/data','POST',{styles:next});setStyles(next)}catch(e){setMsg((e as Error).message)}}}>{t("حذف")}</button></AnimatedBox>)}</>}<p role="status">{t(msg)}</p></div>}
