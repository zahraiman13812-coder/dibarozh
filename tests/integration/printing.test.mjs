import {after, before, test} from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {startTestServer} from '../helpers/runtime.mjs';
import {defaultProducts, chartFor} from '../../src/app/lib/catalog.ts';
import {orderPrintUrl} from '../../src/app/lib/orders.ts';

let server, orders;
before(async () => {
  server = await startTestServer();
  const product = defaultProducts[0];
  const recipient = {name: 'گیرنده نمونه', phone: '09123456789', address: 'نشانی خصوصی گیرنده', delivery: {province: 'تهران', city: 'تهران', kind: 'شهر', district: '', postal: '1234567890', unit: '۱۲'}};
  orders = [];
  for (const qty of [2, 1]) {
    const result = await server.request('/api/store/customer/order', {method: 'POST', cookie: server.customerCookie, body: {items: [{id: product.id, size: chartFor(product)[0].size, color: 'مشکی', qty}], recipient, clientRequestId: randomUUID()}});
    assert.equal(result.response.status, 200, JSON.stringify(result.value));
    orders.push(result.value);
  }
}, {timeout: 180000});
after(async () => {await server?.stop();});

test('invoice and postal-label pages require administrator authentication', async () => {
  for (const cookie of ['', server.customerCookie]) {
    for (const kind of ['invoice', 'labels']) {
      const response = await fetch(server.baseURL + orderPrintUrl([orders[0].id], kind), {redirect: 'manual', headers: cookie ? {Cookie: cookie} : {}});
      assert.equal(response.status, 307);
      assert.equal(response.headers.get('location'), '/admin');
      assert.ok(!(await response.text()).includes('نشانی خصوصی گیرنده'));
    }
  }
});

test('single and bulk invoices show snapshotted amounts, private recipient data and a test watermark', async () => {
  // Later catalogue changes must not rewrite earlier invoices.
  const catalog = defaultProducts.map((product, index) => index ? product : {...product, name: 'نام جدید پس از سفارش', price: product.price + 100000});
  await server.request('/api/store/admin/catalog', {method: 'POST', cookie: server.adminCookie, body: catalog});
  for (const ids of [[orders[0].id], orders.map(order => order.id)]) {
    const response = await server.request(orderPrintUrl(ids, 'invoice'), {cookie: server.adminCookie});
    assert.equal(response.response.status, 200);
    assert.match(response.response.headers.get('cache-control'), /private|no-store/);
    const html = response.value;
    assert.equal((html.match(/data-invoice-id=/g) ?? []).length, ids.length);
    assert.match(html, /name="robots" content="[^"]*noindex/);
    assert.ok(html.includes('نشانی خصوصی گیرنده'));
    assert.ok(html.includes('هیچ مبلغ واقعی پرداخت نشده است'));
    assert.ok(html.includes(defaultProducts[0].name));
    assert.ok(!html.includes('نام جدید پس از سفارش'));
    assert.ok(html.includes(new Intl.NumberFormat('fa-IR').format(defaultProducts[0].price)));
  }
});

test('bulk postal labels produce one per order, preserve recipient details and reject bad selections', async () => {
  const labels = await server.request(orderPrintUrl(orders.map(order => order.id), 'labels'), {cookie: server.adminCookie});
  assert.equal(labels.response.status, 200);
  const articles = [...labels.value.matchAll(/<article class="order-postal-label" data-label-order="([^"]+)">([\s\S]*?)<\/article>/g)];
  assert.equal(articles.length, orders.length);
  assert.deepEqual(articles.map(match => match[1]).sort(), orders.map(order => order.id).sort());
  for (const [, id, html] of articles) {
    assert.ok(html.includes('گیرنده نمونه'));
    assert.ok(html.includes('نشانی خصوصی گیرنده'));
    assert.ok(html.includes('09123456789'));
    assert.ok(html.includes('1234567890'));
    assert.ok(html.includes('postal-map-qr'));
    assert.ok(html.includes('سفارش آزمایشی'));
    const qty = id === orders[0].id ? 2 : 1;
    assert.match(html, new RegExp(`${new Intl.NumberFormat('fa-IR').format(qty)}(?:<!-- -->)? عدد کالا`));
  }
  assert.match(labels.response.headers.get('cache-control'), /private|no-store/);
  assert.match(labels.value, /name="robots" content="[^"]*noindex/);
  for (const path of ['/admin/orders/print?ids=bad&kind=invoice', orderPrintUrl([randomUUID()], 'invoice'), orderPrintUrl(Array.from({length: 51}, () => randomUUID()), 'labels')]) {
    assert.equal((await server.request(path, {cookie: server.adminCookie})).response.status, 404);
  }
});
