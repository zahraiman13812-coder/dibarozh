import type {CSSProperties} from 'react';
export function BorderTrail({size=100,style}:{size?:number;style?:CSSProperties}){return <span className="border-trail" aria-hidden="true" style={style}><span className="border-trail-light" style={{width:size,height:size}}/></span>}
