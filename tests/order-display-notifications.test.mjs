import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {orderStatuses,paymentResult,paymentResultLabels,orderPaymentLabel,displayOrderStatus,newPaidOrderCount} from '../src/app/lib/orders.ts';

test('order statuses omit both waiting states without pretending payment was confirmed',()=>{
  assert.deepEqual(orderStatuses,['ثبت شده','ارسال شده','تحویل شده','لغو شده']);
  for(const status of ['در انتظار پرداخت','در انتظار پرداخت آزمایشی'])assert.equal(displayOrderStatus(status),'');
  assert.equal(displayOrderStatus('در حال آماده‌سازی'),'ثبت شده');
  assert.equal(displayOrderStatus('ارسال شده'),'ارسال شده');
  assert.equal(displayOrderStatus(undefined),'ثبت شده');
});
test('only two confirmed payment results are shown, unknown and pending stay neutral',()=>{
  assert.deepEqual(Object.values(paymentResultLabels),['پرداخت موفق','پرداخت ناموفق']);
  assert.equal(orderPaymentLabel({paymentStatus:'succeeded',isTest:false}),'پرداخت موفق');
  for(const status of ['failed','cancelled','expired','refunded']){
    assert.equal(paymentResult(status),'failed');
    assert.equal(orderPaymentLabel({paymentStatus:status}),'پرداخت ناموفق');
  }
  for(const status of ['legacy','pending',undefined]){
    assert.equal(paymentResult(status),null);
    assert.equal(orderPaymentLabel({paymentStatus:status}),'—');
  }
});
test('bell counts only paid real orders still awaiting fulfillment, not pending, tests, or processed orders',()=>{
  const paid={status:'ثبت شده',paymentStatus:'succeeded',isTest:false};
  assert.equal(newPaidOrderCount([paid,paid,{...paid,isTest:true},{...paid,paymentStatus:'pending'},{...paid,paymentStatus:'failed'},{...paid,status:'در حال آماده‌سازی'},{...paid,status:'ارسال شده'}]),2);
});
test('admin bell opens orders and refreshes authenticated orders without modifying payment state',()=>{
  const workspace=readFileSync('src/app/components/admin-workspace.tsx','utf8');
  const gate=readFileSync('src/app/components/admin-gate.tsx','utf8');
  const orders=readFileSync('src/app/components/admin-orders.tsx','utf8');
  assert.match(workspace,/admin-order-bell/);assert.match(workspace,/newPaidOrderCount\(orders\)/);
  assert.match(workspace,/onClick=\{\(\)=>navigate\('orders'\)\}/);
  assert.match(gate,/!auth\|\|!\['owner','support','site_admin'\]\.includes\(staffRole\)/);
  assert.match(gate,/setTimeout\(poll,30000\)/);
  assert.match(orders,/Object.entries\(paymentResultLabels\)/);
  assert.match(orders,/paymentResult\(order.paymentStatus\) === paymentFilter/);
});

test('all admin status choices share the allowed list, and order-type filter is absent',()=>{
  const orders=readFileSync('src/app/components/admin-orders.tsx','utf8');
  const catalog=readFileSync('src/app/components/catalog-panel.tsx','utf8');
  const server=readFileSync('src/server/payments.ts','utf8');
  assert.doesNotMatch(orders,/kindFilter|aria-label="نوع سفارش"/);
  assert.match(orders,/orderStatuses.map/);
  assert.match(catalog,/orderStatuses.map/);
  assert.match(catalog,/displayOrderStatus\(o.status\)===v/);
  assert.match(server,/orderStatuses.some/);
});
