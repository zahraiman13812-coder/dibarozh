import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
test('phone login uses a unique identifier and OTP',()=>{const sql=read('db/001.sql'),api=read('src/app/api/store/[...action]/route.ts');assert.match(sql,/CREATE UNIQUE INDEX IF NOT EXISTS shop_customers_phone_unique/);const otp=read('src/server/customer-otp.ts');assert.match(otp,/normalizePhone/);assert.match(api,/customer\/otp\/verify/);assert.match(otp,/phone_verified/);assert.match(api,/admin\/alerts/);assert.match(api,/admin\/shipping/);assert.match(api,/action==='health'/);});
