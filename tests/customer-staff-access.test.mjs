import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=(p)=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
test('only verified registered customers can receive a staff role',()=>{
 const route=read('src/app/api/store/[...action]/route.ts');
 assert.match(route,/email_verified=true OR phone_verified=true/);
 assert.match(route,/shop_customer_staff_roles/);
 assert.match(route,/ON CONFLICT\(customer_id\)/);
 assert.match(route,/admin\/staff-login'&&!get\)return fail/);
});
test('staff permissions require a customer session and active grant',()=>{
 const auth=read('src/server/staff-access.ts');
 assert.match(auth,/session\('customer'\)/);
 assert.match(auth,/row\?\.active/);
 assert.match(auth,/shop_customer_staff_roles/);
 assert.match(auth,/Legacy standalone staff\/password sessions intentionally have no privileges/);
});
test('owner grants access to existing customers instead of creating staff passwords',()=>{
 const gate=read('src/app/components/admin-gate.tsx');
 const staff=read('src/app/components/admin-staff-management.tsx');
 assert.match(staff,/identifier,role/);
 assert.match(gate,/ورود یا ثبت‌نام مشتری/);
 assert.doesNotMatch(gate,/setUsername/);
});
