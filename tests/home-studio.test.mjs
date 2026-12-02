import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=p=>readFileSync(p,'utf8');
test('homepage has style studio instead of gallery or recent items',()=>{const s=read('src/app/store.tsx');assert.match(s,/<StyleBuilder products=/);assert.doesNotMatch(s,/<StyleGallery/);assert.match(s,/\['product','shop'\]\.includes\(route\)/);assert.match(s,/categoriesRef=useRef/);assert.match(s,/arrivalsRef=useRef/);assert.match(s,/special-products arrivals-products/);assert.doesNotMatch(s,/categoriesRef\.current;if\(!el\|\|document.hidden/)});
test('studio uses catalog, size chart, and explicit color before checkout',()=>{const s=read('src/app/components/style-builder.tsx');assert.match(s,/chartFor\(product\)/);assert.match(s,/products.filter/);assert.match(s,/selected.length!==groups.length\|\|selected.some\(c=>!c.color\)/);assert.match(s,/add\(selected\)/)});

test('homepage category rail is manual and configurable from admin',()=>{const store=read('src/app/store.tsx');const admin=read('src/app/components/admin-workspace.tsx');const api=read('src/app/api/store/[...action]/route.ts');assert.match(store,/homeCategories\.map/);assert.match(store,/scrollBy\(/);assert.match(store,/social-feature-boxes/);assert.match(admin,/tab==='categories'/);assert.match(admin,/افزودن دسته‌بندی جدید/);assert.match(admin,/tab==='merchandising'/);assert.match(api,/allowedCategories/)});
