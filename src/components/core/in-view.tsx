'use client';
import {useReducedMotion} from './use-reduced-motion';
import {motion,type HTMLMotionProps,type Variants} from 'motion/react';
export const scrollVariants:Variants={hidden:{opacity:0,y:30,scale:.95,filter:'blur(4px)'},visible:{opacity:1,y:0,scale:1,filter:'blur(0px)',transitionEnd:{filter:'none'}}};
export const scrollTransition={duration:.3,ease:'easeInOut' as const};
// Re-entering from either direction replays the animation. Keep the threshold
// small enough for long sections and short mobile viewports.
export function useScrollReveal(){const reduced=useReducedMotion();return {initial:false as const,whileInView:'visible',viewport:{once:false,amount:'some' as const,margin:'0px 0px -4% 0px' as const},variants:reduced?{hidden:{opacity:1},visible:{opacity:1}}:scrollVariants,transition:reduced?{duration:0}:scrollTransition};}
type Props=HTMLMotionProps<'div'>&{viewOptions?:HTMLMotionProps<'div'>['viewport']};
export function InView({viewOptions,variants,transition,...props}:Props){const reveal=useScrollReveal();const reduced=useReducedMotion();return <motion.div {...props} {...reveal} initial={reduced?false:'hidden'} animate={reduced?'visible':'hidden'} variants={reduced?reveal.variants:variants??reveal.variants} transition={reduced?{duration:0}:transition??reveal.transition} viewport={{...reveal.viewport,...viewOptions,once:false}}/>;}
