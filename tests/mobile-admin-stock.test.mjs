import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {initialQuantity,mergeInitialStock,resolveInitialStock,stockVariantKey} from '../src/app/lib/initial-stock.mjs';
const sizes=['۳۶','۳۸'];
const draft={size:'۳۶',color:'مشکی',quantity:'۵'};
const empty={size:'',color:'مشکی',quantity:''};
const read=path=>readFileSync(path,'utf8');
test('initial stock accepts Persian/Arabic and Latin whole quantities and adds repeated variants',()=>{
 assert.equal(initialQuantity('۵'),5);assert.equal(initialQuantity('٣'),3);assert.equal(initialQuantity('10'),10);
 for(const value of ['', '۰','-1','1.5','1e3','1000001'])assert.equal(initialQuantity(value),null);
 const rows=mergeInitialStock([],draft,sizes);assert.deepEqual(rows,[{size:'۳۶',color:'مشکی',quantity:5}]);
 assert.equal(mergeInitialStock(rows,{...draft,quantity:'۳'},sizes)[0].quantity,8);
 assert.equal(mergeInitialStock([{...rows[0],quantity:1000000}],draft,sizes),null);
});
test('product submission includes the pending final row and does not silently discard incomplete stock',()=>{
 const rows=mergeInitialStock([],draft,sizes);
 assert.equal(resolveInitialStock(rows,empty,sizes),rows);
 assert.deepEqual(resolveInitialStock(rows,{size:'۳۸',color:'سفید',quantity:'٢'},sizes),[...rows,{size:'۳۸',color:'سفید',quantity:2}]);
 assert.equal(resolveInitialStock(rows,{...draft,quantity:''},sizes),null);
 assert.equal(resolveInitialStock(rows,{...draft,size:'unknown'},sizes),null);
 const catalog=read('src/app/components/catalog-panel.tsx');assert.match(catalog,/resolveInitialStock\(initialStock,initialDraft,allowedSizes,initialEdit\)/);assert.match(catalog,/await save\(editing\?products\.map[\s\S]*?,inventory\)/);
});
test('initial stock editing replaces only the chosen row and rejects collisions',()=>{
 const rows=mergeInitialStock(mergeInitialStock([],draft,sizes),{...draft,size:'۳۸'},sizes);
 const key=stockVariantKey(rows[0]);
 assert.equal(mergeInitialStock(rows,{...draft,quantity:'۲'},sizes,key)[0].quantity,2);
 assert.equal(mergeInitialStock(rows,{...draft,size:'۳۸'},sizes,key),null);
 assert.equal(resolveInitialStock(rows,empty,sizes,key),null);
});
test('mobile admin uses a native drawer and the same role-filtered navigation; social links precede style studio',()=>{
 const admin=read('src/app/components/admin-workspace.tsx'),css=read('src/app/components/admin-content.css'),home=read('src/app/store.tsx');
 assert.match(admin,/visibleGroups\.map/);assert.equal((admin.match(/\{navigation\}/g)||[]).length,2);
 assert.match(admin,/showModal\(\)/);assert.match(admin,/aria-expanded=\{menuOpen\}/);assert.doesNotMatch(admin,/<select aria-label="انتخاب بخش مدیریت"/);
 assert.match(css,/\.admin-mobile-drawer nav\.admin-nav-groups\{display:grid!important/);
 assert.match(home,/<HomeSocialLinks\/>\{visible\('looks'\)&&<StyleBuilder/);assert.match(home,/wholesale-feature-cta" href="\/wholesale"/);
});
