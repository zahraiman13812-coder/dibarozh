import {before,after,test} from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {startTestServer} from '../helpers/runtime.mjs';
import {defaultProducts,chartFor} from '../../src/app/lib/catalog.ts';

let server;
before(async()=>{server=await startTestServer();},{timeout:180000});
after(async()=>{await server?.stop();});
const product=defaultProducts[0];
const variant={id:product.id,size:chartFor(product)[0].size,color:'مشکی'};
const recipient={name:'خریدار تست پرداخت',phone:'00000000000',address:'نشانی آزمایشی؛ ارسال واقعی ندارد.',delivery:{province:'تهران',city:'تهران',kind:'شهر',district:'',postal:'0000000000',unit:'آزمایشی'}};
const admin=(path,body)=>server.request('/api/store/admin/'+path,{method:body===undefined?'GET':'POST',body,cookie:server.adminCookie});
const customer=(path,body,cookie=server.customerCookie)=>server.request('/api/store/customer/'+path,{method:body===undefined?'GET':'POST',body,cookie});
const stock=async()=>Number((await server.database.query('SELECT quantity FROM shop_inventory WHERE product_id=$1 AND size=$2 AND color=$3',[variant.id,variant.size,variant.color])).rows[0].quantity);
async function seedStock(quantity=5){await server.database.query('UPDATE shop_inventory SET quantity=$4 WHERE product_id=$1 AND size=$2 AND color=$3',[variant.id,variant.size,variant.color,quantity]);}
async function order(qty=1,extra={}){
  const result=await customer('order',{items:[{...variant,qty,price:1}],recipient,clientRequestId:randomUUID(),...extra});
  assert.equal(result.response.status,200,JSON.stringify(result.value));
  assert.equal(result.value.isTest,true);
  assert.equal(result.value.paymentStatus,'pending');
  assert.equal(result.value.status,'در انتظار پرداخت آزمایشی');
  return result.value;
}
const pay=(id,outcome,extra={})=>customer('payment',{orderId:id,outcome,...extra});

test('only an administrator can create a synthetic customer session for test shopping',async()=>{
  assert.equal((await server.request('/api/store/admin/test-shopping',{method:'POST',body:{}})).response.status,401);
  assert.equal((await server.request('/api/store/admin/test-shopping',{method:'POST',body:{},cookie:server.customerCookie})).response.status,401);
  const started=await admin('test-shopping',{});
  assert.equal(started.response.status,200,JSON.stringify(started.value));
  assert.deepEqual(started.value,{ok:true,isTest:true,redirect:'/shop'});
  const cookie=started.response.headers.get('set-cookie')?.split(';',1)[0];
  assert.ok(cookie?.startsWith('diba_customer='));
  const identity=await customer('session',undefined,cookie);
  assert.equal(identity.value.isTest,true);
  assert.match(identity.value.email,/@example\.invalid$/);
  assert.equal(identity.value.phone,null);
  const profile=await customer('data',undefined,cookie);
  assert.equal(profile.value.phone,'00000000000');
  assert.match(profile.value.name,/آزمایشی/);
  await customer('data',{isTest:true,is_test:true});
  assert.equal((await customer('session')).value.isTest,false,'client profile fields cannot grant a test identity');
});

test('payment reads and outcomes are scoped to the order owner and unpaid orders cannot be fulfilled',async()=>{
  await seedStock();
  const pending=await order();
  assert.equal((await server.request(`/api/store/customer/payment?id=${pending.id}`)).response.status,401);
  const other=await admin('test-shopping',{});
  const otherCookie=other.response.headers.get('set-cookie').split(';',1)[0];
  assert.equal((await customer(`payment?id=${pending.id}`,undefined,otherCookie)).response.status,404);
  assert.equal((await customer('payment',{orderId:pending.id,outcome:'success'},otherCookie)).response.status,404);
  assert.match(pending.trackingCode,/^[0-9]{6}$/);
  assert.equal((await server.request('/api/store/customer/tracking',{method:'POST',body:{code:pending.trackingCode}})).response.status,401);
  assert.equal((await customer('tracking',{code:pending.trackingCode},otherCookie)).response.status,404);
  const tracked=await customer('tracking',{code:pending.trackingCode});
  assert.equal(tracked.response.status,200);assert.equal(tracked.value.status,pending.status);assert.equal(tracked.value.recipient,undefined);
  const own=await customer(`payment?id=${pending.id}`);
  assert.equal(own.response.status,200);
  assert.equal(own.value.paymentUrl,`/payment/${pending.id}`);
  assert.ok(Date.parse(own.value.paymentExpiresAt)>Date.now());
  assert.ok(Math.abs(Date.parse(own.value.paymentExpiresAt)-Date.parse(own.value.createdAt)-3600000)<1500);
  for(const status of ['ثبت شده','ارسال شده','تحویل شده'])assert.equal((await admin('status',{id:pending.id,status})).response.status,409);
  assert.equal((await pay(pending.id,'credit-card')).response.status,400);
  assert.equal((await pay(pending.id,'cancelled')).response.status,200);
  assert.equal(await stock(),5);
});

test('successful simulation keeps server amounts and is idempotent without storing card fields',async()=>{
  await seedStock();
  const clientRequestId=randomUUID();
  const payload={items:[{...variant,qty:1,price:1}],recipient,coupon:'TEST10',clientRequestId,total:1,isTest:false,paymentStatus:'succeeded'};
  const created=await customer('order',payload);
  assert.equal(created.response.status,200,JSON.stringify(created.value));
  const pending=created.value;
  assert.equal(pending.isTest,true);
  assert.equal(pending.paymentStatus,'pending');
  assert.equal(pending.subtotal,product.price);
  assert.equal(pending.discount,Math.floor(product.price/10));
  assert.equal(pending.total,product.price-Math.floor(product.price/10)+65000);
  const repeatOrder=await customer('order',payload);
  assert.equal(repeatOrder.value.id,pending.id);
  assert.equal(await stock(),4,'repeating checkout must not reserve twice');
  const paid=await pay(pending.id,'success',{total:1,cardNumber:'TEST-ONLY-NOT-A-CARD'});
  assert.equal(paid.response.status,200,JSON.stringify(paid.value));
  assert.equal(paid.value.paymentStatus,'succeeded');
  assert.equal(paid.value.total,pending.total);
  assert.equal(paid.value.trackingCode,pending.trackingCode);
  assert.match(paid.value.paymentReference,/^TEST-[A-F0-9]{20}$/);
  assert.ok(paid.value.paidAt);
  assert.equal(paid.value.paymentUrl,null);
  assert.equal(paid.value.cardNumber,undefined);
  const stored=(await server.database.query('SELECT * FROM shop_orders WHERE id=$1',[pending.id])).rows[0];
  assert.ok(!JSON.stringify(stored).includes('TEST-ONLY-NOT-A-CARD'));
  const repeated=await pay(pending.id,'success');
  assert.equal(repeated.response.status,200);
  assert.equal(repeated.value.paymentReference,paid.value.paymentReference);
  assert.equal(repeated.value.trackingCode,pending.trackingCode);
  assert.equal((await pay(pending.id,'failed')).response.status,409);
  assert.equal((await pay(pending.id,'cancelled')).response.status,409);
  assert.equal(await stock(),4);
  assert.equal((await admin('status',{id:pending.id,status:'لغو شده'})).response.status,200);
  const refunded=(await customer(`payment?id=${pending.id}`)).value;
  assert.equal(refunded.paymentStatus,'refunded');
  assert.equal(refunded.inventoryReleased,true);
  assert.equal(await stock(),5);
});

test('failure and cancellation each release inventory once and cannot later become successful',async()=>{
  for(const outcome of ['failed','cancelled']){
    await seedStock();
    const pending=await order(2);
    assert.equal(await stock(),3);
    const failed=await pay(pending.id,outcome);
    assert.equal(failed.response.status,200);
    assert.equal(failed.value.paymentStatus,outcome);
    assert.equal(failed.value.status,'لغو شده');
    assert.equal(failed.value.inventoryReleased,true);
    assert.equal(await stock(),5);
    assert.equal((await pay(pending.id,outcome)).response.status,200);
    assert.equal((await pay(pending.id,'success')).response.status,409);
    assert.equal((await admin('status',{id:pending.id,status:'لغو شده'})).response.status,409);
    assert.equal(await stock(),5);
  }
});

test('a delivered test order can be cleaned up once while delivered real orders remain protected',async(t)=>{
  await seedStock();
  const pending=await order(2);
  assert.equal((await pay(pending.id,'success')).response.status,200);
  assert.equal((await admin('status',{id:pending.id,status:'تحویل شده'})).response.status,200);
  assert.equal(await stock(),3);
  assert.equal((await admin('status',{id:pending.id,status:'در حال آماده‌سازی'})).response.status,400);
  assert.equal((await admin('status',{id:pending.id,status:'لغو شده'})).response.status,200);
  const refunded=(await customer(`payment?id=${pending.id}`)).value;
  assert.equal(refunded.paymentStatus,'refunded');
  assert.equal(refunded.inventoryReleased,true);
  assert.equal(await stock(),5);
  assert.equal((await admin('status',{id:pending.id,status:'لغو شده'})).response.status,409);
  assert.equal(await stock(),5);
  const legacyId=randomUUID();
  await server.database.query("INSERT INTO shop_orders(id,customer,items,recipient,total,status) VALUES($1,'legacy-delivered','[]','{}',0,'تحویل شده')",[legacyId]);
  t.after(async()=>{await server.database.query('DELETE FROM shop_orders WHERE id=$1',[legacyId]);});
  assert.equal((await admin('status',{id:legacyId,status:'لغو شده'})).response.status,409);
  assert.equal(await stock(),5);
});

test('concurrent payment success and administrator cancellation have one consistent stock result',async()=>{
  await seedStock();
  const pending=await order();
  const [payment,cancellation]=await Promise.all([
    pay(pending.id,'success'),
    admin('status',{id:pending.id,status:'لغو شده'}),
  ]);
  assert.ok([200,409].includes(payment.response.status),JSON.stringify(payment.value));
  assert.equal(cancellation.response.status,200,JSON.stringify(cancellation.value));
  const final=(await customer(`payment?id=${pending.id}`)).value;
  assert.equal(final.status,'لغو شده');
  assert.ok(['cancelled','refunded'].includes(final.paymentStatus));
  assert.equal(final.inventoryReleased,true);
  assert.equal(await stock(),5);
  assert.equal((await pay(pending.id,'success')).response.status,409);
  assert.equal((await admin('status',{id:pending.id,status:'لغو شده'})).response.status,409);
  assert.equal(await stock(),5);
});

test('expired reservations are reclaimed before quotes and a late outcome never marks them paid',async()=>{
  await seedStock();
  const pending=await order(3);
  assert.equal(await stock(),2);
  await server.database.query("UPDATE shop_orders SET payment_expires_at=now()-interval '1 minute' WHERE id=$1",[pending.id]);
  const quote=await customer('quote',{items:[{...variant,qty:5}]});
  assert.equal(quote.response.status,200,JSON.stringify(quote.value));
  assert.equal(await stock(),5);
  const expired=await customer(`payment?id=${pending.id}`);
  assert.equal(expired.value.paymentStatus,'expired');
  assert.equal(expired.value.inventoryReleased,true);
  assert.equal((await pay(pending.id,'success')).response.status,409);
  const late=await order();
  await server.database.query("UPDATE shop_orders SET payment_expires_at=now()-interval '1 minute' WHERE id=$1",[late.id]);
  const outcome=await pay(late.id,'success');
  assert.equal(outcome.response.status,200);
  assert.equal(outcome.value.paymentStatus,'expired');
  assert.equal(outcome.value.paidAt,null);
  assert.equal(outcome.value.paymentReference,null);
  assert.equal(await stock(),5);
  await server.request('/api/store/stock');
  assert.equal(await stock(),5,'a second expiry sweep must not restore twice');
});

test('test orders are excluded from revenue while legacy real-order reporting is preserved',async()=>{
  assert.deepEqual((await admin('report')).value,[]);
  await server.database.query("INSERT INTO shop_orders(id,customer,items,recipient,total,subtotal,status) VALUES($1,'legacy-real-order','[]','{}',123000,123000,'ثبت شده')",[randomUUID()]);
  const report=await admin('report');
  assert.equal(report.response.status,200);
  assert.equal(report.value.length,1);
  assert.equal(Number(report.value[0].total),123000);
  assert.equal(Number(report.value[0].orders),1);
});

test('public contact never exposes phone, even when the address is published',async()=>{
  const saved=await admin('contact',{address:'نشانی نمایشی',published:true,google:'',neshan:'',balad:'',phone:'00000000000'});
  assert.equal(saved.response.status,200);
  const published=(await server.request('/api/store/contact')).value;
  assert.equal(published.published,true);
  assert.equal(published.address,'نشانی نمایشی');
  assert.equal(Object.hasOwn(published,'phone'),false);
  assert.equal(Object.hasOwn((await admin('contact')).value,'phone'),false);
  const customerProfile=await customer('data',{phone:'00000000000'});
  assert.equal(customerProfile.response.status,200,'removing store phone must not remove recipient/customer phone');
});

test('banner CRUD preserves ordering and an empty list while rejecting unsafe images and destinations',async()=>{
  const banner={id:'hero-one',title:'بنر آزمایشی',desktopImage:'/images/banners/desktop-special.webp',mobileImage:'/images/banners/special.webp',href:'/shop?sale=1',enabled:true};
  const content={texts:{},pageTexts:{payment:{'بازگشت به فروشگاه':'بازگشت'}},images:{},links:{},showBenefits:true,hiddenSections:[],banners:[banner,{...banner,id:'hero-two',title:'بنر دوم',enabled:false}]};
  assert.equal((await admin('content',content)).response.status,200);
  assert.deepEqual((await server.request('/api/store/content')).value.banners,content.banners);
  for(const bad of [{...banner,href:'https://external.example/'},{...banner,href:'//external.example/'},{...banner,desktopImage:'/images/test.svg'},{...banner,mobileImage:'data:image/png;base64,abc'}])assert.equal((await admin('content',{...content,banners:[bad]})).response.status,400);
  assert.equal((await admin('content',{...content,banners:[banner,banner]})).response.status,400);
  assert.equal((await admin('content',{...content,banners:[]})).response.status,200);
  assert.deepEqual((await server.request('/api/store/content')).value.banners,[]);
  const legacy={texts:{},images:{'/images/banners/desktop-special.webp':'/images/categories/kat.webp'},links:{'banner:desktop-special.webp':'/shop?q=legacy'},showBenefits:true,hiddenSections:[],theme:{primary:'#571732',accent:'#9f446a',background:'#ffffff',text:'#5d1b37',buttonRadius:8,iconStyle:'outline'}};
  await server.database.query("UPDATE shop_documents SET value=$1::jsonb WHERE key='content'",[JSON.stringify(legacy)]);
  const upgraded=(await server.request('/api/store/content')).value;
  assert.equal(upgraded.banners[0].desktopImage,'/images/categories/kat.webp');
  assert.equal(upgraded.banners[0].href,'/shop?q=legacy');
  assert.equal(upgraded.theme.primary,'#101f3d');
});

test('wholesale cart uses server pack price, separate stock and idempotent release',async()=>{
  await seedStock(5);
  const packItem={id:product.id,kind:'wholesale',size:'جین',color:'بسته همکاری',qty:2,price:1};
  const packStock=async()=>((await server.request('/api/store/wholesale/packs')).value[product.id].stock);
  const before=await packStock();
  const items=[packItem,{...variant,qty:1,price:1}];
  const quote=await customer('quote',{items});
  assert.equal(quote.response.status,200,JSON.stringify(quote.value));
  assert.equal(quote.value.subtotal,1198000*2+product.price);
  assert.equal(await packStock(),before);
  assert.equal((await customer('quote',{items:[{...packItem,qty:before+1}]})).response.status,409);
  assert.equal((await customer('quote',{items:[{...packItem,kind:undefined}]})).response.status,400);
  const clientRequestId=randomUUID();
  const payload={items,recipient,clientRequestId};
  const placed=await customer('order',payload);
  assert.equal(placed.response.status,200,JSON.stringify(placed.value));
  const line=placed.value.items.find(item=>item.kind==='wholesale');
  assert.equal(line.price,1198000);assert.equal(line.units,6);assert.equal(line.qty,2);
  assert.equal(await packStock(),before-2);assert.equal(await stock(),4);
  assert.equal((await customer('order',payload)).value.id,placed.value.id);
  assert.equal(await packStock(),before-2);
  assert.equal((await pay(placed.value.id,'cancelled')).response.status,200);
  assert.equal((await pay(placed.value.id,'cancelled')).response.status,200);
  assert.equal(await packStock(),before);assert.equal(await stock(),5);
});

test('stale wholesale admin stock cannot overwrite a reserved pack; failed mixed checkout rolls back',async()=>{
  await seedStock(0);
  const saved=(await admin('wholesale-packs')).value;
  const item={id:product.id,kind:'wholesale',size:'جین',color:'بسته همکاری',qty:1};
  const rejected=await customer('order',{items:[item,{...variant,qty:1}],recipient,clientRequestId:randomUUID()});
  assert.equal(rejected.response.status,409);
  assert.deepEqual((await admin('wholesale-packs')).value,saved);
  const created=await customer('order',{items:[item],recipient,clientRequestId:randomUUID()});
  assert.equal(created.response.status,200,JSON.stringify(created.value));
  assert.equal((await admin('wholesale-packs',{expected:saved,packs:saved})).response.status,409);
  assert.equal((await pay(created.value.id,'success')).response.status,200);
  assert.equal((await admin('wholesale-packs')).value[product.id].stock,saved[product.id].stock-1);
  assert.equal((await admin('status',{id:created.value.id,status:'لغو شده'})).response.status,200);
  assert.equal((await admin('wholesale-packs')).value[product.id].stock,saved[product.id].stock);
});

test('owner can permanently purge local simulations without restoring inventory twice',async()=>{
 for(const outcome of [null,'success','cancelled']){
   await seedStock();
   const pending=await order(2);
   assert.equal(await stock(),3);
   if(outcome)assert.equal((await pay(pending.id,outcome)).response.status,200);
   const payload={id:pending.id,permanent:true};
   assert.equal((await server.request('/api/store/admin/orders/delete',{method:'POST',body:payload,cookie:server.customerCookie})).response.status,401);
   if(outcome!=='cancelled')assert.equal((await admin('orders/delete',{id:pending.id})).response.status,409);
   const result=await admin('orders/delete',payload);
   assert.equal(result.response.status,200,JSON.stringify(result.value));
   assert.equal(result.value.permanent,true);
   assert.equal((await server.database.query('SELECT id FROM shop_orders WHERE id=$1',[pending.id])).rows.length,0);
   assert.equal(await stock(),5);
   assert.equal((await admin('orders/delete',payload)).response.status,404);
   assert.equal(await stock(),5);
   assert.equal((await pay(pending.id,'success')).response.status,404);
 }
 const realId=randomUUID();
 await server.database.query("INSERT INTO shop_orders(id,customer,items,recipient,total,status) VALUES($1,'real-retained','[]','{}',0,'تحویل شده')",[realId]);
 try{
   assert.equal((await admin('orders/delete',{id:realId,permanent:true})).response.status,409);
   assert.equal((await admin('orders/delete',{id:realId})).response.status,200);
   assert.equal((await server.database.query('SELECT id FROM shop_orders WHERE id=$1',[realId])).rows.length,1);
 }finally{
   await server.database.query('DELETE FROM shop_documents WHERE key=$1',['admin_invoice_hidden:'+realId]);
   await server.database.query('DELETE FROM shop_orders WHERE id=$1',[realId]);
 }
});
