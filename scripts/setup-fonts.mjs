import {existsSync,readFileSync,mkdirSync,writeFileSync} from 'node:fs';
import {join,basename} from 'node:path';
import {inflateRawSync} from 'node:zlib';
import {spawnSync} from 'node:child_process';
const names=['Thin','ExtraLight','Light','Regular','Medium','SemiBold','Bold','ExtraBold','Black'].map(x=>`Vazirmatn-${x}.woff2`);
const dest='public/fonts/VazirMatn';
const previous='public/images/fonts/VazirMatn';
const validFont=(dir,name)=>{const path=join(dir,name);return existsSync(path)&&readFileSync(path).subarray(0,4).toString()==='wOF2';};
if(names.every(n=>validFont(dest,n))&&!process.argv[2]){console.log('Vazirmatn: all 9 fonts present.');process.exit(0)}
if(!process.argv[2]&&names.every(n=>validFont(previous,n))){mkdirSync(dest,{recursive:true});for(const name of names)writeFileSync(join(dest,name),readFileSync(join(previous,name)));console.log('Vazirmatn: copied 9 existing webfonts from '+previous);process.exit(0)}
const source=process.argv[2]||['VazirMatn(1).zip','VazirMatn.zip'].find(existsSync);
if(!source){
 // Recover only from the user's own Git history. Do not fetch or download fonts.
 // Binary stdout is deliberately not decoded to a string (Windows-safe).
 for(const ref of ['HEAD','origin/main','main','0819a41^','HEAD^']){
  const recovered=names.map(name=>{
   if(validFont(dest,name))return readFileSync(join(dest,name));
   const result=spawnSync('git',['show',`${ref}:${dest}/${name}`],{windowsHide:true,maxBuffer:2*1024*1024});
   return result.status===0&&Buffer.isBuffer(result.stdout)&&result.stdout.subarray(0,4).toString()==='wOF2'?result.stdout:null;
  });
  if(recovered.every(Boolean)){
   mkdirSync(dest,{recursive:true});
   for(let i=0;i<names.length;i++)if(!validFont(dest,names[i]))writeFileSync(join(dest,names[i]),recovered[i]);
   console.log('Vazirmatn: restored all 9 local webfonts from Git.');process.exit(0);
  }
 }
 console.error('Vazirmatn missing. Restore all 9 WOFF2 files in '+dest+' or '+previous+', or put your original project ZIP in the project root as VazirMatn.zip and run npm run setup:fonts. No fonts could be recovered from Git.');process.exit(1);
}
const zip=readFileSync(source);let end=zip.length-22;while(end>=Math.max(0,zip.length-65557)&&zip.readUInt32LE(end)!==0x06054b50)end--;if(end<0||zip.readUInt32LE(end)!==0x06054b50)throw Error('Invalid ZIP');
let pos=zip.readUInt32LE(end+16);const found=new Map();for(let i=0;i<zip.readUInt16LE(end+10);i++){if(zip.readUInt32LE(pos)!==0x02014b50)throw Error('Invalid central directory');const method=zip.readUInt16LE(pos+10),len=zip.readUInt32LE(pos+20),n=zip.readUInt16LE(pos+28),extra=zip.readUInt16LE(pos+30),comment=zip.readUInt16LE(pos+32),offset=zip.readUInt32LE(pos+42),name=basename(zip.subarray(pos+46,pos+46+n).toString('utf8'));pos+=46+n+extra+comment;if(!names.includes(name))continue;const start=offset+30+zip.readUInt16LE(offset+26)+zip.readUInt16LE(offset+28);const raw=zip.subarray(start,start+len);const data=method===0?raw:method===8?inflateRawSync(raw):null;if(!data||data.subarray(0,4).toString()!=='wOF2')throw Error('Invalid font: '+name);found.set(name,data)}
if(names.some(n=>!found.has(n)))throw Error('ZIP does not contain all 9 Vazirmatn webfonts');mkdirSync(dest,{recursive:true});for(const [name,data] of found)writeFileSync(join(dest,name),data);console.log('Vazirmatn: installed 9 local webfonts.');
