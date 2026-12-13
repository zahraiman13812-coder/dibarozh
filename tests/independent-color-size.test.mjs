import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {availableVariants,variantSizes,variantColors,chooseVariant,isSingleColor,splitColorNames} from '../src/app/lib/variants.mjs';
import {validInitialStock,validColorAllocation} from '../src/app/lib/initial-stock.mjs';

test('legacy color lists are not purchasable as a single option; actual multi-word colors remain valid',()=>{
 assert.deepEqual(splitColorNames('سفید.آبی.قرمز'),['سفید','آبی','قرمز']);
 assert.deepEqual(splitColorNames('سفید، آبی, سفید'),['سفید','آبی']);
 assert.equal(isSingleColor('آبی نفتی'),true);
 assert.equal(isSingleColor('سفید و آبی'),true);
 assert.equal(validInitialStock([{size:'فری سایز',color:'سفید.آبی.قرمز',quantity:6}],['فری سایز']),false);
 assert.deepEqual(availableVariants([{product_id:'a',size:'فری سایز',color:'سفید.آبی.قرمز',quantity:6}],'a'),[]);
});
test('legacy conversion requires explicit unique destinations and conserves the original quantity',()=>{
 const allocations=[{color:'سفید',quantity:2},{color:'آبی',quantity:4},{color:'قرمز',quantity:0}];
 const validate=(rows,qty=6)=>validColorAllocation('سفید.آبی.قرمز',qty,rows);
 assert.equal(validate(allocations),true);
 assert.equal(validate(allocations,7),false);
 assert.equal(validate(allocations.slice(0,2)),false);
 assert.equal(validate([{...allocations[0],color:'آبی'},...allocations.slice(1)]),false);
 assert.equal(validate([{...allocations[0],color:'سبز'},...allocations.slice(1)]),false);
 assert.equal(validate([{...allocations[0],quantity:-1},{...allocations[1],quantity:7},allocations[2]]),false);
 assert.equal(validate([{...allocations[0],quantity:1.5},{...allocations[1],quantity:4.5},allocations[2]]),false);
});
test('depletion and replenishment are independent for each size and color',()=>{
 const rows=[{product_id:'a',size:'۳۸',color:'آبی',quantity:1},{product_id:'a',size:'۳۸',color:'سفید',quantity:2},{product_id:'a',size:'۴۰',color:'آبی',quantity:2},{product_id:'a',size:'۴۰',color:'قرمز',quantity:0}];
 const active=()=>availableVariants(rows,'a');
 rows[0].quantity=0;
 assert.deepEqual(variantColors(active(),'۳۸'),['سفید']);
 assert.deepEqual(variantColors(active(),'۴۰'),['آبی']);
 assert.deepEqual(variantSizes(active()),['۳۸','۴۰']);
 assert.deepEqual(chooseVariant(active(),{size:'۳۸',color:'آبی'}),{size:'۳۸',color:'سفید'});
 rows[1].quantity=0;
 assert.deepEqual(variantSizes(active()),['۴۰']);
 rows[0].quantity=1;
 assert.deepEqual(variantColors(active(),'۳۸'),['آبی']);
 assert.deepEqual(variantSizes(active()),['۳۸','۴۰']);
});
test('conversion is transactional, stale writes fail, and new retail orders reject ambiguous colors',()=>{
 const api=readFileSync('src/app/api/store/[...action]/route.ts','utf8');
 const pricing=readFileSync('src/server/pricing.ts','utf8');
 const ui=readFileSync('src/app/components/legacy-color-allocation.tsx','utf8');
 assert.match(api,/validColorAllocation\(body.color,body.quantity,body.allocations\)/);
 assert.match(api,/SET quantity=0 WHERE product_id=\$1 AND size=\$2 AND color=\$3 AND quantity=\$4 RETURNING quantity/);
 assert.match(api,/quantity=shop_inventory.quantity\+excluded.quantity/);
 assert.match(api,/catch\(error\)\{await client.query\('ROLLBACK'\)/);
 assert.match(api,/ids.has\(row.product_id\)&&isSingleColor\(row.color\)/);
 assert.match(pricing,/!wholesale&&!isSingleColor\(item.color\)/);
 assert.match(ui,/disabled=\{busy\|\|!valid\}/);
});
