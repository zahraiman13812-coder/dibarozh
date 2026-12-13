import {db, readDocument} from './db';
import {expirePendingPayments, orderShape, type OrderRow} from './payments';
import {MAX_PRINT_ORDERS, type AdminOrder} from '../app/lib/orders';
import {visibleAdminInvoiceSql} from './order-invoice-delete';

/** Called only after the print page has checked the administrator session. */
export async function readOrdersForPrint(ids: string[]) {
  if (!ids.length || ids.length > MAX_PRINT_ORDERS) return null;
  await expirePendingPayments();
  const result = await db().query<OrderRow>(`SELECT o.* FROM shop_orders o WHERE o.id = ANY($1::uuid[]) AND ${visibleAdminInvoiceSql}`, [ids]);
  if (result.rows.length !== ids.length) return null;
  const rows = new Map(result.rows.map(row => [row.id, orderShape(row) as AdminOrder]));
  const contact = await readDocument<{address?: string; published?: boolean}>('store_contact', {});
  return {orders: ids.map(id => rows.get(id)!), storeAddress: contact.published ? contact.address ?? '' : ''};
}
