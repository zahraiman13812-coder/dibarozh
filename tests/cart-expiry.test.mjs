import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {cartDeadlines,pruneCart,CART_SELECTION_MS} from '../src/app/lib/cart-expiry.ts';
import {cartLineKey} from '../src/app/lib/wholesale-packs.mjs';
import {canAutoExpireAq} from '../src/server/aq-customer-cancel.mjs';
import {validRecipient} from '../src/server/validation.mjs';
const a={id:'a',size:'M',color:'blue',qty:1};
const b={...a,color:'red'};
const now=Date.now();
test('a selection expires at 1h; adding another variant or changing quantity does not prolong it',()=>{
 assert.equal(CART_SELECTION_MS,3600000);
 const first=cartDeadlines([a],undefined,now);
 const later=cartDeadlines([{...a,qty:2},b],first,now+1000);
 assert.equal(first[cartLineKey(a)],later[cartLineKey(a)]);
 assert.equal(later[cartLineKey(b)],now+1000+CART_SELECTION_MS);
 assert.deepEqual(pruneCart([a,b],later,now+CART_SELECTION_MS-1),[a,b]);
 assert.deepEqual(pruneCart([a,b],later,now+CART_SELECTION_MS),[b]);
 assert.deepEqual(pruneCart([a,b],later,now+1000+CART_SELECTION_MS),[]);
 const reselected=cartDeadlines([a],{},now+CART_SELECTION_MS);
 assert.equal(reselected[cartLineKey(a)],now+2*CART_SELECTION_MS);
});
test('cart normalization does not reset expired stored deadlines on reload',()=>{
 const first=cartDeadlines([a],undefined,now);
 const saved=JSON.parse(JSON.stringify(first));
 const reload=cartDeadlines([a],saved,now+CART_SELECTION_MS+10);
 assert.deepEqual(reload,first);
 assert.deepEqual(pruneCart([a],reload,now+CART_SELECTION_MS+10),[]);
});
test('existing cart deadlines are shortened on loading, never extended, including old expired selections',()=>{
 const key=cartLineKey(a);
 assert.equal(cartDeadlines([a],{[key]:now+24*CART_SELECTION_MS},now)[key],now+CART_SELECTION_MS);
 assert.equal(cartDeadlines([a],{[key]:now+1000},now)[key],now+1000);
 assert.deepEqual(pruneCart([a],cartDeadlines([a],{[key]:now-1},now),now),[]);
});
test('automatic expiry only applies to normal reserved unpaid AQ transactions past both deadlines',()=>{
 const order={is_test:false,aq_state:'ready',aq_transid:'tx',payment_status:'pending',inventory_released:false,auto_expired:true,elapsed:true};
 assert.equal(canAutoExpireAq(order),true);
 for(const change of [{auto_expired:false},{elapsed:false},{aq_recovery_only:true},{aq_state:'unknown'},{aq_state:'closed'},{payment_status:'succeeded'},{inventory_released:true},{aq_transid:null},{is_test:true},{blu_id:'legacy'}]){
  assert.equal(canAutoExpireAq({...order,...change}),false,JSON.stringify(change));
 }
 const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
 const aq=read('src/server/aqayepardakht.ts'),route=read('src/app/api/store/[...action]/route.ts');
 assert.match(route,/now\(\)\+interval '1 hour'/);
 assert.match(aq,/created_at<=now\(\)-interval '1 hour' AS auto_expired/);
 assert.match(aq,/GREATEST\(payment_expires_at,created_at\+interval '1 hour'\)/);
 assert.doesNotMatch(aq,/interval '24 hours'/);
 assert.match(aq,/data.kind==='unpaid'.*autoClose/);
 assert.ok(aq.indexOf("if(data.kind==='paid')")<aq.indexOf('const autoClose='));
 assert.match(aq,/autoClose\?'expired'/);
 assert.match(aq,/reservation_expired/);
 assert.match(read('src/instrumentation.ts'),/await expirePendingPayments\(\)/);
});
test('checkout address no longer requests neighborhood and alley; saved legacy records are accepted',()=>{
 const recipient={name:'نام',phone:'09123456789',address:'نشانی کامل',delivery:{province:'تهران',city:'تهران',kind:'شهر',street:'خیابان',postal:'1234567890',unit:'۱'}};
 assert.equal(validRecipient(recipient),true);
 assert.equal(validRecipient({...recipient,delivery:{...recipient.delivery,district:'محله قبلی',alley:'کوچه قبلی'}}),true);
 const ui=readFileSync(new URL('../src/app/components/checkout-address.tsx',import.meta.url),'utf8');
 assert.doesNotMatch(ui,/value\.(district|alley)|کوچه \/ بن‌بست|محله \/ بخش/);
 assert.match(ui,/query=\[value.street,value.city,value.province,'Iran'\]/);
});
