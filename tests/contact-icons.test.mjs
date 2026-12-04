import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
test('header account and compare retain accessible names without visible labels',()=>{const s=read('src/app/store.tsx');assert.match(s,/<Link href="\/account" aria-label=\{t\("حساب کاربری"\)\}><UserRound\/><\/Link>/);assert.match(s,/<SlidersHorizontal size=\{20\}\/><b>/)});
test('public contact is shared, publication is explicit and navigation assets exist',()=>{const s=read('src/app/components/public-contact.tsx');assert.match(s,/if\(!contact\?\.published\)return null/);assert.match(s,/tel:/);assert.match(s,/encodeURIComponent\(address\)/);assert.match(s,/hosts\.includes\(u\.hostname\)/);assert.equal((read('src/app/store.tsx').match(/<PublicContact\/>/g)||[]).length,2);for(const n of ['google-maps','balad','neshan'])assert.ok(existsSync(new URL('../public/images/maps/'+n+'.webp',import.meta.url)))});
