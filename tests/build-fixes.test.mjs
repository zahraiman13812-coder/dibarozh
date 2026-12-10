import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,mkdirSync,writeFileSync,readFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {spawnSync} from 'node:child_process';
const script=resolve('scripts/setup-fonts.mjs');
test('font setup migrates existing legacy directory and is repeatable',()=>{
 const cwd=mkdtempSync(join(tmpdir(),'dibaroj-font-test-'));
 try {
  const dir=join(cwd,'public/images/fonts/VazirMatn');mkdirSync(dir,{recursive:true});
  const names=['Thin','ExtraLight','Light','Regular','Medium','SemiBold','Bold','ExtraBold','Black'].map(x=>`Vazirmatn-${x}.woff2`);
  for(const name of names)writeFileSync(join(dir,name),'wOF2-test-fixture');
  const run=()=>spawnSync(process.execPath,[script],{cwd,encoding:'utf8'});
  const first=run();assert.equal(first.status,0,first.stderr);assert.match(first.stdout,/copied 9/);
  for(const name of names)assert.equal(readFileSync(join(cwd,'public/fonts/VazirMatn',name),'utf8'),'wOF2-test-fixture');
  const second=run();assert.equal(second.status,0,second.stderr);assert.match(second.stdout,/all 9 fonts present/);
 } finally {rmSync(cwd,{recursive:true,force:true});}
});
test('font setup fails explicitly when neither directory nor archive exists',()=>{
 const cwd=mkdtempSync(join(tmpdir(),'dibaroj-font-missing-'));
 try{const r=spawnSync(process.execPath,[script],{cwd,encoding:'utf8'});assert.equal(r.status,1);assert.match(r.stderr,/Vazirmatn missing/);}finally{rmSync(cwd,{recursive:true,force:true});}
});


test('font setup recovers missing local font bytes from the project Git history',()=>{
 const cwd=mkdtempSync(join(tmpdir(),'dibaroj-font-git-'));
 try {
  const git=(...args)=>{const r=spawnSync('git',args,{cwd,encoding:'utf8'});assert.equal(r.status,0,r.stderr);};
  git('init','-q');
  git('config','user.email','fixture@example.invalid');git('config','user.name','Test fixture');
  const dir=join(cwd,'public/fonts/VazirMatn');mkdirSync(dir,{recursive:true});
  const names=['Thin','ExtraLight','Light','Regular','Medium','SemiBold','Bold','ExtraBold','Black'].map(x=>`Vazirmatn-${x}.woff2`);
  const bytes=Buffer.from([119,79,70,50,0,10,13,255]);
  for(const name of names)writeFileSync(join(dir,name),bytes);
  git('add','.');git('commit','-qm','original fonts');
  git('rm','-qr','public/fonts/VazirMatn');git('commit','-qm','remove fonts');
  const result=spawnSync(process.execPath,[script],{cwd,encoding:'utf8'});
  assert.equal(result.status,0,result.stderr);assert.match(result.stdout,/restored all 9/);
  for(const name of names)assert.deepEqual(readFileSync(join(dir,name)),bytes);
 } finally {rmSync(cwd,{recursive:true,force:true});}
});
