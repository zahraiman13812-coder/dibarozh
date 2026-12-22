// List test-order identifiers; only permanently delete an explicitly selected,
// already released, local simulated order. Never touch live gateway orders.
import {databaseUrl,databaseErrorHint} from './load-env.mjs';
import {canPurgeTestInvoice} from '../src/app/lib/orders.ts';
const args=process.argv.slice(2);
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const usage='Usage: node scripts/test-invoices.mjs [--delete UUID --confirm]';
const deleting=args.length===3&&args[0]==='--delete'&&uuid.test(args[1])&&args[2]==='--confirm';
if(args.length&&!deleting){
  console.log(usage);
  process.exit(args.length===1&&args[0]==='--help'?0:2);
}
const isSynthetic=row=>canPurgeTestInvoice({
  isTest:row.is_test,externalPayment:Boolean(row.aq_state||row.aq_transid||row.blu_id),
  aqState:row.aq_state,aqTransaction:row.aq_transid,paymentStatus:row.payment_status,
  paymentReference:row.payment_reference,inventoryReleased:row.inventory_released
});
const columns='id,tracking_code,status,is_test,payment_status,payment_reference,inventory_released,aq_state,aq_transid,blu_id';
let pool,client;
try{
  const {default:pg}=await import('pg');
  pool=new pg.Pool({connectionString:databaseUrl(),connectionTimeoutMillis:10000});
  if(!deleting){
    const {rows}=await pool.query('SELECT '+columns+' FROM shop_orders WHERE is_test ORDER BY created_at DESC');
    console.table(rows.map(row=>({id:row.id,tracking_code:row.tracking_code,status:row.status,payment_status:row.payment_status,inventory_released:row.inventory_released,cleanup:isSynthetic(row)?row.inventory_released?'terminal_or_admin':'admin_only':'review_required'})));
    console.log('Read-only list. Use the owner panel for admin_only. Back up the database before deletion.');
  }else{
    client=await pool.connect();
    await client.query('BEGIN');
    await client.query("SET LOCAL lock_timeout='3s'");
    const {rows}=await client.query('SELECT '+columns+' FROM shop_orders WHERE id=$1 AND is_test FOR UPDATE',[args[1]]);
    const row=rows[0];
    if(!row||!isSynthetic(row)||row.inventory_released!==true){
      await client.query('ROLLBACK');
      console.error('Refused: order not found, not a local simulation, or inventory not released. Use the owner panel or review the record.');
      process.exitCode=1;
    }else{
      const result=await client.query('DELETE FROM shop_orders WHERE id=$1 AND is_test AND inventory_released AND aq_state IS NULL AND aq_transid IS NULL AND blu_id IS NULL RETURNING id',[row.id]);
      if(result.rowCount!==1)throw new Error('Deletion guard rejected the order.');
      await client.query('DELETE FROM shop_documents WHERE key=$1',['admin_invoice_hidden:'+row.id]);
      await client.query('COMMIT');
      console.log('Deleted one local test order: '+row.id);
    }
  }
}catch(error){
  if(client)await client.query('ROLLBACK').catch(()=>{});
  console.error(databaseErrorHint(error));process.exitCode=1;
}finally{
  client?.release();
  await pool?.end();
}
