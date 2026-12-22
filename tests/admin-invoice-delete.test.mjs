import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {stripTypeScriptTypes} from 'node:module';
import {dashboardPaidOrders,canDeleteInvoice,canPurgeTestInvoice,canHideInvoice} from '../src/app/lib/orders.ts';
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
 assert.match(server,/FOR UPDATE/);assert.match(server,/INSERT INTO shop_documents/);assert.match(server,/if\(permanent===true\)/);assert.match(server,/canPurgeTestInvoice\(shape\)/);assert.match(server,/await restoreInventory\(client,\[order\]\);[\s\S]*DELETE FROM shop_orders WHERE id=\$1 AND is_test AND aq_state IS NULL AND aq_transid IS NULL AND blu_id IS NULL/);
 assert.match(read('src/server/order-print.ts'),/AND \$\{visibleAdminInvoiceSql\}/);
 const route=read('src/app/api/store/[...action]/route.ts');
 assert.match(route,/WHERE \$\{visibleAdminInvoiceSql\}/);
 assert.match(route,/if\(!allowed\(staff.role,action,req.method\)\)/);
});

test('only explicitly local test orders in consistent states can be purged',()=>{
 const fake={isTest:true,externalPayment:false,aqState:null,aqTransaction:null,paymentStatus:'pending',paymentReference:null,inventoryReleased:false,status:'در انتظار پرداخت آزمایشی'};
 const ref='TEST-0123456789ABCDEF1234';
 assert.equal(canPurgeTestInvoice(fake),true);
 assert.equal(canHideInvoice(fake),false);
 assert.equal(canDeleteInvoice(fake),true);
 assert.equal(canPurgeTestInvoice({...fake,paymentStatus:'succeeded',paymentReference:ref}),true);
 for(const paymentStatus of ['failed','cancelled','expired'])assert.equal(canPurgeTestInvoice({...fake,paymentStatus,inventoryReleased:true}),true);
 assert.equal(canPurgeTestInvoice({...fake,paymentStatus:'refunded',paymentReference:ref,inventoryReleased:true}),true);
 for(const change of [{isTest:false},{isTest:undefined},{externalPayment:true},{externalPayment:undefined},{aqState:'ready'},{aqTransaction:'actual'},{paymentStatus:'legacy'},{paymentStatus:'succeeded'},{paymentStatus:'succeeded',paymentReference:'real-ref'},{paymentStatus:'cancelled'},{inventoryReleased:true},{inventoryReleased:undefined},{paymentReference:'real-ref'}]){
   assert.equal(canPurgeTestInvoice({...fake,...change}),false,JSON.stringify(change));
 }
});
test('terminal cleanup targets one explicitly confirmed UUID with previously released stock',()=>{
 const script=read('scripts/test-invoices.mjs');
 assert.match(script,/args.length===3/);
 assert.match(script,/args\[2\]==='--confirm'/);
 assert.match(script,/SELECT .*FOR UPDATE/);
 assert.match(script,/row.inventory_released!==true/);
 assert.match(script,/DELETE FROM shop_orders WHERE id=\$1 AND is_test AND inventory_released AND aq_state IS NULL AND aq_transid IS NULL AND blu_id IS NULL/);
 assert.match(script,/isSynthetic\(row\)/);
});
