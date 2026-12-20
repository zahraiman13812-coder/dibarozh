import {test} from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {startTestServer} from '../helpers/runtime.mjs';
import {defaultProducts,chartFor} from '../../src/app/lib/catalog.ts';

test('global pending budget, oversized checkout rejection and interrupted verify recovery',async()=>{
 const s=await startTestServer({mockAq:true});
 try{
  const p=defaultProducts[0],size=chartFor(p)[0].size;
  const items=[{id:p.id,size,color:'مشکی',qty:1}];
  const recipient={name:'خریدار تست',phone:'09120000000',address:'نشانی آزمایشی',delivery:{province:'تهران',city:'تهران',kind:'شهر',district:'',postal:'0000000000',unit:'آزمایشی'}};
  const post=(path,body)=>s.request('/api/store/customer/'+path,{method:'POST',cookie:s.customerCookie,body});
  const {total}=(await post('quote',{items})).value;
  const payload={items,recipient,expectedTotal:total,clientRequestId:randomUUID()};
  const qty=async()=>Number((await s.database.query('SELECT quantity FROM shop_inventory WHERE product_id=$1 AND size=$2 AND color=$3',[p.id,size,'مشکی'])).rows[0].quantity);
  assert.equal((await post('order',{...payload,padding:'x'.repeat(70000)})).response.status,413);
  assert.equal((await post('quote',{items,padding:'x'.repeat(70000)})).response.status,413);
  assert.equal(await qty(),5);
  await s.database.query("INSERT INTO shop_orders(id,customer,items,recipient,total,status,payment_status,aq_state) SELECT id,'fixture','[]','{}',1000,'در انتظار پرداخت','pending','unknown' FROM unnest($1::uuid[]) id",[Array.from({length:100},()=>randomUUID())]);
  assert.equal((await post('order',payload)).response.status,429);
  assert.equal(await qty(),5);
  assert.equal((await s.database.query("SELECT count(*)::int AS n FROM shop_aq_gateway_slots WHERE purpose='create' AND token IS NOT NULL")).rows[0].n,0);
  assert.equal((await s.database.query('SELECT count(*)::int AS n FROM shop_orders WHERE client_request_id=$1',[payload.clientRequestId])).rows[0].n,0);
  await s.database.query("DELETE FROM shop_orders WHERE id=(SELECT id FROM shop_orders WHERE aq_state='unknown' LIMIT 1)");
  const created=(await post('order',payload)).value;assert.equal(created.aqState,'ready');assert.equal(created.aqTransaction,'mock-1');assert.equal(await qty(),4);
  // An expired but unresolved verify operation never exposes a payable URL.
  await s.database.query("UPDATE shop_orders SET aq_operation=$2,aq_lease_until=now()-interval '1 minute',aq_next_check=now()-interval '1 minute' WHERE id=$1",[created.id,randomUUID()]);
  const list=(await s.request('/api/store/customer/orders',{cookie:s.customerCookie})).value;
  assert.equal(list.find(o=>o.id===created.id).paymentUrl,null);
  const worker=await s.request('/api/aqayepardakht/reconcile',{method:'POST',headers:{Authorization:'Bearer '+s.reconcileSecret}});
  assert.equal(worker.response.status,200);
  const settled=(await s.database.query('SELECT aq_state,aq_operation,payment_status FROM shop_orders WHERE id=$1',[created.id])).rows[0];
  assert.deepEqual(settled,{aq_state:'paid',aq_operation:null,payment_status:'succeeded'});
  assert.equal(await qty(),4);
 }finally{await s.stop();}
},{timeout:120000});

test('late discovery of a previously closed unknown transaction never restores fulfillment',async()=>{
 const s=await startTestServer({mockAq:true});
 try{
  const p=defaultProducts[0],size=chartFor(p)[0].size;
  const items=[{id:p.id,size,color:'مشکی',qty:1}];
  const recipient={name:'خریدار تست',phone:'09120000000',address:'نشانی آزمایشی',delivery:{province:'تهران',city:'تهران',kind:'شهر',district:'',postal:'0000000000',unit:'آزمایشی'}};
  const post=(path,body)=>s.request('/api/store/customer/'+path,{method:'POST',cookie:s.customerCookie,body});
  const admin=(path,body)=>s.request('/api/store/admin/'+path,{method:'POST',cookie:s.adminCookie,body});
  const {total}=(await post('quote',{items})).value;
  const order=(await post('order',{items,recipient,expectedTotal:total,clientRequestId:randomUUID()})).value;
  assert.equal(order.aqTransaction,'mock-1');
  await s.database.query("UPDATE shop_orders SET aq_state='unknown',aq_transid=NULL,payment_expires_at=now()-interval '1 minute' WHERE id=$1",[order.id]);
  assert.equal((await admin('aqayepardakht/resolve',{id:order.id,close:true,evidence:'provider initially confirmed closure'})).value.status,'failed');
  assert.equal((await admin('orders/delete',{id:order.id})).response.status,409);
  const wrong=await admin('aqayepardakht/recover',{id:order.id,transid:'mock-1',invoice:'000000',amount:total,evidence:'late discovery in provider panel'});
  assert.equal(wrong.response.status,409);
  const result=await admin('aqayepardakht/recover',{id:order.id,transid:'mock-1',invoice:order.trackingCode,amount:total,evidence:'late discovery in provider panel'});
  assert.equal(result.value.status,'review');
  const db=(await s.database.query('SELECT aq_state,status,inventory_released,payment_status FROM shop_orders WHERE id=$1',[order.id])).rows[0];
  assert.deepEqual(db,{aq_state:'late_paid',status:'لغو شده',inventory_released:true,payment_status:'succeeded'});
  assert.equal((await admin('status',{id:order.id,status:'ارسال شده'})).response.status,409);
  const qty=async()=>Number((await s.database.query('SELECT quantity FROM shop_inventory WHERE product_id=$1 AND size=$2 AND color=$3',[p.id,size,'مشکی'])).rows[0].quantity);
  assert.equal(await qty(),5);
  assert.equal((await admin('aqayepardakht/refund',{id:order.id,reference:'late-refund-01',amount:total,restock:true,evidence:'refund completed in provider panel'})).value.status,'refunded');
  assert.equal(await qty(),5);
 }finally{await s.stop();}
},{timeout:120000});
