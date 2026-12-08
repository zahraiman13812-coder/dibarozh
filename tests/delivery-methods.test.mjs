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
