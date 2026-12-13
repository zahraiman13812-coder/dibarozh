import {isSingleColor,splitColorNames} from "./variants.mjs";
/** Validate initial variants without granting permission to overwrite existing stock. */
export function validInitialStock(rows,sizes){
 if(!Array.isArray(rows)||rows.length>200)return false;
 const keys=new Set();
 return rows.every(row=>{
  if(!row||typeof row!=='object'||!sizes.includes(row.size)||!isSingleColor(row.color)||!Number.isInteger(row.quantity)||row.quantity<0||row.quantity>1000000)return false;
  const key=JSON.stringify([row.size,row.color.trim()]);if(keys.has(key))return false;keys.add(key);return true;
 });
}

/** Parse a positive whole quantity, including Persian and Arabic digits. */
export function initialQuantity(value){
 if(typeof value!=='string')return null;
 const normalized=value.trim().replace(/[\u06f0-\u06f9]/g,c=>String(c.charCodeAt(0)-0x06f0)).replace(/[\u0660-\u0669]/g,c=>String(c.charCodeAt(0)-0x0660));
 if(!/^\d{1,7}$/.test(normalized))return null;
 const quantity=Number(normalized);
 return quantity>0&&quantity<=1000000?quantity:null;
}
export const stockVariantKey=row=>JSON.stringify([row.size,row.color.trim()]);
/** Add quantities to the same variant; editing replaces exactly that row, never another. */
export function mergeInitialStock(rows,draft,sizes,editingKey=null){
 const quantity=initialQuantity(draft.quantity);
 const row={size:draft.size,color:draft.color.trim(),quantity};
 if(quantity===null||!validInitialStock([row],sizes)||!validInitialStock(rows,sizes))return null;
 const key=stockVariantKey(row);
 if(editingKey!==null){
  if(!rows.some(r=>stockVariantKey(r)===editingKey)||rows.some(r=>stockVariantKey(r)===key&&stockVariantKey(r)!==editingKey))return null;
  return rows.map(r=>stockVariantKey(r)===editingKey?row:r);
 }
 const existing=rows.find(r=>stockVariantKey(r)===key);
 const next=existing?rows.map(r=>stockVariantKey(r)===key?{...row,quantity:existing.quantity+quantity}:r):[...rows,row];
 return validInitialStock(next,sizes)?next:null;
}

/** Do not silently discard a partially entered or completed last row on product submission. */
export function resolveInitialStock(rows,draft,sizes,editingKey=null){
 const pending=Boolean(draft.size||draft.quantity.trim()||editingKey!==null);
 return pending?mergeInitialStock(rows,draft,sizes,editingKey):validInitialStock(rows,sizes)?rows:null;
}

/** A legacy combined row can be allocated only to its named colors, conserving stock. */
export function validColorAllocation(source,quantity,allocations){
 const names=splitColorNames(source);
 if(!Number.isInteger(quantity)||quantity<=0||quantity>1000000||!names.length||!Array.isArray(allocations)||allocations.length!==names.length)return false;
 const seen=new Set();let total=0;
 for(const row of allocations){
  if(!row||!names.includes(row.color)||seen.has(row.color)||!Number.isInteger(row.quantity)||row.quantity<0||row.quantity>1000000)return false;
  seen.add(row.color);total+=row.quantity;
 }
 return total===quantity;
}
