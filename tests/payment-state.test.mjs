import test from 'node:test';
import assert from 'node:assert/strict';
import {paymentTransition} from '../src/server/payment-state.mjs';
import {validBanners,validInternalHref,validSiteContent,cleanSiteContent} from '../src/server/validation.mjs';

test('a pending payment can succeed, fail or be cancelled exactly once',()=>{
  for(const [outcome,status] of [['success','succeeded'],['failed','failed'],['cancelled','cancelled']]){
    assert.deepEqual(paymentTransition('pending',outcome),{kind:'transition',next:status});
    assert.deepEqual(paymentTransition(status,outcome),{kind:'repeat',next:status});
  }
});
test('a terminal payment can never change outcome or become successful after cancellation',()=>{
  const expected={succeeded:'success',failed:'failed',cancelled:'cancelled'};
  for(const status of ['legacy','succeeded','failed','cancelled','expired','refunded']){
    for(const outcome of ['success','failed','cancelled']){
      assert.equal(paymentTransition(status,outcome).kind,expected[status]===outcome?'repeat':'conflict',`${status} -> ${outcome}`);
    }
  }
  assert.equal(paymentTransition('pending','paid').kind,'conflict');
});
const banner={id:'hero-1',title:'تازه‌های فروشگاه',desktopImage:'/images/banners/desktop-special.webp',mobileImage:'/images/banners/special.webp',href:'/shop?sale=1',enabled:true};
test('banner model preserves deliberate empty lists and requires safe distinct entries',()=>{
  assert.equal(validBanners([]),true);
  assert.equal(validBanners([banner]),true);
  assert.equal(validBanners([banner,banner]),false);
  assert.equal(validBanners([{...banner,desktopImage:'javascript:alert(1)'}]),false);
  assert.equal(validBanners([{...banner,title:''}]),false);
  assert.equal(validBanners(Array.from({length:21},(_,i)=>({...banner,id:`hero-${i}`}))),false);
  const content={texts:{},images:{},links:{},showBenefits:true,hiddenSections:[],banners:[]};
  assert.equal(validSiteContent(content),true);
  assert.deepEqual(cleanSiteContent(content).banners,[]);
});
test('banners only link inside this storefront',()=>{
  for(const href of ['/','/shop','/shop?sale=1','/category/winter','/shop?q=%D8%B4%D8%A7%D9%84'])assert.equal(validInternalHref(href),true,href);
  for(const href of ['//evil.example','https://evil.example/','javascript:alert(1)','/\\evil.example','/\u0000x','/%2f%2fevil.example','/shop name'])assert.equal(validInternalHref(href),false,href);
});
