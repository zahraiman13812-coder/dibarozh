export function aqConfig(){
 const pin=process.env.AQAYEPARDAKHT_PIN?.trim();
 if(!pin||pin.toLowerCase()==='sandbox'||process.env.NODE_TLS_REJECT_UNAUTHORIZED==='0')return null;
 try{
  const site=new URL(process.env.SITE_URL||'');
  if(site.protocol==='https:'&&!site.username&&!site.password&&site.pathname==='/'&&!site.search&&!site.hash)
   return {pin,callback:site.origin+'/api/aqayepardakht/callback'};
 }catch{}
 return null;
}
export const aqEnabled=()=>process.env.AQAYEPARDAKHT_ENABLED==='true'&&!!aqConfig();
