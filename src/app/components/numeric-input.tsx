'use client';
import {useState,useRef,useEffect,type ComponentProps} from 'react';
type Props=Omit<ComponentProps<'input'>,'type'|'min'|'max'|'step'> & {min?:number|string;max?:number|string;step?:number|string};
export default function NumericInput({value,onChange,onFocus,onBlur,min,max,step,inputMode,...props}:Props){
 const [draft,setDraft]=useState<string|null>(null);const ref=useRef<HTMLInputElement>(null);
 const shown=draft??String(value??'');
 useEffect(()=>{const n=Number(shown);const invalid=shown!==''&&(!Number.isFinite(n)||(min!==undefined&&n<Number(min))||(max!==undefined&&n>Number(max))||(step!=='any'&&Math.abs((n-Number(min??0))/Number(step??1)-Math.round((n-Number(min??0))/Number(step??1)))>1e-7));ref.current?.setCustomValidity(invalid?'عدد وارد شده معتبر نیست.':'');},[shown,min,max,step]);
 return <input {...props} ref={ref} type="text" dir="ltr" inputMode={inputMode??(step&&Number(step)<1?'decimal':'numeric')} value={shown} onFocus={e=>{setDraft(String(value??''));onFocus?.(e)}} onBlur={e=>{setDraft(null);onBlur?.(e)}} onChange={e=>{const raw=e.target.value.replace(/[۰-۹]/g,c=>String(c.charCodeAt(0)-1776)).replace(/[٠-٩]/g,c=>String(c.charCodeAt(0)-1632)).replace(/٫/g,'.');if(!/^\d*(?:\.\d*)?$/.test(raw))return;setDraft(raw);e.target.value=raw;if(raw===''||Number.isFinite(Number(raw)))onChange?.(e);}}/>;
}
