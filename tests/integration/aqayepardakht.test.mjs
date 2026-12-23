import {test} from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {startTestServer} from '../helpers/runtime.mjs';
import {defaultProducts,chartFor} from '../../src/app/lib/catalog.ts';

test('Aqayepardakht checkout, verified return, replay, unpaid inventory, and legacy gateway removal',async()=>{
  const s=await startTestServer({mockAq:true});
  try{
    const p=defaultProducts[0];
    const items=[{id:p.id,size:chartFor(p)[0].size,color:'مشکی',qty:1}];
    const stock=async()=>Number((await s.database.query('SELECT quantity FROM shop_inventory WHERE product_id=$1 AND size=$2 AND color=$3',[p.id,items[0].size,items[0].color])).rows[0].quantity);
    const status=async id=>(await s.database.query('SELECT payment_status,inventory_released,payment_reference,total,blu_id FROM shop_orders WHERE id=$1',[id])).rows[0];
    const recipient={name:'خریدار تست پرداخت',phone:'00000000000',address:'نشانی آزمایشی؛ ارسال واقعی ندارد.',delivery:{province:'تهران',city:'تهران',kind:'شهر',district:'',postal:'0000000000',unit:'آزمایشی'}};
    const post=(path,body)=>s.request('/api/store/customer/'+path,{method:'POST',cookie:s.customerCookie,body});
    const {value:session}=await s.request('/api/store/customer/session',{cookie:s.customerCookie});
    assert.equal(session.canAq,true);
    assert.equal('canBlu' in session,false);
    const {total}= (await post('quote',{items,coupon:'TEST10'})).value;
    assert.ok(total>1000);
    const payload={items,coupon:'TEST10',recipient,clientRequestId:randomUUID(),expectedTotal:total};
    assert.equal((await post('order',{...payload,expectedTotal:1})).response.status,409);
    const first=await post('order',payload);
    assert.equal(first.response.status,200,JSON.stringify(first.value)+s.logs.slice(-600));
    const o=first.value;
    assert.equal(o.total,total);
    assert.equal(o.paymentUrl,'https://panel.aqayepardakht.ir/startpay/mock-1');
    assert.equal(o.paymentStatus,'pending');
    assert.equal(o.isTest,false);
    assert.equal((await post('order',payload)).value.id,o.id);
    assert.equal(await stock(),4);
    const callback=tx=>s.request('/api/aqayepardakht/callback?transid='+tx+'&status=1&amount=1');
    assert.equal((await callback('does-not-exist')).response.status,404);
    assert.equal((await callback('mock-1')).response.status,200);
    assert.equal((await status(o.id)).payment_status,'succeeded');
    assert.equal((await status(o.id)).payment_reference,'AQ-mock-1');
    assert.equal((await status(o.id)).blu_id,null);
    assert.equal((await callback('mock-1')).response.status,200);
    assert.equal(await stock(),4);
    const second=(await post('order',{...payload,clientRequestId:randomUUID()})).value;
    assert.equal(await stock(),3);
    await callback('mock-2'); // forged status=1 is not proof of payment
    assert.equal((await status(second.id)).payment_status,'pending');
    const resolve=(id,close,cookie=s.adminCookie)=>s.request('/api/store/admin/aqayepardakht/resolve',{method:'POST',cookie,body:{id,close,evidence:"panel-ticket-12345"}});
    assert.equal((await resolve(second.id,true,s.customerCookie)).response.status,401);
    await s.database.query("INSERT INTO shop_customer_staff_roles(customer_id,role,active) VALUES($1,'site_admin',true)",[s.customerId]);
    assert.equal((await resolve(second.id,true,s.customerCookie)).response.status,403);
    assert.equal((await resolve(second.id,true)).response.status,409);
    await s.database.query("UPDATE shop_orders SET payment_expires_at=now()-interval '1 minute' WHERE id=$1",[second.id]);
    assert.equal((await resolve(second.id,false)).value.status,'pending');
    assert.equal(await stock(),3);
    assert.equal((await resolve(second.id,true)).value.status,'failed');
    assert.equal((await resolve(second.id,true)).value.status,'failed');
    assert.equal(await stock(),4);
    const third=(await post('order',{...payload,clientRequestId:randomUUID()})).value;
    await callback('mock-3'); // provider says already verified; recover local state
    assert.equal((await status(third.id)).payment_status,'succeeded');
    assert.equal(await stock(),3);
    const rejected=await post('order',{...payload,clientRequestId:randomUUID()});
    assert.equal(rejected.response.status,200);
    assert.equal(rejected.value.paymentStatus,'failed');
    assert.equal(rejected.value.aqState,'rejected');
    assert.equal(await stock(),3);
    const fifth=(await post('order',{...payload,clientRequestId:randomUUID()})).value;
    assert.equal(fifth.paymentStatus,'pending');
    assert.equal(await stock(),2);
    await s.database.query("UPDATE shop_orders SET payment_expires_at=now()-interval '1 minute' WHERE id=$1",[fifth.id]);
    assert.equal((await resolve(fifth.id,true)).value.status,'pending');
    assert.equal((await status(fifth.id)).inventory_released,false);
    assert.equal(await stock(),2);
    // Late payment after an operator close must not restore fulfillment or reserve inventory again.
    await s.database.query("UPDATE shop_orders SET aq_checked_at=now()-interval '30 seconds' WHERE id=$1",[second.id]);
    await callback('mock-2');
    const late=(await s.database.query('SELECT aq_state,status,inventory_released FROM shop_orders WHERE id=$1',[second.id])).rows[0];
    assert.equal(late.aq_state,'late_paid');assert.equal(late.status,'لغو شده');assert.equal(late.inventory_released,true);
    // A recorded full out-of-band refund is owner-only and restores at most once.
    const refund=(cookie=s.adminCookie)=>s.request('/api/store/admin/aqayepardakht/refund',{method:'POST',cookie,body:{id:o.id,amount:o.total,reference:'refund-001',restock:true,evidence:'provider-ticket-12345'}});
    assert.equal((await refund(s.customerCookie)).response.status,403);
    assert.equal((await refund()).value.status,'refunded');assert.equal(await stock(),3);
    assert.equal((await refund()).value.status,'refunded');assert.equal(await stock(),3);
    assert.equal((await s.request('/api/store/admin/aqayepardakht/refund',{method:'POST',cookie:s.adminCookie,body:{id:o.id,amount:o.total,reference:'refund-001',restock:false,evidence:'provider-ticket-12345'}})).response.status,409);
    // Transport ambiguity preserves committed intent; replay never creates another transaction.
    assert.equal((await post('order',{...payload,clientRequestId:randomUUID()})).response.status,409);
    assert.equal((await post('order',{...payload,coupon:' test10 ',items:[{qty:1,color:items[0].color,size:items[0].size,id:items[0].id}],clientRequestId:randomUUID()})).response.status,409);
    // A provider error must retain its retry schedule despite unsolicited callback spam.
    await s.database.query("UPDATE shop_orders SET aq_checked_at=now()-interval '30 seconds' WHERE id=$1",[fifth.id]);
    const before=(await s.database.query("SELECT aq_checked_at,aq_next_check,aq_failures FROM shop_orders WHERE id=$1",[fifth.id])).rows[0];
    await callback('mock-5');
    const after=(await s.database.query("SELECT aq_checked_at,aq_next_check,aq_failures FROM shop_orders WHERE id=$1",[fifth.id])).rows[0];
    assert.deepEqual(after,before);
    const ambiguous={...payload,recipient:{...recipient,name:'خریدار دیگر'},clientRequestId:randomUUID()};
    const unknown=(await post('order',ambiguous)).value;
    assert.equal(unknown.aqState,'unknown');assert.equal(unknown.paymentUrl,null);assert.equal(await stock(),2);
    assert.equal((await post('order',ambiguous)).value.id,unknown.id);
    assert.equal((await post('order',{...payload,recipient:{...recipient,name:'سفارش متمایز'},clientRequestId:randomUUID()})).response.status,429);
    assert.equal((await resolve(unknown.id,true)).response.status,409);
    // Merchant-panel recovery supplies exact transaction; positive verify is still mandatory.
    const recovered=await s.request('/api/store/admin/aqayepardakht/recover',{method:'POST',cookie:s.adminCookie,body:{id:unknown.id,transid:'mock-6',evidence:'invoice matched in panel',invoice:unknown.trackingCode,amount:unknown.total}});
    assert.equal(recovered.value.status,'review');assert.equal(await stock(),2);
    assert.equal((await s.database.query('SELECT aq_state FROM shop_orders WHERE id=$1',[unknown.id])).rows[0].aq_state,'recovered_paid_review');
    const approve=(invoice=unknown.trackingCode,cookie=s.adminCookie)=>s.request('/api/store/admin/aqayepardakht/approve',{method:'POST',cookie,body:{id:unknown.id,invoice,amount:unknown.total,evidence:'separate panel invoice confirmation'}});
    assert.equal((await s.request('/api/store/admin/status',{method:'POST',cookie:s.adminCookie,body:{id:unknown.id,status:'ارسال شده'}})).response.status,409);
    assert.equal((await approve('bad')).response.status,409);
    assert.equal((await approve(unknown.trackingCode,s.customerCookie)).response.status,403);
    assert.equal((await approve()).value.status,'succeeded');
    assert.equal((await approve()).value.status,'succeeded');
    assert.equal((await s.database.query("SELECT count(*)::int AS n FROM shop_aq_events WHERE order_id=$1 AND event='owner_approved_recovered_payment'",[unknown.id])).rows[0].n,1);
    assert.equal((await s.database.query('SELECT aq_recovery_only FROM shop_orders WHERE id=$1',[unknown.id])).rows[0].aq_recovery_only,true);
    assert.equal((await s.request('/api/aqayepardakht/reconcile',{method:'POST'})).response.status,404);
    assert.equal((await s.request('/api/blupal/status')).response.status,404);
    const ledger=await s.request('/api/store/admin/aqayepardakht/ledger',{cookie:s.adminCookie});
    assert.equal(ledger.response.status,200);assert.ok(ledger.value.months.length);
    assert.equal((await s.request('/api/store/admin/aqayepardakht/ledger',{cookie:s.customerCookie})).response.status,403);
  }finally{await s.stop();}
},{timeout:120000});

test('durable intent is visible during slow provider create; concurrent replay, capacity and cron reconciliation',async()=>{
 const s=await startTestServer({mockAq:true,slowAq:true});
 try{
  const p=defaultProducts[0],size=chartFor(p)[0].size;
  const items=[{id:p.id,size,color:'مشکی',qty:1}];
  const recipient={name:'خریدار تست',phone:'09120000000',address:'نشانی آزمایشی',delivery:{province:'تهران',city:'تهران',kind:'شهر',district:'',postal:'0000000000',unit:'آزمایشی'}};
  const post=(path,body,cookie=s.customerCookie)=>s.request('/api/store/customer/'+path,{method:'POST',cookie,body});
  const {total}=(await post('quote',{items})).value;
  const payload={items,recipient,expectedTotal:total,clientRequestId:randomUUID()};
  const otherId=randomUUID();
  await s.database.query("INSERT INTO shop_customers(id,email,password_hash,phone,phone_verified) VALUES($1,'other-aq@example.test','fixture','09121111111',true)",[otherId]);
  const otherCookie=s.customerCookieFor(otherId);
  let providerFinished=false;
  const first=post('order',payload).finally(()=>{providerFinished=true;});
  const start=Date.now();
  let row;
  while(Date.now()-start<1500){
   row=(await s.database.query('SELECT id,aq_state FROM shop_orders WHERE client_request_id=$1',[payload.clientRequestId])).rows[0];
   if(row)break;
   await new Promise(r=>setTimeout(r,20));
  }
  assert.equal(row?.aq_state,'creating');
  assert.equal(providerFinished,false);
  const replay=await post('order',payload);
  assert.equal(replay.value.id,row.id);assert.equal(replay.value.paymentUrl,null);
  assert.equal(providerFinished,false,'replay waited for the network call');
  const health=await s.request('/api/store/health');
  assert.equal(health.response.status,200);
  const second=post('order',{...payload,items:[{...items[0],color:'کرم'}],clientRequestId:randomUUID()});
  // Two durable concurrent creates use two slots, not a single global checkout lock.
  let slots=0;
  while(Date.now()-start<1600){
   slots=Number((await s.database.query("SELECT count(*)::int AS n FROM shop_aq_gateway_slots WHERE purpose='create' AND lease_until>now()")).rows[0].n);
   if(slots===2)break;
   await new Promise(r=>setTimeout(r,20));
  }
  assert.equal(slots,2);
  const third=await post('order',{...payload,recipient:{...recipient,name:'سفارش سوم'},clientRequestId:randomUUID()});
  assert.equal(third.response.status,429);
  const globallyBlocked=await post('order',{...payload,recipient:{...recipient,name:'کاربر دیگر'},clientRequestId:randomUUID()},otherCookie);
  assert.equal(globallyBlocked.response.status,429);
  const [one,two]=await Promise.all([first,second]);assert.equal(one.value.aqState,'ready');assert.equal(two.value.aqState,'ready');
  await s.database.query("UPDATE shop_orders SET aq_next_check=now()-interval '1 minute' WHERE id=$1",[one.value.id]);
  // Race callback and protected worker on the same active order; only one ledger transition.
  const work=()=>s.request('/api/aqayepardakht/reconcile',{method:'POST',headers:{Authorization:'Bearer '+s.reconcileSecret}});
  const firstWork=work();
  let active=false;
  for(let i=0;i<30&&!active;i++){
   active=Boolean((await s.database.query('SELECT token FROM shop_aq_poll_control WHERE id')).rows[0].token);
   if(!active)await new Promise(r=>setTimeout(r,10));
  }
  assert.equal(active,true);
  const [cron,cron2,...returns]=await Promise.all([firstWork,work(),
    ...Array.from({length:4},()=>s.request('/api/aqayepardakht/callback?transid='+one.value.aqTransaction))
  ]);
  assert.equal(cron.response.status,200,JSON.stringify(cron.value)+s.logs.slice(-1000));assert.equal(cron2.response.status,200,JSON.stringify(cron2.value)+s.logs.slice(-1000));
  assert.ok(cron.value.skipped||cron2.value.skipped);
  assert.ok(returns.every(r=>[200,429].includes(r.response.status)));
  assert.equal((await s.database.query('SELECT payment_status FROM shop_orders WHERE id=$1',[one.value.id])).rows[0].payment_status,'succeeded');
  assert.equal(Number((await s.database.query("SELECT count(*)::int AS n FROM shop_aq_events WHERE order_id=$1 AND event='verified'",[one.value.id])).rows[0].n),1);
  // Inject a committed creation interrupted before transid persistence; worker must not retry create.
  await s.database.query("UPDATE shop_orders SET aq_state='creating',aq_transid=NULL,aq_operation=$2,aq_lease_until=now()-interval '1 minute',payment_expires_at=now()-interval '1 minute' WHERE id=$1",[two.value.id,randomUUID()]);
  assert.equal((await s.request('/api/aqayepardakht/reconcile',{method:'POST',headers:{Authorization:'Bearer '+s.reconcileSecret}})).response.status,200);
  const stale=(await s.database.query('SELECT aq_state,inventory_released,aq_transid FROM shop_orders WHERE id=$1',[two.value.id])).rows[0];
  assert.equal(stale.aq_state,'unknown');assert.equal(stale.inventory_released,false);assert.equal(stale.aq_transid,null);
  await s.database.query("UPDATE shop_aq_poll_control SET token=$1,lease_until=now()+interval '90 seconds' WHERE id",[randomUUID()]);
  const remoteLease=await work();assert.equal(remoteLease.response.status,200);assert.equal(remoteLease.value.skipped,true);
  await s.database.query("UPDATE shop_aq_poll_control SET token=NULL,lease_until=NULL WHERE id");
  const close=await s.request('/api/store/admin/aqayepardakht/resolve',{method:'POST',cookie:s.adminCookie,body:{id:two.value.id,close:true,evidence:'provider confirmed never payable'}});
  assert.equal(close.value.status,'failed');
  // Burst overload must shed requests before opening a DB transaction or invoking the provider.
  const burst=await Promise.all(Array.from({length:60},(_,i)=>s.request('/api/aqayepardakht/callback?transid=unknown-'+i)));
  assert.ok(burst.some(r=>r.response.status===429));
  assert.ok(burst.every(r=>[404,429].includes(r.response.status)));
  assert.equal((await s.request('/api/store/health')).response.status,200);
  assert.equal(Number((await s.database.query("SELECT count(*)::int AS n FROM shop_aq_events WHERE order_id=$1 AND event='verified'",[one.value.id])).rows[0].n),1);

 }finally{await s.stop();}
},{timeout:120000});

test('1h reserved AQ orders expire only on fresh unpaid verify, and late settlement goes to review',async()=>{
 const s=await startTestServer({mockAq:true});
 try{
  const p=defaultProducts[0],size=chartFor(p)[0].size;
  const items=[{id:p.id,size,color:'مشکی',qty:1}];
  const recipient={name:'خریدار تست',phone:'09120000000',address:'نشانی کامل',delivery:{province:'تهران',city:'تهران',kind:'شهر',street:'خیابان',postal:'1234567890',unit:'1'}};
  const post=(path,body)=>s.request('/api/store/customer/'+path,{method:'POST',cookie:s.customerCookie,body});
  const admin=(id)=>s.request('/api/store/admin/aqayepardakht/resolve',{method:'POST',cookie:s.adminCookie,body:{id,close:false}});
  const stock=async()=>Number((await s.database.query('SELECT quantity FROM shop_inventory WHERE product_id=$1 AND size=$2 AND color=$3',[p.id,size,'مشکی'])).rows[0].quantity);
  const state=async id=>(await s.database.query('SELECT * FROM shop_orders WHERE id=$1',[id])).rows[0];
  const {total}= (await post('quote',{items})).value;
  const create=async()=>{const r=await post('order',{items,recipient,expectedTotal:total,clientRequestId:randomUUID()});assert.equal(r.response.status,200,JSON.stringify(r.value));return r.value;};
  const age=async id=>s.database.query("UPDATE shop_orders SET created_at=now()-interval '61 minutes',payment_expires_at=now()-interval '1 minute',aq_next_check=now()-interval '1 second',aq_checked_at=NULL WHERE id=$1",[id]);
  const first=await create(); // mock-1: paid
  assert.ok(Math.abs(Date.parse(first.paymentExpiresAt)-Date.parse(first.createdAt)-3600000)<1500);
  await age(first.id);
  const paidResult=(await admin(first.id)).value;
  assert.equal(paidResult.status,'succeeded');
  assert.deepEqual(paidResult.verification,{kind:'paid',code:'1'});
  assert.equal(await stock(),4,'confirmed payment must not release stock');
  const second=await create(); // mock-2: unpaid for first four verifications
  assert.equal(await stock(),3);
  // A concurrent verification lease must not be reported as a fresh provider response.
  await s.database.query("UPDATE shop_orders SET aq_lease_until=now()+interval '1 minute' WHERE id=$1",[second.id]);
  const skipped=(await admin(second.id)).value;
  assert.equal(skipped.status,'pending');
  assert.deepEqual(skipped.verification,{kind:'not_checked'});
  await s.database.query("UPDATE shop_orders SET aq_lease_until=NULL WHERE id=$1",[second.id]);
  // 59 minutes since creation is still within the one-hour reservation.
  await s.database.query("UPDATE shop_orders SET created_at=now()-interval '59 minutes',payment_expires_at=now()+interval '1 minute' WHERE id=$1",[second.id]);
  const unpaidResult=(await admin(second.id)).value;
  assert.equal(unpaidResult.status,'pending');
  assert.deepEqual(unpaidResult.verification,{kind:'unpaid',code:'0'});
  assert.equal(await stock(),3,'before expiry stock stays reserved');
  await age(second.id);
  const poll=await s.request('/api/aqayepardakht/reconcile',{method:'POST',headers:{authorization:'Bearer '+s.reconcileSecret}});
  assert.equal(poll.response.status,200,JSON.stringify(poll.value));
  assert.equal((await state(second.id)).payment_status,'expired');
  assert.equal((await state(second.id)).inventory_released,true);
  assert.equal((await state(second.id)).aq_state,'closed');
  assert.equal(await stock(),4);
  assert.equal((await admin(second.id)).value.status,'failed');
  assert.equal(await stock(),4,'repeat verify must not restore twice');
  assert.equal((await admin(second.id)).value.status,'failed');
  assert.equal((await admin(second.id)).value.status,'review');
  assert.equal((await state(second.id)).aq_state,'late_paid');
  assert.equal(await stock(),4,'late paid must not take released stock or authorize shipment');
  const third=await create(); // mock-3 already verified
  await age(third.id);
  assert.equal((await admin(third.id)).value.status,'succeeded');
  const rejected=await create(); // mock-4 rejected
  assert.equal(rejected.paymentStatus,'failed');
  const ambiguous=await create(); // mock-5 verify error
  const reserved=await stock();
  await age(ambiguous.id);
  const uncertainResult=(await admin(ambiguous.id)).value;
  assert.equal(uncertainResult.status,'pending');
  assert.deepEqual(uncertainResult.verification,{kind:'uncertain',code:'-10'});
  assert.equal((await state(ambiguous.id)).inventory_released,false);
  assert.equal(await stock(),reserved,'ambiguous gateway result retains reservation');
 }finally{await s.stop();}
},{timeout:120000});
