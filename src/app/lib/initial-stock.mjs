/** Validate initial variants without granting permission to overwrite existing stock. */
export function validInitialStock(rows,sizes){
 if(!Array.isArray(rows)||rows.length>200)return false;
 const keys=new Set();
 return rows.every(row=>{
  if(!row||typeof row!=='object'||!sizes.includes(row.size)||typeof row.color!=='string'||!row.color.trim()||row.color.length>60||!Number.isInteger(row.quantity)||row.quantity<0||row.quantity>1000000)return false;
  const key=JSON.stringify([row.size,row.color.trim()]);if(keys.has(key))return false;keys.add(key);return true;
 });
}
