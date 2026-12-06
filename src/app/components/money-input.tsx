'use client';

import {useEffect,useRef,type ComponentProps} from 'react';
import {formatFaNumber,parseFaNumber} from '../lib/format';

type Props=Omit<ComponentProps<'input'>,'value'|'onChange'|'type'|'min'|'max'>&{
  value:number|undefined;
  onValueChange:(value:number|undefined)=>void;
  min?:number;
  max?:number;
};

/** Currency values remain integers in state; only the editable presentation is grouped. */
export default function MoneyInput({value,onValueChange,min=0,max=1_000_000_000,...props}:Props){
  const ref=useRef<HTMLInputElement>(null);
  useEffect(()=>{
    ref.current?.setCustomValidity(value!==undefined&&(!Number.isSafeInteger(value)||value<min||value>max)
      ?`مبلغ باید بین ${formatFaNumber(min,0)} و ${formatFaNumber(max,0)} تومان باشد.`:'');
  },[value,min,max]);
  return <input {...props} ref={ref} type="text" inputMode="numeric" dir="ltr"
    value={value===undefined?'':formatFaNumber(value,0)}
    onChange={event=>{
      const raw=event.target.value;
      if(!raw.trim()){onValueChange(undefined);return;}
      const number=parseFaNumber(raw);
      if(Number.isSafeInteger(number)&&number>=0)onValueChange(number);
    }}/>
}
