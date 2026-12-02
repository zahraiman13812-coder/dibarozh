import pg from 'pg';
import {readFileSync,existsSync} from 'node:fs';
for(const f of ['.env.local','.env'])if(existsSync(f))process.loadEnvFile(f);
if(!process.env.DATABASE_URL)throw Error('DATABASE_URL is required');
const pool=new pg.Pool({connectionString:process.env.DATABASE_URL});
try{await pool.query(readFileSync(new URL('../db/001.sql',import.meta.url),'utf8'));console.log('PostgreSQL schema ready.')}finally{await pool.end()}
