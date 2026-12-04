import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const store=fs.readFileSync(new URL('../src/app/store.tsx',import.meta.url),'utf8');
const tools=fs.readFileSync(new URL('../src/app/components/shopping-tools.tsx',import.meta.url),'utf8');
const css=fs.readFileSync(new URL('../src/app/globals.css',import.meta.url),'utf8');
test('product detail no longer offers stock or price notification',()=>{
  assert.doesNotMatch(store,/خبرم کن|customer\/alerts/);
});
test('product gallery displays at most three images',()=>{
  assert.match(tools,/Array\.from\(new Set\(\[product\.image,\.\.\.\(product\.images\|\|\[\]\)\]\)\)\.slice\(0,3\)/);
});
test('mobile product card opens on tap and retains accessible shop actions',()=>{
  assert.match(store,/data-mobile-open=\{mobileOpenCard===x\.id\}/);
  assert.match(store,/setMobileOpenCard\(v=>v===x\.id\?null:x\.id\)/);
  assert.match(css,/\.book-product\[data-mobile-open="true"\] \.book-product-cover/);
});
test('product images do not scale on hover and zoom frame does not scroll',()=>{
  assert.match(css,/\.book-product:hover \.book-product-image img\s*\{\s*transform:none !important/);
  assert.match(css,/\.zoom-frame\s*\{\s*overflow:hidden !important/);
});
test('closed mobile cover fills the entire card and hides all actions until tap',()=>{
  const mobile=css.slice(css.indexOf('/* Final product gallery and touch-card behavior */'));
  assert.match(mobile,/\.book-product-cover\s*\{[^}]*position:absolute !important;[^}]*inset:0 !important;[^}]*height:100% !important;/);
  assert.match(mobile,/\.book-product-details\s*\{[^}]*visibility:hidden;[^}]*pointer-events:none;/);
  assert.match(mobile,/\.book-product\[data-mobile-open="true"\] \.book-product-details\s*\{[^}]*visibility:visible;[^}]*pointer-events:auto;/);
  assert.match(store,/className="book-product-close"[^>]*onClick=\{\(\)=>setMobileOpenCard\(null\)\}/);
});
