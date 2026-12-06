import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=path=>readFileSync(new URL('../src/app/'+path,import.meta.url),'utf8');
const store=read('store.tsx');
const css=read('storefront-cards.css');

test('reference cards expose photo, title and price together, with a shipping information link',()=>{
  assert.match(store,/import '\.\/storefront-cards\.css'/);
  assert.match(store,/className="product reference-product"/);
  assert.match(store,/className="reference-product-image"/);
  assert.match(store,/className="reference-product-title"/);
  assert.match(store,/<ProductPrice price=\{x\.price\} previousPrice=\{x\.previousPrice\}/);
  assert.match(store,/<Link className="product-delivery" href="\/shipping"/);
  assert.match(css,/border:\s*1px solid #ededf0/);
  assert.match(css,/background:\s*#fff;/);
  assert.match(css,/object-fit:\s*contain/);
  assert.doesNotMatch(store,/book-product-cover|book-product-details|data-mobile-open/);
});

test('reference cards keep favorites, comparison and quick view accessible',()=>{
  assert.match(store,/setQuickId\(x\.id\)/);
  assert.match(store,/aria-pressed=\{data\.favorites\.includes\(x\.id\)\}/);
  assert.match(store,/aria-pressed=\{compare\.includes\(x\.id\)\}/);
  assert.match(store,/className="product-card-menu"/);
  assert.match(read('wholesale.tsx'),/className="product reference-product wholesale-card"/);
});
