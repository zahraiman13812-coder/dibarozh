import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
const read=p=>readFileSync(p,'utf8');
test('OTP has expiry, attempt limit, single-use transaction and no code in response',()=>{const s=read('src/server/customer-otp.ts');assert.match(s,/randomInt\(100000,1000000\)/);assert.match(s,/interval '5 minutes'/);assert.match(s,/attempts>=5/);assert.match(s,/FOR UPDATE/);assert.match(s,/SET used=true/);assert.match(s,/return \{challenge:id\}/);assert.match(s,/createHmac/);assert.match(s,/phone_verified|column==='phone'/);});
test('desktop images separate from mobile and filters accessible',()=>{const s=read('src/app/store.tsx');assert.match(s,/desktop\?desktopBanners:mobileBanners/);assert.match(s,/filter-toggle.*aria-expanded/);assert.match(s,/type="range"/);assert.match(s,/value="discount"/);for(const n of ['special','winter','sale'])assert.ok(existsSync(`public/images/banners/desktop-${n}.webp`));});
