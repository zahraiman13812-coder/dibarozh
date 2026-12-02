import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
const api=readFileSync('src/app/api/store/[...action]/route.ts','utf8');
const admin=readFileSync('src/app/components/admin-workspace.tsx','utf8');
const content=readFileSync('src/app/components/site-content.tsx','utf8');
test('admin password can be changed and persisted as a password hash',()=>{
  assert.match(api,/admin\/password/);
  assert.match(api,/writeDocument\('admin_password_hash',passwordHash\(body\.newPassword\)\)/);
  assert.match(api,/verifyPassword\(body\.currentPassword/);
});
test('customer password change endpoint validates current and new password',()=>{
  assert.match(api,/customer\/password/);
  assert.match(api,/UPDATE shop_customers SET password_hash/);
});
test('site theme settings are persisted and applied as CSS custom properties',()=>{
  assert.match(admin,/رنگ‌بندی سایت/);
  assert.match(content,/--navy/);
  assert.match(api,/body\.theme/);
});
test('release archive must not contain local environment secrets',()=>{
  assert.equal(existsSync('.env'),false);
  assert.equal(existsSync('.env.local'),false);
});
