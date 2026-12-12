import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {cleanSupportMessage,supportCursor,supportPage} from '../src/app/lib/support-chat.mjs';
const read=path=>readFileSync(new URL('../'+path,import.meta.url),'utf8');
test('support messages reject empty, nontext, nul and oversized input; cursors are bounded',()=>{
 assert.equal(cleanSupportMessage('  سلام  '),'سلام');
 for(const body of [null,1,{},' ','a\0b','x'.repeat(2001)])assert.equal(cleanSupportMessage(body),null);
 assert.equal(cleanSupportMessage('x'.repeat(2000)).length,2000);
 assert.equal(supportCursor(null),null);assert.equal(supportCursor('1'),'1');assert.equal(supportCursor('9223372036854775807'),'9223372036854775807');
 for(const value of ['0','-1','1 OR 1=1','9223372036854775808',1])assert.equal(supportCursor(value),false);
 assert.equal(supportPage(null),0);assert.equal(supportPage('2'),2);assert.equal(supportPage('1001'),null);assert.equal(supportPage('-1'),null);
});
test('chat uses session-owned customer queries and existing staff permission boundary',()=>{
 const api=read('src/app/api/store/[...action]/route.ts');
 assert.ok(api.indexOf("if(action==='admin/support'&&get)")>api.indexOf("if(action.startsWith('admin/'))"));
 assert.match(api,/supportMessages\(id,req.nextUrl.searchParams.get\('before'\),req.nextUrl.searchParams.get\('from'\)\)/);
 assert.match(api,/sendSupportMessage\(id,'customer',body.body\)/);
 assert.match(api,/sendSupportMessage\(target,'staff',body.body\)/);
 const staff=read('src/server/staff-access.ts');assert.match(staff,/support:\['admin\/support'/);
 const db=read('src/server/support-chat.ts');assert.match(db,/WHERE customer_id=\$1/);assert.match(db,/FOR UPDATE/);assert.match(db,/count>=20/);
 assert.match(read('db/011-support-chat.sql'),/CREATE TABLE IF NOT EXISTS shop_support_messages/);
});
test('old support page is removed, with a floating chat and role-filtered admin inbox',()=>{
 assert.doesNotMatch(read('src/server/storefront.ts'),/support:'پشتیبانی'/);
 assert.match(read('src/app/[[...slug]]/page.tsx'),/redirect\('\/\?support=1'\)/);
 assert.match(read('src/app/store.tsx'),/<SupportChat /);
 assert.doesNotMatch(read('src/app/components/support.tsx'),/support:\{title/);
 assert.match(read('src/app/components/admin-workspace.tsx'),/tab==='support-chat'&&<AdminSupport/);
 const widget=read('src/app/components/support-chat.tsx');assert.match(widget,/aria-expanded=\{open\}/);assert.match(widget,/setTimeout\(refresh,5000\)/);assert.doesNotMatch(widget,/dangerouslySetInnerHTML/);
});
