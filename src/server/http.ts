export class RequestProblem extends Error {
  constructor(message:string,public status=400){super(message);}
}

/** Count bytes while streaming: Content-Length is optional and untrusted. */
export async function readLimitedBody(request:Pick<Request,'headers'|'body'>,limit:number,timeoutMs=0):Promise<Uint8Array> {
  const declared=Number(request.headers.get('content-length'));
  if(Number.isFinite(declared)&&declared>limit)throw new RequestProblem('حجم درخواست بیش از حد مجاز است.',413);
  const reader=request.body?.getReader();
  if(!reader)return new Uint8Array();
  const chunks:Uint8Array[]=[];
  let size=0;
  let timer:ReturnType<typeof setTimeout>|undefined;
  const deadline=timeoutMs?new Promise<never>((_,reject)=>{timer=setTimeout(()=>{reject(new RequestProblem("مهلت دریافت درخواست تمام شد.",408));void reader.cancel().catch(()=>{});},timeoutMs);}):null;
  try{
    for(;;){
      const {done,value}=await (deadline?Promise.race([reader.read(),deadline]):reader.read());
      if(done)break;
      size+=value.byteLength;
      if(size>limit){void reader.cancel().catch(()=>{});throw new RequestProblem('حجم درخواست بیش از حد مجاز است.',413);}
      chunks.push(value);
    }
  }finally{clearTimeout(timer);reader.releaseLock();}
  const result=new Uint8Array(size);
  let offset=0;
  for(const chunk of chunks){result.set(chunk,offset);offset+=chunk.length;}
  return result;
}

export async function readJsonBody(request:Request,limit=2*1024*1024,timeoutMs=0):Promise<unknown> {
  if(!/^application\/json(?:\s*;|$)/i.test(request.headers.get('content-type')||''))throw new RequestProblem('نوع درخواست باید JSON باشد.',415);
  const bytes=await readLimitedBody(request,limit,timeoutMs);
  try{return JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes));}
  catch{throw new RequestProblem('ساختار درخواست معتبر نیست.');}
}

export function isSameOrigin(request:Request,requestOrigin:string):boolean {
  const origin=request.headers.get('origin');
  if(!origin||request.headers.get('sec-fetch-site')==='cross-site')return false;
  const allowed=new Set<string>();
  // In production only the configured canonical origin is trusted, never a request Host.
  if(process.env.NODE_ENV!=='production')allowed.add(requestOrigin);
  if(process.env.SITE_URL){try{const url=new URL(process.env.SITE_URL);if(['http:','https:'].includes(url.protocol)&&!url.username&&!url.password)allowed.add(url.origin);}catch{/* invalid configuration fails closed */}}
  return allowed.has(origin);
}
