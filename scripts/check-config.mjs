import {databaseUrl} from './load-env.mjs';
import {smsConfig} from '../src/server/melipayamak.mjs';
let problems=0;
function check(name,fn){try{fn();console.log(`${name}: OK`);}catch{console.error(`${name}: NOT CONFIGURED OR INVALID`);problems++;}}
check('DATABASE_URL',databaseUrl);
check('SESSION_SECRET',()=>{if((process.env.SESSION_SECRET||'').length<32)throw Error();});
check('SITE_URL',()=>{const u=new URL(process.env.SITE_URL);if(u.username||u.password||u.pathname!=='/'||u.search||u.hash||!(u.protocol==='https:'||u.protocol==='http:'&&['localhost','127.0.0.1','[::1]'].includes(u.hostname)))throw Error();});
if(process.env.AQAYEPARDAKHT_ENABLED==='true')check('AQAYEPARDAKHT_PIN',()=>{
 const pin=process.env.AQAYEPARDAKHT_PIN?.trim();
 if(!pin||pin.toLowerCase()==='sandbox'||!process.env.SITE_URL?.startsWith('https://')||process.env.NODE_TLS_REJECT_UNAUTHORIZED==='0')throw Error();
});
if(process.env.AQ_INTERNAL_POLL==='false'||process.env.AQ_RECONCILE_SECRET)check('AQ_RECONCILE_SECRET',()=>{if((process.env.AQ_RECONCILE_SECRET||'').length<32)throw Error();});
check('MELIPAYAMAK_API_KEY + MELIPAYAMAK_BODY_ID',smsConfig);
if((process.env.ADMIN_PASSWORD||'').length<12)console.warn('ADMIN_PASSWORD: set a strong bootstrap password for a new database (existing saved admin hash takes precedence).');
if(process.env.TEST_CHECKOUT_ENABLED==='true'||process.env.ALLOW_PUBLIC_TEST_CHECKOUT==='true')console.warn('WARNING: test checkout enabled; use only an isolated staging database.');
if(problems)process.exitCode=1;
