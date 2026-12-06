import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=path=>readFileSync(new URL('../src/app/'+path,import.meta.url),'utf8');
const store=read('store.tsx');
const tools=read('components/shopping-tools.tsx');
const css=read('storefront-cards.css');

test('product detail no longer offers stock or price notifications',()=>{
  assert.doesNotMatch(store,/خبرم کن|customer\/alerts/);
});

test('product detail preserves the main photo and every supported additional photo',()=>{
  assert.match(tools,/Array\.from\(new Set\(\[product\.image,\.\.\.\(product\.images\|\|\[\]\)\]\)\)\.slice\(0,21\)/);
  assert.match(tools,/images\.map/);
  assert.match(tools,/aria-pressed=\{index===i\}/);
});

test('mobile image tap opens the product directly instead of intercepting navigation',()=>{
  const start=store.indexOf('<Link className="reference-product-image"');
  assert.ok(start>=0);
  const imageLink=store.slice(start,store.indexOf('</Link>',start));
  assert.match(imageLink,/href=\{href\}/);
  assert.match(store,/const href=`\/product\/\$\{x\.id\}\?\$\{new URLSearchParams\(selected\)\.toString\(\)\}`/);
  assert.doesNotMatch(imageLink,/onClick|preventDefault/);
  assert.doesNotMatch(store,/mobileOpenCard|book-product/);
});

test('the same visible image-title-price structure adapts to mobile',()=>{
  assert.match(css,/@media\s*\(max-width:\s*700px\)/);
  assert.match(css,/\.reference-product-image\s*\{[^}]*aspect-ratio:\s*1;/);
  assert.match(css,/-webkit-line-clamp:\s*2;/);
  assert.match(css,/\.reference-product \.product-price\s*\{[^}]*margin:\s*auto 0 0;/);
  assert.doesNotMatch(css,/rotateY|perspective|pointer-events:\s*none/);
});

test('touch and keyboard users retain product options without hiding product content',()=>{
  assert.match(store,/<details className="product-card-tools"/);
  assert.match(store,/<summary aria-label=/);
  assert.match(store,/event\.key==='Escape'/);
  assert.match(css,/@media\s*\(hover:\s*hover\) and \(pointer:\s*fine\)/);
  assert.match(css,/:focus-within \.product-card-tools summary/);
  assert.match(tools,/<CartPurchaseControl productName=\{product\.name\} quantity=\{quantity\(size,color\)\} available=/);
});
