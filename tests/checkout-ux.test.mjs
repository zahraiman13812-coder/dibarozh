import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {recommendSize} from '../src/app/lib/shopping.mjs';
const read=p=>readFileSync(new URL('../src/app/'+p,import.meta.url),'utf8');
test('extended clothing size boundaries',()=>{assert.equal(recommendSize('kat',{bust:72,waist:54,hip:80}),'۳۰');assert.equal(recommendSize('kat',{bust:120,waist:102,hip:128}),'۵۴');assert.equal(recommendSize('kat',{bust:121,waist:102,hip:128}),null)});
test('checkout and account UI wiring',()=>{const s=read('store.tsx');assert.match(s,/customer\/order/);assert.match(s,/<CustomerOtp onSaved=/);assert.match(s,/recipient:\{name,phone,address,delivery\}/);assert.match(s,/x.price>=Number\(minPrice\)/);assert.match(s,/filter\(y=>y.qty>0\)/);assert.doesNotMatch(read('components/site-content.tsx'),/NEXT_PUBLIC_STORE_(PHONE|ADDRESS)/);assert.doesNotMatch(s,/settings\.(phone|address)/);assert.match(read('components/admin-workspace.tsx'),/admin\/contact/);assert.match(read('components/otp-input.tsx'),/length:6/);assert.match(read('components/checkout-address.tsx'),/tile.openstreetmap.org/)});
test('wholesale has separate selection and a durable server-priced request',()=>{const source=read('wholesale.tsx');assert.match(source,/href=\{`\/wholesale\/\$\{product.id\}`\}/);assert.match(source,/pack.price/);assert.match(source,/packQuantityValid/);assert.match(source,/storeApi<SavedRequest>\('wholesale-requests','POST'/);assert.match(source,/setSaved\(previous=>\[request,\.\.\.previous\]\)/);assert.doesNotMatch(source,/DISCOUNT|localStorage/)});
