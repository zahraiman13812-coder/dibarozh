import test from 'node:test';
import assert from 'node:assert/strict';
import {formatFaCurrency, formatFaNumber, parseFaNumber} from '../src/app/lib/format.ts';
import {isSafeImageSource, validProduct} from '../src/app/lib/catalog-tools.mjs';

test('all currency amounts use Persian digits, groups of three and whole tomans', () => {
  assert.equal(formatFaCurrency(1198000), '۱٬۱۹۸٬۰۰۰ تومان');
  assert.equal(formatFaCurrency(0), '۰ تومان');
  assert.equal(formatFaCurrency(1000000000), '۱٬۰۰۰٬۰۰۰٬۰۰۰ تومان');
  assert.equal(formatFaNumber(1234567.5), '۱٬۲۳۴٬۵۶۷٫۵');
});

test('money inputs accept grouped Persian, Arabic and English numbers', () => {
  for (const value of ['۱٬۱۹۸٬۰۰۰', '١٬١٩٨٬٠٠٠', '1,198,000', '۱ ۱۹۸ ۰۰۰']) {
    assert.equal(parseFaNumber(value), 1198000);
  }
  assert.equal(parseFaNumber('۱۲٫۵'), 12.5);
  assert.equal(parseFaNumber(99000), 99000);
  for (const value of ['', ' ', 'abc', 'Infinity', '1e9', '<script>', '۱.۲.۳']) {
    assert.ok(Number.isNaN(parseFaNumber(value)), value);
  }
});

test('image paths allow existing local assets and persisted uploads only', () => {
  const media = '/api/media/11111111-2222-4333-8444-555555555555';
  assert.ok(isSafeImageSource('/images/categories/coat.webp'));
  assert.ok(isSafeImageSource(media));
  for (const path of ['https://evil.example/image.png', '//evil.example/a.webp', '/images/../a.webp', '/images/x.svg', '/images/a.webp?script=x', '/api/media/not-a-uuid', 'data:image/png;base64,abc', null]) {
    assert.equal(isSafeImageSource(path), false, String(path));
  }
  const product = {id: 'coat-1', cat: 'kat', name: 'کت', desc: 'توضیحات', image: media, price: 1198000, old: false};
  assert.ok(validProduct(product, ['kat']));
  for (const price of [-1, 0, 0.5, 1000000001, NaN, Infinity, '۱۰۰۰']) {
    assert.equal(validProduct({...product, price}, ['kat']), false);
  }
  assert.equal(validProduct({...product, cat: 'unknown'}, ['kat']), false);
  assert.equal(validProduct(null, ['kat']), false);
});
