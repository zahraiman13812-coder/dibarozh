import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {stripTypeScriptTypes} from 'node:module';
const read=path=>readFileSync(new URL('../'+path,import.meta.url),'utf8');
test('inventory deletion requires a stock-management role and POST',async()=>{
 const source=read('src/server/staff-access.ts').split('export async function currentStaff')[0].replace(/^import .*\n/gm,'');
 const {allowed}=await import('data:text/javascript;base64,'+Buffer.from(stripTypeScriptTypes(source)).toString('base64'));
 for(const role of ['owner','site_admin','warehouse']){assert.equal(allowed(role,'admin/inventory/delete','POST'),true);assert.equal(allowed(role,'admin/inventory/delete','GET'),false);}
 for(const role of ['products','support'])assert.equal(allowed(role,'admin/inventory/delete','POST'),false);
});
test('delete action protects exact stock key, current quantity and outstanding reservations',()=>{
 const route=read('src/app/api/store/[...action]/route.ts');
 const action=route.slice(route.indexOf("if(action==='admin/inventory/delete'"),route.indexOf("if(action==='admin/coupons'&&get)"));
 assert.match(action,/SELECT quantity FROM shop_inventory WHERE product_id=\$1 AND size=\$2 AND color=\$3 FOR UPDATE/);
 assert.match(action,/stock.rows\[0\].quantity!==body.quantity/);
 assert.match(action,/NOT o.inventory_released/);
 assert.match(action,/if\(outstanding.rowCount\)throw new RequestProblem/);
 assert.match(action,/DELETE FROM shop_inventory WHERE product_id=\$1 AND size=\$2 AND color=\$3/);
 assert.match(action,/ROLLBACK/);
 const ui=read('src/app/components/catalog-panel.tsx');assert.match(ui,/window.confirm\(`موجودی/);assert.match(ui,/storeApi\('admin\/inventory\/delete','POST',\{product_id:r.product_id,size:r.size,color:r.color,quantity:r.quantity\}\)/);
});
