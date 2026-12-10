export type InitialStock={size:string;color:string;quantity:number};
export function validInitialStock(rows:unknown,sizes:string[]):rows is InitialStock[];
