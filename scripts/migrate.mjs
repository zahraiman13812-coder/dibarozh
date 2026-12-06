import pg from 'pg';
import {readFileSync,readdirSync} from 'node:fs';
import {databaseUrl} from './load-env.mjs';
let pool;
try {
 pool=new pg.Pool({connectionString:databaseUrl(),connectionTimeoutMillis:15000});
 const directory=new URL('../db/',import.meta.url);
 for(const name of readdirSync(directory).filter(name=>/^\d+.*\.sql$/.test(name)).sort()) {
  await pool.query(readFileSync(new URL(name,directory),'utf8'));
  console.log('Applied schema:',name);
 }
 console.log('PostgreSQL schema ready.');
} catch(error){console.error('Migration failed:',error.code|| (error.message.startsWith('DATABASE_URL')?error.message:error.name));process.exitCode=1;}
finally{await pool?.end();}
