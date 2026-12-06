'use client';
import {useReducedMotion} from './use-reduced-motion';
import {motion,type Variants,type HTMLMotionProps} from 'motion/react';
import {scrollTransition} from './in-view';
import {createContext,type ReactNode,type Ref} from 'react';
export const boxVariants:Variants={hidden:{opacity:0,filter:'blur(12px)',y:-60,rotateX:90},visible:{opacity:1,filter:'blur(0px)',y:0,rotateX:0,transition:{type:'spring',bounce:0.3,duration:1},transitionEnd:{filter:'none'}}};
export const cardVariants:Variants={hidden:{opacity:0,scale:0.8},visible:{opacity:1,scale:1,transition:{type:'spring',stiffness:120,damping:20}}};
const slideVariants:Variants={hidden:{opacity:0,y:20},visible:{opacity:1,y:0}};
const container:Variants={hidden:{opacity:0,y:12},visible:{opacity:1,y:0,transition:{...scrollTransition,staggerChildren:0.05}}};
export const GroupItemVariants=createContext<Variants|null>(null);
type Props=Omit<HTMLMotionProps<'div'>,'variants'|'children'>&{children:ReactNode;preset?:'scale'|'slide'|'box';variants?:{container?:Variants;item?:Variants};ref?:Ref<HTMLDivElement>};
export function AnimatedGroup({children,preset='scale',variants,ref,...props}:Props){const reduced=useReducedMotion();const item=variants?.item??(preset==='box'?boxVariants:preset==='slide'?slideVariants:cardVariants);return <GroupItemVariants.Provider value={reduced?{hidden:{opacity:1},visible:{opacity:1}}:item}><motion.div {...props} ref={ref} data-motion-group={preset} initial={reduced?false:'hidden'} animate={reduced?"visible":"hidden"} whileInView="visible" viewport={{once:false,amount:"some"}} variants={reduced?{hidden:{opacity:1},visible:{opacity:1}}:variants?.container??container}>{children}</motion.div></GroupItemVariants.Provider>}
