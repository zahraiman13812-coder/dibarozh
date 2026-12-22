'use client';

import {useSyncExternalStore} from 'react';
import {cartDeadlines,pruneCart,type CartDeadlines} from './cart-expiry';
import {cartStorageKey} from './payment';
import {cartLineKey,validCartKind} from './wholesale-packs.mjs';

export type CartItem={id:string;size:string;color:string;qty:number;kind?:'wholesale'|'retail'};
const emptyCart:CartItem[]=[];
let cachedCart:CartItem[]=emptyCart;
let cachedValue:string|null|undefined;
let cachedDeadlines:CartDeadlines={};
let expiryTimer:ReturnType<typeof setTimeout>|undefined;
let needsPersistence=false;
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
  const now=Date.now();
  try{
    const value=window.localStorage.getItem(cartStorageKey);
    if(value!==cachedValue){
      cachedValue=value;
      try{
        const saved=JSON.parse(value||'{}');
        cachedCart=normalizeCart(saved.cart);
        cachedDeadlines=cartDeadlines(cachedCart,saved.expiresAt,now);
        needsPersistence=cachedCart.length>0&&JSON.stringify(saved.expiresAt)!==JSON.stringify(cachedDeadlines);
      }catch{cachedCart=[];cachedDeadlines={};needsPersistence=false;}
    }
  }catch{/* Keep the in-memory cart when browser storage is unavailable. */}
  const active=pruneCart(cachedCart,cachedDeadlines,now);
  if(active!==cachedCart){
    cachedCart=active;
    cachedDeadlines=cartDeadlines(active,cachedDeadlines,now);
    needsPersistence=true;
  }
  return cachedCart;
}

function notify(){for(const listener of listeners)listener();}
function persistCart(){
  const value=JSON.stringify({cart:cachedCart,expiresAt:cachedDeadlines});
  try{window.localStorage.setItem(cartStorageKey,value);cachedValue=value;needsPersistence=false;}catch{/* In-memory navigation still works. */}
}
function scheduleExpiry(){
  if(expiryTimer!==undefined)clearTimeout(expiryTimer);
  expiryTimer=undefined;
  if(!listeners.size)return;
  const next=Math.min(...Object.values(cachedDeadlines));
  if(Number.isFinite(next))expiryTimer=setTimeout(syncCart,Math.max(1,next-Date.now()));
}
function syncCart(){
  getCart();
  // Do not write a stale snapshot over another tab's explicit action.
  if(needsPersistence){
    try{if(window.localStorage.getItem(cartStorageKey)===cachedValue)persistCart();}catch{}
  }
  notify();
  scheduleExpiry();
}
function onStorage(event:StorageEvent){if(event.key===cartStorageKey||event.key===null)syncCart();}
function subscribe(listener:()=>void){
  listeners.add(listener);
  if(listeners.size===1){
    window.addEventListener('storage',onStorage);
    window.addEventListener('focus',syncCart);
    document.addEventListener('visibilitychange',syncCart);
    syncCart();
  }
  return()=>{
    listeners.delete(listener);
    if(!listeners.size){
      window.removeEventListener('storage',onStorage);
      window.removeEventListener('focus',syncCart);
      document.removeEventListener('visibilitychange',syncCart);
      if(expiryTimer!==undefined)clearTimeout(expiryTimer);
      expiryTimer=undefined;
    }
  };
}
const getServerCart=()=>emptyCart;

export function useCart(){return useSyncExternalStore(subscribe,getCart,getServerCart);}

/** Explicit cart actions preserve the first deadline for each selected SKU. */
export function updateCart(update:CartItem[]|((current:CartItem[])=>CartItem[])){
  const current=getCart();
  const next=normalizeCart(typeof update==='function'?update(current):update);
  cachedDeadlines=cartDeadlines(next,cachedDeadlines,Date.now());
  cachedCart=next;
  persistCart();
  notify();
  scheduleExpiry();
  return next;
}
