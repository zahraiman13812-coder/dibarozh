import pg from 'pg';
import {existsSync} from 'node:fs';
for(const f of ['.env.local','.env']) if(existsSync(f)) process.loadEnvFile(f);
if(!process.env.DATABASE_URL){console.error('DATABASE_URL is missing. Copy .env.example to .env and configure PostgreSQL.');process.exit(1);}
const pool=new pg.Pool({connectionString:process.env.DATABASE_URL,connectionTimeoutMillis:5000});
try {
 const {rows:[info]}=await pool.query('SELECT current_database() AS database, current_user AS username, current_setting(\'server_version\') AS version');
 console.log('PostgreSQL connection OK:',info);
} catch(error){console.error('PostgreSQL connection failed:',error.code||error.name,'— check server status, database name, port and credentials in pgAdmin.');process.exitCode=1;}
finally{await pool.end();}
