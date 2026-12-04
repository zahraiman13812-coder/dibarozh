import {existsSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
// Shell variables take precedence, followed by .env.local and .env.
for (const name of ['.env.local','.env']) {
  const path=fileURLToPath(new URL('../'+name,import.meta.url));
  if(existsSync(path)) process.loadEnvFile(path);
}
export function databaseUrl(){
  const value=process.env.DATABASE_URL?.trim();
  if(!value) throw new Error('DATABASE_URL missing: create .env.local beside package.json.');
  let parsed;try{parsed=new URL(value)}catch{throw new Error('DATABASE_URL invalid: copy the full PostgreSQL connection string from Neon.');}
  if(!['postgresql:','postgres:'].includes(parsed.protocol)||!parsed.hostname||!parsed.username||!parsed.password||/\*{3,}/.test(parsed.password)||parsed.hostname==='HOST'||parsed.hostname.toLowerCase()==='host'||parsed.username==='USER')throw new Error('DATABASE_URL invalid or placeholder: copy the actual connection string from Neon.');
  return value;
}
