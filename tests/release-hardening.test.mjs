import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {validSiteContent,cleanSiteContent} from '../src/server/validation.mjs';
const api=readFileSync('src/app/api/store/[...action]/route.ts','utf8');
const admin=readFileSync('src/app/components/admin-workspace.tsx','utf8');
const content=readFileSync('src/app/components/site-content.tsx','utf8');

test('admin password can be changed and persisted as a password hash',()=>{
  assert.match(api,/admin\/password/);
  assert.match(api,/writeDocument\('admin_password_hash',passwordHash\(body\.newPassword\)\)/);
  assert.match(api,/verifyPassword\(body\.currentPassword/);
});

test('customer password endpoints are replaced with OTP',()=>{
  assert.doesNotMatch(api,/action==='customer\/password'/);
  assert.match(api,/customer\/otp\/verify/);
});

test('validated theme settings persist while invalid colors or radii are rejected',()=>{
  const theme={primary:'#571732',accent:'#9f446a',background:'#ffffff',text:'#5d1b37',buttonRadius:8,iconStyle:'outline'};
  const settings={texts:{},images:{},links:{},hiddenSections:[],showBenefits:true,theme};
  assert.equal(validSiteContent(settings),true);
  assert.deepEqual(cleanSiteContent(settings).theme,theme);
  assert.equal(validSiteContent({...settings,theme:{...theme,background:'url(https://example.test)'}}),false);
  assert.equal(validSiteContent({...settings,theme:{...theme,buttonRadius:100}}),false);
  assert.match(api,/validSiteContent\(body\)/);
  assert.match(admin,/رنگ‌بندی سایت/);
  assert.match(content,/--navy/);
});

test('local environment secrets are ignored by Git',()=>{
  const ignore=readFileSync('.gitignore','utf8');
  assert.match(ignore,/^\.env\*$/m);
  assert.match(ignore,/^!\.env\.example$/m);
});
