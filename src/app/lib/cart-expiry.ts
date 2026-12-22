import {cartLineKey} from './wholesale-packs.mjs';

export const CART_SELECTION_MS=24*60*60*1000;
type Line={id:string;size:string;color:string;kind?:'wholesale'|'retail';qty:number};
export type CartDeadlines=Record<string,number>;

// Unstamped legacy selections receive one transition window, saved on subscription.
// Changes to quantity do not restart an existing selection's deadline.
export function cartDeadlines(items:Line[],previous:unknown,now:number):CartDeadlines {
  const values=previous&&typeof previous==='object'&&!Array.isArray(previous)?previous as Record<string,unknown>:{};
  return Object.fromEntries(items.map(item=>{
    const key=cartLineKey(item);
    const deadline=values[key];
    return [key,typeof deadline==='number'&&Number.isSafeInteger(deadline)&&deadline>0
      ?Math.min(deadline,now+CART_SELECTION_MS):now+CART_SELECTION_MS];
  }));
}

export function pruneCart<T extends Line>(items:T[],deadlines:CartDeadlines,now:number):T[] {
  return items.some(item=>deadlines[cartLineKey(item)]<=now)
    ?items.filter(item=>deadlines[cartLineKey(item)]>now):items;
}
