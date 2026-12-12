export function cleanSupportMessage(value){
 if(typeof value!=='string'||value.includes('\0'))return null;
 const body=value.trim();
 return body.length>=1&&body.length<=2000?body:null;
}
export function supportCursor(value){
 if(value===null||value===undefined)return null;
 if(typeof value!=='string'||!/^([1-9][0-9]{0,18})$/.test(value)||BigInt(value)>9223372036854775807n)return false;
 return value;
}
export function supportPage(value){
 if(value===null||value===undefined)return 0;
 if(typeof value!=='string'||!/^\d{1,4}$/.test(value)||Number(value)>1000)return null;
 return Number(value);
}
