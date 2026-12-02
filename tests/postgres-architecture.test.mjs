import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
const route=read('src/app/api/store/[...action]/route.ts');
test('PostgreSQL schema includes orders, customers, inventory and coupons',()=>{const sql=read('db/001.sql');for(const table of ['shop_orders','shop_customers','shop_inventory','shop_coupons','shop_customer_data'])assert.match(sql,new RegExp('CREATE TABLE IF NOT EXISTS '+table));assert.match(sql,/CHECK\(quantity>=0\)/)});
test('administrative API checks authentication and checkout prices are computed on server',()=>{assert.match(route,/if\(!await session\('admin'\)\)/);assert.match(route,/quantity >= \$4/);assert.match(route,/total\+=p.price\*x.qty/);assert.match(route,/client.query\('ROLLBACK'\)/)});
test('sessions use signed HttpOnly cookies and scrypt passwords',()=>{const s=read('src/server/auth.ts');assert.match(s,/httpOnly:true/);assert.match(s,/createHmac\('sha256'/);assert.match(s,/scryptSync/);assert.match(s,/timingSafeEqual/)});
