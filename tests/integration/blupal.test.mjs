import {test} from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {startTestServer} from '../helpers/runtime.mjs';
import {defaultProducts,chartFor} from '../../src/app/lib/catalog.ts';
import {bluFee} from '../../src/app/lib/blupal.ts';

test('BluPal fee, owner, verification, duplicate notifications and stock recovery',async()=>{
  assert.equal(bluFee(100050),3002);
  const s=await startTestServer({mockBlu:true});
  try{
    const p=defaultProducts[0];
    const items=[{id:p.id,size:chartFor(p)[0].size,color:'مشکی',qty:1}];
    const stock=async()=>Number((await s.database.query('SELECT quantity FROM shop_inventory WHERE product_id=$1 AND size=$2 AND color=$3',[p.id,items[0].size,items[0].color])).rows[0].quantity);
    const recipient={name:'خریدار تست پرداخت',phone:'00000000000',address:'نشانی آزمایشی؛ ارسال واقعی ندارد.',delivery:{province:'تهران',city:'تهران',kind:'شهر',district:'',postal:'0000000000',unit:'آزمایشی'}};
    const post=(path,body)=>s.request('/api/store/customer/'+path,{method:'POST',cookie:s.customerCookie,body});
    const {total}= (await post('quote',{items,coupon:'TEST10'})).value;
    const payload={items,coupon:'TEST10',recipient,clientRequestId:randomUUID(),expectedTotal:total};
    assert.equal((await post('order',{...payload,expectedTotal:1})).response.status,409);
    const first=await post('order',payload);
    assert.equal(first.response.status,200,JSON.stringify(first.value)+s.logs.slice(-600));
    const o=first.value;
    assert.equal(o.total,total+Math.round(total*0.03));
    assert.equal(o.finalRial,o.total*10+123);
    assert.equal((await post('order',payload)).value.id,o.id);
    assert.equal(await stock(),4);
    const path='/api/blupal/status?order=';
    assert.equal((await s.request(path+o.id)).response.status,401);
    const notice={invoice_id:1,event:'payment.completed',mode:'sandbox',status:'PAID',amount:o.total*10,final_amount:o.finalRial};
    const notify=body=>s.request('/api/blupal/notify',{method:'POST',body});
    assert.equal((await notify({...notice,amount:1})).response.status,400);
    assert.equal((await notify(notice)).response.status,200);
    assert.equal((await notify(notice)).response.status,200);
    const status=id=>s.request(path+id,{cookie:s.customerCookie});
    assert.equal((await status(o.id)).value.status,'succeeded');
    const second=(await post('order',{...payload,clientRequestId:randomUUID()})).value;
    assert.equal(await stock(),3);
    assert.equal((await status(second.id)).value.status,'expired');
    assert.equal((await status(second.id)).value.status,'expired');
    assert.equal(await stock(),4);
  }finally{await s.stop();}
},{timeout:120000});
