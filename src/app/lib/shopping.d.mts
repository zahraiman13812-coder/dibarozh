export function normalize(text:string):string;
export function matchesProduct(name:string,query:string):boolean;
export function outfitCategories(cat:string):string[];
export function recommendSize(cat:string,m:{bust?:number;waist?:number;hip?:number;foot?:number}):string|null;
