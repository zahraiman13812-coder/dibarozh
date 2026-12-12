import {db} from './db';
import {RequestProblem} from './http';
import {cleanSupportMessage, supportCursor, supportPage} from '../app/lib/support-chat.mjs';

type Sender='customer'|'staff';
const eligible='phone_verified=true AND NOT is_test';

export async function supportMessages(customerId:string,before:unknown){
 const cursor=supportCursor(before);
 if(cursor===false)throw new RequestProblem('شناسه پیام نامعتبر است.');
 const account=await db().query(`SELECT id FROM shop_customers WHERE id=$1 AND ${eligible}`,[customerId]);
 if(!account.rowCount)throw new RequestProblem('حساب تأییدشده یافت نشد.',404);
 const result=await db().query(`SELECT id::text,sender,body,created_at FROM shop_support_messages
 WHERE customer_id=$1 AND ($2::bigint IS NULL OR id<$2::bigint) ORDER BY id DESC LIMIT 101`,[customerId,cursor]);
 const more=result.rows.length>100;
 const messages=result.rows.slice(0,100).reverse();
 return {messages,older:more?messages[0].id:null};
}

export async function sendSupportMessage(customerId:string,sender:Sender,input:unknown){
 const body=cleanSupportMessage(input);
 if(body===null)throw new RequestProblem('متن پیام باید بین ۱ تا ۲۰۰۰ کاراکتر باشد.');
 const client=await db().connect();
 try{
  await client.query('BEGIN');
  const account=await client.query(`SELECT id FROM shop_customers WHERE id=$1 AND ${eligible} FOR UPDATE`,[customerId]);
  if(!account.rowCount)throw new RequestProblem('حساب تأییدشده یافت نشد.',404);
  if(sender==='staff'&&!(await client.query('SELECT id FROM shop_support_messages WHERE customer_id=$1 LIMIT 1',[customerId])).rowCount)throw new RequestProblem('گفتگو یافت نشد.',404);
  const recent=await client.query(`SELECT count(*)::int AS count FROM shop_support_messages WHERE customer_id=$1 AND sender=$2 AND created_at>now()-interval '1 minute'`,[customerId,sender]);
  if(recent.rows[0].count>=20)throw new RequestProblem('تعداد پیام‌ها بیش از حد مجاز است؛ کمی بعد تلاش کنید.',429);
  const result=await client.query('INSERT INTO shop_support_messages(customer_id,sender,body) VALUES($1,$2,$3) RETURNING id::text,sender,body,created_at',[customerId,sender,body]);
  await client.query('COMMIT');
  return result.rows[0];
 }catch(error){await client.query('ROLLBACK');throw error;}finally{client.release();}
}

export async function supportInbox(pageInput:unknown){
 const page=supportPage(pageInput);
 if(page===null)throw new RequestProblem('شماره صفحه نامعتبر است.');
 const result=await db().query(`SELECT c.id,c.phone,m.sender,m.body,m.created_at
 FROM (SELECT DISTINCT ON(customer_id) customer_id,id,sender,body,created_at FROM shop_support_messages ORDER BY customer_id,id DESC) m
 JOIN shop_customers c ON c.id=m.customer_id WHERE c.phone_verified AND NOT c.is_test
 ORDER BY m.id DESC LIMIT 51 OFFSET $1`,[page*50]);
 return {threads:result.rows.slice(0,50),more:result.rows.length>50};
}

export async function customerSupportUnread(customerId:string){
 const account=await db().query(`SELECT id FROM shop_customers WHERE id=$1 AND ${eligible}`,[customerId]);
 if(!account.rowCount)throw new RequestProblem('حساب تأییدشده یافت نشد.',404);
 const result=await db().query(`SELECT count(*)::int AS count FROM shop_support_messages WHERE customer_id=$1 AND sender='staff' AND customer_read_at IS NULL`,[customerId]);
 return {count:result.rows[0].count as number};
}
export async function markSupportRead(customerId:string,through:unknown){
 const cursor=supportCursor(through);
 if(!cursor)throw new RequestProblem('شناسه پیام نامعتبر است.');
 const account=await db().query(`SELECT id FROM shop_customers WHERE id=$1 AND ${eligible}`,[customerId]);
 if(!account.rowCount)throw new RequestProblem('حساب تأییدشده یافت نشد.',404);
 // The boundary must be a message in this very conversation, not an arbitrary global ID.
 const message=await db().query('SELECT id FROM shop_support_messages WHERE customer_id=$1 AND id=$2::bigint',[customerId,cursor]);
 if(!message.rowCount)throw new RequestProblem('پیام یافت نشد.',404);
 await db().query(`UPDATE shop_support_messages SET customer_read_at=now() WHERE customer_id=$1 AND sender='staff' AND customer_read_at IS NULL AND id<=$2::bigint`,[customerId,cursor]);
 return {ok:true};
}
export async function supportPendingCount(){
 const result=await db().query(`SELECT count(*)::int AS count FROM
 (SELECT DISTINCT ON(customer_id) customer_id,sender FROM shop_support_messages ORDER BY customer_id,id DESC) m
 JOIN shop_customers c ON c.id=m.customer_id WHERE c.phone_verified AND NOT c.is_test AND m.sender='customer'`);
 return {count:result.rows[0].count as number};
}
