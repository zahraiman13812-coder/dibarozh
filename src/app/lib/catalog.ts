export const cats=[["kat", "کت", "kat.webp"], ["sneakers", "کتونی", "sneakers.webp"], ["winter", "لباس زمستانی", "winter.webp"], ["jeans", "شلوار جین", "jeans.webp"], ["fabric-pants", "شلوار پارچه‌ای", "fabric-pants.webp"], ["shomiz", "شومیز", "shomiz.webp"], ["set", "ست", "set.webp"]];
export const measurementLabels={height:'قد',bust:'دور سینه',chestWidth:'عرض سینه',waist:'دور کمر',hip:'دور باسن',thigh:'دور ران',foot:'طول پا'} as const;
export type Measurement=keyof typeof measurementLabels;
export type SizeRow={size:string;limits:Partial<Record<Measurement,number>>};
export type CatalogProduct={id:string;cat:string;name:string;image:string;price:number;old:boolean;desc:string;previousPrice?:number;images?:string[];fabric?:string;care?:string;modelDetails?:string;video?:string;measurements?:Measurement[];sizeChart?:SizeRow[]};
export function defaultFields(cat:string):Measurement[]{return cat==='sneakers'?['foot']:['jeans','fabric-pants'].includes(cat)?['height','waist','hip','thigh']:['height','bust','chestWidth','waist','hip','thigh'];}
export function fieldsFor(p:CatalogProduct){return p.measurements??defaultFields(p.cat);}
export function chartFor(p:CatalogProduct):SizeRow[]{return p.sizeChart??(p.cat==='sneakers'?[23,23.5,24,24.5,25.5,26,27].map((foot,i)=>({size:(36+i).toLocaleString('fa-IR'),limits:{foot}})):Array.from({length:13},(_,i)=>({size:(30+i*2).toLocaleString('fa-IR'),limits:{height:150+i*3,bust:72+i*4,chestWidth:36+i*2,waist:54+i*4,hip:80+i*4,thigh:44+i*2}})));}
export const defaultProducts:CatalogProduct[]=cats.flatMap((c,i)=>[0,1].map((v)=>({id:`${c[0]}-${v+1}`,cat:c[0],name:`${c[1]} ${v?'مدل کلاسیک':'مدل ویژه دیبارژ'}`,image:`/images/categories/${c[2]}`,price: (i<2? 2490000:1190000)+v*350000+(i+1)*30000,old:v===0,desc:'طراحی شیک و کاربردی برای استایل روزمره و رسمی. تصویر و مشخصات این محصول نمایشی است.'})));

