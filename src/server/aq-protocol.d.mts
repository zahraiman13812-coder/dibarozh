export type GatewayResult={kind:'created';id:string}|{kind:'paid'|'unpaid'|'rejected'|'uncertain';code:string};
export function validTransaction(id:unknown):id is string;
export function validAmount(amount:unknown):boolean;
export function interpretGateway(method:'create'|'verify',httpStatus:number,data:unknown):GatewayResult;
export function retrySeconds(kind:string,failures:number,elapsed:boolean):number;
