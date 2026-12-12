import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import {normalizePhone,asciiDigits} from '../src/app/lib/phone.mjs';
import {sendPatternOtp,smsConfig} from '../src/server/melipayamak.mjs';
import {canTestCheckout} from '../src/server/test-checkout.mjs';
const read=path=>readFileSync(new URL('../'+path,import.meta.url),'utf8');
const env={MELIPAYAMAK_API_KEY:'fake-test-key',MELIPAYAMAK_BODY_ID:'123'};
test('Persian/Arabic phone digits and international format normalize to one identity',()=>{
 for(const value of ['09123456789','۰۹۱۲۳۴۵۶۷۸۹','٠٩١٢٣٤٥٦٧٨٩','+98 912 345 6789','00989123456789','989123456789'])assert.equal(normalizePhone(value),'09123456789');
 for(const value of ['test@example.org','0912345678','02112345678','091234567890','x09123456789',null,123])assert.equal(normalizePhone(value),null);
 assert.equal(asciiDigits('۱۲٣4۵۶'),'123456');
});
test('MeliPayamak shared pattern sends only a single OTP variable using an HTTPS POST',async()=>{
 await sendPatternOtp('09123456789','123456',{env,fetcher:async(url,options)=>{
  assert.equal(url,'https://console.melipayamak.com/api/send/shared/fake-test-key');
  assert.equal(options.method,'POST');assert.equal(options.redirect,'error');
  assert.deepEqual(JSON.parse(options.body),{bodyId:123,to:'09123456789',args:['123456']});
  return new Response(JSON.stringify({recId:'3741437414'}),{status:200});
 }});
});
test('MeliPayamak accepts positive numeric record IDs beyond the JS safe integer range',async()=>{
 for(const body of ['{"recId":3741437414}','{"recId":9223372036854775807}','{"recId":"9223372036854775807"}']){
  await sendPatternOtp('09123456789','123456',{env,fetcher:async()=>new Response(body,{status:200})});
 }
 for(const body of ['{"recId":0}','{"recId":-9223372036854775807}','{"recId":1.5}','{"recId":1e400}','{"recId":true}','{"recId":null}','{"recId":"000"}']){
  await assert.rejects(sendPatternOtp('09123456789','123456',{env,fetcher:async()=>new Response(body,{status:200})}),/SMS_DELIVERY/);
 }
});
test('missing config, invalid input and rejected or malformed sends fail closed',async()=>{
 for(const invalid of [{},{...env,MELIPAYAMAK_BODY_ID:'0'},{...env,MELIPAYAMAK_BODY_ID:'abc'},{...env,MELIPAYAMAK_API_KEY:''}])assert.throws(()=>smsConfig(invalid),/SMS_CONFIG/);
 await assert.rejects(sendPatternOtp('bad','123456',{env,fetcher:()=>{throw Error('must not fetch');}}),/SMS_INPUT/);
 for(const [status,payload] of [[500,{recId:'1234'}],[200,{status:'error'}],[200,{recId:'0'}],[200,{recId:-1}],[200,{recId:'-1'}],[200,{recId:'error'}]]){
  await assert.rejects(sendPatternOtp('09123456789','123456',{env,fetcher:async()=>new Response(JSON.stringify(payload),{status})}),/SMS_DELIVERY/);
 }
 await assert.rejects(sendPatternOtp('09123456789','123456',{env,fetcher:async()=>{throw new Error('provider contains secret');}}),e=>e.message==='SMS_DELIVERY');
});
test('test checkout cannot be enabled for public users on an external origin',()=>{
 assert.equal(canTestCheckout(true,{}),false);assert.equal(canTestCheckout(false,{}),false);
 assert.equal(canTestCheckout(false,{TEST_CHECKOUT_ENABLED:'true',ALLOW_PUBLIC_TEST_CHECKOUT:'true',SITE_URL:'https://dibarozh.ir'}),false);
 assert.equal(canTestCheckout(true,{TEST_CHECKOUT_ENABLED:'true',SITE_URL:'https://staging.example.test'}),false);
 assert.equal(canTestCheckout(false,{INTERNAL_CHECKOUT_TESTS:'true',TEST_CHECKOUT_ENABLED:'true',ALLOW_PUBLIC_TEST_CHECKOUT:'true',SITE_URL:'http://127.0.0.1:3000'}),true);
 assert.equal(canTestCheckout(true,{TEST_CHECKOUT_ENABLED:'true',SITE_URL:'https://dibarozh.ir'}),false);
 assert.equal(canTestCheckout(true,{INTERNAL_CHECKOUT_TESTS:'true',TEST_CHECKOUT_ENABLED:'true',SITE_URL:'http://127.0.0.1:3000'}),true);
});
test('release code prevents legacy email challenges and keeps verification server-side',()=>{
 const s=read('src/server/customer-otp.ts');assert.match(s,/row\.channel!=='phone'/);assert.match(s,/global_daily>=500/);assert.doesNotMatch(s,/resend\.com|kavenegar\.com/);
 const a=read('src/app/api/store/[...action]/route.ts');assert.match(a,/canTestCheckout\(account\.is_test===true\)/);assert.match(a,/phone_verified=true AND NOT is_test/);
 const config=read('.env.example');assert.match(config,/MELIPAYAMAK_API_KEY=\r?\n/);assert.match(config,/TEST_CHECKOUT_ENABLED=false/);assert.doesNotMatch(config,/KAVENEGAR|RESEND/);
});
test('image manifest only lists assets present in this package; missing banners are filtered',()=>{
 const images=JSON.parse(read('src/app/lib/static-images.generated.json'));
 assert.ok(images.includes('/images/diba-rozh.png'));
 for(const path of images)assert.ok(existsSync(new URL('../public'+path,import.meta.url)),path);
 assert.match(read('src/app/store.tsx'),/availableImage\(item.desktopImage\)&&availableImage\(item.mobileImage\)/);
 assert.match(read('src/app/components/store-image.tsx'),/onError=/);
});
test('demo pages are excluded from SEO and production mutation origins are pinned',()=>{
 assert.match(read('src/app/sitemap.ts'),/filter\(product=>!isDemoProduct\(product\)\)/);
 assert.match(read('src/app/[[...slug]]/page.tsx'),/!isDemoProduct\(product\)/);
 assert.match(read('src/server/http.ts'),/if\(process\.env\.NODE_ENV!=='production'\)allowed\.add\(requestOrigin\)/);
});
