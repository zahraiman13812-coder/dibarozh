'use client';
import {useReducedMotion} from './use-reduced-motion';
import {TextRoll} from '@/components/core/text-roll';
import {motion,type Variants,type Transition} from 'motion/react';
import {useEffect,useRef,useId,createContext,useContext,type ReactNode} from 'react';
import {X} from 'lucide-react';
const defaults:Variants={initial:{scale:.9,filter:'blur(10px)',y:'100%'},animate:{scale:1,filter:'blur(0px)',y:0,transitionEnd:{filter:'none'}}};
const spring:Transition={type:'spring',bounce:0,duration:.4};
const Context=createContext({close:()=>{},titleId:'',descriptionId:''});
export function Dialog({children,onClose,variants=defaults,transition=spring}:{children:ReactNode;onClose:()=>void;variants?:Variants;transition?:Transition}){
 const ref=useRef<HTMLDialogElement>(null),titleId=useId(),descriptionId=useId();const reduced=useReducedMotion();
 useEffect(()=>{const dialog=ref.current;const previous=document.activeElement instanceof HTMLElement?document.activeElement:null;if(dialog&&!dialog.open)dialog.showModal();return()=>{dialog?.close();if(previous?.isConnected)previous.focus({preventScroll:true})}},[]);
 return <Context.Provider value={{close:onClose,titleId,descriptionId}}><dialog ref={ref} className="shop-dialog motion-dialog" aria-labelledby={titleId} onCancel={e=>{e.preventDefault();onClose()}} onClick={e=>{if(e.target===e.currentTarget)onClose()}}><motion.div className="dialog-body" variants={variants} transition={transition} initial={reduced?false:'initial'} animate="animate">{children}</motion.div></dialog></Context.Provider>
}
export function DialogContent({children,className=''}:{children:ReactNode;className?:string}){return <div className={className}>{children}</div>}
export function DialogHeader({children}:{children:ReactNode}){return <div className="dialog-title">{children}</div>}
export function DialogTitle({children}:{children:ReactNode}){const {titleId}=useContext(Context);return <h2 id={titleId}><TextRoll>{children}</TextRoll></h2>}
export function DialogDescription({children}:{children:ReactNode}){const {descriptionId}=useContext(Context);return <p id={descriptionId}>{children}</p>}
export function DialogTrigger({children,onClick,className='',label}:{children:ReactNode;onClick:()=>void;className?:string;label?:string}){return <button type="button" className={className} onClick={onClick} aria-haspopup="dialog" aria-label={label}>{children}</button>}
export function DialogClose({label='بستن'}:{label?:string}){const {close}=useContext(Context);return <button type="button" className="iconbtn" onClick={close} aria-label={label}><X/></button>}
