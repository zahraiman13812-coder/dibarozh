import pg from 'pg';
import {databaseUrl} from './load-env.mjs';
let pool;
try {
 pool=new pg.Pool({connectionString:databaseUrl(),connectionTimeoutMillis:15000});
 await pool.query('SELECT 1');
 console.log('PostgreSQL connection OK');
 await pool.query('SELECT phone,phone_verified,email_verified FROM shop_customers LIMIT 0');
 await pool.query('SELECT id FROM shop_customer_otp LIMIT 0');
 await pool.query('SELECT key FROM shop_documents LIMIT 0');
 console.log('PostgreSQL schema OK');
} catch(error){console.error('Database check failed:',error.code||(error.message.startsWith('DATABASE_URL')?error.message:error.name));process.exitCode=1;}
finally{await pool?.end();}
