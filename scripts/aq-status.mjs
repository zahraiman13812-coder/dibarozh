import pg from 'pg';
import {databaseUrl,databaseErrorHint} from './load-env.mjs';
let pool;
try{
 pool=new pg.Pool({connectionString:databaseUrl(),max:1,connectionTimeoutMillis:5000});
 const result=await pool.query(`SELECT aq_state,payment_status,count(*)::int AS orders,
 count(*) FILTER(WHERE payment_status='pending' AND payment_expires_at<=now())::int AS overdue,
 min(created_at) AS oldest FROM shop_orders WHERE aq_state IS NOT NULL GROUP BY aq_state,payment_status ORDER BY aq_state`);
 console.table(result.rows);
 const due=await pool.query("SELECT count(*)::int AS due,min(aq_next_check) AS oldest_due FROM shop_orders WHERE aq_state='ready' AND payment_status='pending' AND aq_next_check<=now()");
 console.table(due.rows);
 const attention=await pool.query("SELECT id,tracking_code,aq_state,aq_last_code,created_at FROM shop_orders WHERE aq_state IN ('unknown','late_paid','creating','recovered_paid_review') OR (aq_state='ready' AND payment_status='pending' AND payment_expires_at<=now()) ORDER BY created_at LIMIT 100");
 console.table(attention.rows);
 const worker=await pool.query("SELECT last_started_at,last_finished_at,last_errors,lease_until,coalesce(last_finished_at<now()-interval '3 minutes',true) AS stale FROM shop_aq_poll_control WHERE id");
 console.table(worker.rows);
 const historical=await pool.query("SELECT count(*)::int AS historical_recoveries FROM shop_orders WHERE aq_recovery_only AND aq_state='paid' AND NOT EXISTS (SELECT 1 FROM shop_aq_events e WHERE e.order_id=shop_orders.id AND e.event='owner_approved_recovered_payment')");
 console.table(historical.rows);
 if((process.env.AQAYEPARDAKHT_ENABLED==='true'&&worker.rows[0]?.stale)||historical.rows[0].historical_recoveries||worker.rows[0]?.last_errors||attention.rowCount||due.rows[0].due>0)process.exitCode=2;
}catch(error){console.error('AQ status:',databaseErrorHint(error));process.exitCode=1;}
finally{await pool?.end();}
