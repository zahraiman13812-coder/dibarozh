'use client';
import {useEffect,useRef,useState,type FormEvent} from 'react';
import Link from 'next/link';
import {Headphones,Send,X,MessageCircle,Trash2} from 'lucide-react';
import {storeApi,StoreApiError} from '../lib/server-api';
import './support-chat.css';

type Message={id:string;sender:'customer'|'staff';body:string;created_at:string};
type History={messages:Message[];older:string|null;deletedIds?:string[]};
const date=(value:string)=>new Date(value).toLocaleString('fa-IR',{month:'short',day:'numeric',hour:'2-digit',minute:'2-digit'});
function mergeMessages(previous:Message[],incoming:Message[]){
 return [...new Map([...previous,...incoming].map(m=>[m.id,m])).values()].sort((a,b)=>a.id.length-b.id.length||a.id.localeCompare(b.id));
}

function earlierId(a:string|null,b:string|undefined){
 if(!b)return a;
 if(!a)return b;
 return b.length<a.length||(b.length===a.length&&b.localeCompare(a)<0)?b:a;
}
function reconcile(previous:Message[],result:History,deleted:Set<string>){
 return mergeMessages(previous,result.messages).filter(m=>!deleted.has(m.id));
}

export function SupportConversation({customerId}:{customerId?:string}){
 const staff=Boolean(customerId);
 const base=staff?'admin/support/messages':'customer/support';
 const query=customerId?`?customer=${encodeURIComponent(customerId)}`:'';
 const [messages,setMessages]=useState<Message[]>([]),[older,setOlder]=useState<string|null>(null),[loaded,setLoaded]=useState(false);
 const [draft,setDraft]=useState(''),[busy,setBusy]=useState(false),[loadingOlder,setLoadingOlder]=useState(false),[error,setError]=useState(''),[sendError,setSendError]=useState(''),[denied,setDenied]=useState(false);
 const [deleting,setDeleting]=useState<string|null>(null);
 const oldestLoaded=useRef<string|null>(null),deletedMessages=useRef(new Set<string>());
 const historyRef=useRef<HTMLDivElement>(null),stickToBottom=useRef(true),first=useRef(true),inFlight=useRef(false),valid=useRef(true),readThrough=useRef<string|null>(null);
 useEffect(()=>{
  let active=true;valid.current=true;let timer:number|undefined;
  async function refresh(){
   try{
    const result=await storeApi<History>(base+query+(oldestLoaded.current?(query?'&':'?')+'from='+encodeURIComponent(oldestLoaded.current):''));
    if(!active)return;
    oldestLoaded.current=earlierId(oldestLoaded.current,result.messages[0]?.id);
    for(const id of result.deletedIds??[])deletedMessages.current.add(id);
    setMessages(previous=>reconcile(previous,result,deletedMessages.current));
    if(first.current){setOlder(result.older);first.current=false;}
    setLoaded(true);setError('');setDenied(false);
    const latest=result.messages.at(-1)?.id;
    if(!staff&&latest&&latest!==readThrough.current&&result.messages.some(message=>message.sender==='staff')&&document.visibilityState==='visible'){
     try{await storeApi('customer/support/read','POST',{through:latest});if(active)readThrough.current=latest;}catch{/* A read receipt is optional; retry on the next poll. */}
    }
   }catch(cause){if(!active)return;setError((cause as Error).message);if(cause instanceof StoreApiError&&[401,403,404].includes(cause.status)){setMessages([]);setOlder(null);setDenied(true);first.current=true;oldestLoaded.current=null;deletedMessages.current.clear();}}
   finally{if(active)timer=window.setTimeout(refresh,5000);}
  }
  void refresh();return()=>{active=false;valid.current=false;window.clearTimeout(timer);};
 },[base,query,staff]);
 useEffect(()=>{const el=historyRef.current;if(el&&stickToBottom.current)el.scrollTop=el.scrollHeight;},[messages]);
 async function loadOlder(){
  if(!older||loadingOlder)return;setLoadingOlder(true);setSendError('');
  try{const result=await storeApi<History>(base+query+(query?'&':'?')+'before='+encodeURIComponent(older));if(!valid.current)return;stickToBottom.current=false;oldestLoaded.current=earlierId(oldestLoaded.current,result.messages[0]?.id);for(const id of result.deletedIds??[])deletedMessages.current.add(id);
    setMessages(previous=>reconcile(previous,result,deletedMessages.current));setOlder(result.older);}
  catch(cause){if(valid.current)setSendError((cause as Error).message);}
  finally{if(valid.current)setLoadingOlder(false);}
 }
 async function removeMessage(id:string){
  if(!customerId||deleting||denied||!window.confirm('این پیام برای شما و مشتری حذف شود؟'))return;
  setDeleting(id);setSendError('');
  try{await storeApi('admin/support/messages/delete','POST',{customerId,messageId:id});if(!valid.current)return;deletedMessages.current.add(id);setMessages(previous=>previous.filter(m=>m.id!==id));}
  catch(cause){if(valid.current)setSendError((cause as Error).message);}
  finally{if(valid.current)setDeleting(null);}
 }
 async function send(event:FormEvent<HTMLFormElement>){
  event.preventDefault();if(inFlight.current||denied||!draft.trim()||draft.length>2000)return;
  inFlight.current=true;setBusy(true);setSendError('');
  try{const result=await storeApi<Message>(base,'POST',{body:draft,...(customerId?{customerId}:{})});if(!valid.current)return;stickToBottom.current=true;oldestLoaded.current=earlierId(oldestLoaded.current,result.id);setMessages(previous=>mergeMessages(previous,[result]).filter(m=>!deletedMessages.current.has(m.id)));setDraft('');}
  catch(cause){if(valid.current)setSendError((cause as Error).message);}
  finally{inFlight.current=false;if(valid.current)setBusy(false);}
 }
 return <div className="diba-chat-conversation">
  <div className="diba-chat-history" ref={historyRef} role="log" aria-label="پیام‌های گفتگو" onScroll={e=>{const el=e.currentTarget;stickToBottom.current=el.scrollHeight-el.scrollTop-el.clientHeight<80;}}>
   {older&&<button type="button" className="diba-chat-older" onClick={loadOlder} disabled={loadingOlder}>{loadingOlder?'در حال دریافت…':'پیام‌های قدیمی‌تر'}</button>}
   {!loaded&&!error&&<p role="status">در حال دریافت پیام‌ها…</p>}
   {loaded&&!messages.length&&!denied&&<p>{staff?'پیامی وجود ندارد.':'سلام! سوالتان را اینجا بنویسید. پشتیبانی پس از بررسی پاسخ می‌دهد.'}</p>}
   {messages.map(m=><div key={m.id} className={'diba-chat-message '+((staff?m.sender==='staff':m.sender==='customer')?'own':'other')}><small>{m.sender==='staff'?'پشتیبانی دیبارژ':staff?'مشتری':'شما'}</small><div dir="auto">{m.body}</div><time dateTime={m.created_at}>{date(m.created_at)}</time>{staff&&<button type="button" className="diba-chat-delete" disabled={!!deleting||denied} onClick={()=>void removeMessage(m.id)} aria-label="حذف پیام"><Trash2 size={15}/>{deleting===m.id?'در حال حذف…':'حذف پیام'}</button>}</div>)}
  </div>
  {error&&<p className="diba-chat-error" role="status">{error}</p>}
  {sendError&&<p className="diba-chat-error" role="alert">{sendError}</p>}
  <form className="diba-chat-compose" onSubmit={send}>
   <label className="diba-chat-label" htmlFor={staff?'staff-chat-message':'customer-chat-message'}>متن پیام</label>
   <textarea id={staff?'staff-chat-message':'customer-chat-message'} placeholder="پیام خود را بنویسید…" value={draft} onChange={e=>setDraft(e.target.value)} maxLength={2000} rows={2} disabled={busy||denied} required/>
   <button type="submit" className="diba-chat-send" disabled={busy||denied||!draft.trim()} aria-label="ارسال پیام"><Send size={19}/><span>{busy?'در حال ارسال':'ارسال'}</span></button>
  </form>
 </div>;
}

export default function SupportChat({open,onOpenChange,ready,signedIn,isTest}:{open:boolean;onOpenChange:(value:boolean)=>void;ready:boolean;signedIn:boolean;isTest?:boolean}){
 const trigger=useRef<HTMLButtonElement>(null),closeButton=useRef<HTMLButtonElement>(null);
 const [unread,setUnread]=useState(0);
 useEffect(()=>{
  if(!ready||!signedIn||isTest||open)return;
  let active=true;let timer:number|undefined;
  async function refresh(){
   try{const result=await storeApi<{count:number}>('customer/support/unread');if(active)setUnread(result.count);}
   catch{if(active)setUnread(0);}
   finally{if(active)timer=window.setTimeout(refresh,20000);}
  }
  void refresh();return()=>{active=false;window.clearTimeout(timer);};
 },[ready,signedIn,isTest,open]);
 const close=()=>{onOpenChange(false);trigger.current?.focus();};
 useEffect(()=>{if(open)closeButton.current?.focus();},[open]);
 return <div className="diba-chat-widget" dir="rtl">
  {open&&<section className="diba-chat-window" id="diba-chat-window" role="dialog" aria-labelledby="diba-chat-title" onKeyDown={e=>{if(e.key==='Escape'){e.stopPropagation();close();}}}>
   <div className="diba-chat-header"><span className="diba-chat-emblem"><Headphones size={24}/></span><div><h2 id="diba-chat-title">پشتیبانی دیبارژ</h2><p>پرسش‌های شما را همین‌جا پاسخ می‌دهیم.</p></div><button ref={closeButton} type="button" className="diba-chat-close" onClick={close} aria-label="بستن گفتگو"><X size={20}/></button></div>
   {!ready?<p className="diba-chat-login" role="status">در حال بررسی حساب کاربری…</p>:!signedIn||isTest?<div className="diba-chat-login"><MessageCircle size={26}/><strong>برای گفتگو وارد حساب شوید</strong><p>با شماره موبایل خود وارد شوید تا پیام‌ها و پاسخ‌های پشتیبانی فقط برای شما نمایش داده شوند.</p><Link className="diba-chat-login-link" href="/account?chatAfterLogin=1" onClick={()=>onOpenChange(false)}>ورود / ثبت‌نام</Link></div>:<SupportConversation/>}
  </section>}
  <button ref={trigger} type="button" className="diba-chat-launcher" onClick={()=>open?close():onOpenChange(true)} aria-label={open?'بستن پشتیبانی':unread>0&&signedIn&&!isTest?`گفتگو با پشتیبانی، ${unread} پاسخ جدید`:'گفتگو با پشتیبانی'} aria-expanded={open} aria-controls={open?'diba-chat-window':undefined}>{open?<X size={28}/>:<Headphones size={28}/>} {!open&&signedIn&&!isTest&&unread>0&&<span className="diba-chat-badge" aria-hidden="true">{unread>99?'۹۹+':unread.toLocaleString('fa-IR')}</span>}</button>
 </div>;
}
