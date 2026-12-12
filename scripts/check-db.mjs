import {databaseUrl,databaseErrorHint} from './load-env.mjs';
let pool;
try {
 const connectionString=databaseUrl();
 const {default:pg}=await import('pg');
 pool=new pg.Pool({connectionString,connectionTimeoutMillis:15000});
 await pool.query('SELECT 1');
 console.log('PostgreSQL connection OK');
 if(!process.argv.includes('--connection-only')){
  await pool.query('SELECT phone,phone_verified,email_verified,is_test FROM shop_customers LIMIT 0');
  await pool.query('SELECT id FROM shop_customer_otp LIMIT 0');
  await pool.query('SELECT key FROM shop_documents LIMIT 0');
  await pool.query('SELECT id,mime_type,width,height,size,digest,data FROM shop_media LIMIT 0');
  await pool.query('SELECT subtotal,shipping,client_request_id,request_hash,is_test,payment_status,payment_reference,tracking_code,payment_expires_at,paid_at,inventory_released FROM shop_orders LIMIT 0');
  await pool.query('SELECT id,status FROM shop_reviews LIMIT 0');
  await pool.query('SELECT id,status FROM shop_wholesale_requests LIMIT 0');
  await pool.query('SELECT customer_id,role,active FROM shop_customer_staff_roles LIMIT 0');
  await pool.query('SELECT id,description,amount,category,expense_date FROM shop_expenses LIMIT 0');
  await pool.query('SELECT id,customer_id,sender,body,created_at,customer_read_at FROM shop_support_messages LIMIT 0');
  await pool.query('SELECT id,customer_id,sender,created_at,deleted_at FROM shop_support_deletions LIMIT 0');
  console.log('PostgreSQL schema OK');
 }
} catch(error){console.error('Database check failed:',databaseErrorHint(error));process.exitCode=1;}
finally{await pool?.end();}
