import {db} from './db';
import {RequestProblem} from './http';
import {restoreInventory,type OrderRow} from './payments';
import {bluFee} from '../app/lib/blupal';

export function bluMode(){
  const key=process.env.BLUPAL_API_KEY?.trim();
  if(!key || process.env.NODE_TLS_REJECT_UNAUTHORIZED==='0')return null;
  try{
    const site=new URL(process.env.SITE_URL||'');
    if(key.startsWith('blu_live_') && site.protocol==='https:')return 'live';
    if(key.startsWith('blu_test_') && ['localhost','127.0.0.1','[::1]'].includes(site.hostname))return 'sandbox';
  }catch{}
  return null;
}
export function bluEnabled(){
  return process.env.BLUPAL_ENABLED==='true' && !!bluMode();
}
async function request(path:string,amount?:number){
  try{
    if(!bluMode())throw Error();
    const res=await fetch('https://blupal.top/api/v1/invoices/'+path,{
      method:amount?'POST':'GET',headers:{'X-API-Key':process.env.BLUPAL_API_KEY!.trim(),'Content-Type':'application/json',Accept:'application/json'},
      body:amount?JSON.stringify({amount}):undefined,cache:'no-store',redirect:'error',signal:AbortSignal.timeout(8500)
    });
    if(!res.ok)throw Error();
    const doc=await res.json();
    if(doc.success!==true || doc.mode!==bluMode())throw Error();
    return doc;
  }catch{throw new RequestProblem('ارتباط با بلوپل برقرار نشد. دوباره تلاش کنید.',502);}
}
function integer(value:unknown){
  return (typeof value==='number'||typeof value==='string') && /^[1-9]\d*$/.test(String(value)) && Number.isSafeInteger(Number(value))?Number(value):NaN;
}
export async function createBlu(base:number){
  const fee=bluFee(base), total=base+fee, amount=total*10;
  if(!Number.isSafeInteger(base)||amount<100000||amount>500000000)throw new RequestProblem('مبلغ با کارمزد باید بین ۱۰ هزار و ۵۰ میلیون تومان باشد.');
  const doc=await request('create',amount);
  const id=integer(doc.invoice_id),final=integer(doc.final_amount);
  const prefix=doc.mode==='sandbox'?'https://blupal.top/sandbox/payment/':'https://blupal.top/payment/';
  const link=doc.payment_link;
  if(!id||doc.status!=='PENDING'||integer(doc.amount)!==amount||!final||final<amount||final>amount+999||
     typeof link!=='string'||!link.startsWith(prefix)||!/^[a-zA-Z0-9_-]+$/.test(link.slice(prefix.length))||
     (doc.expires_at!=null && !(Date.parse(doc.expires_at)>Date.now())))
    throw new RequestProblem('اطلاعات فاکتور بلوپل معتبر نیست.',502);
  return {id,fee,total,final,mode:doc.mode,link,expires:doc.expires_at??null};
}
export type BluOrder=OrderRow & {blu_id:string;blu_final:string;blu_mode:string;blu_link:string;blu_fee:string};
export async function reconcile(order:BluOrder){
  if(order.payment_status!=='pending')return order;
  if(order.blu_mode!==bluMode())throw new RequestProblem('استعلام درگاه در دسترس نیست.',503);
  const doc=await request(String(order.blu_id));
  if(integer(doc.invoice_id)!==Number(order.blu_id)||integer(doc.amount)!==Number(order.total)*10||
    integer(doc.final_amount)!==Number(order.blu_final)||doc.mode!==order.blu_mode)
    throw new RequestProblem('مغایرت فاکتور پرداخت',502);
  if(doc.status==='PENDING')return order;
  const paid=doc.status==='PAID';
  if(!paid && !['EXPIRED','CANCELED'].includes(doc.status))throw new RequestProblem('وضعیت ناشناخته',502);
  const client=await db().connect();
  try{
    await client.query('BEGIN');
    const current=(await client.query<BluOrder>('SELECT * FROM shop_orders WHERE id=$1 AND blu_id=$2 AND blu_mode=$3 AND total=$4 AND blu_final=$5 FOR UPDATE',
      [order.id,order.blu_id,order.blu_mode,order.total,order.blu_final])).rows[0];
    if(!current)throw Error('Missing invoice');
    if(current.payment_status!=='pending'){await client.query('COMMIT');return current;}
    if(current.inventory_released)throw Error('Reservation released');
    if(!paid)await restoreInventory(client,[current]);
    const updated=await client.query<BluOrder>(`UPDATE shop_orders SET payment_status=$2,status=$3,
      inventory_released=$4,payment_reference=$5,paid_at=CASE WHEN $4 THEN NULL ELSE now() END WHERE id=$1 RETURNING *`,
      [order.id,paid?'succeeded':doc.status==='EXPIRED'?'expired':'cancelled',paid?'ثبت شده':'لغو شده',!paid,
      paid?'BLU-'+order.blu_mode+'-'+order.blu_id:null]);
    await client.query('COMMIT');
    return updated.rows[0];
  }catch(e){await client.query('ROLLBACK');throw e;}finally{client.release();}
}

export async function pollBlu(){
  const batch=await db().query<BluOrder>(`UPDATE shop_orders SET blu_checked=now() WHERE id IN
    (SELECT id FROM shop_orders WHERE blu_mode=$1 AND payment_status='pending'
     AND (blu_checked IS NULL OR blu_checked < now()-interval '29 seconds')
     ORDER BY blu_checked NULLS FIRST LIMIT 12 FOR UPDATE SKIP LOCKED) RETURNING *`,[bluMode()]);
  for(const order of batch.rows){
    try{await reconcile(order);}catch{console.warn('BluPal verification deferred',order.id);}
  }
}
