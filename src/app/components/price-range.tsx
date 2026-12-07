'use client';

import {useId,type CSSProperties} from 'react';
import {formatFaCurrency,formatFaNumber} from '../lib/format';
import MoneyInput from './money-input';
import {useSiteContent} from './site-content';

type Props={prices:number[];minValue:number;maxValue?:number;onChange:(minimum:number,maximum:number)=>void};

/** A single price-distribution track with two native, keyboard-operable handles. */
export default function PriceRange({prices,minValue,maxValue,onChange}:Props){
  const {t}=useSiteContent();
  const id=useId();
  const maximum=Math.max(1,...prices.filter(Number.isFinite));
  const lower=Math.min(maximum,Math.max(0,minValue||0));
  const upper=Math.max(lower,Math.min(maximum,maxValue??maximum));
  const lowerPercent=lower/maximum*100,upperPercent=upper/maximum*100;
  const bins=Array.from({length:24},()=>0);
  for(const price of prices)if(Number.isFinite(price)&&price>=0)bins[Math.min(23,Math.floor(price/maximum*24))]++;
  const peak=Math.max(1,...bins);
  const updateLower=(value:number)=>onChange(Math.min(upper,Math.max(0,value)),upper);
  const updateUpper=(value:number)=>onChange(lower,Math.max(lower,Math.min(maximum,value)));
  return <fieldset className="price-range" aria-describedby={id+'-summary'}>
    <legend>{t('بازه قیمت')}</legend>
    <div className="price-range-chart" dir="ltr" style={{'--range-start':`${lowerPercent}%`,'--range-end':`${upperPercent}%`} as CSSProperties}>
      <div className="price-range-bars" aria-hidden="true">{bins.map((count,index)=><span key={index} className={(index+1)/24*maximum>=lower&&index/24*maximum<=upper?'selected':''} style={{height:`${Math.max(3,count/peak*100)}%`}}/>)}</div>
      <div className="price-range-track" aria-hidden="true"><span/></div>
      <input className="price-range-handle price-range-lower" type="range" min={0} max={maximum} step={1} value={lower} disabled={!prices.length} onChange={event=>updateLower(Number(event.target.value))} aria-label={t('حداقل قیمت')} aria-valuemax={upper} aria-valuetext={formatFaCurrency(lower)} style={{zIndex:lowerPercent>90?4:2}}/>
      <input className="price-range-handle price-range-upper" type="range" min={0} max={maximum} step={1} value={upper} disabled={!prices.length} onChange={event=>updateUpper(Number(event.target.value))} aria-label={t('حداکثر قیمت')} aria-valuemin={lower} aria-valuetext={formatFaCurrency(upper)}/>
    </div>
    <p id={id+'-summary'} className="price-range-summary" aria-live="polite">{t('از')} {formatFaNumber(lower,0)} {t('تا')} {formatFaCurrency(upper)}</p>
    <div className="price-range-fields">
      <label>{t('حداکثر قیمت')}<MoneyInput aria-label={t('حداکثر قیمت به تومان')} value={upper} min={lower} max={maximum} onValueChange={value=>updateUpper(value??maximum)}/></label>
      <label>{t('حداقل قیمت')}<MoneyInput aria-label={t('حداقل قیمت به تومان')} value={lower} min={0} max={upper} onValueChange={value=>updateLower(value??0)}/></label>
    </div>
    <small>{t('مبالغ به تومان هستند. هر دو دستگیره را روی همین نمودار جابه‌جا کنید.')}</small>
  </fieldset>;
}
