import {existsSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
// Host environment variables take precedence, followed by .env.local and .env.
for (const name of ['.env.local','.env']) {
  const path=fileURLToPath(new URL('../'+name,import.meta.url));
  if(existsSync(path)) process.loadEnvFile(path);
}
export function databaseUrl(raw=process.env.DATABASE_URL){
  const value=raw?.trim();
  if(!value) throw new Error('DATABASE_URL missing: set it in the application environment (Runflare Secrets) or .env.local.');
  const invalid=()=>new Error('DATABASE_URL invalid or placeholder: use the PostgreSQL connection details from your database provider.');
  let parsed;
  try{parsed=new URL(value);}catch{throw invalid();}
  if(!['postgresql:','postgres:'].includes(parsed.protocol)||!parsed.hostname||!parsed.username||!parsed.password||!parsed.pathname||parsed.pathname==='/'||parsed.hash||parsed.hostname.toLowerCase()==='host'||/\*{3,}/.test(parsed.password))throw invalid();
  try{decodeURIComponent(parsed.username);decodeURIComponent(parsed.password);decodeURIComponent(parsed.pathname);}catch{throw invalid();}
  return value;
}
// Report only known error codes, never a connection URL, password, or raw driver error.
export function databaseErrorHint(error){
  if(error instanceof Error&&error.message.startsWith('DATABASE_URL '))return error.message;
  const hints={
    ENOTFOUND:'ENOTFOUND: check the internal database hostname and that both services are in the same project.',
    EAI_AGAIN:'EAI_AGAIN: internal hostname lookup failed; check database status and service network.',
    ECONNREFUSED:'ECONNREFUSED: check database status, internal host and port (usually 5432).',
    ETIMEDOUT:'ETIMEDOUT: check database availability and internal network.',
    '28P01':'28P01: PostgreSQL username or password rejected; check your secret and URL encoding.',
    '28000':'28000: PostgreSQL access rejected; check user permissions and connection policy.',
    '3D000':'3D000: the named database does not exist; check the database name, not the service name.',
    '42P01':'42P01: a required table is missing; check the selected database and migrate after backup.',
    '42703':'42703: a required column is missing; check schema version and migrate after backup.',
    '42501':'42501: PostgreSQL permissions are insufficient for this operation.',
    'ERR_MODULE_NOT_FOUND':'ERR_MODULE_NOT_FOUND: install the project dependencies with npm ci.',
    'SELF_SIGNED_CERT_IN_CHAIN':'SELF_SIGNED_CERT_IN_CHAIN: check the PostgreSQL TLS configuration and trusted CA.',
    'UNABLE_TO_VERIFY_LEAF_SIGNATURE':'UNABLE_TO_VERIFY_LEAF_SIGNATURE: check the PostgreSQL TLS certificate chain.',
    'ERR_TLS_CERT_ALTNAME_INVALID':'ERR_TLS_CERT_ALTNAME_INVALID: check the PostgreSQL TLS hostname.'
  };
  if(Object.hasOwn(hints,error?.code))return hints[error.code];
  if(error?.message==='The server does not support SSL connections')return 'PostgreSQL does not support SSL on this endpoint; check the provider TLS instructions and use the private service endpoint.';
  return 'Database operation failed: check service availability, connection configuration and provider logs (do not share credentials).';
}
