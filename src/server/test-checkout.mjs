// Simulated payments are disabled by default; only an isolated environment should opt in.
export function canTestCheckout(isTest,env=process.env){
  if(env.TEST_CHECKOUT_ENABLED!=='true')return false;
  if(isTest===true)return true;
  try{return env.ALLOW_PUBLIC_TEST_CHECKOUT==='true'&&['localhost','127.0.0.1','[::1]'].includes(new URL(env.SITE_URL).hostname);}
  catch{return false;}
}
