import {createHash} from 'node:crypto';
import {cartLineKey,validCartKind} from '../app/lib/wholesale-packs.mjs';
import {cleanDelivery} from './validation.mjs';
const trim=s=>typeof s==='string'?s.trim():'';
// Input already bounded by HTTP parser. Only semantically relevant fields enter the digest.
export function checkoutIntent(items,coupon,recipient){
 if(!Array.isArray(items)||items.length<1||items.length>100)return null;
 const lines=new Map();
 for(const item of items){
  if(!item||typeof item.id!=='string'||item.id.length>200||typeof item.size!=='string'||item.size.length>40||typeof item.color!=='string'||item.color.length>60||!validCartKind(item)||!Number.isInteger(item.qty)||item.qty<1||item.qty>100)return null;
  const key=cartLineKey(item),qty=(lines.get(key)||0)+item.qty;
  if(qty>100)return null;
  lines.set(key,qty);
 }
 if(coupon!=null&&typeof coupon!=='string')return null;
 const delivery=cleanDelivery(recipient.delivery);
 return createHash('sha256').update(JSON.stringify({
  lines:[...lines].sort(([a],[b])=>a<b?-1:a>b?1:0),coupon:trim(coupon).toUpperCase(),
  recipient:{name:trim(recipient.name),phone:trim(recipient.phone),address:trim(recipient.address),method:recipient.method??'post',delivery}
 })).digest('hex');
}
