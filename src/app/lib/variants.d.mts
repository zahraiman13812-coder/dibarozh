export type StockRow={product_id:string;size:string;color:string;quantity:number};
export type Variant={size:string;color:string};
export const standardSizes:string[];
export const inventorySizes:string[];
export function availableVariants(rows:StockRow[],id:string):StockRow[];
export function variantSizes(rows:StockRow[]):string[];
export function variantColors(rows:StockRow[],size?:string):string[];
export function chooseVariant(rows:StockRow[],preferred?:Variant|null):Variant;
