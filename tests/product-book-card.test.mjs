import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const store = readFileSync(new URL('../src/app/store.tsx', import.meta.url), 'utf8');
const css = readFileSync(new URL('../src/app/globals.css', import.meta.url), 'utf8');

test('product cards use the scoped Uiverse book flip while retaining shop actions', () => {
  assert.match(store, /From Uiverse\.io by eslam-hany - https:\/\/uiverse\.io\/eslam-hany\/selfish-bobcat-73/);
  assert.match(store, /className="product book-product"/);
  assert.match(store, /book-product-cover/);
  assert.match(store, /book-product-details/);
  assert.match(store, /setQuickId\(x\.id\)/);
  assert.match(store, /aria-pressed=\{data\.favorites\.includes\(x\.id\)\}/);
  assert.match(css, /\.book-product-cover[\s\S]*?transition:transform \.5s ease/);
  assert.match(css, /rotateY\(-80deg\)/);
  assert.match(css, /@media\(hover:none\),\(max-width:700px\)/);
});
