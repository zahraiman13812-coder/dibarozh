export function smsConfig(env?:NodeJS.ProcessEnv):{key:string;bodyId:number};
export function sendPatternOtp(to:string,code:string,options?:{env?:NodeJS.ProcessEnv;fetcher?:typeof fetch}):Promise<void>;
