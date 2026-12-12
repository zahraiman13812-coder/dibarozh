import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=path=>readFileSync(path,'utf8');

test('homepage has a style studio and product rails without recent-item tracking',()=>{
  const source=read('src/app/store.tsx');
  assert.match(source,/<StyleBuilder products=/);
  assert.doesNotMatch(source,/<StyleGallery|محصولات اخیراً بازدیدشده|setRecent|recordVisit/);
  assert.match(source,/categoriesRef=useRef/);
  assert.match(source,/arrivalsRef=useRef/);
  assert.match(source,/special-products arrivals-products/);
  assert.doesNotMatch(source,/localStorage.setItem\('dibaroj-recent'/);
});

test('studio uses actual in-stock size and color combinations, retaining failed selections',()=>{
  const source=read('src/app/components/style-builder.tsx');
  assert.match(source,/variantSizes\(availableVariants\(stock,product.id\)\)/);assert.match(source,/variantColors\(availableVariants\(stock,product.id\),choice.size\)/);
  assert.match(source,/allowedSizes=\{variantSizes\(availableVariants\(stock,product.id\)\)\}/);
  assert.match(read('src/app/components/shopping-tools.tsx'),/chartFor\(product\)\.find\(row=>\(!allowedSizes\|\|allowedSizes.includes\(row.size\)\)/);
  assert.match(source,/products.filter/);
  assert.match(source,/selected.length!==groups.length\|\|selected.some\(c=>!c.color\)/);
  assert.match(source,/if\(add\(selected\)\)setOpen\(false\)/);
  assert.match(source,/<MoneyInput/);
});

test('homepage category rail remains manual and configurable with inline image selection',()=>{
  const store=read('src/app/store.tsx');
  const admin=read('src/app/components/admin-workspace.tsx');
  assert.match(store,/homeCategories\.map/);
  assert.match(store,/scrollBy\(/);
  assert.match(admin,/tab==='categories'/);
  assert.match(admin,/افزودن دسته‌بندی/);
  assert.match(admin,/<ImagePicker/);
  assert.match(admin,/tab==='merchandising'/);
  assert.match(read('src/app/api/store/[...action]/route.ts'),/allowedCategories/);
});

test('specials and arrivals contain products while social settings expose Instagram and Rubika only',()=>{
  const store=read('src/app/store.tsx');
  const admin=read('src/app/components/admin-workspace.tsx');
  assert.doesNotMatch(store,/social-feature-boxes/);
  const merchandising=admin.slice(admin.indexOf("{tab==='merchandising'"),admin.indexOf("{tab==='texts'"));
  assert.ok(merchandising.includes('specialProductIds')&&merchandising.includes('arrivalProductIds'));
  assert.doesNotMatch(merchandising,/instagram|rubika|پیوند|شبکه/);
  const networks=admin.slice(admin.indexOf('const socialNetworks='),admin.indexOf('const reviewStatuses='));
  assert.match(networks,/instagram/);assert.match(networks,/rubika/);
  assert.doesNotMatch(networks,/telegram|bale|nav:|footer:|banner:/);
  assert.match(store,/target="_blank" rel="noopener noreferrer"/);
});
