'use client';
import {useReducedMotion} from './use-reduced-motion';
import {AnimatePresence,motion,type Variants} from 'motion/react';
import {useEffect,useState} from 'react';

type TextVariants={container:Variants;item:Variants};
export const blurSlideVariants:TextVariants={container:{hidden:{opacity:0},visible:{opacity:1,transition:{staggerChildren:.01}},exit:{transition:{staggerChildren:.01,staggerDirection:1}}},item:{hidden:{opacity:0,filter:'blur(10px) brightness(0%)'},visible:{opacity:1,y:0,filter:'blur(0px) brightness(100%)',transition:{duration:.4}},exit:{opacity:0,y:-30,filter:'blur(10px) brightness(0%)',transition:{duration:.4}}}};
export const rotateTextVariants:TextVariants={container:{hidden:{opacity:0},visible:{opacity:1,transition:{staggerChildren:.05}}},item:{hidden:{opacity:0,rotateX:90,y:10},visible:{opacity:1,rotateX:0,y:0,transition:{duration:.2}}}};
// Persian and other joining scripts must remain in whole words, not separate glyphs.
function splitText(text:string,per:'char'|'word'){return per==='word'||/[\u0600-\u08ff]/u.test(text)?text.split(/(\s+)/u).filter(Boolean):Array.from(text);}
export function TextEffect({children,className='',per='char',delay=.5,variants=rotateTextVariants,trigger=true,scroll=true}:{children:string;className?:string;per?:'char'|'word';delay?:number;variants?:TextVariants;trigger?:boolean;scroll?:boolean}){
 const reduced=useReducedMotion();const parts=splitText(children,per);const container={...variants.container,visible:{...(variants.container.visible as object),transition:{...((variants.container.visible as {transition?:object})?.transition??{}),delayChildren:delay}}};
 return <span className={`text-effect ${className}`}><span className="text-effect-reader">{children}</span><AnimatePresence mode="wait">{trigger&&<motion.span key={children} aria-hidden="true" className="text-effect-visual" variants={container} initial={reduced?false:'hidden'} animate={reduced||!scroll?'visible':'hidden'} whileInView={scroll?'visible':undefined} viewport={{once:true,amount:'some'}} exit={reduced?undefined:'exit'}>{parts.map((part,i)=>/^\s+$/u.test(part)?part:<motion.span key={i} className="text-effect-unit" variants={reduced?undefined:variants.item}>{part}</motion.span>)}</motion.span>}</AnimatePresence></span>;
}
export function RotatingText({messages}:{messages:string[]}){const reduced=useReducedMotion();const [index,setIndex]=useState(0);const [trigger,setTrigger]=useState(true);const count=messages.length;useEffect(()=>{if(reduced||count<2)return;const id=window.setTimeout(()=>{if(trigger)setTrigger(false);else{setIndex(i=>(i+1)%count);setTrigger(true)}},trigger?3200:650);return()=>window.clearTimeout(id)},[count,trigger,reduced]);return <span className="rotating-text" aria-live="off"><TextEffect per="char" delay={0} scroll={false} variants={blurSlideVariants} trigger={reduced||trigger}>{messages[index%Math.max(1,count)]??''}</TextEffect></span>}
