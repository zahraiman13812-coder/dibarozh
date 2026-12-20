import {after, before, test} from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID,randomBytes} from 'node:crypto';
import {readFile, readdir} from 'node:fs/promises';
import sharp from 'sharp';
import {startTestServer} from '../helpers/runtime.mjs';
import {defaultProducts, chartFor,cats} from '../../src/app/lib/catalog.ts';

let server;
before(async () => {server = await startTestServer();}, {timeout: 180000});
after(async () => {await server?.stop();});
const product = defaultProducts[0];
const variant = {id: product.id, size: chartFor(product)[0].size, color: 'مشکی'};
const recipient = {name: 'خریدار آزمایشی', phone: '09123456789', address: 'نشانی آزمایشی تهران', delivery: {province: 'تهران', city: 'تهران', kind: 'شهر', district: '', postal: '1234567890', unit: '۱۲'}};
const admin = (path, body) => server.request('/api/store/admin/' + path, {method: body === undefined ? 'GET' : 'POST', body, cookie: server.adminCookie});
const customer = (path, body) => server.request('/api/store/customer/' + path, {method: body === undefined ? 'GET' : 'POST', body, cookie: server.customerCookie});

test('private endpoints reject anonymous access and mutations require a same-origin JSON body', async () => {
  for (const path of ['admin/orders','admin/media','admin/reviews','admin/wholesale-requests','customer/orders']) {
    const result = await server.request('/api/store/' + path);
    assert.equal(result.response.status, 401, path);
  }
  const foreign = await fetch(server.baseURL + '/api/store/admin/content', {method: 'POST', headers: {Origin: 'https://other.example', Cookie: server.adminCookie, 'Content-Type': 'application/json'}, body: '{}'});
  assert.equal(foreign.status, 403);
  const malformed = await fetch(server.baseURL + '/api/store/admin/content', {method: 'POST', headers: {Origin: server.baseURL, Cookie: server.adminCookie, 'Content-Type': 'application/json'}, body: '{'});
  assert.equal(malformed.status, 400);
  const nullBody = await admin('content', null);
  assert.equal(nullBody.response.status, 400);
});

test('image uploads verify actual raster bytes, persist and are usable as product photos', async () => {
  const invalid = new FormData();
  invalid.set('file', new Blob(['<svg onload="alert(1)"></svg>'], {type: 'image/png'}), 'fake.png');
  assert.equal((await admin('media', invalid)).response.status, 400);
  const svg = new FormData();
  svg.set('file', new Blob(['<svg/>'], {type: 'image/svg+xml'}), 'image.svg');
  assert.equal((await admin('media', svg)).response.status, 415);
  const large = new FormData();
  // The storefront's current upload limit is 15 MiB (stored images are separately limited).
  large.set('file', new Blob([new Uint8Array(15 * 1024 * 1024 + 1)], {type: 'image/png'}), 'large.png');
  assert.equal((await admin('media', large)).response.status, 413);
  const largeValid=await sharp(randomBytes(1200*1200*3),{raw:{width:1200,height:1200,channels:3}}).png().toBuffer();
  assert.ok(largeValid.length>3*1024*1024&&largeValid.length<5*1024*1024);
  const validForm=new FormData();validForm.set('file',new Blob([largeValid],{type:'image/png'}),'large-valid.png');
  const largeUploaded=await admin('media',validForm);assert.equal(largeUploaded.response.status,200,JSON.stringify(largeUploaded.value));
  const pixels = await sharp({create: {width: 80, height: 60, channels: 3, background: '#761d42'}}).png().toBuffer();
  const form = new FormData();
  form.set('file', new Blob([pixels], {type: 'image/png'}), 'product.png');
  const uploaded = await admin('media', form);
  assert.equal(uploaded.response.status, 200, JSON.stringify(uploaded.value));
  const item = uploaded.value.item;
  assert.equal(item.mimeType, 'image/webp');
  assert.equal(item.width, 80);
  assert.equal(item.height, 60);
  assert.match(item.url, /^\/api\/media\/[\da-f-]{36}$/);
  const media = await fetch(server.baseURL + item.url);
  assert.equal(media.status, 200);
  assert.equal(media.headers.get('x-content-type-options'), 'nosniff');
  assert.equal((await sharp(Buffer.from(await media.arrayBuffer())).metadata()).format, 'webp');
  assert.equal((await fetch(server.baseURL + item.url, {headers: {'If-None-Match': media.headers.get('etag')}})).status, 304);
  const listed = await admin('media');
  assert.ok(listed.value.items.some(image => image.url === item.url));
  const catalog = defaultProducts.map(value => value.id === product.id ? {...value, image: item.url, desc: 'محصول معتبر مخصوص آزمون یکپارچه'} : value);
  assert.equal((await admin('catalog', catalog)).response.status, 200);
  const saved = await server.request('/api/store/catalog');
  assert.equal(saved.value[0].image, item.url);
});

test('page-specific content and social links persist while unsafe inputs are rejected', async () => {
  const content = {texts: {'بستن': 'بستن پنجره'}, pageTexts: {home: {'تخفیف‌های ویژه': 'تخفیف‌های امروز'}, about: {'درباره دیبارژ': 'درباره فروشگاه ما'}}, images: {}, links: {instagram: 'https://www.instagram.com/test_store', rubika: 'https://rubika.ir/test_store', 'nav:/': 'javascript:alert(1)'}, categoryItems: [...cats.map(([id,name,image])=>({id,name,image:'/images/categories/'+image})),{id: 'new-collection', name: 'مجموعه جدید', image: '/images/categories/kat.webp'}], showBenefits: true, hiddenSections: []};
  assert.equal((await admin('content', content)).response.status, 200);
  const publicContent = (await server.request('/api/store/content')).value;
  assert.equal(publicContent.pageTexts.home['تخفیف‌های ویژه'], 'تخفیف‌های امروز');
  assert.equal(publicContent.links['nav:/'], undefined);
  assert.equal((await admin('content', {...content, images: {'logo': '/images/../private.png'}})).response.status, 400);
  assert.equal((await admin('content', {...content, links: {instagram: 'https://evil.example/instagram.com'}})).response.status, 400);
  assert.equal((await admin('contact', {phone: '09123456789', address: 'نشانی خصوصی', published: false})).response.status, 200);
  assert.deepEqual((await server.request('/api/store/contact')).value, {published: false});
  assert.equal(publicContent.phone, undefined);
});

test('quotes and orders use server prices, discounts, shipping and retry-safe stock deductions', async () => {
  const items = [{...variant, qty: 2, price: 1}];
  const quote = await customer('quote', {items, coupon: 'TEST10', total: 1});
  assert.equal(quote.response.status, 200, JSON.stringify(quote.value));
  const subtotal = product.price * 2;
  const discount = Math.floor(subtotal * 0.1);
  assert.deepEqual(quote.value, {subtotal, discount, shipping: 65000, total: subtotal - discount + 65000});
  const clientRequestId = randomUUID();
  const payload = {items, coupon: 'TEST10', recipient, clientRequestId, total: 1};
  const first = await customer('order', payload);
  assert.equal(first.response.status, 200, JSON.stringify(first.value));
  assert.equal(first.value.total, quote.value.total);
  const repeat = await customer('order', payload);
  assert.equal(repeat.response.status, 200);
  assert.equal(repeat.value.id, first.value.id);
  const stock = await server.database.query('SELECT quantity FROM shop_inventory WHERE product_id=$1 AND size=$2 AND color=$3', [variant.id, variant.size, variant.color]);
  assert.equal(stock.rows[0].quantity, 3);
  assert.equal((await customer('order', {...payload, items: [{...variant, qty: 1}]})).response.status, 409);
  const outOfStock = await customer('order', {items: [{...variant, qty: 4}], recipient, clientRequestId: randomUUID()});
  assert.equal(outOfStock.response.status, 409);
  const orderCount = await server.database.query('SELECT count(*)::int AS count FROM shop_orders');
  assert.equal(orderCount.rows[0].count, 1);
  assert.equal((await admin('status', {id: first.value.id, status: 'لغو شده'})).response.status, 200);
  assert.equal((await admin('status', {id: first.value.id, status: 'لغو شده'})).response.status, 409);
  assert.equal((await server.database.query('SELECT quantity FROM shop_inventory WHERE product_id=$1 AND size=$2 AND color=$3', [variant.id, variant.size, variant.color])).rows[0].quantity, 5);
});

test('checkout rejects incomplete addresses and rolls back multi-item inventory failures', async () => {
  assert.equal((await customer('order', {items: [{...variant, qty: 1}], recipient: {...recipient, delivery: undefined}})).response.status, 400);
  const second = defaultProducts[1];
  const result = await customer('order', {items: [{...variant, qty: 1}, {id: second.id, size: chartFor(second)[0].size, color: 'مشکی', qty: 99}], recipient, clientRequestId: randomUUID()});
  assert.equal(result.response.status, 409);
  assert.equal((await server.database.query('SELECT quantity FROM shop_inventory WHERE product_id=$1 AND size=$2 AND color=$3', [variant.id, variant.size, variant.color])).rows[0].quantity, 5);
  assert.equal((await customer('data', {favorites: [{id: 'bad'}]})).response.status, 400);
});

test('reviews survive separate requests and appear publicly only after admin approval', async () => {
  const review = {productId: product.id, name: 'خریدار', body: 'کیفیت محصول مناسب بود.', rating: 5};
  assert.equal((await server.request('/api/store/reviews', {method: 'POST', body: review})).response.status, 401);
  const submitted = await server.request('/api/store/reviews', {method: 'POST', body: review, cookie: server.customerCookie});
  assert.equal(submitted.response.status, 200, JSON.stringify(submitted.value));
  assert.equal(submitted.value.status, 'pending');
  assert.equal((await server.request('/api/store/reviews?productId=' + product.id)).value.length, 0);
  assert.ok((await admin('reviews')).value.items.some(item => item.id === submitted.value.id));
  assert.equal((await admin('reviews', {id: submitted.value.id, status: 'approved'})).response.status, 200);
  const visible = (await server.request('/api/store/reviews?productId=' + product.id)).value;
  assert.equal(visible.length, 1);
  assert.equal(visible[0].body, review.body);
  assert.equal((await server.request('/api/store/reviews', {method: 'POST', body: review, cookie: server.customerCookie})).response.status, 409);
});

test('wholesale requests calculate the server pack price and are visible to admins across sessions', async () => {
  const body = {productId: product.id, qty: 2, shop: 'بوتیک آزمایشی', phone: '۰۹۱۲۳۴۵۶۷۸۹', city: 'تهران', note: 'درخواست بررسی موجودی', total: 1, price: 1};
  const result = await server.request('/api/store/wholesale-requests', {method: 'POST', body});
  assert.equal(result.response.status, 200, JSON.stringify(result.value));
  assert.equal(result.value.total, 2396000);
  assert.equal(result.value.phone, '09123456789');
  assert.equal(result.value.lines[0].unit, 1198000);
  const requests = await admin('wholesale-requests');
  assert.ok(requests.value.items.some(request => request.id === result.value.id));
  assert.equal((await admin('wholesale-requests', {id: result.value.id, status: 'در حال بررسی'})).response.status, 200);
  assert.equal((await server.request('/api/store/wholesale-requests', {method: 'POST', body: {...body, qty: 11}})).response.status, 409);
  const pack = (await server.request('/api/store/wholesale/packs')).value[product.id];
  assert.equal(pack.stock, 10, 'a quote does not reserve inventory');
});

test('SEO returns actual 404s, private noindex, current sitemap and correctly priced product data', async () => {
  for (const path of ['/unknown-route', '/product/does-not-exist', '/category/does-not-exist']) {
    const response = await fetch(server.baseURL + path);
    assert.equal(response.status, 404, path);
  }
  const custom = await fetch(server.baseURL + '/category/new-collection');
  assert.equal(custom.status, 200);
  assert.match(await custom.text(), /مجموعه جدید/);
  const account = await fetch(server.baseURL + '/account');
  assert.match(await account.text(), /name="robots" content="[^"]*noindex/);
  const detail = await fetch(server.baseURL + '/product/' + product.id);
  const html = await detail.text();
  assert.match(html, /application\/ld\+json/);
  assert.match(html, /"priceCurrency":"IRR"/);
  assert.ok(html.includes('"price":' + product.price * 10));
  assert.equal((html.match(/<h1(?:\s|>)/g) || []).length, 1);
  const sitemap = await fetch(server.baseURL + '/sitemap.xml');
  const xml = await sitemap.text();
  // A configured category with no real products and demo products must not be indexed.
  assert.ok(!xml.includes('/category/new-collection'));
  assert.ok(xml.includes('/product/' + product.id));
  assert.ok(xml.includes('/wholesale/' + product.id));
  const wholesale=await fetch(server.baseURL+'/wholesale/'+product.id);
  assert.equal(wholesale.status,200);
  const wholesaleHtml=await wholesale.text();
  assert.ok(wholesaleHtml.includes('"price":11980000'));
  assert.ok(wholesaleHtml.includes('"sku":"'+product.id+'-wholesale"'));
  assert.equal((await fetch(server.baseURL+'/wholesale/'+defaultProducts[1].id)).status,404);
  assert.ok(!xml.includes('/product/' + defaultProducts[1].id));
  const demoHtml = await (await fetch(server.baseURL + '/product/' + defaultProducts[1].id)).text();
  assert.match(demoHtml, /name="robots" content="[^"]*noindex/);
  assert.doesNotMatch(demoHtml, /"@type":"Product"/);
  assert.ok(!xml.includes('/admin'));
});

test('database migrations can be repeated without losing orders, uploads or reviews', async () => {
  const directory = new URL('../../db/', import.meta.url);
  const names = (await readdir(directory)).filter(name => /^\d+.*\.sql$/.test(name)).sort();
  const expected = {shop_orders: 1, shop_media: 2, shop_reviews: 1, shop_wholesale_requests: 1};
  const snapshots = new Map();
  for (const [table, count] of Object.entries(expected)) {
    const {rows} = await server.database.query(`SELECT * FROM ${table} ORDER BY id`);
    assert.equal(rows.length, count, `${table}: expected test fixtures before migration`);
    snapshots.set(table, rows);
  }
  for (const name of names) await server.database.exec(await readFile(new URL(name, directory), 'utf8'));
  for (const table of snapshots.keys()) {
    const {rows} = await server.database.query(`SELECT * FROM ${table} ORDER BY id`);
    assert.deepEqual(rows, snapshots.get(table), `${table}: rows must survive repeated migration unchanged`);
  }
});

test('custom delivery is validated, priced on the server and snapshotted for an order',async()=>{
  const original=(await admin('shipping')).value;
  const custom={id:'custom-courier',name:'پیک شهری',fee:45000,freeAbove:0,description:'پیک'};
  const settings={...original,customMethods:[custom]};
  const items=[{...variant,qty:1}];
  try{
    assert.equal((await admin('shipping',{...settings,customMethods:[{...custom,fee:-1}]})).response.status,400);
    assert.equal((await admin('shipping',settings)).response.status,200);
    const quote=await customer('quote',{items,method:custom.id});
    assert.equal(quote.response.status,200,JSON.stringify(quote.value));
    assert.equal(quote.value.shipping,45000);
    const created=await customer('order',{items,recipient:{...recipient,method:custom.id,delivery:{...recipient.delivery,postal:'1234567890123'}},clientRequestId:randomUUID()});
    assert.equal(created.response.status,200,JSON.stringify(created.value));
    assert.equal(created.value.recipient.methodLabel,custom.name);
    assert.equal(created.value.recipient.delivery.postal,'1234567890123');
    assert.equal(created.value.shipping,45000);
    assert.equal((await admin('shipping',original)).response.status,200);
    assert.equal((await customer('quote',{items,method:custom.id})).response.status,409);
    const orders=await customer('orders');
    assert.equal(orders.value.find(order=>order.id===created.value.id).recipient.methodLabel,custom.name);
  }finally{await admin('shipping',original);}
});

test('changing the admin password invalidates previously signed admin sessions', async () => {
  const result = await admin('password', {currentPassword: server.password, newPassword: 'new-password-for-isolated-test-only-123'});
  assert.equal(result.response.status, 200, JSON.stringify(result.value));
  assert.equal((await admin('session')).response.status, 401);
  const newCookie = result.response.headers.get('set-cookie').split(';', 1)[0];
  assert.equal((await server.request('/api/store/admin/session', {cookie: newCookie})).response.status, 200);
});
