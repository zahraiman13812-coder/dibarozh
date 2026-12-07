import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=path=>readFileSync(new URL('../'+path,import.meta.url),'utf8');
test('branded SEO metadata and public structured data are present',()=>{
 const page=read('src/app/[[...slug]]/page.tsx');
 assert.match(page,/فروشگاه دیبارژ \| خرید اینترنتی/);
 assert.match(page,/BreadcrumbList/);
 assert.match(page,/Organization/);
 assert.match(page,/WebSite/);
 assert.match(page,/Product/);
 assert.match(page,/canonical/);
 assert.match(page,/snapshot\.available/);
});
test('private URLs are excluded from indexing and sitemap',()=>{
 const robots=read('src/app/robots.ts');
 const map=read('src/app/sitemap.ts');
 for(const path of ['/admin','/account','/checkout','/payment'])assert.ok(robots.includes(path));
 assert.match(map,/snapshot\.available/);
 assert.match(map,/publicTitles/);
 assert.doesNotMatch(map,/privateTitles/);
});
test('security headers are set and staff authorization is server-side',()=>{
 const config=read('next.config.mjs');
 for(const header of ['X-Content-Type-Options','X-Frame-Options','Referrer-Policy','Content-Security-Policy','Strict-Transport-Security'])assert.ok(config.includes(header));
 const route=read('src/app/api/store/[...action]/route.ts');
 assert.match(route,/allowed\(staff\.role,action,req\.method\)/);
 const access=read('src/server/staff-access.ts');
 assert.match(access,/SELECT id,username,role,active FROM shop_staff/);
 assert.match(access,/row\?\.active/);
});
