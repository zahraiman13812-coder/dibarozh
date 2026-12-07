import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=(path)=>readFileSync(new URL('../'+path,import.meta.url),'utf8');
test('cart has a clear checkout journey, shipping progress and continue-shopping link',()=>{
 const store=read('src/app/store.tsx');
 for(const term of ['diba-checkout-steps','diba-shipping-progress','diba-continue-shopping','diba-cart-empty'])assert.ok(store.includes(term));
});
test('customer account has shortcuts and OTP shows account benefits',()=>{
 assert.match(read('src/app/store.tsx'),/diba-account-shortcuts/);
 assert.match(read('src/app/components/customer-otp.tsx'),/diba-otp-benefits/);
});
test('staff must be verified customers and non-owner permissions restrict methods',()=>{
 const access=read('src/server/staff-access.ts');
 assert.match(access,/session\('customer'\)/);
 assert.match(access,/email_verified=true OR c.phone_verified=true/);
 assert.match(access,/if\(!\['GET','POST'\]\.includes\(method\)\)return false/);
 assert.match(access,/action==='admin\/inventory'/);
});
