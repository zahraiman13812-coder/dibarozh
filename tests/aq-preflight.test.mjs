import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createAdmission,admitPoll} from '../src/server/aq-admission.mjs';
import {checkoutIntent} from '../src/server/aq-intent.mjs';
test('admission rejects saturation without queue and refills within fixed memory',()=>{
 let now=0;
 const enter=createAdmission({concurrency:2,burst:3,perMinute:60,now:()=>now});
 const a=enter(),b=enter();assert.ok(a&&b);assert.equal(enter(),null);
 a();a();const c=enter();assert.ok(c);assert.equal(enter(),null);b();c();
 assert.equal(enter(),null);now=1000;assert.ok(enter());
});
test('cart intent normalizes key order, coupon case, equivalent items and recipient metadata',()=>{
 const recipient={name:' A ',phone:'12345678',address:'B ',delivery:{city:'X',province:'Y'}};
 const a={id:'p',size:'M',color:'blue',qty:1},b={id:'q',size:'M',color:'red',qty:1};
 assert.equal(checkoutIntent([a,b,a],' test10 ',recipient),checkoutIntent([b,{...a,qty:2}],'TEST10',{...recipient,name:'A',address:'B',delivery:{province:'Y',city:'X'}}));
 assert.notEqual(checkoutIntent([a,b],'TEST10',recipient),checkoutIntent([a,b,a],'TEST10',recipient));
 assert.equal(checkoutIntent([{...a,qty:101}],null,recipient),null);
});

test('same-process polling duplicates are rejected and release is idempotent',()=>{
 const release=admitPoll();assert.ok(release);assert.equal(admitPoll(),null);
 release();release();const next=admitPoll();assert.ok(next);next();
});
