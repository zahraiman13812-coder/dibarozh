import {test} from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {startTestServer} from '../helpers/runtime.mjs';
import {defaultProducts,chartFor} from '../../src/app/lib/catalog.ts';

test('real-QA cancellation: ownership, unpaid-only close, repeat, replacement order and late payment',async()=>{
 const s=await startTestServer({mockAq:true});
 try {
  const p=defaultProducts[0],size=chartFor(p)[0].size,color='مشکی';
  const items=[{id:p.id,size,color,qty:1}];
  const recipient={name:'خریدار تست',phone:'09120000000',address:'نشانی آزمایشی',delivery:{province:'تهران',city:'تهران',kind:'شهر',district:'',postal:'0000000000',unit:'آزمایشی'}};
  const post=(path,body,cookie=s.customerCookie)=>s.request('/api/store/customer/'+path,{method:'POST',cookie,body});
  const stock=async()=>Number((await s.database.query('SELECT quantity FROM shop_inventory WHERE product_id=$1 AND size=$2 AND color=$3',[p.id,size,color])).rows[0].quantity);
  const cancel=(id,cookie=s.customerCookie)=>post('orders/cancel',{id},cookie);
  const row=async id=>(await s.database.query('SELECT aq_state,payment_status,inventory_released,status FROM shop_orders WHERE id=$1',[id])).rows[0];
  const callback=tx=>s.request('/api/aqayepardakht/callback?transid='+tx);
  const countEvents=async id=>Number((await s.database.query("SELECT count(*) AS n FROM shop_aq_events WHERE order_id=$1 AND event='customer_cancelled'",[id])).rows[0].n);
  const {total}=(await post('quote',{items})).value;
  const create=async (name=recipient.name)=>post('order',{items,recipient:{...recipient,name},expectedTotal:total,clientRequestId:randomUUID()});
  const first=(await create()).value; // mock-1 verifies paid.
  assert.equal(first.canCancelPayment,true);
  const paid=await cancel(first.id);
  assert.equal(paid.response.status,200);assert.equal(paid.value.paymentStatus,'succeeded');assert.equal(paid.value.customerCancelled,false);
  assert.equal(await stock(),4);
  const second=(await create()).value; // mock-2 verifies unpaid.
  assert.equal(await stock(),3);
  const otherId=randomUUID();
  await s.database.query("INSERT INTO shop_customers(id,email,password_hash,phone,phone_verified) VALUES($1,'cancel-other@example.test','fixture','09121111111',true)",[otherId]);
  assert.equal((await cancel(second.id,s.customerCookieFor(otherId))).response.status,404);
  assert.equal((await row(second.id)).payment_status,'pending');
  // Two identical requests cannot restore inventory twice.
  const responses=await Promise.all([cancel(second.id),cancel(second.id)]);
  assert.ok(responses.some(r=>r.value.customerCancelled===true),JSON.stringify(responses.map(r=>r.value)));
  const done=await cancel(second.id);
  assert.equal(done.value.paymentStatus,'cancelled');assert.equal(done.value.customerCancelled,true);
  assert.ok(done.value.cancelledRequestId);assert.equal(done.value.paymentUrl,null);
  assert.equal(await stock(),4);assert.equal(await countEvents(second.id),1);
  const replacement=await create();
  assert.equal(replacement.response.status,200);assert.notEqual(replacement.value.id,second.id);
  assert.equal(await stock(),3);
  await callback('mock-3');
  // Late payment on the abandoned order must become a visible review, not fulfillment.
  for(let i=0;i<5;i++){
    await s.database.query("UPDATE shop_orders SET aq_checked_at=now()-interval '30 seconds' WHERE id=$1",[second.id]);
    await callback('mock-2');
  }
  assert.deepEqual(await row(second.id),{aq_state:'late_paid',payment_status:'succeeded',inventory_released:true,status:'لغو شده'});
  const list=(await s.request('/api/store/customer/orders',{cookie:s.customerCookie})).value;
  assert.equal(list.find(o=>o.id===second.id).customerCancelled,false);
  assert.equal(await stock(),3);assert.equal(await countEvents(second.id),1);
  await create('rejected');
  const uncertain=(await create('uncertain')).value; // mock-5 has verification error.
  const before=await stock();
  const result=await cancel(uncertain.id);
  assert.equal(result.value.customerCancelled,false);assert.equal(result.value.paymentStatus,'pending');
  assert.equal(await stock(),before);assert.equal(await countEvents(uncertain.id),0);
 }finally{await s.stop();}
},{timeout:120000});
