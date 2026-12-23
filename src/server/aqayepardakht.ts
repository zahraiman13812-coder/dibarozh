import {admitPoll} from './aq-admission.mjs';
import {randomUUID} from 'node:crypto';
import type {PoolClient} from 'pg';
import {db} from './db';
import {RequestProblem,readLimitedBody} from './http';
import {restoreInventory,orderShape,type OrderRow} from './payments';
import {canCustomerCancelAq,customerCancelledAq,canAutoExpireAq} from './aq-customer-cancel.mjs';
import {isUuid} from './validation.mjs';
import {interpretGateway,validTransaction,validAmount,retrySeconds,type GatewayResult} from './aq-protocol.mjs';
export {validTransaction};

const panel='https://panel.aqayepardakht.ir';
import {aqConfig as config,aqEnabled} from './aq-config';
export {aqEnabled};
export function assertAqAmount(amount:number){
 if(!validAmount(amount))throw new RequestProblem('مبلغ درگاه باید بین ۱٬۰۰۰ و ۴۰۰٬۰۰۰٬۰۰۰ تومان باشد.',400);
}
async function call(method:'create'|'verify',amount:number,fields:Record<string,string>):Promise<GatewayResult>{
 const settings=config();
 if(!settings||!validAmount(amount))return {kind:'uncertain',code:'configuration'};
 try{
  const response=await fetch(panel+'/api/v2/'+method,{method:'POST',cache:'no-store',redirect:'error',signal:AbortSignal.timeout(8500),
   headers:{'Content-Type':'application/json',Accept:'application/json'},body:JSON.stringify({...fields,pin:settings.pin,amount})});
  const bytes=await readLimitedBody(response,16384);
  return interpretGateway(method,response.status,JSON.parse(new TextDecoder().decode(bytes)));
 }catch{return {kind:'uncertain',code:'transport'};}
}
type AqOrder=OrderRow & {aq_state:string;aq_operation:string|null;aq_lease_until:Date|null;aq_failures:number;elapsed:boolean;auto_expired:boolean;recent:boolean;leased:boolean;due:boolean};
type Purpose='create'|'verify';
type QueryClient=Pick<PoolClient,'query'>;
async function event(client:QueryClient,id:string,name:string,code:string|null=null,evidence:string|null=null){
 await client.query('INSERT INTO shop_aq_events(order_id,event,code,evidence) VALUES($1,$2,$3,$4)',[id,name,code,evidence]);
}
// Durable global concurrency budget; a lease never holds a PostgreSQL connection.
export async function claimAqSlot(client:QueryClient,purpose:Purpose,token:string){
 const result=await client.query(`UPDATE shop_aq_gateway_slots SET token=$2,lease_until=clock_timestamp()+interval '45 seconds'
 WHERE purpose=$1 AND slot=(SELECT slot FROM shop_aq_gateway_slots WHERE purpose=$1
 AND (lease_until IS NULL OR lease_until<=clock_timestamp()) ORDER BY slot LIMIT 1 FOR UPDATE SKIP LOCKED) RETURNING slot`,[purpose,token]);
 return !!result.rowCount;
}
async function releaseSlot(purpose:Purpose,token:string){
 await db().query('UPDATE shop_aq_gateway_slots SET token=NULL,lease_until=NULL WHERE purpose=$1 AND token=$2',[purpose,token]);
}
async function transaction<T>(fn:(client:PoolClient)=>Promise<T>):Promise<T>{
 const client=await db().connect();
 try{await client.query('BEGIN');await client.query("SET LOCAL lock_timeout='3s'; SET LOCAL statement_timeout='8s'; SET LOCAL idle_in_transaction_session_timeout='15s'");const value=await fn(client);await client.query('COMMIT');return value;}
 catch(e){await client.query('ROLLBACK');throw e;}finally{client.release();}
}
// Fence stale work before any network I/O. Renewal requires BOTH matching, unexpired leases.
async function renewDispatch(id:string,purpose:Purpose,token:string){
 return transaction(async client=>{
  const order=(await client.query<{aq_state:string}>(`SELECT aq_state FROM shop_orders
   WHERE id=$1 AND aq_operation=$2 AND aq_lease_until>clock_timestamp() FOR UPDATE`,[id,token])).rows[0];
  if(!order||(purpose==='create'?order.aq_state!=='creating':!['ready','closed'].includes(order.aq_state)))return false;
  const slot=await client.query(`UPDATE shop_aq_gateway_slots SET lease_until=clock_timestamp()+interval '45 seconds'
   WHERE purpose=$1 AND token=$2 AND lease_until>clock_timestamp() RETURNING slot`,[purpose,token]);
  if(!slot.rowCount)return false;
  await client.query("UPDATE shop_orders SET aq_lease_until=clock_timestamp()+interval '45 seconds' WHERE id=$1",[id]);
  return true;
 });
}
export async function logAqCreation(client:QueryClient,id:string){await event(client,id,'create_started');}
// Called ONLY after the reservation+creation intent is committed. Never retry create blindly.
export async function finishAqCreation(id:string,amount:number,invoiceId:string,token:string):Promise<OrderRow>{
 try{
  const settings=config();
  const dispatch=await renewDispatch(id,'create',token);
  const data=settings&&dispatch?await call('create',amount,{invoice_id:invoiceId,callback:settings.callback,callback_method:'GET'}):{kind:'uncertain' as const,code:dispatch?'configuration':'dispatch_lease_expired'};
  return await transaction(async client=>{
   const row=(await client.query<AqOrder>('SELECT * FROM shop_orders WHERE id=$1 FOR UPDATE',[id])).rows[0];
   if(!row)throw new RequestProblem('سفارش یافت نشد.',404);
   if(row.aq_operation!==token||!['creating','unknown'].includes(row.aq_state))return row;
   if(data.kind==='created'){
    const updated=await client.query<OrderRow>(`UPDATE shop_orders SET aq_transid=$2,aq_state='ready',aq_operation=NULL,aq_lease_until=NULL,
    aq_next_check=now()+interval '2 minutes',aq_last_code=NULL WHERE id=$1 RETURNING *`,[id,data.id]);
    await event(client,id,'create_succeeded');return updated.rows[0];
   }
   if(data.kind==='rejected'){
    await restoreInventory(client,[row]);
    const updated=await client.query<OrderRow>(`UPDATE shop_orders SET aq_state='rejected',aq_operation=NULL,aq_lease_until=NULL,aq_last_code=$2,
    payment_status='failed',status='لغو شده',inventory_released=true WHERE id=$1 RETURNING *`,[id,data.code]);
    await event(client,id,'create_rejected',data.code);return updated.rows[0];
   }
   const code='code' in data?data.code:'unexpected';
   const updated=await client.query<OrderRow>(`UPDATE shop_orders SET aq_state='unknown',aq_operation=NULL,aq_lease_until=NULL,aq_last_code=$2 WHERE id=$1 RETURNING *`,[id,code]);
   await event(client,id,'create_unknown',code);return updated.rows[0];
  });
 }finally{await releaseSlot('create',token).catch(()=>console.warn('AQ create lease will expire'));}
}
// Optional readout for manual admin requests. This does not change settlement,
 // retry, lease, inventory, or callback decisions.
type VerifyObservation={kind:'not_checked'|'paid'|'unpaid'|'uncertain';code?:string};
type SettleOptions={ownerClose?:boolean;force?:boolean;evidence?:string;poll?:boolean;customerCancel?:{customerId:string;orderId:string};observation?:VerifyObservation};
export async function settleAq(transid:string,{ownerClose=false,force=false,evidence,poll=false,customerCancel,observation}:SettleOptions={}){
 if(!validTransaction(transid))throw new RequestProblem('شناسه تراکنش معتبر نیست.');
 const token=randomUUID();
 const claim=await transaction(async client=>{
  const order=(await client.query<AqOrder>(`SELECT *,payment_expires_at<=now() AS elapsed,
    coalesce(aq_checked_at>now()-interval '15 seconds',false) AS recent,
    coalesce(aq_lease_until>now(),false) AS leased,coalesce(aq_next_check<=now(),false) AS due FROM shop_orders WHERE aq_transid=$1 AND NOT is_test AND blu_id IS NULL FOR UPDATE`,[transid])).rows[0];
  if(!order)throw new RequestProblem('تراکنش پیدا نشد.',404);
  if(customerCancel){
   if(order.id!==customerCancel.orderId||order.customer_id!==customerCancel.customerId)throw new RequestProblem('سفارش پیدا نشد.',404);
   if(!canCustomerCancelAq(order))return {order,claimed:false,result:order.payment_status};
  }
  if(['late_paid','recovered_paid_review'].includes(order.aq_state))return {order,claimed:false,result:'review'};
  if(!['ready','closed'].includes(order.aq_state))return {order,claimed:false,result:order.payment_status};
  if(order.aq_state==='ready'&&(order.payment_status!=='pending'||order.inventory_released||order.status==='لغو شده'))return {order,claimed:false,result:'review'};
  if(!force&&!order.due&&(poll||Boolean(order.aq_last_code&&order.aq_last_code!=='0')))return {order,claimed:false,result:order.aq_state==='closed'?'review':order.payment_status};
  if(ownerClose&&(!order.elapsed||!evidence))throw new RequestProblem('پایان مهلت و سند قطعی ابطال الزامی است.',409);
  if(order.leased||(!force&&order.recent)||!await claimAqSlot(client,'verify',token))return {order,claimed:false,result:order.aq_state==='closed'?'review':order.payment_status};
  await client.query("UPDATE shop_orders SET aq_operation=$2,aq_lease_until=clock_timestamp()+interval '45 seconds',aq_checked_at=now(),aq_next_check=LEAST(aq_next_check,now()+interval '45 seconds') WHERE id=$1",[order.id,token]);
  return {order,claimed:true,result:order.payment_status};
 });
 if(!claim.claimed)return claim.result;
 try{
  if(!await renewDispatch(claim.order.id,'verify',token))return 'review';
  const data=await call('verify',Number(claim.order.total),{transid});
  return await transaction(async client=>{
   const order=(await client.query<AqOrder>(`SELECT *,payment_expires_at<=now() AS elapsed, created_at<=now()-interval '24 hours' AS auto_expired FROM shop_orders WHERE id=$1 FOR UPDATE`,[claim.order.id])).rows[0];
   if(!order||order.aq_operation!==token)return 'review';
   const code='code' in data?data.code:'unexpected';
   // Only report a fresh result when this attempt still owns the fenced row.
   // If the transaction fails, adminResolveAq throws rather than returning this readout.
   if(observation){observation.kind=data.kind==='paid'||data.kind==='unpaid'?data.kind:'uncertain';observation.code=code;}
   if(data.kind==='paid'){
    const late=order.aq_state==='closed'||order.inventory_released||order.status==='لغو شده';
    const recovered=!late&&order.aq_recovery_only===true;
    await client.query(`UPDATE shop_orders SET payment_status='succeeded',status=CASE WHEN $3 THEN 'لغو شده' WHEN $5 THEN 'نیازمند بررسی پرداخت' ELSE 'ثبت شده' END,
     paid_at=coalesce(paid_at,now()),payment_reference=$2,aq_state=CASE WHEN $3 THEN 'late_paid' WHEN $5 THEN 'recovered_paid_review' ELSE 'paid' END,
     aq_operation=NULL,aq_lease_until=NULL,aq_next_check=NULL,aq_last_code=$4,aq_failures=0 WHERE id=$1`,[order.id,'AQ-'+transid,late,code,recovered]);
    await event(client,order.id,late?'late_payment_review':recovered?'recovered_payment_review':'verified',code);
    return late||recovered?'review':'succeeded';
   }
   // Code 0 is evidence of no completed payment at this instant, not a provider-side void.
   // A locally abandoned order remains in closed reconciliation; late payments go to review.
   const customerClose=!!customerCancel&&order.id===customerCancel.orderId&&order.customer_id===customerCancel.customerId&&canCustomerCancelAq(order);
   const autoClose=!ownerClose&&!customerCancel&&canAutoExpireAq(order);
   if(data.kind==='unpaid'&&order.aq_state==='ready'&&((ownerClose&&order.elapsed&&evidence)||customerClose||autoClose)){
    const terminalStatus=customerClose?'cancelled':autoClose?'expired':'failed';
    await restoreInventory(client,[order]);
    await client.query(`UPDATE shop_orders SET payment_status=$3,status='لغو شده',inventory_released=true,aq_state='closed',
     aq_operation=NULL,aq_lease_until=NULL,aq_closed_at=now(),aq_next_check=now()+CASE WHEN $3 IN ('cancelled','expired') THEN interval '1 minute' ELSE interval '1 hour' END,
     aq_last_code=$2 WHERE id=$1`,[order.id,code,terminalStatus]);
    await event(client,order.id,customerClose?'customer_cancelled':autoClose?'reservation_expired':'owner_closed',code,customerClose||autoClose?null:evidence);
    return terminalStatus;
   }
   const failures=data.kind==='unpaid'?0:Math.min(100000,order.aq_failures+1);
   await client.query(`UPDATE shop_orders SET aq_operation=NULL,aq_lease_until=NULL,aq_checked_at=now(),aq_last_code=$2,aq_failures=$3,
    aq_next_check=CASE WHEN aq_state='ready' THEN CASE WHEN $5 AND NOT aq_recovery_only AND
      GREATEST(payment_expires_at,created_at+interval '24 hours')>now()
      THEN LEAST(now()+$4::integer*interval '1 second',GREATEST(payment_expires_at,created_at+interval '24 hours'))
      ELSE now()+$4::integer*interval '1 second' END WHEN aq_state='closed' AND aq_closed_at>now()-interval '7 days' THEN now()+interval '1 day' ELSE NULL END WHERE id=$1`,[order.id,code,failures,retrySeconds(data.kind,failures,order.elapsed),data.kind==='unpaid']);
   // Avoid an unbounded log of identical polling outcomes; record changes and explicit operator actions.
   if(order.aq_last_code!==code||force)await event(client,order.id,'verify_'+data.kind,code);
   return order.aq_state==='closed'?(data.kind==='unpaid'?'failed':'review'):'pending';
  });
 }finally{await releaseSlot('verify',token).catch(()=>console.warn('AQ verify lease will expire'));}
}
/** Self-service, local cancellation only. The provider link is not irrevocably voided. */
export async function cancelCustomerAq(customerId:string,id:unknown){
 if(typeof id!=='string'||!isUuid(id))throw new RequestProblem('شناسه سفارش معتبر نیست.');
 const lookup=async()=>(await db().query<OrderRow>('SELECT * FROM shop_orders WHERE id=$1 AND customer_id=$2',[id,customerId])).rows[0];
 const order=await lookup();
 if(!order)throw new RequestProblem('سفارش پیدا نشد.',404);
 const result=(row:OrderRow)=>({...orderShape(row),cancelledRequestId:customerCancelledAq(row)?row.client_request_id??null:null});
 if(customerCancelledAq(order)||order.payment_status==='succeeded')return result(order);
 if(!canCustomerCancelAq(order)||!order.aq_transid)throw new RequestProblem('این سفارش قابل انصراف نیست؛ وضعیت پرداخت را بررسی کنید.',409);
 // No force: existing global slots, recent-check cooldown and error backoff still apply.
 await settleAq(order.aq_transid,{customerCancel:{customerId,orderId:id}});
 const current=await lookup();
 if(!current)throw new RequestProblem('سفارش پیدا نشد.',404);
 return result(current);
}
function evidenceText(value:unknown){
 if(typeof value!=='string'||value.trim().length<8||value.length>300)throw new RequestProblem('شماره سند یا توضیح قابل پیگیری (۸ تا ۳۰۰ کاراکتر) الزامی است.');
 return value.trim();
}
export async function adminResolveAq(id:unknown,close:boolean,proof:unknown){
 if(!isUuid(id))throw new RequestProblem('شناسه سفارش نامعتبر است.');
 const evidence=close?evidenceText(proof):undefined;
 const row=(await db().query<AqOrder>('SELECT * FROM shop_orders WHERE id=$1 AND aq_state IS NOT NULL',[id])).rows[0];
 if(!row)throw new RequestProblem('تراکنش پیدا نشد.',404);
 if(row.aq_transid){
  const verification:VerifyObservation={kind:'not_checked'};
  const status=await settleAq(row.aq_transid,{ownerClose:close,force:true,evidence,observation:verification});
  return {status,verification};
 }
 if(!close)return {status:row.payment_status};
 // No link was returned to the customer. Still require positive merchant-panel investigation.
 return transaction(async client=>{
  const order=(await client.query<AqOrder>("SELECT *,payment_expires_at<=now() AS elapsed,coalesce(aq_lease_until>now(),false) AS leased FROM shop_orders WHERE id=$1 FOR UPDATE",[id])).rows[0];
  if(order?.payment_status==='failed')return {status:'failed'};
  if(!order||order.aq_state!=='unknown'||order.aq_transid||order.leased||!order.elapsed||!evidence)throw new RequestProblem('ابتدا نتیجه ساخت تراکنش را در پنل درگاه تعیین تکلیف کنید.',409);
  await restoreInventory(client,[order]);
  await client.query("UPDATE shop_orders SET aq_state='closed',aq_operation=NULL,aq_lease_until=NULL,payment_status='failed',status='لغو شده',inventory_released=true WHERE id=$1",[id]);
  await event(client,order.id,'owner_closed_unknown',null,evidence);return {status:'failed'};
 });
}
export async function adminRecoverAq(id:unknown,transid:unknown,proof:unknown,invoice:unknown,amount:unknown){
 if(!isUuid(id)||!validTransaction(transid))throw new RequestProblem('شناسه معتبر نیست.');
 const evidence=evidenceText(proof);
 await transaction(async client=>{
  const order=(await client.query<AqOrder>("SELECT *,coalesce(aq_lease_until>now(),false) AS leased FROM shop_orders WHERE id=$1 FOR UPDATE",[id])).rows[0];
  const recoverable=order&&(order.aq_state==='unknown'&&order.payment_status==='pending'&&!order.inventory_released||order.aq_state==='closed'&&order.payment_status==='failed'&&order.inventory_released);
  if(!recoverable||!order||order.aq_transid||order.leased)throw new RequestProblem('این سفارش قابل بازیابی نیست.',409);
  if(typeof invoice!=='string'||!/^\d{6}$/.test(invoice)||invoice!==order.tracking_code||amount!==Number(order.total))throw new RequestProblem('شماره فاکتور یا مبلغ با سفارش منطبق نیست.',409);
  const assigned=await client.query('SELECT 1 FROM shop_orders WHERE aq_transid=$1',[transid]);
  if(assigned.rowCount)throw new RequestProblem('شناسه قبلاً به سفارش دیگری متصل شده است.',409);
  await client.query("UPDATE shop_orders SET aq_transid=$2,aq_state=CASE WHEN aq_state='closed' THEN 'closed' ELSE 'ready' END,aq_closed_at=CASE WHEN aq_state='closed' THEN coalesce(aq_closed_at,now()) ELSE aq_closed_at END,aq_recovery_only=true,aq_operation=NULL,aq_lease_until=NULL,aq_next_check=now() WHERE id=$1",[id,transid]);
  await event(client,order.id,'owner_attached_transaction',null,evidence);
 });
 return {status:await settleAq(transid,{force:true})};
}
export async function adminApproveAqRecovery(id:unknown,invoice:unknown,amount:unknown,proof:unknown){
 if(!isUuid(id))throw new RequestProblem('شناسه سفارش معتبر نیست.');
 const evidence=evidenceText(proof);
 return transaction(async client=>{
  const order=(await client.query<AqOrder>("SELECT * FROM shop_orders WHERE id=$1 FOR UPDATE",[id])).rows[0];
  if(!order||!order.aq_recovery_only||typeof invoice!=='string'||!/^\d{6}$/.test(invoice)||invoice!==order.tracking_code||amount!==Number(order.total))throw new RequestProblem('شماره فاکتور یا مبلغ با سفارش منطبق نیست.',409);
  if(order.aq_state==='paid')return {status:'succeeded'};
  if(order.aq_state!=='recovered_paid_review'||order.inventory_released)throw new RequestProblem('پرداخت قابل تأیید برای ارسال نیست.',409);
  await client.query("UPDATE shop_orders SET aq_state='paid',status='ثبت شده' WHERE id=$1",[id]);
  await event(client,order.id,'owner_approved_recovered_payment',null,evidence);
  return {status:'succeeded'};
 });
}
export async function adminRefundAq(id:unknown,reference:unknown,amount:unknown,restock:boolean,proof:unknown){
 if(!isUuid(id)||typeof reference!=='string'||! /^[A-Za-z0-9_-]{4,100}$/.test(reference))throw new RequestProblem('شناسه سفارش یا مرجع بازپرداخت نامعتبر است.');
 const evidence=evidenceText(proof);
 return transaction(async client=>{
  const order=(await client.query<AqOrder>('SELECT * FROM shop_orders WHERE id=$1 FOR UPDATE',[id])).rows[0];
  if(!order||!order.aq_transid)throw new RequestProblem('سفارش یافت نشد.',404);
  if(order.aq_state==='refunded'){
   if(order.aq_refund_ref!==reference||Number(order.total)!==amount||(order.aq_refund_restock!=null&&order.aq_refund_restock!==restock))throw new RequestProblem('بازپرداخت دیگری قبلاً ثبت شده است.',409);
   return {status:'refunded'};
  }
  if(!['paid','late_paid','recovered_paid_review'].includes(order.aq_state)||order.payment_status!=='succeeded'||amount!==Number(order.total))throw new RequestProblem('فقط بازپرداخت کامل و تأییدشده مجاز است.',409);
  if(restock&&!order.inventory_released)await restoreInventory(client,[order]);
  await client.query(`UPDATE shop_orders SET aq_state='refunded',payment_status='refunded',status='لغو شده',
   inventory_released=inventory_released OR $3,aq_refund_ref=$2,aq_refunded_at=now(),aq_refund_restock=$3 WHERE id=$1`,[id,reference,restock]);
  await event(client,order.id,'owner_refund_recorded',reference,evidence);return {status:'refunded'};
 });
}
export async function pollAq(){
 const release=admitPoll();
 if(!release)return {skipped:true,errors:0,processed:0};
 try{return await runPollAq();}finally{release();}
}
async function runPollAq(){
 const token=randomUUID();
 const claim=await db().query(`UPDATE shop_aq_poll_control SET token=$1,lease_until=clock_timestamp()+interval '90 seconds',last_started_at=now()
 WHERE id AND (lease_until IS NULL OR lease_until<=clock_timestamp()) RETURNING id`,[token]);
 if(!claim.rowCount)return {skipped:true,errors:0,processed:0};
 let errors=0,processed=0;
 try{
 // Stale initiation is never retransmitted. It is routed to manual reconciliation.
 await db().query(`WITH stale AS (UPDATE shop_orders SET aq_state='unknown',aq_last_code='create_interrupted'
 WHERE id IN (SELECT id FROM shop_orders WHERE aq_state='creating' AND aq_lease_until<=now() ORDER BY aq_lease_until LIMIT 20 FOR UPDATE SKIP LOCKED) RETURNING id)
 INSERT INTO shop_aq_events(order_id,event,code) SELECT id,'create_unknown','create_interrupted' FROM stale`);
 if(!config()){if(process.env.AQAYEPARDAKHT_ENABLED==='true')errors++;return {skipped:false,errors,processed};}
 const rows=await db().query<{aq_transid:string}>(`SELECT aq_transid FROM shop_orders WHERE aq_state='ready' AND payment_status='pending'
 AND aq_next_check<=now() AND (aq_lease_until IS NULL OR aq_lease_until<=now()) ORDER BY aq_next_check,created_at LIMIT 4`);
 const closed=await db().query<{aq_transid:string}>(`SELECT aq_transid FROM shop_orders WHERE aq_state='closed' AND aq_transid IS NOT NULL
 AND aq_next_check<=now() AND aq_closed_at>now()-interval '7 days' AND (aq_lease_until IS NULL OR aq_lease_until<=now()) ORDER BY aq_next_check LIMIT 1`);
 for(const order of [...rows.rows,...closed.rows]){
  if(!(await db().query('SELECT 1 FROM shop_aq_poll_control WHERE id AND token=$1 AND lease_until>clock_timestamp()',[token])).rowCount)break;
  try{await settleAq(order.aq_transid,{poll:true});processed++;}catch{errors++;console.warn('AQ reconciliation retry needed');}
 }
 return {skipped:false,errors,processed};
 }catch(error){errors++;throw error;}finally{
  await db().query('UPDATE shop_aq_poll_control SET token=NULL,lease_until=NULL,last_finished_at=now(),last_errors=$2 WHERE id AND token=$1',[token,errors]).catch(()=>console.warn('AQ poll lease will expire'));
 }
}
