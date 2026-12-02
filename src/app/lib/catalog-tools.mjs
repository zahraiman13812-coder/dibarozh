export function toggleComparison(ids,id){return ids.includes(id)?ids.filter(x=>x!==id):ids.length<4?[...ids,id]:ids;}
export function recordVisit(ids,id){return [id,...ids.filter(x=>x!==id)].slice(0,8);}
export function validProduct(p,cats){return !!p&&typeof p.id==='string'&&/^[a-z0-9-]+$/.test(p.id)&&cats.includes(p.cat)&&typeof p.name==='string'&&!!p.name.trim()&&typeof p.desc==='string'&&!!p.desc.trim()&&typeof p.image==='string'&&/^\/images\/[a-zA-Z0-9_./-]+\.(webp|png|jpe?g)$/i.test(p.image)&&!p.image.includes('..')&&Number.isSafeInteger(p.price)&&p.price>0&&typeof p.old==='boolean';}
