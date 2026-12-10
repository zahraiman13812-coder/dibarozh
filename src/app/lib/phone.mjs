export function asciiDigits(value){return value.replace(/[\u06f0-\u06f9]/g,c=>String(c.charCodeAt(0)-0x06f0)).replace(/[\u0660-\u0669]/g,c=>String(c.charCodeAt(0)-0x0660));}
export function normalizePhone(value){
  if(typeof value!=='string'||value.length>60)return null;
  const phone=asciiDigits(value.trim()).replace(/[\s()-]/g,'').replace(/^(?:\+98|0098|98)(?=9)/,'0');
  return /^09[0-9]{9}$/.test(phone)?phone:null;
}
