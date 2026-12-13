import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {stripTypeScriptTypes} from 'node:module';
import {dashboardPaidOrders,canDeleteInvoice} from '../src/app/lib/orders.ts';
const read=path=>readFileSync(new URL('../'+path,import.meta.url),'utf8');
test('dashboard includes confirmed real sales only',()=>{
 const paid={id:'paid',status:'ثبت شده',paymentStatus:'succeeded',isTest:false,total:250};
 const inputs=[paid,{...paid,id:'failed',paymentStatus:'failed'},{...paid,id:'pending',paymentStatus:'pending'},{...paid,id:'legacy',paymentStatus:'legacy'},{...paid,id:'test',isTest:true},{...paid,id:'cancelled',status:'لغو شده'}];
 assert.deepEqual(dashboardPaidOrders(inputs),[paid]);
 const catalog=read('src/app/components/catalog-panel.tsx');
 assert.match(catalog,/\[Wallet,'مجموع',money\(paidOrders\.reduce/);
 assert.match(catalog,/paidOrders\.slice\(0,5\)/);
});
test('only owner can delete an invoice via POST',async()=>{
 const source=read('src/server/staff-access.ts').split('export async function currentStaff')[0].replace(/^import .*\n/gm,'');
 const {allowed}=await import('data:text/javascript;base64,'+Buffer.from(stripTypeScriptTypes(source)).toString('base64'));
 for(const role of ['owner','site_admin','warehouse','support','products']){
  assert.equal(allowed(role,'admin/orders/delete','POST'),role==='owner');
  assert.equal(allowed(role,'admin/orders/delete','GET'),false);
 }
 assert.match(read('src/app/components/admin-workspace.tsx'),/canDelete=\{role==='owner'\}/);
 assert.match(read('src/app/components/admin-orders.tsx'),/window\.confirm/);
});
test('deletion preserves order records and blocks unfinished or pending orders',()=>{
 for(const status of ['ثبت شده','در حال آماده‌سازی','ارسال شده'])assert.equal(canDeleteInvoice({status,paymentStatus:'succeeded'}),false);
 assert.equal(canDeleteInvoice({status:'لغو شده',paymentStatus:'pending'}),false);
 assert.equal(canDeleteInvoice({status:'لغو شده',paymentStatus:'failed'}),true);
 assert.equal(canDeleteInvoice({status:'تحویل شده',paymentStatus:'succeeded'}),true);
 const server=read('src/server/order-invoice-delete.ts');
 assert.match(server,/FOR UPDATE/);assert.match(server,/INSERT INTO shop_documents/);assert.doesNotMatch(server,/DELETE FROM shop_orders/);
 assert.match(read('src/server/order-print.ts'),/AND \$\{visibleAdminInvoiceSql\}/);
 const route=read('src/app/api/store/[...action]/route.ts');
 assert.match(route,/WHERE \$\{visibleAdminInvoiceSql\}/);
 assert.match(route,/if\(!allowed\(staff.role,action,req.method\)\)/);
});
