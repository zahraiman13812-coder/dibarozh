import {after,before,test} from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {startTestServer} from '../helpers/runtime.mjs';
import {cats,defaultProducts} from '../../src/app/lib/catalog.ts';
let server;
before(async()=>{server=await startTestServer()},{timeout:180000});
after(async()=>{await server?.stop()});
const call=(path,body,cookie=server.adminCookie)=>server.request('/api/store/'+path,{method:body===undefined?'GET':'POST',body,cookie});
test('site admin privileges and staff deletion revoke access immediately without deleting customer',async()=>{
 const granted=await call('admin/staff',{identifier:'09120000000',role:'site_admin'});assert.equal(granted.response.status,200);
 for(const endpoint of ['admin/orders','admin/customers','admin/catalog','admin/stock','admin/support','admin/support/pending','admin/reviews'])assert.equal((await call(endpoint,undefined,server.customerCookie)).response.status,200,endpoint);
 for(const endpoint of ['admin/staff','admin/seo','admin/security-status','admin/report','admin/backup','admin/alerts'])assert.equal((await call(endpoint,undefined,server.customerCookie)).response.status,403,endpoint);
 const incoming=await call('customer/support',{body:'site admin test question'},server.customerCookie);assert.equal(incoming.response.status,200);
 const message=await call('admin/support/messages',{customerId:server.customerId,body:'site admin reply'},server.customerCookie);assert.equal(message.response.status,200);
 const messageId=message.value.id;
 const chat=await call('admin/support/messages?customer='+server.customerId,undefined,server.customerCookie);assert.equal(chat.response.status,200);assert.ok(chat.value.messages.some(m=>m.id===messageId));
 assert.equal((await call('admin/support/messages/delete',{customerId:server.customerId,messageId},server.customerCookie)).response.status,200);
 assert.equal((await server.database.query('SELECT id FROM shop_support_messages WHERE id=$1',[messageId])).rows.length,0);
 assert.equal((await call('admin/support/messages/delete',{customerId:server.customerId,messageId:incoming.value.id},server.customerCookie)).response.status,200);
 const reviewId=randomUUID();await server.database.query("INSERT INTO shop_reviews(id,product_id,customer_id,name,body,rating,status) VALUES($1,$2,$3,'test','test',5,'pending')",[reviewId,defaultProducts[0].id,server.customerId]);
 for(const status of ['approved','rejected','pending']){assert.equal((await call('admin/reviews',{id:reviewId,status},server.customerCookie)).response.status,200);assert.equal((await server.database.query('SELECT status FROM shop_reviews WHERE id=$1',[reviewId])).rows[0].status,status);}
 assert.equal((await call('admin/reviews',{id:reviewId,action:'delete'},server.customerCookie)).response.status,200);
 assert.equal((await server.database.query('SELECT id FROM shop_reviews WHERE id=$1',[reviewId])).rows.length,0);
 assert.equal((await call('admin/staff/delete',{id:server.customerId},server.customerCookie)).response.status,403);
 assert.equal((await call('admin/staff/disable',{id:server.customerId})).response.status,200);
 assert.equal((await call('admin/orders',undefined,server.customerCookie)).response.status,401);
 assert.equal((await call('admin/staff/enable',{id:server.customerId})).response.status,200);
 assert.equal((await call('admin/orders',undefined,server.customerCookie)).response.status,200);
 assert.equal((await call('admin/staff/delete',{id:server.customerId})).response.status,200);
 assert.equal((await call('admin/orders',undefined,server.customerCookie)).response.status,401);
 assert.equal((await server.database.query('SELECT id FROM shop_customers WHERE id=$1',[server.customerId])).rows.length,1);
});
test('hard deletion removes support message row and synchronizes a customer chat',async()=>{
 const message=await call('customer/support',{body:'message to delete'},server.customerCookie);assert.equal(message.response.status,200);
 const id=message.value.id;
 assert.equal((await call('admin/support/messages/delete',{customerId:server.customerId,messageId:id})).response.status,200);
 assert.equal((await server.database.query('SELECT id FROM shop_support_messages WHERE id=$1',[id])).rows.length,0);
 const history=await call('customer/support?from='+id,undefined,server.customerCookie);assert.equal(history.response.status,200);assert.deepEqual(history.value.messages,[]);assert.ok(history.value.deletedIds.includes(id));
});
test('review deletion removes the database row',async()=>{
 const id=randomUUID();await server.database.query("INSERT INTO shop_reviews(id,product_id,customer_id,name,body,rating,status) VALUES($1,$2,$3,'test','test',5,'approved')",[id,defaultProducts[0].id,server.customerId]);
 assert.equal((await call('admin/reviews',{id,action:'delete'})).response.status,200);
 assert.equal((await server.database.query('SELECT id FROM shop_reviews WHERE id=$1',[id])).rows.length,0);
});
test('disabling a category removes its products from public catalog but not admin inventory; deletion guarded',async()=>{
 const id=defaultProducts[0].cat;const categoryItems=cats.map(([key,name,image])=>({id:key,name,image:'/images/categories/'+image,active:key!==id}));
 const content={texts:{},images:{},links:{},showBenefits:true,hiddenSections:[],categoryItems};
 assert.equal((await call('admin/content',content)).response.status,200);
 assert.equal((await call('catalog')).value.some(p=>p.cat===id),false);
 assert.equal((await call('admin/catalog')).value.some(p=>p.cat===id),true);
 assert.equal((await call('admin/content',{...content,categoryItems:categoryItems.filter(c=>c.id!==id)})).response.status,409);
 assert.equal((await call('admin/content',{...content,categoryItems:categoryItems.map(c=>({...c,active:true}))})).response.status,200);
 assert.equal((await call('catalog')).value.some(p=>p.cat===id),true);
});
test('SEO saves validated data and rejects non-owner access',async()=>{
 const value={title:'Dibarozh test',description:'Test shop',googleVerification:'test_token-123'};
 assert.equal((await call('admin/seo',value)).response.status,200);
 assert.deepEqual((await call('admin/seo')).value,value);
 assert.equal((await call('admin/seo',{...value,googleVerification:'<script>'})).response.status,400);
 assert.equal((await call('admin/seo',undefined,server.customerCookie)).response.status,401);
});
