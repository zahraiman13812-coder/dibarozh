// Build-time list of packaged assets; uploaded database media uses a separate route.
import {readdirSync,writeFileSync} from 'node:fs';
import {join,relative} from 'node:path';
const root='public/images';
function walk(dir){return readdirSync(dir,{withFileTypes:true}).flatMap(entry=>entry.isDirectory()?walk(join(dir,entry.name)):entry.isFile()&&/\.(webp|png|jpe?g)$/i.test(entry.name)?[join(dir,entry.name)]:[]);}
const images=walk(root).map(path=>'/'+relative('public',path).split('\\').join('/')).sort();
writeFileSync('src/app/lib/static-images.generated.json',JSON.stringify(images,null,2)+'\n');
console.log(`Static image manifest: ${images.length} files.`);
