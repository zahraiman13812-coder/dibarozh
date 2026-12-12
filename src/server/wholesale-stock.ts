import type {PoolClient} from 'pg';
import type {PackMap} from '../app/lib/wholesale-packs.mjs';
import {RequestProblem} from './http';
import {db} from './db';

type QueryClient=Pick<PoolClient,'query'>;
/** The same document lock is acquired before retail inventory locks in reservation/release. */
export async function readPacks(client:QueryClient,lock=false):Promise<PackMap>{
  if(lock)await client.query("INSERT INTO shop_documents(key,value) VALUES('wholesale_packs','{}'::jsonb) ON CONFLICT(key) DO NOTHING");
  const result=await client.query("SELECT value FROM shop_documents WHERE key='wholesale_packs'"+(lock?' FOR UPDATE':''));
  return result.rows[0]?.value??{};
}
export async function savePacks(client:QueryClient,packs:PackMap){
  await client.query("UPDATE shop_documents SET value=$1::jsonb,updated_at=now() WHERE key='wholesale_packs'",[JSON.stringify(packs)]);
}
export async function replacePacks(expected:PackMap,next:PackMap){
  const client=await db().connect();
  try{
    await client.query('BEGIN');
    const current=await readPacks(client,true);
    const match=await client.query("SELECT value=$1::jsonb AS matches FROM shop_documents WHERE key='wholesale_packs'",[JSON.stringify(expected)]);
    if(!match.rows[0]?.matches)throw new RequestProblem('موجودی یا تنظیمات جین تغییر کرده است. صفحه را دوباره بارگذاری کنید.',409);
    // Retain disabled packs for restoring outstanding reservations; they are not public.
    const merged={...next};
    for(const [id,pack] of Object.entries(current))if(!Object.hasOwn(next,id))merged[id]={...pack,enabled:false};
    await savePacks(client,merged);
    await client.query('COMMIT');
    return merged;
  }catch(error){await client.query('ROLLBACK');throw error;}finally{client.release();}
}
