import {NextRequest,NextResponse} from 'next/server';
import {db} from '../../../../server/db';
import {isUuid} from '../../../../server/validation.mjs';
export const runtime='nodejs';
export const dynamic='force-dynamic';

export async function GET(request:NextRequest,{params}:{params:Promise<{id:string}>}){
  const {id}=await params;
  const errorHeaders={'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'};
  if(!isUuid(id))return new NextResponse(null,{status:404,headers:errorHeaders});
  try{
    const result=await db().query<{data:Buffer;mime_type:string;digest:string;size:number}>('SELECT data,mime_type,digest,size FROM shop_media WHERE id=$1',[id]);
    const media=result.rows[0];
    if(!media)return new NextResponse(null,{status:404,headers:errorHeaders});
    const etag=`"${media.digest}"`;
    const headers={'Content-Type':media.mime_type,'Cache-Control':'public, max-age=31536000, immutable','X-Content-Type-Options':'nosniff','Content-Security-Policy':"default-src 'none'; sandbox",'Content-Disposition':`inline; filename="${id}.webp"`,ETag:etag};
    if(request.headers.get('if-none-match')?.split(',').map(value=>value.trim()).includes(etag))return new NextResponse(null,{status:304,headers});
    return new NextResponse(new Uint8Array(media.data),{headers:{...headers,'Content-Length':String(media.size)}});
  }catch{
    return new NextResponse(null,{status:503,headers:errorHeaders});
  }
}
