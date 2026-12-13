'use client';
import {useSiteContent} from './site-content';
import {swatchStyle} from '../lib/color-swatches';

type Props={colors:string[];value:string;onChange:(value:string)=>void;label?:string;className?:string};
export default function ColorSwatchSelector({colors,value,onChange,label='رنگ',className=''}:Props){
  const {t}=useSiteContent();
  if(!colors.length)return null;
  return <div className={`color-swatches ${className}`.trim()} role="radiogroup" aria-label={t(label)}>{colors.map(color=>{const active=value===color;return <button key={color} type="button" className={`color-swatch${active?' current':''}`} role="radio" aria-checked={active} aria-label={`${t(label)} ${t(color)}`} title={t(color)} onClick={()=>onChange(color)}><span className="color-swatch-fill" style={swatchStyle(color)}/></button>;})}</div>;
}
