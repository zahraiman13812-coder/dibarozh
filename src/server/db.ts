import {Pool} from 'pg';
const globalDb=globalThis as typeof globalThis & {dibaPool?:Pool};
export function db(){if(!process.env.DATABASE_URL)throw Error('DATABASE_URL is missing');if(!globalDb.dibaPool){const pool=new Pool({connectionString:process.env.DATABASE_URL,max:5,idleTimeoutMillis:10000,connectionTimeoutMillis:15000});pool.on('error',()=>console.error('PostgreSQL idle connection error'));globalDb.dibaPool=pool;}return globalDb.dibaPool;}
export async function readDocument<T>(key:string,fallback:T):Promise<T>{const r=await db().query('SELECT value FROM shop_documents WHERE key=$1',[key]);return (r.rows[0]?.value??fallback) as T;}
export async function writeDocument(key:string,value:unknown){await db().query('INSERT INTO shop_documents(key,value) VALUES($1,$2::jsonb) ON CONFLICT(key) DO UPDATE SET value=excluded.value,updated_at=now()',[key,JSON.stringify(value)]);}
