import {createHmac,randomBytes,scryptSync,timingSafeEqual} from 'node:crypto';
import {cookies} from 'next/headers';
import {db} from './db';
const names={admin:'diba_admin',customer:'diba_customer'};
function secret(){const s=process.env.SESSION_SECRET;if(!s||s.length<32)throw Error('SESSION_SECRET must contain at least 32 characters');return s;}
export function equal(a:string,b:string){const x=Buffer.from(a),y=Buffer.from(b);return x.length===y.length&&timingSafeEqual(x,y);}
export function passwordHash(password:string){const salt=randomBytes(16).toString('hex');return salt+':'+scryptSync(password,salt,64).toString('hex');}
export function verifyPassword(password:string,hash:string){const [salt]=hash.split(':');return !!salt&&equal(hash,salt+':'+scryptSync(password,salt,64).toString('hex'));}
export async function session(role:keyof typeof names){const token=(await cookies()).get(names[role])?.value;if(!token)return null;try{const [raw,signature]=token.split('.');if(!raw||!signature||!equal(signature,createHmac('sha256',secret()).update(raw).digest('base64url')))return null;const p=JSON.parse(Buffer.from(raw,'base64url').toString());return p.role===role&&p.exp>Date.now()&&typeof p.id==='string'?p.id as string:null;}catch{return null;}}
export async function setSession(role:keyof typeof names,id:string){const age=role==='admin'?28800:604800;const raw=Buffer.from(JSON.stringify({role,id,exp:Date.now()+age*1000})).toString('base64url');(await cookies()).set(names[role],raw+'.'+createHmac('sha256',secret()).update(raw).digest('base64url'),{httpOnly:true,secure:process.env.NODE_ENV==='production',sameSite:'lax',path:'/',maxAge:age});}
export async function clearSession(role:keyof typeof names){(await cookies()).delete(names[role]);}
export async function loginAttempt(key:string){const r=await db().query(`INSERT INTO shop_login_limits(key,attempts,expires_at) VALUES($1,1,now()+interval '10 minutes') ON CONFLICT(key) DO UPDATE SET attempts=CASE WHEN shop_login_limits.expires_at<now() THEN 1 ELSE shop_login_limits.attempts+1 END, expires_at=CASE WHEN shop_login_limits.expires_at<now() THEN now()+interval '10 minutes' ELSE shop_login_limits.expires_at END RETURNING attempts`,[key]);return r.rows[0].attempts<=10;}
