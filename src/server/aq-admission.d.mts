export function createAdmission(options:{concurrency:number;burst:number;perMinute:number;now?:()=>number}):()=>null|(()=>void);
export function admit(kind:'callback'|'order'|'quote'):null|(()=>void);
export function admitPoll():null|(()=>void);
