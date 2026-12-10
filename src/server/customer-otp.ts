import {createHmac,randomInt,randomUUID} from 'node:crypto';
import {db} from './db';
import {passwordHash,equal} from './auth';
import {isUuid} from './validation.mjs';
import {normalizePhone} from '../app/lib/phone.mjs';
import {sendPatternOtp,smsConfig} from './melipayamak.mjs';
export {normalizePhone};
export function identity(channel:unknown,value:unknown){return channel==='phone'?normalizePhone(value):null;}
function digest(id:string,code:string){const key=process.env.SESSION_SECRET;if(!key||key.length<32)throw Error('SESSION_SECRET is missing');return createHmac('sha256',key).update('customer-otp:'+id+':'+code).digest('hex');}
export class OtpError extends Error{constructor(message:string,public status=400){super(message);}}
export async function requestOtp(channel:unknown,value:unknown,account:string|null){
 const destination=identity(channel,value);
 if(!destination)throw new OtpError('شماره موبایل معتبر وارد کنید.');
 try{smsConfig();}catch{throw new OtpError('سرویس ارسال کد هنوز فعال نشده است.',503);}
 const id=randomUUID(),code=String(randomInt(100000,1000000)),hash=digest(id,code);
 const client=await db().connect();
 try{
  await client.query('BEGIN');
  await client.query("SELECT pg_advisory_xact_lock(hashtext('diba-otp-global'))");
  await client.query("DELETE FROM shop_customer_otp WHERE created_at<now()-interval '1 day'");
  const limits=await client.query("SELECT count(*) FILTER(WHERE destination=$1 AND created_at>now()-interval '15 minutes')::int AS local,count(*) FILTER(WHERE created_at>now()-interval '1 hour')::int AS global,count(*) FILTER(WHERE destination=$1 AND created_at>now()-interval '60 seconds')::int AS recent,count(*) FILTER(WHERE destination=$1)::int AS daily,count(*)::int AS global_daily FROM shop_customer_otp",[destination]);
  const l=limits.rows[0];
  if(l.local>=5||l.global>=100||l.recent>=1||l.daily>=12||l.global_daily>=500)throw new OtpError('تعداد درخواست‌ها بیش از حد مجاز است. لطفاً بعداً دوباره تلاش کنید.',429);
  await client.query('UPDATE shop_customer_otp SET used=true WHERE destination=$1 AND used=false',[destination]);
  await client.query("INSERT INTO shop_customer_otp(id,channel,destination,code_hash,account_id,expires_at) VALUES($1,'phone',$2,$3,$4,now()+interval '5 minutes')",[id,destination,hash,account]);
  await client.query('COMMIT');
 }catch(e){await client.query('ROLLBACK');throw e;}finally{client.release();}
 try{await sendPatternOtp(destination,code);}catch{
  await db().query('UPDATE shop_customer_otp SET used=true WHERE id=$1',[id]);
  // Never log a phone number, OTP, provider response or API key.
  console.error('OTP SMS delivery failed');
  throw new OtpError('ارسال کد فعلاً ممکن نیست؛ لطفاً بعداً دوباره تلاش کنید.',503);
 }
 return {challenge:id};
}
export async function verifyOtp(challenge:unknown,code:unknown,account:string|null){
 if(typeof challenge!=='string'||!isUuid(challenge)||typeof code!=='string'||!/^\d{6}$/.test(code))throw new OtpError('کد نامعتبر است.');
 const client=await db().connect();
 try{
  await client.query('BEGIN');
  const r=await client.query('SELECT *,expires_at>now() AS valid FROM shop_customer_otp WHERE id=$1 FOR UPDATE',[challenge]);
  const row=r.rows[0];
  if(!row||row.channel!=='phone'||normalizePhone(row.destination)!==row.destination||row.used||!row.valid||row.attempts>=5||row.account_id!==account)throw new OtpError('کد منقضی یا نامعتبر است.');
  if(typeof row.code_hash!=='string'||!equal(digest(challenge,code),row.code_hash)){
   await client.query('UPDATE shop_customer_otp SET attempts=attempts+1 WHERE id=$1',[challenge]);
   await client.query('COMMIT');
   throw new OtpError('کد نادرست است.');
  }
  await client.query('UPDATE shop_customer_otp SET used=true WHERE id=$1',[challenge]);
  await client.query('SELECT pg_advisory_xact_lock(hashtext($1))',['diba-otp-account:'+row.destination]);
  const found=await client.query('SELECT id,phone_verified AS verified,is_test FROM shop_customers WHERE phone=$1 FOR UPDATE',[row.destination]);
  let id:string;
  if(account){
   if(found.rowCount&&found.rows[0].id!==account)throw new OtpError('این شماره به حساب دیگری تعلق دارد.',409);
   const updated=await client.query('UPDATE shop_customers SET phone=$2,phone_verified=true WHERE id=$1 AND NOT is_test AND (phone IS NULL OR phone=$2) RETURNING id',[account,row.destination]);
   if(!updated.rowCount)throw new OtpError('تغییر شماره موجود مجاز نیست؛ با پشتیبانی تماس بگیرید.',409);
   id=account;
  }else if(found.rowCount){
   if(!found.rows[0].verified||found.rows[0].is_test)throw new OtpError('این حساب نیاز به بررسی مالکیت دارد؛ با پشتیبانی فروشگاه تماس بگیرید.',409);
   id=found.rows[0].id;
  }else{
   id=randomUUID();
   await client.query('INSERT INTO shop_customers(id,email,phone,password_hash,email_verified,phone_verified) VALUES($1,NULL,$2,$3,false,true)',[id,row.destination,passwordHash(randomUUID()+randomUUID())]);
  }
  await client.query('COMMIT');
  return id;
 }catch(e){await client.query('ROLLBACK');throw e;}finally{client.release();}
}
