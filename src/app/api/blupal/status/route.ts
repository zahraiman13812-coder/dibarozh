import {session} from '@/server/auth';
import {db} from '@/server/db';
import {isUuid} from '@/server/validation.mjs';
import {reconcile,type BluOrder} from '@/server/blupal';

export async function GET(req:Request){
  const customer=await session('customer');
  if(!customer)return new Response(null,{status:401});
  const id=new URL(req.url).searchParams.get('order');
  if(!isUuid(id))return new Response(null,{status:400});
  const order=(await db().query<BluOrder>('SELECT * FROM shop_orders WHERE customer_id=$1 AND id=$2 AND blu_id IS NOT NULL',[customer,id])).rows[0];
  if(!order)return new Response(null,{status:404});
  try{
    const row=await reconcile(order);
    return Response.json({status:row.payment_status,code:row.tracking_code,mode:row.blu_mode,
      fee:Number(row.blu_fee),total:Number(row.total),final:Number(row.blu_final),
      link:row.payment_status==='pending'?row.blu_link:null},{headers:{'Cache-Control':'private, no-store'}});
  }catch{return new Response(null,{status:503});}
}
