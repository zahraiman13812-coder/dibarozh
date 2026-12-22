import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {canCustomerCancelAq,customerCancelledAq} from '../src/server/aq-customer-cancel.mjs';

const ready={aq_state:'ready',aq_transid:'tx-1',payment_status:'pending',inventory_released:false,status:'در انتظار پرداخت',is_test:false};
test('customer cancellation accepts only a reserved, normal ready AQ order',()=>{
  assert.equal(canCustomerCancelAq(ready),true);
  for(const changes of [
    {aq_state:'creating'},{aq_state:'unknown'},{aq_state:'closed'},{aq_state:'paid'},{aq_state:'late_paid'},
    {aq_transid:null},{payment_status:'succeeded'},{payment_status:'cancelled'},{payment_status:'refunded'},
    {inventory_released:true},{status:'لغو شده'},{aq_recovery_only:true},{is_test:true},{blu_id:'old'}
  ])assert.equal(canCustomerCancelAq({...ready,...changes}),false,JSON.stringify(changes));
});
test('only completed local customer cancellations are hidden; late or refunded payments reappear',()=>{
  const closed={...ready,aq_state:'closed',payment_status:'cancelled',inventory_released:true,status:'لغو شده'};
  assert.equal(customerCancelledAq(closed),true);
  for(const changes of [{inventory_released:false},{aq_state:'late_paid',payment_status:'succeeded'},{aq_state:'refunded',payment_status:'refunded'},{payment_status:'failed'},{aq_state:'ready'}]){
    assert.equal(customerCancelledAq({...closed,...changes}),false);
  }
});
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
test('cancellation route requires a same-origin authenticated customer and uses settlement locks',()=>{
  const route=read('src/app/api/store/[...action]/route.ts');
  const pos=route.indexOf("if(action==='customer/orders/cancel'&&req.method==='POST')");
  assert.ok(pos>route.indexOf("if(action.startsWith('customer/')){const id=await session('customer');if(!id)"));
  assert.ok(pos>route.indexOf("if(!get&&!isSameOrigin"));
  assert.match(route,/\['customer\/order','customer\/orders\/cancel'\]\.includes\(action\)/);
  const server=read('src/server/aqayepardakht.ts');
  assert.match(server,/SELECT \* FROM shop_orders WHERE id=\$1 AND customer_id=\$2/);
  assert.match(server,/order\.id!==customerCancel\.orderId\|\|order\.customer_id!==customerCancel\.customerId/);
  assert.match(server,/await settleAq\(order\.aq_transid,\{customerCancel:\{customerId,orderId:id\}\}\)/);
  assert.match(server,/if\(data.kind==='unpaid'&&order.aq_state==='ready'&&\(\(ownerClose&&order.elapsed&&evidence\)\|\|customerClose\|\|autoClose\)\)/);
  assert.match(server,/await restoreInventory\(client,\[order\]\);\s*await client.query\(\x60UPDATE shop_orders SET payment_status=\$3/);
  assert.match(server,/customerClose\?'customer_cancelled':autoClose\?'reservation_expired':'owner_closed'/);
  assert.match(server,/order.aq_state==='closed'\|\|order.inventory_released/);
  assert.doesNotMatch(server,/DELETE FROM shop_orders/);
});
test('account shows cancellation next to the gateway, asks confirmation, and hides only the server-confirmed cancellation',()=>{
  const ui=read('src/app/store.tsx');
  assert.match(ui,/window.confirm\('از خرید این سفارش منصرف شده‌اید/);
  assert.match(ui,/storeApi<Order&\{cancelledRequestId\?:string\|null\}>\('customer\/orders\/cancel','POST',\{id:order.id\}\)/);
  assert.match(ui,/\.filter\(o=>!o.customerCancelled\)/);
  assert.match(ui,/o.canCancelPayment&&<button[^>]*className="outline order-cancel-button"/);
  assert.match(ui,/saved\?\.id===updated.cancelledRequestId/);
});
