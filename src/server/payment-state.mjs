/** Only a pending simulated payment can transition; terminal results are immutable. */
export function paymentTransition(current,outcome){
  const next=outcome==='success'?'succeeded':outcome==='failed'?'failed':outcome==='cancelled'?'cancelled':null;
  if(!next)return {kind:'conflict'};
  if(current===next)return {kind:'repeat',next};
  if(current!=='pending')return {kind:'conflict'};
  return {kind:'transition',next};
}
