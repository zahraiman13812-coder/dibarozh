'use client';
import {useReducedMotion} from './use-reduced-motion';
import {AnimatePresence,motion} from 'motion/react';
import {Children,useEffect,useState,type ReactNode} from 'react';
export function TextLoop({children,className='',interval=3200}:{children:ReactNode;className?:string;interval?:number}){
 const items=Children.toArray(children),count=items.length;const [index,setIndex]=useState(0),[paused,setPaused]=useState(false);const reduced=useReducedMotion();
 useEffect(()=>{if(reduced||paused||count<2)return;const id=window.setInterval(()=>setIndex(i=>(i+1)%count),Math.max(1000,interval));return()=>window.clearInterval(id)},[count,interval,paused,reduced]);
 if(!count)return null;
 // Keep server and hydration markup identical; the reduced-motion media query hides the pause control.
 return <span className={`text-loop ${className}`}><span className="text-loop-measure" aria-hidden="true">{items.map((item,i)=><span key={i}>{item}</span>)}</span><span className="text-loop-stage" aria-live="off"><AnimatePresence initial={false} mode="wait"><motion.span key={reduced?0:index%count} initial={reduced?false:{y:'100%',opacity:0}} animate={{y:0,opacity:1}} exit={reduced?undefined:{y:'-100%',opacity:0}} transition={{duration:.3,ease:'easeInOut'}}>{items[reduced?0:index%count]}</motion.span></AnimatePresence></span>{count>1&&<button type="button" className="text-loop-pause" aria-label={paused?'ادامه نمایش پیام‌ها':'توقف نمایش پیام‌ها'} onClick={()=>setPaused(p=>!p)}>{paused?'▶':'Ⅱ'}</button>}</span>
}
