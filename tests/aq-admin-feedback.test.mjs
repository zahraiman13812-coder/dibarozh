import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {describeAdminVerification as describe} from '../src/app/lib/aq-admin-feedback.ts';

test('manual verify separates a fresh unpaid response, a skipped attempt, and gateway errors',()=>{
  const unpaid=describe({status:'pending',verification:{kind:'unpaid',code:'0'}});
  assert.equal(unpaid.tone,'warning');
  assert.match(unpaid.message,/استعلام انجام شد/);
  const skipped=describe({status:'pending',verification:{kind:'not_checked'}});
  assert.match(skipped.message,/استعلام تازه انجام نشد/);
  for(const code of ['transport','configuration','unexpected','-2']){
    const feedback=describe({status:'pending',verification:{kind:'uncertain',code}});
    assert.equal(feedback.tone,'error');
    assert.ok(feedback.message.includes(code));
    assert.doesNotMatch(feedback.message,/پرداخت تأیید شد/);
  }
  assert.equal(describe({status:'succeeded',verification:{kind:'paid',code:'1'}}).tone,'success');
  assert.match(describe({status:'review',verification:{kind:'paid',code:'1'}}).message,/کالا ارسال نشود/);
  assert.match(describe({status:'expired',verification:{kind:'unpaid',code:'0'}}).message,/موجودی آزاد/);
  assert.match(describe({status:'pending'}).message,/هنوز تأیید نشده/);
});
test('feedback is rendered in the matching card, rather than only above the list',()=>{
  const ui=readFileSync(new URL('../src/app/components/admin-orders.tsx',import.meta.url),'utf8');
  assert.match(ui,/verifyingOrder===order.id\?/);
  assert.match(ui,/verifyFeedback\?\.id===order.id/);
  assert.match(ui,/setVerifyFeedback\(\{id:order.id,feedback\}\)/);
  assert.match(ui,/finally \{setVerifyingOrder\(null\);setBusy\(''\);\}/);
  const server=readFileSync(new URL('../src/server/aqayepardakht.ts',import.meta.url),'utf8');
  assert.match(server,/if\(!order\|\|order.aq_operation!==token\)return 'review';\s*const code=/);
  assert.match(server,/observation:verification/);
  assert.match(server,/return \{status,verification\}/);
});
