import {timingSafeEqual} from 'node:crypto';
import {pollAq} from '@/server/aqayepardakht';
export const runtime='nodejs';
export const dynamic='force-dynamic';
export async function POST(req:Request){
 const key=process.env.AQ_RECONCILE_SECRET;
 const provided=req.headers.get('authorization')||'';
 const expected=key&&key.length>=32?'Bearer '+key:'';
 if(!expected||provided.length!==expected.length||Buffer.byteLength(provided)!==Buffer.byteLength(expected)||!timingSafeEqual(Buffer.from(provided),Buffer.from(expected)))
  return new Response(null,{status:404,headers:{'Cache-Control':'no-store'}});
 try{const result=await pollAq();return Response.json({ok:result.errors===0,...result},{status:result.errors?503:200,headers:{'Cache-Control':'no-store'}});}
 catch{return Response.json({ok:false},{status:503,headers:{'Cache-Control':'no-store'}});}
}
