import {db} from '@/server/db';
import {readLimitedBody} from '@/server/http';
import {bluMode,reconcile,type BluOrder} from '@/server/blupal';

export async function POST(req:Request){
  let notice;
  try{notice=JSON.parse(new TextDecoder().decode(await readLimitedBody(req,16384)));}
  catch{return new Response(null,{status:400});}
  if(!bluMode()||notice?.event!=='payment.completed'||notice.mode!==bluMode()||
     notice.status!=='PAID'||!Number.isSafeInteger(notice.invoice_id))
    return new Response(null,{status:400});
  try{
    const row=(await db().query<BluOrder>('SELECT * FROM shop_orders WHERE blu_id=$1 AND blu_mode=$2',[notice.invoice_id,notice.mode])).rows[0];
    if(!row||Number(row.total)*10!==notice.amount||Number(row.blu_final)!==notice.final_amount)
      return new Response(null,{status:400});
    if((await reconcile(row)).payment_status!=='succeeded')return new Response(null,{status:503});
    return Response.json({received:true});
  }catch{return new Response(null,{status:503});}
}
