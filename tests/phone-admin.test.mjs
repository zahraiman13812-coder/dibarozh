import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
test('phone login uses dedicated unique database identifier and password',()=>{const sql=read('db/001.sql'),api=read('src/app/api/store/[...action]/route.ts');assert.match(sql,/CREATE UNIQUE INDEX IF NOT EXISTS shop_customers_phone_unique/);assert.match(api,/normalizePhone/);assert.match(api,/verifyPassword\(body.password/);assert.match(api,/phone IS NULL/);assert.match(api,/admin\/alerts/);assert.match(api,/admin\/shipping/);assert.match(api,/action==='health'/);});
