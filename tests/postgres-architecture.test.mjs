import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=path=>readFileSync(new URL('../'+path,import.meta.url),'utf8');
const route=read('src/app/api/store/[...action]/route.ts');

test('PostgreSQL schema includes orders, customers, inventory and coupons',()=>{
  const sql=read('db/001.sql');
  for(const table of ['shop_orders','shop_customers','shop_inventory','shop_coupons','shop_customer_data'])assert.match(sql,new RegExp('CREATE TABLE IF NOT EXISTS '+table));
  assert.match(sql,/CHECK\(quantity>=0\)/);
});

test('admin authentication and transactional checkout remain server enforced',()=>{
  const pricing=read('src/server/pricing.ts');
  assert.match(route,/const staff=await currentStaff\(\)/);
  assert.match(route,/allowed\(staff\.role,action,req\.method\)/);
  assert.match(route,/if\(!staff\)return fail\('ابتدا وارد پنل شوید\.',401\)/);
  assert.match(route,/quantity >= \$4/);
  assert.match(route,/client.query\('ROLLBACK'\)/);
  assert.match(route,/action==='customer\/quote'/);
  assert.match(route,/action==='customer\/order'/);
  assert.ok((route.match(/await calculateOrder\(/g)||[]).length>=2,'quote and checkout share authoritative pricing');
  assert.match(pricing,/price:product\.price/);
  assert.match(pricing,/priceTotals\(total,percent,shipping,method\)/);
  assert.match(pricing,/key='catalog'/);
});

test('sessions use signed HttpOnly cookies and scrypt passwords',()=>{
  const source=read('src/server/auth.ts');
  assert.match(source,/httpOnly:true/);
  assert.match(source,/createHmac\('sha256'/);
  assert.match(source,/scryptSync/);
  assert.match(source,/timingSafeEqual/);
});
