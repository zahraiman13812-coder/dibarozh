import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {inventorySizes,standardSizes,availableVariants,variantSizes,variantColors,chooseVariant} from '../src/app/lib/variants.mjs';
import {validInitialStock} from '../src/app/lib/initial-stock.mjs';
import {validProductDetails} from '../src/server/validation.mjs';
import config from '../next.config.mjs';
const read=path=>readFileSync(path,'utf8');
test('all 33 numeric sizes and free size are supported, including custom color names',()=>{
 assert.equal(standardSizes.length,33);assert.equal(new Set(inventorySizes).size,34);
 assert.equal(standardSizes[0],'۲۸');assert.equal(standardSizes.at(-1),'۶۰');assert.ok(inventorySizes.includes('فری سایز'));
 assert.equal(validInitialStock([{size:'فری سایز',color:'آبی نفتی',quantity:2},{size:'۶۰',color:'زرشکی',quantity:1}],inventorySizes),true);
 assert.equal(validInitialStock([{size:'۶۱',color:'آبی',quantity:1}],inventorySizes),false);
});
test('variant choices hide only exhausted pairs and fall back to an actually available combination',()=>{
 const rows=[{product_id:'a',size:'۲۸',color:'زرشکی',quantity:0},{product_id:'a',size:'۲۸',color:'سبز',quantity:2},{product_id:'a',size:'۶۰',color:'زرشکی',quantity:1},{product_id:'b',size:'۵۰',color:'مشکی',quantity:10}];
 let active=availableVariants(rows,'a');assert.deepEqual(variantSizes(active),['۲۸','۶۰']);assert.deepEqual(variantColors(active,'۲۸'),['سبز']);
 assert.deepEqual(chooseVariant(active,{size:'۲۸',color:'زرشکی'}),{size:'۲۸',color:'سبز'});
 rows[1].quantity=0;active=availableVariants(rows,'a');assert.deepEqual(variantSizes(active),['۶۰']);assert.deepEqual(chooseVariant(active,{size:'۲۸',color:'سبز'}),{size:'۶۰',color:'زرشکی'});
 rows[2].quantity=0;assert.deepEqual(chooseVariant(availableVariants(rows,'a')),{size:'',color:''});assert.equal(rows.length,4);
 rows[0].quantity=1;assert.deepEqual(variantSizes(availableVariants(rows,'a')),['۲۸']);
});
test('tracking is restricted to the signed-in order owner and code is created before payment',async()=>{
 const api=read('src/app/api/store/[...action]/route.ts'),payments=read('src/server/payments.ts');
 assert.match(api,/WHERE customer_id=\$1 AND tracking_code=\$2/);assert.match(api,/const trackingCode=await allocateTrackingCode\(client\)/);assert.match(payments,/order.tracking_code\?\?await allocateTrackingCode/);const tracking=(await config.headers()).find(rule=>rule.source==='/tracking/:path*');assert.ok(tracking);assert.ok(tracking.headers.some(h=>h.key==='Cache-Control'&&h.value.includes('no-store')));assert.ok(tracking.headers.some(h=>h.key==='X-Robots-Tag'&&h.value.includes('noindex')));
});
test('5 MiB limit is enforced in admin, API and database, new fields are bounded',()=>{
 for(const path of ['src/server/media.ts','src/app/components/image-picker.tsx','src/app/components/catalog-panel.tsx'])assert.match(read(path),/5\*1024\*1024/);
 assert.match(read('db/010-media-size.sql'),/CHECK\(size BETWEEN 1 AND 5242880\)/);assert.match(read('db/001.sql'),/5242880/);
 assert.equal(validProductDetails({price:10,modelHeight:'175',modelSize:'۶۰'}),true);assert.equal(validProductDetails({price:10,modelHeight:'x'.repeat(81)}),false);
});
