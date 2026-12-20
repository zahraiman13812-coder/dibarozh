import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read = p => readFileSync(new URL('../'+p, import.meta.url), 'utf8');
test('generated Next files excluded, lint presets retained',()=>{
 const source=read('eslint.config.mjs');
 assert.match(source,/ignores:.*\.next\/\*\*.*next-env\.d\.ts/);
 assert.match(source,/next\/core-web-vitals/);
 assert.match(source,/next\/typescript/);
});
test('store images use Next Image and recent tracking is removed',()=>{
 for(const path of ['store.tsx','wholesale.tsx','components/catalog-panel.tsx','components/shopping-tools.tsx','components/support.tsx']){
  const source=read('src/app/'+path);
  // Enamad requires a direct image request with the originating site's referrer.
  const storefront=path==='store.tsx'?source.replace(/<img src="https:\/\/trustseal\.enamad\.ir\/logo\.aspx\?[^"]+" referrerPolicy="origin"[^>]*\/>/g,''):source;
  assert.doesNotMatch(storefront,/<img\b/);assert.match(source,/<StoreImage\b/);
 }
 assert.match(read('src/app/components/store-image.tsx'),/from 'next\/image'/);
 assert.doesNotMatch(read('src/app/store.tsx'),/visitedProductId|setRecent|recordVisit/);
 assert.match(read('next.config.mjs'),/outputFileTracingRoot/);
});
