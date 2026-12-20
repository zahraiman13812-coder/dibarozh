import {db} from './db';
import {RequestProblem} from './http';
import {isUuid} from './validation.mjs';
import {canDeleteInvoice} from '../app/lib/orders';
import type {OrderRow} from './payments';

// A document marker hides only the administrative invoice, without destroying
// payment references, customer history, or inventory accounting. No schema change.
export const visibleAdminInvoiceSql = `((o.aq_state IN ('late_paid','recovered_paid_review') OR (o.aq_state='closed' AND o.aq_transid IS NULL)) OR NOT EXISTS (SELECT 1 FROM shop_documents d WHERE d.key = 'admin_invoice_hidden:' || o.id::text))`;

/** Caller must enforce the owner-only POST permission before invoking this. */
export async function deleteAdminInvoice(id: unknown) {
  if (!isUuid(id) || typeof id !== 'string') throw new RequestProblem('شناسه سفارش نامعتبر است.',400);
  const client = await db().connect();
  try {
    await client.query('BEGIN');
    const result = await client.query<OrderRow>('SELECT * FROM shop_orders WHERE id=$1 FOR UPDATE',[id]);
    const order = result.rows[0];
    if (!order) throw new RequestProblem('فاکتور یافت نشد.',404);
    if (!canDeleteInvoice({status:order.status,paymentStatus:order.payment_status,aqState:order.aq_state,aqTransaction:order.aq_transid})) {
      throw new RequestProblem('فقط فاکتور سفارش تحویل‌شده یا لغوشده با پرداخت تعیین‌تکلیف‌شده قابل حذف است.',409);
    }
    await client.query(`INSERT INTO shop_documents(key,value) VALUES($1,$2::jsonb) ON CONFLICT(key) DO NOTHING`,
      ['admin_invoice_hidden:'+order.id,JSON.stringify({deletedAt:new Date().toISOString(),deletedBy:'owner'})]);
    await client.query('COMMIT');
    return {ok:true};
  } catch(error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {client.release();}
}
