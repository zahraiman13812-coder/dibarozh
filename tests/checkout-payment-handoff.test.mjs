import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {checkoutPaymentOutcome} from '../src/app/lib/checkout-payment.mjs';
const url='https://panel.aqayepardakht.ir/startpay/mock-123';
const ready={paymentStatus:'pending',aqState:'ready',isTest:false,paymentUrl:url};
test('ready real orders get the exact gateway link; pending and unknown results do not redirect',()=>{
  assert.deepEqual(checkoutPaymentOutcome(ready),{kind:'gateway',url});
  for(const order of [{...ready,paymentUrl:null},{...ready,aqState:'unknown'},{...ready,paymentStatus:undefined}]){
    assert.deepEqual(checkoutPaymentOutcome(order),{kind:'pending',url:null});
  }
});
test('non-pending and test orders never get a real payment link',()=>{
  for(const paymentStatus of ['failed','cancelled','expired','refunded'])assert.equal(checkoutPaymentOutcome({...ready,paymentStatus}).kind,'failed');
  assert.deepEqual(checkoutPaymentOutcome({...ready,paymentStatus:'succeeded'}),{kind:'complete',url:null});
  assert.deepEqual(checkoutPaymentOutcome({...ready,isTest:true}),{kind:'test',url:null});
});
test('handoff refuses malformed or attacker-controlled payment URLs',()=>{
  for(const paymentUrl of ['javascript:alert(1)','http://panel.aqayepardakht.ir/startpay/mock','https://panel.aqayepardakht.ir.evil.test/startpay/mock',url+'?next=evil',url+'\n',url+'/','https://panel.aqayepardakht.ir/startpay/%2F','https://user@panel.aqayepardakht.ir/startpay/mock']){
    assert.equal(checkoutPaymentOutcome({...ready,paymentUrl}).kind,'pending',paymentUrl);
  }
});
test('checkout renders the gateway handoff before the empty-cart branch and preserves pending carts',()=>{
  const source=readFileSync(new URL('../src/app/store.tsx',import.meta.url),'utf8');
  const checkout=source.slice(source.indexOf("else if(route==='checkout')content="));
  assert.ok(checkout.indexOf(':activeCheckoutPayment?')<checkout.indexOf(':!cart.length?'));
  assert.match(checkout,/ref=\{paymentAnchor\}.*referrerPolicy="origin" target="_self"/);
  assert.match(checkout,/if\(outcome.kind!=='test'\)\{\s*setCheckoutPayment\(\{order,accountEmail,outcome,items:payload.items\}\);\s*return;/);
  assert.match(source,/!\['gateway','complete'\]\.includes\(activeCheckoutPayment.outcome.kind\)/);
  assert.match(checkout,/storeApi<Order\[\]>\('customer\/orders'\)/);
  assert.match(checkout,/list.find\(item=>item.id===activeCheckoutPayment.order.id\)/);
  assert.match(source,/attemptedPayment\.current=activeCheckoutPayment\.order\.id;\s*anchor\.click\(\)/);
  assert.match(checkout,/href="\/account\/orders">مشاهده و پیگیری سفارش/);
});
