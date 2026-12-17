import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=name=>readFileSync(new URL('../src/app/components/'+name,import.meta.url),'utf8');
test('removed admin views cannot be selected by navigation or rendered',()=>{
 const workspace=read('admin-workspace.tsx');
 assert.doesNotMatch(workspace,/'alerts'|'report'/);
 assert.doesNotMatch(read('admin-operations.tsx'),/'report'|admin\/report/);
 assert.doesNotMatch(read('admin-extras.tsx'),/'alerts'|admin\/alerts/);
 assert.match(workspace,/visibleTabs\.includes\(requested\)/);
 assert.match(workspace,/visibleTabs\.includes\(id\)/);
});
test('order bell, support and operational inventory stay available',()=>{
 const workspace=read('admin-workspace.tsx');
 for(const term of ['admin-order-bell','newPaidOrderCount','<AdminSupport','<AdminOrders',"'reviews'","'customers'"])assert.ok(workspace.includes(term),term);
 assert.match(read('admin-operations.tsx'),/گزارش انبار و موجودی/);
});
