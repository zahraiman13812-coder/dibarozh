'use client';
import type {ReactNode} from 'react';
// Keep complete Persian words and preserve nested icons or links without duplicating them.
export function TextRoll({children,className=''}:{children:ReactNode;className?:string}){
 const plain=typeof children==='string'||typeof children==='number';
 return plain?<span className={`text-roll ${className}`}><span className="text-roll-track"><span>{children}</span><span aria-hidden="true">{children}</span></span></span>:<span className={`text-roll text-roll-composite ${className}`}>{children}</span>
}
