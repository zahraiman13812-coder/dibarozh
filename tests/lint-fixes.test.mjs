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
test('store images use Next Image and visit effect uses stable product id',()=>{
 for(const path of ['store.tsx','wholesale.tsx','components/catalog-panel.tsx','components/shopping-tools.tsx','components/support.tsx']){
  const source=read('src/app/'+path);assert.doesNotMatch(source,/<img\b/);assert.match(source,/<StoreImage\b/);
 }
 assert.match(read('src/app/components/store-image.tsx'),/from 'next\/image'/);
 assert.match(read('src/app/store.tsx'),/\[ready,route,visitedProductId\]/);
 assert.match(read('next.config.mjs'),/outputFileTracingRoot/);
});
