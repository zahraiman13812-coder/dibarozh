'use client';
import {useReducedMotion} from './use-reduced-motion';
import {motion,type HTMLMotionProps} from 'motion/react';
import {useScrollReveal} from './in-view';
import {useContext} from 'react';
import {cardVariants,GroupItemVariants} from './animated-group';
function useAnimation(card=false){const reduced=useReducedMotion(),group=useContext(GroupItemVariants),reveal=useScrollReveal();return {initial:reduced?false:group?undefined:'hidden' as const,animate:group?undefined:reduced?'visible' as const:'hidden' as const,whileInView:group?undefined:'visible' as const,viewport:reveal.viewport,variants:group??(reduced?reveal.variants:card?cardVariants:reveal.variants),transition:reduced?{duration:0}:reveal.transition,'data-motion-box':card?'scale':'box'};}
export function AnimatedBox(props:HTMLMotionProps<'div'>){return <motion.div {...props} {...useAnimation()}/>}
export function AnimatedSection(props:HTMLMotionProps<'section'>){return <motion.section {...props} {...useAnimation()}/>}
export function AnimatedAside(props:HTMLMotionProps<'aside'>){return <motion.aside {...props} {...useAnimation()}/>}
export function AnimatedForm(props:HTMLMotionProps<'form'>){return <motion.form {...props} {...useAnimation()}/>}
export function AnimatedCard(props:HTMLMotionProps<'article'>){return <motion.article {...props} {...useAnimation(true)}/>}
