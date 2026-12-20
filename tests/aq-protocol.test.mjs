import test from 'node:test';
import assert from 'node:assert/strict';
import {interpretGateway,validTransaction,validAmount,retrySeconds} from '../src/server/aq-protocol.mjs';
test('strict documented create and verify states, no success for unexpected HTTP/status/code',()=>{
 assert.deepEqual(interpretGateway('create',200,{status:'success',transid:'tx-1'}),{kind:'created',id:'tx-1'});
 assert.equal(interpretGateway('create',422,{status:'error',code:'-11'}).kind,'rejected');
 for(const [http,payload] of [[500,{status:'success',code:1}],[200,{status:'error',code:2}],[422,{status:'success',code:1}],[200,{status:'success',code:'0'}],[200,null],[422,{status:'error',code:'-10'}]]){
   assert.notEqual(interpretGateway('verify',http,payload).kind,'paid');
 }
 assert.equal(interpretGateway('verify',200,{status:'success',code:'1'}).kind,'paid');
 assert.equal(interpretGateway('verify',422,{status:'error',code:2}).kind,'paid');
 assert.equal(interpretGateway('verify',422,{status:'error',code:'0'}).kind,'unpaid');
 assert.equal(interpretGateway('create',200,{status:'success',transid:'https://evil.example'}).kind,'uncertain');
});
test('integer toman amount and bounded transaction IDs',()=>{
 for(const n of [1000,400000000])assert.ok(validAmount(n));
 for(const n of [999,400000001,Infinity,NaN,1000.1,'1000'])assert.equal(validAmount(n),false);
 for(const tx of ['', '../evil','x y','a'.repeat(161),null])assert.equal(validTransaction(tx),false);
});
test('reconciliation backoff is bounded and never treats time as a terminal outcome',()=>{
 assert.equal(retrySeconds('unpaid',0,false),600);
 assert.equal(retrySeconds('unpaid',0,true),3600);
 assert.equal(retrySeconds('uncertain',10000,true),21600);
 assert.ok(retrySeconds('uncertain',2,false)>retrySeconds('uncertain',1,false));
});
