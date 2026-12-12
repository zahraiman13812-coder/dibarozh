export function activeCategories<T extends {active?:boolean}>(categories:T[]):T[];
export function visibleCatalog<T extends {cat:string}>(products:T[],categories:{id:string;active?:boolean}[]):T[];
export function categoriesCoverCatalog(products:{cat:string}[],categories:{id:string}[]):boolean;
