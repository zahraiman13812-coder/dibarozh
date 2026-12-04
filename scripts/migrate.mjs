import pg from 'pg';
import {readFileSync} from 'node:fs';
import {databaseUrl} from './load-env.mjs';
let pool;
try {
 pool=new pg.Pool({connectionString:databaseUrl(),connectionTimeoutMillis:15000});
 await pool.query(readFileSync(new URL('../db/001.sql',import.meta.url),'utf8'));
 console.log('PostgreSQL schema ready.');
} catch(error){console.error('Migration failed:',error.code|| (error.message.startsWith('DATABASE_URL')?error.message:error.name));process.exitCode=1;}
finally{await pool?.end();}
