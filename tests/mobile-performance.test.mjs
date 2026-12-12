import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=path=>readFileSync(new URL('../'+path,import.meta.url),'utf8');
const source=read('src/app/store.tsx');
test('homepage hero is in initial markup and fetched eagerly with high priority',()=>{
  assert.match(source,/<picture className="hero-single-image"><source media="\(min-width: 701px\)" srcSet=\{activeBanner.desktopImage\}\/><StoreImage[^>]*loading="eager" fetchPriority="high"[^>]*src=\{activeBanner.mobileImage\}/);
  assert.match(source,/className=\{route==='home'\?'container':'container page-enter'\}/);
  assert.match(source,/<section className="section categories-section">/);
  assert.match(source,/<div className="categories" ref=\{categoriesRef\}/);
  assert.match(source,/<section className="section wholesale-home panel wholesale-feature"/);
  assert.match(source,/hero-pause/);
});
test('admin and comparison code are dynamically imported only for their own views',()=>{
  assert.match(source,/const AdminGate=dynamic\(\(\)=>import\('\.\/components\/admin-gate'\)/);
  assert.match(source,/const Comparison=dynamic\(\(\)=>import\('\.\/components\/catalog-panel'\)/);
  assert.doesNotMatch(source,/import AdminGate from|import \{Comparison\} from/);
  assert.match(source,/if\(route==='admin'\)return <AdminGate/);
});
test('thumbnail sizes match layout and bundled hero images have their actual dimensions',()=>{
  assert.match(source,/sizes="\(max-width: 380px\) 68px, \(max-width: 700px\) 84px, 100px"/);
  assert.match(source,/sizes="\(max-width: 700px\) 65px, 132px"/);
  const images=read('src/app/components/store-image.tsx');
  for(const name of ['hero-always-chic','hero-clothing-accessories','hero-new-arrivals','hero-your-style'])assert.ok(images.includes(`'/images/banners/${name}.webp':[1600,900]`));
});
