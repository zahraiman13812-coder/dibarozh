import {test} from 'node:test';
import assert from 'node:assert/strict';
import {priceTotals,validRecipient,validShipping} from '../src/server/validation.mjs';
const settings={fee:65000,freeAbove:0,description:'',postEnabled:true,pickupEnabled:true,pickupAddress:'فروشگاه',pickupDescription:'هماهنگی قبلی'};
test('post charges fee while pickup is free',()=>{
 assert.equal(priceTotals(100000,0,settings,'post').shipping,65000);
 assert.equal(priceTotals(100000,0,settings,'pickup').shipping,0);
 assert.equal(validShipping(settings),true);
 assert.throws(()=>priceTotals(100000,0,{...settings,pickupEnabled:false},'pickup'));
 assert.equal(validShipping({...settings,postEnabled:false,pickupEnabled:false}),false);
});
test('pickup recipient does not need a postal address',()=>{
 assert.equal(validRecipient({name:'مشتری',phone:'09123456789',address:'',delivery:{},method:'pickup'}),true);
 assert.equal(validRecipient({name:'مشتری',phone:'09123456789',address:'',delivery:{},method:'post'}),false);
});

import {deliveryEnabled,resolveDeliveryMethod,estimateDeliveryFee} from '../src/app/lib/cart-delivery.mjs';
import {readFileSync} from 'node:fs';
test('cart estimate matches server shipping for both methods, updated tariffs and free threshold',()=>{
 for(const config of [settings,{...settings,fee:90000,freeAbove:300000}])for(const amount of [100000,300000,500000])for(const method of ['post','pickup'])assert.equal(estimateDeliveryFee(config,method,amount),priceTotals(amount,0,config,method).shipping);
 assert.equal(estimateDeliveryFee(null,'post',100000),null);
 assert.equal(estimateDeliveryFee({...settings,postEnabled:false},'post',100000),null);
 assert.equal(estimateDeliveryFee(settings,'pickup',100000),0);
});
test('delivery selection retains a valid preference and falls back when a method is disabled',()=>{
 assert.equal(resolveDeliveryMethod(settings,'pickup'),'pickup');
 assert.equal(resolveDeliveryMethod({...settings,pickupEnabled:false},'pickup'),'post');
 assert.equal(resolveDeliveryMethod({...settings,postEnabled:false},'post'),'pickup');
 assert.equal(resolveDeliveryMethod(null,'pickup'),null);
 assert.equal(deliveryEnabled(settings,'invalid'),false);
});
test('cart and checkout share a method picker, persist selection and use the selected method for server pricing',()=>{
 const s=readFileSync(new URL('../src/app/store.tsx',import.meta.url),'utf8');
 const cart=s.slice(s.indexOf("else if(route==='cart')"),s.indexOf("else if(route==='checkout')"));
 const checkout=s.slice(s.indexOf("else if(route==='checkout')"),s.indexOf("else if(['login'"));
 assert.match(cart,/\{deliveryPicker\}/);assert.match(checkout,/\{deliveryPicker\}/);
 assert.match(cart,/money\(total\+deliveryFee\)/);assert.match(cart,/deliveryMethod==='post' && shippingReady/);
 assert.match(s,/sessionStorage\.setItem\('diba-delivery-method-v1',method\)/);
 assert.match(s,/sessionStorage\.getItem\('diba-delivery-method-v1'\)/);
 assert.match(s,/storeApi<Shipping>\('shipping'\)/);
 assert.match(s,/coupon:coupon\.trim\(\)\.toUpperCase\(\),method:deliveryMethod/);
 assert.match(checkout,/delivery:deliveryMethod==='pickup'\?\{\}:delivery,method:deliveryMethod/);
 assert.match(checkout,/deliveryMethod!=='pickup'&&<><fieldset/);
});

const custom={id:'custom-courier',name:'پیک شهری',fee:45000,freeAbove:300000,description:'تحویل در شهر'};
test('custom shipping can be added, priced, disabled by removal, and selected as the sole method',()=>{
 const configured={...settings,customMethods:[custom]};
 assert.equal(validShipping(configured),true);
 assert.equal(priceTotals(100000,10,configured,custom.id).shipping,45000);
 assert.equal(priceTotals(300000,0,configured,custom.id).shipping,0);
 assert.equal(estimateDeliveryFee(configured,custom.id,100000),45000);
 assert.equal(resolveDeliveryMethod({...configured,postEnabled:false,pickupEnabled:false},'post'),custom.id);
 assert.equal(validShipping({...configured,postEnabled:false,pickupEnabled:false}),true);
 assert.equal(validShipping({...configured,customMethods:[custom,custom]}),false);
 for(const invalid of [{...custom,id:'post'},{...custom,id:'__proto__'},{...custom,fee:-1},{...custom,name:''}])assert.equal(validShipping({...configured,customMethods:[invalid]}),false);
 assert.throws(()=>priceTotals(100000,0,settings,custom.id));
 assert.equal(estimateDeliveryFee(settings,custom.id,100000),null);
 assert.equal(validRecipient({name:'مشتری',phone:'09123456789',address:'',delivery:{},method:custom.id}),false);
 assert.equal(priceTotals(100000,0,configured,'pickup').shipping,0);
});
