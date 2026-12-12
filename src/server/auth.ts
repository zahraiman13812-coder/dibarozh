import {createHmac,randomBytes,scryptSync,timingSafeEqual} from 'node:crypto';
import {cookies} from 'next/headers';
import {db} from './db';
import {canTestCheckout} from './test-checkout.mjs';
import {isUuid} from './validation.mjs';
const names={admin:'diba_admin',customer:'diba_customer'};
function secret(){const s=process.env.SESSION_SECRET;if(!s||s.length<32)throw Error('SESSION_SECRET must contain at least 32 characters');return s;}
export function equal(a:string,b:string){const x=Buffer.from(a),y=Buffer.from(b);return x.length===y.length&&timingSafeEqual(x,y);}
export function passwordHash(password:string){const salt=randomBytes(16).toString('hex');return salt+':'+scryptSync(password,salt,64).toString('hex');}
export function verifyPassword(password:string,hash:string){if(typeof hash!=='string'||!/^[0-9a-f]{32}:[0-9a-f]{128}$/.test(hash))return false;const [salt]=hash.split(':');return equal(hash,salt+':'+scryptSync(password,salt,64).toString('hex'));}

/** Rotating either the configured or persisted password revokes older admin cookies. */
async function adminCredentialVersion(){
  const saved=(await db().query("SELECT value FROM shop_documents WHERE key='admin_password_hash'")).rows[0]?.value;
  const credential=typeof saved==='string'?saved:process.env.ADMIN_PASSWORD;
  if(!credential)throw Error('Admin password is not configured');
  return createHmac('sha256',secret()).update('admin-credential:'+credential).digest('base64url');
}
async function staffCredentialVersion(id:string){const staff=(await db().query('SELECT password_hash FROM shop_staff WHERE id=$1',[id])).rows[0];if(!staff)throw Error('Staff not found');return createHmac('sha256',secret()).update('staff-credential:'+staff.password_hash).digest('base64url');}
export async function session(role:keyof typeof names){
  const token=(await cookies()).get(names[role])?.value;
  if(!token||token.length>2048)return null;
  try{
    const parts=token.split('.');
    if(parts.length!==2)return null;
    const [raw,signature]=parts;
    if(!raw||!signature||!equal(signature,createHmac('sha256',secret()).update(raw).digest('base64url')))return null;
    const p=JSON.parse(Buffer.from(raw,'base64url').toString());
    if(p.role!==role||!Number.isSafeInteger(p.exp)||p.exp<=Date.now()||typeof p.id!=='string')return null;
    if(role==='admin'){
      if(typeof p.version!=='string')return null;
      if(p.id==='admin'){if(!equal(p.version,await adminCredentialVersion()))return null;}
      else {if(!isUuid(p.id))return null;const staff=(await db().query('SELECT password_hash,active FROM shop_staff WHERE id=$1',[p.id])).rows[0];if(!staff?.active||!equal(p.version,createHmac('sha256',secret()).update('staff-credential:'+staff.password_hash).digest('base64url')))return null;}
    }else {
      if(!isUuid(p.id))return null;
      const customer=(await db().query('SELECT phone_verified,is_test FROM shop_customers WHERE id=$1',[p.id])).rows[0];
      if(!customer||(customer.is_test?!canTestCheckout(true):!customer.phone_verified))return null;
    }
    return p.id as string;
  }catch{return null;}
}
export async function setSession(role:keyof typeof names,id:string){
  const age=role==='admin'?28800:604800;
  const raw=Buffer.from(JSON.stringify({role,id,exp:Date.now()+age*1000,...(role==='admin'?{version:id==='admin'?await adminCredentialVersion():await staffCredentialVersion(id)}:{})})).toString('base64url');
  (await cookies()).set(names[role],raw+'.'+createHmac('sha256',secret()).update(raw).digest('base64url'),{httpOnly:true,secure:process.env.NODE_ENV==='production',sameSite:'lax',path:'/',maxAge:age});
}
export async function clearSession(role:keyof typeof names){(await cookies()).delete(names[role]);}
export async function loginAttempt(key:string){const r=await db().query(`INSERT INTO shop_login_limits(key,attempts,expires_at) VALUES($1,1,now()+interval '10 minutes') ON CONFLICT(key) DO UPDATE SET attempts=CASE WHEN shop_login_limits.expires_at<now() THEN 1 ELSE shop_login_limits.attempts+1 END, expires_at=CASE WHEN shop_login_limits.expires_at<now() THEN now()+interval '10 minutes' ELSE shop_login_limits.expires_at END RETURNING attempts`,[key]);return r.rows[0].attempts<=10;}
