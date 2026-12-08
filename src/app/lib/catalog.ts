export const cats=[
  ["accessories","اکسسوری","accessories.webp"],
  ["socks","جوراب","socks.webp"],
  ["leather-coat","پالتو چرم","leather-coat.webp"],
  ["jeans","شلوار جین","jeans.webp"],
  ["winter","لباس زمستانی","winter.webp"],
  ["shomiz","شومیز","shomiz.webp"],
  ["fabric-pants","شلوار پارچه‌ای","fabric-pants.webp"],
  ["manto","مانتو","manto.webp"],
  ["jacket","کاپشن","jacket.webp"],
  ["kat","کت","kat.webp"],
  ["homewear","لباس خانگی","homewear.webp"],
  ["tshirt","تی‌شرت","tshirt.webp"],
  ["top","تاپ","top.webp"],
] as const;
export const measurementLabels={height:'قد',bust:'دور سینه',chestWidth:'عرض سینه',waist:'دور کمر',hip:'دور باسن',thigh:'دور ران',foot:'طول پا'} as const;
export type Measurement=keyof typeof measurementLabels;
export type SizeRow={size:string;limits:Partial<Record<Measurement,number>>};
export type CatalogProduct={id:string;cat:string;name:string;image:string;price:number;old:boolean;desc:string;previousPrice?:number;images?:string[];fabric?:string;care?:string;modelDetails?:string;video?:string;measurements?:Measurement[];sizeChart?:SizeRow[]};
export function defaultFields(cat:string):Measurement[]{
  return cat==='socks'
    ?['foot']
    :['jeans','fabric-pants'].includes(cat)
      ?['height','waist','hip','thigh']
      :['height','bust','chestWidth','waist','hip','thigh'];
}
export function fieldsFor(p:CatalogProduct){return p.measurements??defaultFields(p.cat);}
export function chartFor(p:CatalogProduct):SizeRow[]{
  if(p.sizeChart)return p.sizeChart;
  if(p.cat==='socks')return [23,23.5,24,24.5,25.5,26,27].map((foot,i)=>({size:(36+i).toLocaleString('fa-IR'),limits:{foot}}));
  if(['jeans','fabric-pants'].includes(p.cat))return Array.from({length:13},(_,i)=>({size:(30+i*2).toLocaleString('fa-IR'),limits:{height:150+i*3,waist:54+i*4,hip:80+i*4,thigh:44+i*2}}));
  return Array.from({length:13},(_,i)=>({size:(30+i*2).toLocaleString('fa-IR'),limits:{height:150+i*3,bust:72+i*4,chestWidth:36+i*2,waist:54+i*4,hip:80+i*4,thigh:44+i*2}}));
}
// No sample products: the admin panel and database supply the real catalog.
export const defaultProducts:CatalogProduct[]=[];
