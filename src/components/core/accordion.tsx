'use client';
import {useReducedMotion} from './use-reduced-motion';
import {createContext,useContext,useState,type ComponentPropsWithoutRef,type ReactNode} from 'react';
import {motion,type Transition,type Variants} from 'motion/react';
const spring:Transition={type:'spring',stiffness:120,damping:20};
const defaults:Variants={expanded:{opacity:1,scale:1},collapsed:{opacity:0,scale:0.7}};
const Context=createContext({transition:spring,variants:defaults});
const Open=createContext(false);
export function Accordion({children,className,transition=spring,variants=defaults}:{children:ReactNode;className?:string;transition?:Transition;variants?:Variants}){return <Context.Provider value={{transition,variants}}><div className={className}>{children}</div></Context.Provider>}
export function AccordionItem({children,open=false,value: _value,...props}:Omit<ComponentPropsWithoutRef<'details'>,'open'> & {open?:boolean;value?:string}){void _value;const [expanded,setExpanded]=useState(open);return <Open.Provider value={expanded}><details {...props} open={expanded} onToggle={e=>setExpanded(e.currentTarget.open)} data-motion-accordion="">{children}</details></Open.Provider>}
export function AccordionTrigger(props:ComponentPropsWithoutRef<'summary'>){return <summary {...props}/>}
export function AccordionContent({children,className}:{children:ReactNode;className?:string}){const expanded=useContext(Open),{transition,variants}=useContext(Context),reduced=useReducedMotion();return <motion.div className={className} data-accordion-content="" initial={false} animate={reduced?'expanded':expanded?'expanded':'collapsed'} variants={variants} transition={reduced?{duration:0}:transition} style={{transformOrigin:'right top'}}>{children}</motion.div>}
