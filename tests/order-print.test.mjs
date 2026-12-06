import {test} from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {parseOrderPrintRequest, orderPrintUrl} from '../src/app/lib/orders.ts';

test('print selection accepts valid individual or bulk selections and removes duplicates', () => {
  const first = randomUUID(), second = randomUUID();
  const url = new URL(orderPrintUrl([first, second, first], 'labels'), 'https://store.example');
  assert.deepEqual(parseOrderPrintRequest(Object.fromEntries(url.searchParams)), {ids: [first, second], kind: 'labels'});
  assert.deepEqual(parseOrderPrintRequest({ids: first.toUpperCase(), kind: 'invoice'}), {ids: [first], kind: 'invoice'});
});

test('print selection rejects SQL-like identifiers, repeated URL parameters and oversized batches', () => {
  for (const query of [{ids: "');DROP TABLE shop_orders;--", kind: 'invoice'}, {ids: '', kind: 'invoice'}, {ids: [randomUUID(), randomUUID()], kind: 'invoice'}, {ids: randomUUID(), kind: 'script'}, {ids: Array.from({length: 51}, randomUUID).join(','), kind: 'labels'}]) assert.equal(parseOrderPrintRequest(query), null);
});
