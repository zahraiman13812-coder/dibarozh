'use client';
import {useEffect,useState} from 'react';
import {MessageCircle} from 'lucide-react';
import {storeApi,StoreApiError} from '../lib/server-api';
import {SupportConversation} from './support-chat';

type Thread={id:string;phone:string;sender:'customer'|'staff';body:string;created_at:string};
export default function AdminSupport(){
 const [threads,setThreads]=useState<Thread[]>([]),[selected,setSelected]=useState<Thread|null>(null),[page,setPage]=useState(0),[more,setMore]=useState(false),[error,setError]=useState(''),[loaded,setLoaded]=useState(false);
 useEffect(()=>{
  let active=true;let timer:number|undefined;
  async function refresh(){
   try{const result=await storeApi<{threads:Thread[];more:boolean}>('admin/support?page='+page);if(active){setThreads(result.threads);setMore(result.more);setLoaded(true);setError('');}}
   catch(cause){if(active){setError((cause as Error).message);if(cause instanceof StoreApiError&&[401,403].includes(cause.status)){setThreads([]);setSelected(null);}}}
   finally{if(active)timer=window.setTimeout(refresh,5000);}
  }
  void refresh();return()=>{active=false;window.clearTimeout(timer);};
 },[page]);
 const changePage=(next:number)=>{setLoaded(false);setThreads([]);setPage(next);};
 return <section className="panel diba-chat-admin"><h2><MessageCircle size={23}/> پیام‌های پشتیبانی</h2><p>گفتگوهای مشتریان ثبت‌نام‌شده را انتخاب کنید و مستقیماً پاسخ دهید.</p>{error&&<p role="alert" className="diba-chat-error">{error}</p>}<div className="diba-chat-admin-grid"><div className="diba-chat-inbox" aria-label="گفتگوهای مشتریان">{!loaded&&!error&&<p>در حال دریافت گفتگوها…</p>}{loaded&&!threads.length&&<p>گفتگویی در این صفحه وجود ندارد.</p>}{threads.map(thread=><button type="button" key={thread.id} className={'diba-chat-thread '+(selected?.id===thread.id?'active':'')} aria-pressed={selected?.id===thread.id} onClick={()=>setSelected(thread)}><strong dir="ltr">{thread.phone}</strong><span className="diba-chat-preview">{thread.body}</span><small>{thread.sender==='customer'?'منتظر پاسخ':'پاسخ داده شده'} · {new Date(thread.created_at).toLocaleString('fa-IR')}</small></button>)}<div className="diba-chat-pages"><button type="button" className="outline" disabled={!page||!loaded} onClick={()=>changePage(page-1)}>قبلی</button><span>{(page+1).toLocaleString('fa-IR')}</span><button type="button" className="outline" disabled={!more||!loaded||page>=1000} onClick={()=>changePage(page+1)}>بعدی</button></div></div><div className="diba-chat-admin-detail">{selected?<><h3>گفتگو با <bdi>{selected.phone}</bdi></h3><SupportConversation key={selected.id} customerId={selected.id}/></>:<p>برای مشاهده پیام‌ها یک گفتگو را انتخاب کنید.</p>}</div></div></section>;
}
