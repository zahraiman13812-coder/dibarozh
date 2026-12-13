const original=global.fetch;
const invoices=[];
global.fetch=async (input,init)=>{
  const url=String(input.url||input);
  if(!url.startsWith('https://blupal.top/'))return original(input,init);
  const req=new Request(input,init);
  if(req.headers.get('X-API-Key')!=='blu_test_fixture')throw Error('wrong key');
  if(url.endsWith('/api/v1/invoices/create')&&req.method==='POST'){
    const {amount}=await req.json();
    const id=invoices.length+1;
    const doc={success:true,mode:'sandbox',invoice_id:id,amount,final_amount:amount+123,
      status:'PENDING',payment_link:'https://blupal.top/sandbox/payment/mock'+id};
    invoices.push(doc);
    return Response.json(doc);
  }
  const doc=invoices[Number(url.split('/').pop())-1];
  return Response.json({...doc,status:doc.invoice_id===2?'EXPIRED':'PAID'});
};
