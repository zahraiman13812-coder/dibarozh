export type InitialStock={size:string;color:string;quantity:number};
export function validInitialStock(rows:unknown,sizes:string[]):rows is InitialStock[];
export type InitialStockDraft={size:string;color:string;quantity:string};
export function initialQuantity(value:unknown):number|null;
export function stockVariantKey(row:Pick<InitialStock,'size'|'color'>):string;
export function mergeInitialStock(rows:InitialStock[],draft:InitialStockDraft,sizes:string[],editingKey?:string|null):InitialStock[]|null;
export function resolveInitialStock(rows:InitialStock[],draft:InitialStockDraft,sizes:string[],editingKey?:string|null):InitialStock[]|null;
export function validColorAllocation(source:unknown,quantity:unknown,allocations:unknown):allocations is {color:string;quantity:number}[];
