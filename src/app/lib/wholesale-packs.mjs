export function validWholesalePacks(value){
 return !!value && typeof value==='object' && !Array.isArray(value) && Object.keys(value).length<=2000 && Object.entries(value).every(([id,p])=>id.length>0&&id.length<=100&&p&&typeof p==='object'&&typeof p.enabled==='boolean'&&Number.isSafeInteger(p.units)&&p.units>=1&&p.units<=100&&Number.isSafeInteger(p.stock)&&p.stock>=0&&p.stock<=100000&&Number.isSafeInteger(p.price)&&p.price>=1&&p.price<=1000000000&&typeof p.description==='string'&&p.description.length<=1000);
}
export function packQuantityValid(q,stock){return Number.isSafeInteger(q)&&q>=1&&q<=stock;}

export const packSize='جین';
export const packColor='بسته همکاری';
export function wholesaleCartItem(id,qty=1){return {id,kind:'wholesale',size:packSize,color:packColor,qty};}
export function isWholesaleItem(item){return item?.kind==='wholesale';}
export function cartLineKey(item){return JSON.stringify([item.id,item.kind==='wholesale'?'wholesale':'retail',item.size,item.color]);}
export function validCartKind(item){if(!item||typeof item!=='object')return false;return (item.kind===undefined||item.kind==='retail')?item.size!==packSize||item.color!==packColor:item.kind==='wholesale'&&item.size===packSize&&item.color===packColor;}
