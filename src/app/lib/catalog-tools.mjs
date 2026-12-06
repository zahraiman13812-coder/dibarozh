export function toggleComparison(ids,id){return ids.includes(id)?ids.filter(x=>x!==id):ids.length<4?[...ids,id]:ids;}
export function recordVisit(ids,id){return [id,...ids.filter(x=>x!==id)].slice(0,8);}
export function isSafeImageSource(value){
 return typeof value==='string'&&value.length<=500&&(
  /^\/images\/[a-zA-Z0-9_./-]+\.(webp|png|jpe?g)$/i.test(value)&&!value.includes('..')||
  /^\/api\/media\/[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(value)
 );
}
export function validProduct(p,cats){
 return !!p&&typeof p==='object'&&!Array.isArray(p)&&
  typeof p.id==='string'&&/^[a-z0-9-]{1,100}$/.test(p.id)&&cats.includes(p.cat)&&
  typeof p.name==='string'&&!!p.name.trim()&&p.name.length<=200&&
  typeof p.desc==='string'&&!!p.desc.trim()&&p.desc.length<=10000&&
  isSafeImageSource(p.image)&&Number.isSafeInteger(p.price)&&p.price>0&&p.price<=1000000000&&typeof p.old==='boolean';
}
