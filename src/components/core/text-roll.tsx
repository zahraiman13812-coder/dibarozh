import type {ReactNode} from 'react';

/** Compatibility wrapper: headings now render once, without rolling or duplicated text. */
export function TextRoll({children,className=''}:{children:ReactNode;className?:string}){
  return className?<span className={className}>{children}</span>:<>{children}</>;
}
