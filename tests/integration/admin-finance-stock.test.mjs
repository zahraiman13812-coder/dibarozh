import {after,before,test} from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {startTestServer} from '../helpers/runtime.mjs';
import {defaultProducts,chartFor} from '../../src/app/lib/catalog.ts';
let server;
before(async()=>{server=await startTestServer();},{timeout:180000});
after(async()=>{await server?.stop();});
const admin=(path,body)=>server.request('/api/store/admin/'+path,{method:body===undefined?'GET':'POST',body,cookie:server.adminCookie});
test('owner can create and delete coupons; private routes remain protected',async()=>{
 const code='ADMINTEST10';assert.equal((await admin('coupons',{code,percent:10,active:true})).response.status,200);
 assert.ok((await admin('coupons')).value.some(c=>c.code===code));
 assert.equal((await server.request('/api/store/admin/coupons/delete',{method:'POST',body:{code}})).response.status,401);
 assert.equal((await admin('coupons/delete',{code})).response.status,200);assert.ok(!(await admin('coupons')).value.some(c=>c.code===code));assert.equal((await admin('coupons/delete',{code})).response.status,404);
 assert.equal((await admin('backup')).response.status,404);
});
test('expense CRUD validates Jalali dates and preserves old rows through a repeated migration',async()=>{
 const {readFile}=await import('node:fs/promises');const old=randomUUID();
 await server.database.query('INSERT INTO shop_expenses(id,description,amount,created_at) VALUES($1,$2,$3,$4)',[old,'old',100,'2025-03-21T01:00:00Z']);
 const entry={description:'shipping',category:'post',amount:200,date:'۱۴۰۴/۰۱/۰۱'};
 assert.equal((await admin('expenses',{...entry,date:'1402/12/30'})).response.status,400);
 assert.equal((await admin('expenses',entry)).response.status,200);
 const created=(await admin('expenses')).value.find(e=>e.description==='shipping');assert.equal(created.expense_date,'2025-03-21');
 assert.equal((await admin('expenses',{...entry,id:created.id,amount:300,date:'1404/02/01'})).response.status,200);
 await server.database.exec(await readFile(new URL('../../db/009-expense-details.sql',import.meta.url),'utf8'));
 const rows=(await admin('expenses')).value;assert.equal(rows.find(e=>e.id===created.id).amount,'300');assert.equal(rows.find(e=>e.id===created.id).expense_date,'2025-04-21');assert.equal(rows.find(e=>e.id===old).amount,'100');
 assert.equal((await admin('expenses/delete',{id:created.id})).response.status,200);assert.ok(!(await admin('expenses')).value.some(e=>e.id===created.id));
});
test('initial inventory and product creation are atomic and existing stock cannot be overwritten',async()=>{
 const product={...defaultProducts[0],id:'custom-'+randomUUID(),name:'New product'};const size=chartFor(product)[0].size;
 const inventory=[{size,color:'black',quantity:3},{size,color:'white',quantity:5}];
 const invalid={...product,id:'custom-'+randomUUID()};assert.equal((await admin('catalog',{product:invalid,inventory:[{...inventory[0],quantity:-1}]})).response.status,400);
 assert.ok(!(await server.request('/api/store/catalog')).value.some(p=>p.id===invalid.id));
 const result=await admin('catalog',{product,inventory});assert.equal(result.response.status,200);assert.ok(result.value.some(p=>p.id===product.id));
 const stock=(await server.database.query('SELECT color,quantity FROM shop_inventory WHERE product_id=$1 ORDER BY color',[product.id])).rows;assert.deepEqual(stock,inventory.map(({color,quantity})=>({color,quantity})));
 assert.equal((await admin('catalog',{product,inventory:[{...inventory[0],quantity:99}]})).response.status,409);
 assert.equal((await server.database.query('SELECT quantity FROM shop_inventory WHERE product_id=$1 AND color=$2',[product.id,'black'])).rows[0].quantity,3);
});
