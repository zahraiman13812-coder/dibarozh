// Public API contract: https://aqayepardakht.ir/api/ (v2).
export const validTransaction=id=>typeof id==='string'&&/^[a-zA-Z0-9_-]{1,160}$/.test(id);
export const validAmount=amount=>Number.isSafeInteger(amount)&&amount>=1000&&amount<=400000000;
export function interpretGateway(method,httpStatus,data){
 const code=typeof data?.code==='string'||Number.isInteger(data?.code)?String(data.code):'';
 if(httpStatus===200&&data?.status==='success'){
  if(method==='create'){
   const id=typeof data.transid==='string'||Number.isSafeInteger(data.transid)?String(data.transid):'';
   if(validTransaction(id))return {kind:'created',id};
  }else if(code==='1')return {kind:'paid',code};
 }
 if(httpStatus===422&&data?.status==='error'){
  if(method==='verify'&&code==='2')return {kind:'paid',code};
  if(method==='verify'&&code==='0')return {kind:'unpaid',code};
  if(/^-(?:[1-9]|1[0-7])$/.test(code))return {kind:method==='create'?'rejected':'uncertain',code};
 }
 return {kind:'uncertain',code:'unexpected'};
}
// Exponential retry capped at 6h; normal unpaid transactions use 10min/1h.
export function retrySeconds(kind,failures,elapsed){
 return kind==='unpaid'?(elapsed?3600:600):Math.min(21600,60*2**Math.min(9,Math.max(0,failures)));
}
