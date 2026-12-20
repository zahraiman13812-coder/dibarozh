// Constant-memory, per-process backpressure. No attacker-controlled keys or waiting queue.
export function createAdmission({concurrency,burst,perMinute,now=()=>performance.now()}){
 let active=0,tokens=burst,last=now();
 return ()=>{
  const time=now();
  tokens=Math.min(burst,tokens+Math.max(0,time-last)*perMinute/60000);
  last=Math.max(last,time);
  if(active>=concurrency||tokens<1)return null;
  tokens--;active++;
  let released=false;
  return ()=>{if(!released){released=true;active--;}};
 };
}
const gates=globalThis[Symbol.for('diba.aq.admission.v131')]??= {
 callback:createAdmission({concurrency:2,burst:24,perMinute:60}),
 order:createAdmission({concurrency:3,burst:30,perMinute:60}),
 quote:createAdmission({concurrency:2,burst:20,perMinute:60}),
};
export const admit=kind=>gates[kind]();
// Same-process cron duplicates do not touch the pool. DB lease remains the cross-process authority.
const pollState=globalThis[Symbol.for('diba.aq.poll.admission.v131')]??={active:false};
export function admitPoll(){
 if(pollState.active)return null;
 pollState.active=true;
 let released=false;
 return ()=>{if(!released){released=true;pollState.active=false;}};
}
