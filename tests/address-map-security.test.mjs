import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import config from '../next.config.mjs';

test('map HTTPS hosts are allowed only for required resource types; other security headers stay intact',async()=>{
 const [{headers}]=await config.headers();
 const h=Object.fromEntries(headers.map(({key,value})=>[key,value]));
 const csp=Object.fromEntries(h['Content-Security-Policy'].split('; ').map(d=>{const [key,...values]=d.split(' ');return [key,values]}));
 assert.deepEqual(csp['img-src'],["'self'",'data:','blob:','https://tile.openstreetmap.org','https://trustseal.enamad.ir']);
 assert.ok(csp['connect-src'].includes('https://nominatim.openstreetmap.org'));
 assert.ok(csp['connect-src'].every(v=>["'self'",'https://nominatim.openstreetmap.org','ws:','wss:'].includes(v)));
 assert.deepEqual(csp['object-src'],["'none'"]);
 assert.deepEqual(csp['frame-ancestors'],["'none'"]);
 assert.ok(!csp['script-src'].some(v=>v.includes('openstreetmap')));
 assert.equal(h['Permissions-Policy'],'camera=(), microphone=(), geolocation=(self)');
 assert.equal(h['Referrer-Policy'],'strict-origin-when-cross-origin');
});
test('street search is explicit and excludes private address details; manual pin remains available',()=>{
 const source=readFileSync(new URL('../src/app/components/checkout-address.tsx',import.meta.url),'utf8');
 assert.match(source,/const query=\[value.street,value.district,value.city,value.province,'Iran'\]/);
 assert.match(source,/https:\/\/nominatim.openstreetmap.org\/search/);
 assert.match(source,/AbortSignal.timeout\(12000\)/);
 assert.match(source,/https:\/\/tile.openstreetmap.org\//);
 assert.match(source,/navigator.geolocation.getCurrentPosition/);
 assert.match(source,/update\(geo\(/);
});
