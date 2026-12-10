import {test} from 'node:test';
import assert from 'node:assert/strict';
import {databaseUrl,databaseErrorHint} from '../scripts/load-env.mjs';

test('private Runflare PostgreSQL hostname and encoded password work without a provider-specific TLS suffix',()=>{
 const url='postgresql://shop_user:fake%40test%3Asecret@psql-abc-service:5432/shop_db';
 assert.equal(databaseUrl(url),url);
 assert.equal(databaseUrl(url+'?sslmode=verify-full'),url+'?sslmode=verify-full');
});
test('missing and invalid database URLs fail without echoing the connection string',()=>{
 assert.throws(()=>databaseUrl(''),/DATABASE_URL missing/);
 for(const value of ['postgresql://USER:PASSWORD@HOST:5432/DATABASE','postgresql://user1:p%ZZ@psql-abc-service:5432/shop','postgresql://abc:***@psql-abc-service:5432/shop','postgresql://abc:secret@psql-abc-service:5432/','https://abc:secret@host.example/shop']){
  assert.throws(()=>databaseUrl(value),e=>e.message.startsWith('DATABASE_URL invalid')&&!e.message.includes(value));
 }
});
test('safe diagnostics separate authentication, database selection, and missing schema',()=>{
 for(const code of ['28P01','3D000','42P01','42703','ENOTFOUND','42501']){
  assert.match(databaseErrorHint({code,message:'postgresql://abc:FAKE_PRIVATE_CREDENTIAL@private-host/db'}),new RegExp(code));
  assert.doesNotMatch(databaseErrorHint({code,message:'postgresql://abc:FAKE_PRIVATE_CREDENTIAL@private-host/db'}),/FAKE_PRIVATE_CREDENTIAL|private-host/);
 }
 assert.doesNotMatch(databaseErrorHint({code:'FAKE_PRIVATE_CREDENTIAL',message:'FAKE_PRIVATE_CREDENTIAL'}),/FAKE_PRIVATE_CREDENTIAL/);
});
