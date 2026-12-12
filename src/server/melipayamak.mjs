// Server only. Console shared-pattern API, not the legacy username/password API.
export function smsConfig(env=process.env){
  const key=env.MELIPAYAMAK_API_KEY?.trim();
  const bodyId=Number(env.MELIPAYAMAK_BODY_ID);
  if(!key||key.length>512||!Number.isSafeInteger(bodyId)||bodyId<1)throw new Error('SMS_CONFIG');
  return {key,bodyId};
}
export async function sendPatternOtp(to,code,{env=process.env,fetcher=fetch}={}){
  if(!/^09\d{9}$/.test(to)||!/^\d{6}$/.test(code))throw new Error('SMS_INPUT');
  const {key,bodyId}=smsConfig(env);
  let response;
  try{
    response=await fetcher(`https://console.melipayamak.com/api/send/shared/${encodeURIComponent(key)}`,{
      method:'POST',headers:{'Content-Type':'application/json','Accept':'application/json'},
      body:JSON.stringify({bodyId,to,args:[code]}),signal:AbortSignal.timeout(10000),redirect:'error',cache:'no-store',
    });
    if(!response.ok)throw new Error();
    const result=await response.json();
    // The console returns a positive record identifier when the send is accepted.
    // Large numeric identifiers can exceed JS's safe integer range. We only
    // check acceptance here; we do not store or use the identifier itself.
    const recId=result?.recId;
    const accepted=typeof recId==='number'
      ? Number.isInteger(recId)&&recId>0
      : typeof recId==='string'&&/^\d+$/.test(recId)&&/[1-9]/.test(recId);
    if(!accepted)throw new Error();
  }catch{throw new Error('SMS_DELIVERY');}
}
