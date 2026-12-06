'use client';

import {useSyncExternalStore} from 'react';

let preference:MediaQueryList|undefined;
const query=()=>preference??=window.matchMedia('(prefers-reduced-motion: reduce)');
const subscribe=(onChange:()=>void)=>{
  const media=query();
  media.addEventListener('change',onChange);
  return()=>media.removeEventListener('change',onChange);
};
const getSnapshot=()=>query().matches;
const getServerSnapshot=()=>false;

/** Use the same first render on server and client, then apply the user's motion preference. */
export function useReducedMotion(){
  return useSyncExternalStore(subscribe,getSnapshot,getServerSnapshot);
}
