import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=path=>readFileSync(new URL('../src/app/'+path,import.meta.url),'utf8');

test('admin route returns its workspace before the storefront shell and preserves server content',()=>{
  const source=read('store.tsx');
  const admin=source.indexOf("if(route==='admin')return <AdminGate");
  assert.ok(admin>0&&admin<source.indexOf('return <><a className="skip-link"'));
  assert.match(source,/<SiteContentProvider\s+initialContent=\{initialContent\}>\s*<StoreBody/);
  assert.match(source,/initialProducts=\{initialProducts\}/);
});

test('content settings are connected to the public store',()=>{
  const source=read('store.tsx');
  assert.doesNotMatch(source,/settings\.(phone|address)/);
  assert.match(source,/برای پیگیری سفارش‌ها/);
  assert.match(source,/visible\('hero'\)/);
  assert.match(read('components/store-image.tsx'),/content\.images\[src\]/);
  assert.match(read('components/support.tsx'),/t\(page\.intro\)/);
  assert.match(read('components/site-content.tsx'),/storeApi\('admin\/content'/);
});

test('admin uses inline image selection, page text scopes, and durable review moderation',()=>{
  const source=read('components/admin-workspace.tsx');
  for(const tab of ['dashboard','products','orders','texts','links','contact','customers','wholesale','reviews'])assert.ok(source.includes(`'${tab}'`),tab);
  assert.doesNotMatch(source,/\['(?:media|gallery)'|tab==='(?:media|gallery)'/);
  assert.match(source,/<ImagePicker/);
  assert.match(source,/pageTexts/);
  assert.match(source,/textPages/);
  assert.match(source,/admin\/reviews/);
  assert.doesNotMatch(source,/admin\/wholesale-requests/);
  assert.doesNotMatch(source,/diba-reviews-v1|diba-wholesale-requests-v1|localStorage/);
  assert.match(read('lib/text-pages.ts'),/درباره/);
});

test('dashboard, orders and products have independent views',()=>{
  const source=read('components/admin-workspace.tsx'),catalog=read('components/catalog-panel.tsx');
  assert.match(source,/useState\(initialTab\)/);
  assert.match(source,/role==='warehouse'\?'inventory'/);
  assert.match(source,/visibleTabs\.includes\(id\)/);
  assert.match(source,/<AdminCatalog key=\{tab\} products=\{products\}/);
  assert.match(catalog,/const tab=\['add-product','edit-product'\]\.includes\(view\)/);
  assert.match(source,/tab==='orders'&&<AdminOrders orders=\{orders\}/);
  assert.match(read('components/admin-orders.tsx'),/filtered\.map/);
  assert.match(read('components/admin-orders.tsx'),/admin\/orders/);
  assert.match(read('components/admin-orders.tsx'),/orderPrintUrl/);
  assert.match(catalog,/showEditor&&<AnimatedForm/);
  assert.doesNotMatch(catalog,/className="admin-tabs"/);
});
