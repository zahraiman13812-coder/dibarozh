// Simulation is only available to explicitly enabled, loopback-only automated tests.
export function canTestCheckout(isTest,env=process.env){
  if(env.INTERNAL_CHECKOUT_TESTS!=='true'||env.TEST_CHECKOUT_ENABLED!=='true')return false;
  try{
    const url=new URL(env.SITE_URL);
    if(!['http:','https:'].includes(url.protocol)||!['localhost','127.0.0.1','[::1]'].includes(url.hostname)||url.username||url.password)return false;
    return isTest===true||env.ALLOW_PUBLIC_TEST_CHECKOUT==='true';
  }catch{return false;}
}
