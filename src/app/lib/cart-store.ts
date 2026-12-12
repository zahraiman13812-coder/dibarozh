'use client';

import {useSyncExternalStore} from 'react';
import {cartStorageKey} from './payment';
import {cartLineKey,validCartKind} from './wholesale-packs.mjs';

export type CartItem={id:string;size:string;color:string;qty:number;kind?:'wholesale'|'retail'};
const emptyCart:CartItem[]=[];
let cachedCart:CartItem[]=emptyCart;
let cachedValue:string|null|undefined;
const listeners=new Set<()=>void>();

function validItem(value:unknown):value is CartItem{
  if(typeof value!=='object'||value===null)return false;
  const item=value as Partial<CartItem>;
  return typeof item.id==='string'&&/^[a-z0-9-]{1,100}$/.test(item.id)
    &&typeof item.size==='string'&&item.size.length<=50
    &&typeof item.color==='string'&&item.color.length<=50&&validCartKind(item)
    &&Number.isInteger(item.qty)&&Number(item.qty)>0&&Number(item.qty)<=100;
}

export function normalizeCart(value:unknown):CartItem[]{
  if(!Array.isArray(value))return [];
  const items=new Map<string,CartItem>();
  for(const item of value.slice(0,100).filter(validItem)){
    const key=cartLineKey(item);
    const previous=items.get(key);
    items.set(key,{id:item.id,size:item.size,color:item.color,...(item.kind==='wholesale'?{kind:'wholesale' as const}:{}),qty:Math.min(100,(previous?.qty||0)+item.qty)});
  }
  return [...items.values()];
}

/** Local storage is read-only during rendering and route activation. */
export function getCart():CartItem[]{
  if(typeof window==='undefined')return emptyCart;
  try{
    const value=window.localStorage.getItem(cartStorageKey);
    if(value!==cachedValue){
      cachedValue=value;
      try{cachedCart=normalizeCart(JSON.parse(value||'{}').cart);}catch{cachedCart=[];}
    }
  }catch{/* Keep the in-memory cart when browser storage is unavailable. */}
  return cachedCart;
}

function notify(){for(const listener of listeners)listener();}
function onStorage(event:StorageEvent){if(event.key===cartStorageKey||event.key===null)notify();}
function subscribe(listener:()=>void){
  listeners.add(listener);
  if(listeners.size===1)window.addEventListener('storage',onStorage);
  return()=>{listeners.delete(listener);if(!listeners.size)window.removeEventListener('storage',onStorage);};
}
const getServerCart=()=>emptyCart;

export function useCart(){return useSyncExternalStore(subscribe,getCart,getServerCart);}

/** Only explicit cart actions write; a cached page can never persist stale state. */
export function updateCart(update:CartItem[]|((current:CartItem[])=>CartItem[])){
  const current=getCart();
  const next=normalizeCart(typeof update==='function'?update(current):update);
  const value=JSON.stringify({cart:next});
  cachedCart=next;
  try{window.localStorage.setItem(cartStorageKey,value);cachedValue=value;}catch{/* In-memory navigation still works. */}
  notify();
  return next;
}
