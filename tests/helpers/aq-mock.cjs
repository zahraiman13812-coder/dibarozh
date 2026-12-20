// Intercept only the documented provider API. No real payment call is made.
const original=globalThis.fetch;
const transactions=new Map();
let sequence=0;
globalThis.fetch=async (input,init)=>{
  const raw=typeof input==='string'?input:input instanceof URL?input.href:input.url;
  if(!raw.startsWith('https://panel.aqayepardakht.ir/'))return original(input,init);
  const req=new Request(input,init);
  const fail=code=>Response.json({status:'error',code:String(code)},{status:422});
  if(req.method!=='POST')return fail(-17);
  const body=await req.json();
  if(body.pin!=='fixture-pin')return fail(-6);
  if(!Number.isSafeInteger(body.amount)||body.amount<1000||body.amount>400000000)return fail(-5);
  if(raw.endsWith('/api/v2/create')){
    if(body.callback!=='https://dibarozh.test/api/aqayepardakht/callback'||body.callback_method!=='GET'||!/^[0-9]{6}$/.test(body.invoice_id))return fail(-15);
    const id='mock-'+(++sequence);
    if(sequence===6){transactions.set(id,{amount:body.amount,verified:false});throw Error('response lost after provider creation');}
    if(process.env.AQ_FIXTURE_DELAY==='true')await new Promise(resolve=>setTimeout(resolve,2000));
    transactions.set(id,{amount:body.amount,verified:false});
    // 4th create simulates a rejected gateway request.
    return sequence===4?fail(-11):Response.json({status:'success',transid:id});
  }
  if(raw.endsWith('/api/v2/verify')){
    if(process.env.AQ_FIXTURE_DELAY==='true')await new Promise(resolve=>setTimeout(resolve,700));
    const tx=transactions.get(body.transid);
    if(!tx)return fail(-8);
    if(body.amount!==tx.amount)return fail(-10);
    if(tx.verified||body.transid==='mock-3')return fail(2);
    if(body.transid==='mock-2') {tx.checks=(tx.checks||0)+1;if(tx.checks<=4)return fail(0);}
    if(body.transid==='mock-5')return fail(-10);
    tx.verified=true;
    return Response.json({status:'success',code:'1'});
  }
  throw Error('Unexpected provider API');
};
