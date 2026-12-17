import {randomUUID,createHash} from 'node:crypto';
import sharp,{type OutputInfo} from 'sharp';
import {db} from './db';
import {RequestProblem,readLimitedBody} from './http';

export const MAX_IMAGE_BYTES=15*1024*1024;
const MAX_STORED_IMAGE_BYTES=5*1024*1024;
export const MAX_IMAGE_PIXELS=24_000_000;
type MediaRow={id:string;name:string;mime_type:string;width:number;height:number;size:number;created_at:Date|string};
const mediaItem=(row:MediaRow)=>({id:row.id,url:`/api/media/${row.id}`,name:row.name,mimeType:row.mime_type,width:row.width,height:row.height,size:row.size,createdAt:new Date(row.created_at).toISOString()});

export async function listMedia(){
  const result=await db().query<MediaRow>('SELECT id,name,mime_type,width,height,size,created_at FROM shop_media ORDER BY created_at DESC LIMIT 1000');
  return {items:result.rows.map(mediaItem)};
}

export async function uploadMedia(request:Request){
  const contentType=request.headers.get('content-type')||'';
  if(!/^multipart\/form-data\s*;/i.test(contentType))throw new RequestProblem('فایل تصویر را انتخاب کنید.',415);
  const raw=await readLimitedBody(request,MAX_IMAGE_BYTES+65536);
  let form:FormData;
  try{form=await new Response(raw as BodyInit,{headers:{'Content-Type':contentType}}).formData();}
  catch{throw new RequestProblem('ساختار فایل ارسالی معتبر نیست.');}
  const file=form.get('file');
  if(!file||typeof file==='string'||form.getAll('file').length!==1)throw new RequestProblem('یک فایل تصویر انتخاب کنید.');
  if(file.size===0||file.size>MAX_IMAGE_BYTES)throw new RequestProblem('حجم تصویر باید حداکثر ۱۵ مگابایت باشد.',413);
  const allowed:Record<string,string>={'image/jpeg':'jpeg','image/png':'png','image/webp':'webp'};
  if(!allowed[file.type])throw new RequestProblem('فقط تصاویر JPG، PNG و WebP پذیرفته می‌شوند.',415);
  const source=Buffer.from(await file.arrayBuffer());
  const signatureMatches=file.type==='image/png'
    ?source.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10]))
    :file.type==='image/jpeg'
      ?source.length>=3&&source[0]===0xff&&source[1]===0xd8&&source[2]===0xff
      :source.length>=12&&source.toString('ascii',0,4)==='RIFF'&&source.toString('ascii',8,12)==='WEBP';
  if(!signatureMatches)throw new RequestProblem('محتوای فایل با نوع تصویر انتخاب‌شده مطابقت ندارد.');
  let processed:{data:Buffer;info:OutputInfo};
  try{
    const pipeline=sharp(source,{failOn:'warning',limitInputPixels:MAX_IMAGE_PIXELS,animated:false});
    const metadata=await pipeline.metadata();
    if(metadata.format!==allowed[file.type]||!metadata.width||!metadata.height||metadata.width>8000||metadata.height>8000||(metadata.pages??1)>1)throw new Error('Unsupported image');
    // Re-encoding removes supplied metadata and prevents serving the original bytes.
    processed=await pipeline.rotate().resize({width:2400,height:2400,fit:'inside',withoutEnlargement:true}).webp({quality:88,effort:4}).toBuffer({resolveWithObject:true});
  }catch{throw new RequestProblem('تصویر معتبر نیست؛ تصویر ثابت تا ۸۰۰۰ پیکسل و حداکثر ۲۴ مگاپیکسل انتخاب کنید.');}
  if(processed.data.length>MAX_STORED_IMAGE_BYTES)throw new RequestProblem('حجم تصویر پس از پردازش بیش از حد مجاز است.',413);
  const name=file.name.normalize('NFKC').replace(/[\x00-\x1f\x7f/\\]/g,'').slice(0,200)||'تصویر';
  const digest=createHash('sha256').update(processed.data).digest('hex');
  const result=await db().query<MediaRow>('INSERT INTO shop_media(id,name,mime_type,width,height,size,digest,data) VALUES($1,$2,$3,$4,$5,$6,$7,$8) RETURNING id,name,mime_type,width,height,size,created_at',[randomUUID(),name,'image/webp',processed.info.width,processed.info.height,processed.data.length,digest,processed.data]);
  return {item:mediaItem(result.rows[0])};
}
