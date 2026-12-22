export async function register(){
 if(process.env.NEXT_RUNTIME==='nodejs'){
  const globalPoll=globalThis as typeof globalThis & {dibaAqPoll?:boolean};
  if(globalPoll.dibaAqPoll)return;
  globalPoll.dibaAqPoll=true;
  const {expirePendingPayments}=await import('./server/payments');
  const {pollAq}=await import('./server/aqayepardakht');
  let running=false;
  setInterval(async()=>{
   if(running)return;
   running=true;
   try{
    try{await expirePendingPayments();}catch{console.warn('Test reservation cleanup unavailable');}
    if(process.env.AQAYEPARDAKHT_PIN&&process.env.AQ_INTERNAL_POLL!=='false'){
     try{await pollAq();}catch{console.warn('AQ reconciliation unavailable');}
    }
   }finally{running=false;}
  },60000).unref();
 }
}
