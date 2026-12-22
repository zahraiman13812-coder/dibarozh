import {orderStatuses} from '../app/lib/orders';
import {aqEnabled} from './aq-config';
import {canCustomerCancelAq,customerCancelledAq} from './aq-customer-cancel.mjs';
import {canTestCheckout} from './test-checkout.mjs';
import {currentStaff,allowed} from './staff-access';
import {randomBytes,randomUUID,randomInt} from 'node:crypto';
import type {PoolClient} from 'pg';
import {db} from './db';
import {passwordHash,setSession} from './auth';
import {RequestProblem} from './http';
import {isUuid} from './validation.mjs';
import {paymentTransition} from './payment-state.mjs';
import {cartLineKey,isWholesaleItem} from '../app/lib/wholesale-packs.mjs';
import {readPacks,savePacks} from './wholesale-stock';

export type PaymentStatus='legacy'|'pending'|'succeeded'|'failed'|'cancelled'|'expired'|'refunded';
export type PaymentOutcome='success'|'failed'|'cancelled';
export type OrderItem={id:string;name?:string;price?:number;qty:number;size:string;color:string;kind?:'wholesale';units?:number;packDescription?:string};
export type OrderRow={client_request_id?:string|null;aq_transid?:string|null;aq_state?:string|null;aq_recovery_only?:boolean;aq_last_code?:string|null;aq_refund_ref?:string|null;aq_refund_restock?:boolean|null;aq_lease_until?:Date|string|null;aq_operation?:string|null;aq_refunded_at?:Date|string|null;blu_id?:string|null;blu_fee?:string|null;blu_final?:string|null;id:string;customer_id?:string;created_at:Date|string;items:OrderItem[];total:string|number;subtotal?:string|number;discount?:string|number;shipping?:string|number;customer:string;recipient:unknown;status:string;is_test?:boolean;payment_status?:PaymentStatus;payment_reference?:string|null;tracking_code?:string|null;payment_expires_at?:Date|string|null;paid_at?:Date|string|null;inventory_released?:boolean;payment_expired?:boolean};
const iso=(value:Date|string|null|undefined)=>value?new Date(value).toISOString():null;
export const orderShape=(row:OrderRow)=>({
  id:row.id,date:new Date(row.created_at).toLocaleDateString('fa-IR',{timeZone:'Asia/Tehran'}),createdAt:new Date(row.created_at).toISOString(),items:row.items,
  total:Number(row.total),subtotal:Number(row.subtotal??Number(row.total)+Number(row.discount||0)-Number(row.shipping||0)),discount:Number(row.discount||0),shipping:Number(row.shipping||0),
  customer:row.customer,recipient:row.recipient,status:row.status,
  isTest:row.is_test===true,paymentStatus:row.payment_status??'legacy',paymentReference:row.payment_reference??null,trackingCode:row.tracking_code??null,
  paymentExpiresAt:iso(row.payment_expires_at),paidAt:iso(row.paid_at),inventoryReleased:row.inventory_released===true,
  gatewayFee:Number(row.blu_fee||0),finalRial:row.blu_final?Number(row.blu_final):null,
  externalPayment:Boolean(row.aq_state||row.aq_transid||row.blu_id),
  aqTransaction:row.aq_transid??null,aqState:row.aq_state??null,
  canCancelPayment:canCustomerCancelAq(row),customerCancelled:customerCancelledAq(row),
  paymentUrl:row.aq_transid?(aqEnabled()&&row.aq_state==='ready'&&!row.aq_recovery_only&&!row.aq_operation&&(!row.aq_lease_until||new Date(row.aq_lease_until).getTime()<=Date.now())&&(!row.aq_last_code||row.aq_last_code==='0')&&row.payment_status==='pending'&&row.payment_expires_at&&new Date(row.payment_expires_at).getTime()>Date.now()?
    'https://panel.aqayepardakht.ir/startpay/'+encodeURIComponent(row.aq_transid):null):row.blu_id?null:row.is_test&&row.payment_status==='pending'?`/payment/${row.id}`:null,
});

/** Allocate a unique six-digit reference within the order transaction. Not an authentication secret. */
export async function allocateTrackingCode(client:PoolClient){
  await client.query('SELECT pg_advisory_xact_lock(486492, 6)');
  for(let attempt=0;attempt<30;attempt++){
    const candidate=String(randomInt(100000,1000000));
    const exists=await client.query('SELECT 1 FROM shop_orders WHERE tracking_code=$1 LIMIT 1',[candidate]);
    if(!exists.rowCount)return candidate;
  }
  throw new RequestProblem('تولید کد پیگیری امکان‌پذیر نشد؛ دوباره تلاش کنید.',503);
}

/** Call only while holding FOR UPDATE locks on every affected order. */
export async function restoreInventory(client:PoolClient,orders:OrderRow[]){
  const lines=new Map<string,OrderItem>();
  for(const order of orders){
    if(order.inventory_released)continue;
    for(const item of order.items){
      if(!item||typeof item.id!=='string'||typeof item.size!=='string'||typeof item.color!=='string'||!Number.isSafeInteger(item.qty)||item.qty<1)throw new RequestProblem('اطلاعات موجودی سفارش معتبر نیست.',409);
      const key=cartLineKey(item);
      const existing=lines.get(key);
      const quantity=(existing?.qty??0)+item.qty;
      if(!Number.isSafeInteger(quantity))throw new RequestProblem('موجودی سفارش معتبر نیست.',409);
      lines.set(key,{...item,qty:quantity});
    }
  }
  // Match checkout's inventory lock order, including across several expired orders.
  const sorted=[...lines.values()].sort((a,b)=>cartLineKey(a)<cartLineKey(b)?-1:cartLineKey(a)>cartLineKey(b)?1:0);
  const wholesale=sorted.filter(isWholesaleItem);
  if(wholesale.length){
    const packs=await readPacks(client,true);
    for(const item of wholesale){
      const pack=packs[item.id]??{enabled:false,stock:0,units:item.units??1,price:item.price??1,description:item.packDescription??''};
      const stock=pack.stock+item.qty;
      if(!Number.isSafeInteger(stock)||stock<0)throw new RequestProblem('موجودی جین معتبر نیست.',409);
      packs[item.id]={...pack,stock};
    }
    await savePacks(client,packs);
  }
  for(const item of sorted){
    if(isWholesaleItem(item))continue;
    await client.query('INSERT INTO shop_inventory(product_id,size,color,quantity) VALUES($1,$2,$3,$4) ON CONFLICT(product_id,size,color) DO UPDATE SET quantity=shop_inventory.quantity+excluded.quantity',[item.id,item.size,item.color,item.qty]);
  }
}

/** Reclaim abandoned test reservations without relying on an external scheduler. */
export async function expirePendingPayments(){
  // Normal live traffic avoids starting a write transaction when no test reservation is due.
  const due=await db().query("SELECT 1 FROM shop_orders WHERE is_test AND blu_id IS NULL AND aq_state IS NULL AND aq_transid IS NULL AND payment_status='pending' AND payment_expires_at<=now() LIMIT 1");
  if(!due.rowCount)return;
  const client=await db().connect();
  try{
    await client.query('BEGIN');
    const expired=await client.query<OrderRow>("SELECT * FROM shop_orders WHERE is_test AND blu_id IS NULL AND aq_state IS NULL AND aq_transid IS NULL AND payment_status='pending' AND payment_expires_at<=now() ORDER BY id LIMIT 100 FOR UPDATE SKIP LOCKED");
    if(expired.rowCount){
      await restoreInventory(client,expired.rows);
      await client.query("UPDATE shop_orders SET status='لغو شده',payment_status='expired',inventory_released=true WHERE id=ANY($1::uuid[])",[expired.rows.map(order=>order.id)]);
    }
    await client.query('COMMIT');
  }catch(error){await client.query('ROLLBACK');throw error;}finally{client.release();}
}

export async function getCustomerPayment(customerId:string,orderId:unknown){
  if(!isUuid(orderId))throw new RequestProblem('شناسه سفارش معتبر نیست.');
  await expirePendingPayments();
  const result=await db().query<OrderRow>('SELECT * FROM shop_orders WHERE id=$1 AND customer_id=$2',[orderId,customerId]);
  const order=result.rows[0];
  if(!order)throw new RequestProblem('سفارش پیدا نشد.',404);
  if(order.blu_id||!order.is_test||order.payment_status==='legacy')throw new RequestProblem('این سفارش مربوط به درگاه آزمایشی نیست.',409);
  return orderShape(order);
}

/** This endpoint simulates an outcome; it never receives or processes card details. */
export async function completeTestPayment(customerId:string,orderId:unknown,outcome:unknown){
  if(!isUuid(orderId)||typeof outcome!=='string'||!['success','failed','cancelled'].includes(outcome))throw new RequestProblem('نتیجه پرداخت آزمایشی معتبر نیست.');
  const client=await db().connect();
  try{
    await client.query('BEGIN');
    const result=await client.query<OrderRow>('SELECT *,payment_expires_at<=now() AS payment_expired FROM shop_orders WHERE id=$1 AND customer_id=$2 FOR UPDATE',[orderId,customerId]);
    const order=result.rows[0];
    if(!order)throw new RequestProblem('سفارش پیدا نشد.',404);
    if(order.blu_id||!order.is_test||order.payment_status==='legacy')throw new RequestProblem('این سفارش مربوط به درگاه آزمایشی نیست.',409);
    if(order.payment_status==='pending'&&order.payment_expired){
      await restoreInventory(client,[order]);
      const expired=await client.query<OrderRow>("UPDATE shop_orders SET status='لغو شده',payment_status='expired',inventory_released=true WHERE id=$1 RETURNING *",[order.id]);
      await client.query('COMMIT');
      return orderShape(expired.rows[0]);
    }
    const transition=paymentTransition(order.payment_status??'legacy',outcome);
    if(transition.kind==='conflict')throw new RequestProblem('نتیجه این پرداخت قبلاً نهایی شده است؛ برای خرید دوباره سفارش جدید ثبت کنید.',409);
    if(transition.kind==='repeat'){
      await client.query('COMMIT');
      return orderShape(order);
    }
    if(order.status==='لغو شده'||order.inventory_released)throw new RequestProblem('این سفارش قبلاً لغو شده است.',409);
    let updated;
    if(transition.next==='succeeded'){
      const reference='TEST-'+randomBytes(10).toString('hex').toUpperCase();
      const trackingCode=order.tracking_code??await allocateTrackingCode(client);
      updated=await client.query<OrderRow>("UPDATE shop_orders SET payment_status='succeeded',payment_reference=$2,tracking_code=$3,paid_at=now(),status='ثبت شده' WHERE id=$1 RETURNING *",[order.id,reference,trackingCode]);
    }else{
      await restoreInventory(client,[order]);
      updated=await client.query<OrderRow>("UPDATE shop_orders SET payment_status=$2,status='لغو شده',inventory_released=true WHERE id=$1 RETURNING *",[order.id,transition.next]);
    }
    await client.query('COMMIT');
    return orderShape(updated.rows[0]);
  }catch(error){await client.query('ROLLBACK');throw error;}finally{client.release();}
}

export async function updateOrderStatus(orderId:unknown,status:unknown){
  if(!isUuid(orderId)||typeof status!=='string'||!orderStatuses.some(value=>value===status))throw new RequestProblem('وضعیت سفارش معتبر نیست.');
  const client=await db().connect();
  try{
    await client.query('BEGIN');
    const result=await client.query<OrderRow>('SELECT * FROM shop_orders WHERE id=$1 FOR UPDATE',[orderId]);
    const order=result.rows[0];
    if(!order||order.status==='لغو شده')throw new RequestProblem('سفارش پیدا نشد یا قبلاً لغو شده است.',409);
    if((order.aq_state||order.aq_transid)&&(order.payment_status!=='succeeded'||order.aq_state==='recovered_paid_review'||status==='لغو شده'))throw new RequestProblem('ابتدا وضعیت پرداخت یا بازپرداخت آقای پرداخت را بررسی کنید.',409);
    if(order.blu_id&&(order.payment_status!=='succeeded'||status==='لغو شده'))throw new RequestProblem('ابتدا وضعیت پرداخت یا بازپرداخت سفارش قدیمی را بررسی کنید.',409);
    if(order.status==='تحویل شده'&&status!=='تحویل شده'&&!(order.is_test&&status==='لغو شده'))throw new RequestProblem('سفارش تحویل‌شده قابل تغییر به این وضعیت نیست.',409);
    if(status==='لغو شده'){
      await restoreInventory(client,[order]);
      const nextPayment=order.is_test&&order.payment_status==='succeeded'?'refunded':'cancelled';
      await client.query('UPDATE shop_orders SET status=$2,payment_status=$3,inventory_released=true WHERE id=$1',[order.id,status,nextPayment]);
    }else{
      if(order.is_test&&order.payment_status!=='succeeded')throw new RequestProblem('ابتدا پرداخت آزمایشی این سفارش باید تکمیل شود.',409);
      await client.query('UPDATE shop_orders SET status=$2 WHERE id=$1',[order.id,status]);
    }
    await client.query('COMMIT');
    return {ok:true};
  }catch(error){await client.query('ROLLBACK');throw error;}finally{client.release();}
}

/** Must be called only after the caller has verified an administrator session. */
export async function startTestShopping(){
  const staff=await currentStaff();
  if(!staff)throw new RequestProblem('ابتدا وارد پنل مدیریت شوید.',401);
  if(!allowed(staff.role,'admin/test-shopping','POST'))throw new RequestProblem('دسترسی مجاز نیست.',403);
  if(!canTestCheckout(true))throw new RequestProblem('خرید آزمایشی غیرفعال است؛ فقط در محیط تست فعال کنید.',503);
  const customerId=randomUUID();
  const email=`test-${customerId}@example.invalid`;
  const profile={name:'خریدار آزمایشی مدیر',phone:'00000000000',address:'نشانی آزمایشی؛ این سفارش ارسال واقعی ندارد.',delivery:{province:'تهران',city:'تهران',kind:'شهر',district:'',postal:'0000000000',unit:'آزمایشی'}};
  const client=await db().connect();
  try{
    await client.query('BEGIN');
    await client.query('INSERT INTO shop_customers(id,email,password_hash,is_test) VALUES($1,$2,$3,true)',[customerId,email,passwordHash(randomBytes(32).toString('hex'))]);
    await client.query('INSERT INTO shop_customer_data(customer_id,value) VALUES($1,$2::jsonb)',[customerId,JSON.stringify(profile)]);
    await client.query('COMMIT');
  }catch(error){await client.query('ROLLBACK');throw error;}finally{client.release();}
  await setSession('customer',customerId);
  return {ok:true,isTest:true,redirect:'/shop'};
}
