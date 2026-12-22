export type PaymentStatus = 'legacy' | 'pending' | 'succeeded' | 'failed' | 'cancelled' | 'expired' | 'refunded';

export type OrderItem = {
  id: string;
  name?: string;
  price?: number;
  qty: number;
  size: string;
  color: string;
  kind?: 'wholesale';
  units?: number;
  packDescription?: string;
};

export type OrderRecipient = {
  name?: string;
  phone?: string;
  address?: string;
  method?: string;
  methodLabel?: string;
  delivery?: {province?: string; city?: string; kind?: string; district?: string; street?: string; alley?: string; lat?: number; lon?: number; postal?: string; unit?: string};
};

export type AdminOrder = {
  id: string;
  date: string;
  createdAt?: string;
  customer: string;
  items: OrderItem[];
  recipient?: OrderRecipient;
  subtotal?: number;
  discount?: number;
  shipping?: number;
  total: number;
  status?: string;
  isTest?: boolean;
  paymentStatus?: PaymentStatus;
  paymentReference?: string | null;
  trackingCode?: string | null;
  paymentExpiresAt?: string | null;
  paidAt?: string | null;
  externalPayment?: boolean;
  aqTransaction?: string | null;
  aqState?: string | null;
  gatewayFee?: number;
  finalRial?: number|null;
  paymentUrl?: string | null;
  inventoryReleased?: boolean;
};

// Display-only statuses: the database/payment workflow retains pending states.
export const orderStatuses = ['ثبت شده', 'ارسال شده', 'تحویل شده', 'لغو شده'] as const;
export const paymentResultLabels = {succeeded:'پرداخت موفق', failed:'پرداخت ناموفق'} as const;
export function paymentResult(status?: PaymentStatus): keyof typeof paymentResultLabels | null {
  if(status==='succeeded')return 'succeeded';
  if(status==='failed'||status==='cancelled'||status==='expired'||status==='refunded')return 'failed';
  return null; // No confirmed outcome: never mislabel a pending or legacy order.
}
export const paymentLabels: Record<PaymentStatus, string> = {
  legacy:'—', pending:'—', succeeded:paymentResultLabels.succeeded,
  failed:paymentResultLabels.failed, cancelled:paymentResultLabels.failed,
  expired:paymentResultLabels.failed, refunded:paymentResultLabels.failed,
};
export function orderPaymentLabel(order: Pick<AdminOrder, 'paymentStatus' | 'isTest' | 'aqState'>): string {
  if(order.aqState==='recovered_paid_review')return 'پرداخت بازیابی‌شده؛ نیازمند تطبیق مالی';
  if(order.aqState==='late_paid')return 'پرداخت دیرهنگام؛ نیازمند بررسی';
  if(order.aqState==='refunded')return 'بازپرداخت ثبت‌شده';
  const result=paymentResult(order.paymentStatus);
  return result?paymentResultLabels[result]:'—';
}
export function displayOrderStatus(status?: string): string {
  // Keep existing orders visible under the remaining registered status.
  const value=status==='در حال آماده‌سازی'?'ثبت شده':status??'ثبت شده';
  return orderStatuses.some(item=>item===value)?value:'';
}
export function newPaidOrderCount(orders: Pick<AdminOrder,'status'|'paymentStatus'|'isTest'>[]): number {
  return orders.filter(order=>!order.isTest&&order.status==='ثبت شده'&&order.paymentStatus==='succeeded').length;
}

/** Only real, confirmed, non-cancelled sales belong in the dashboard. */
export function dashboardPaidOrders<T extends Pick<AdminOrder,'isTest'|'paymentStatus'|'status'>>(orders: T[]): T[] {
  return orders.filter(order => !order.isTest && order.paymentStatus === 'succeeded' && order.status !== 'لغو شده' && order.status !== 'نیازمند بررسی پرداخت');
}

type InvoiceState = Pick<AdminOrder,'status'|'paymentStatus'|'aqState'|'aqTransaction'|'isTest'|'externalPayment'|'paymentReference'|'inventoryReleased'>;

/** Only explicitly local, synthetic payments may be permanently purged. */
export function canPurgeTestInvoice(order: InvoiceState): boolean {
  if(order.isTest!==true || order.externalPayment!==false || order.aqState || order.aqTransaction || typeof order.inventoryReleased!=='boolean')return false;
  const syntheticReference=typeof order.paymentReference==='string' && /^TEST-[0-9A-F]{20}$/.test(order.paymentReference);
  const noReference=order.paymentReference===null;
  switch(order.paymentStatus){
    case 'pending':return noReference && !order.inventoryReleased;
    case 'succeeded':return syntheticReference && !order.inventoryReleased;
    case 'refunded':return syntheticReference && order.inventoryReleased;
    case 'failed':case 'cancelled':case 'expired':return noReference && order.inventoryReleased;
    default:return false;
  }
}

/** Real pending payments and unfinished orders must stay visible for fulfillment. */
export function canDeleteInvoice(order: InvoiceState): boolean {
  return canPurgeTestInvoice(order)||canHideInvoice(order);
}

export function canHideInvoice(order: InvoiceState): boolean {
  return !(order.aqState==='closed'&&!order.aqTransaction) && order.aqState!=='late_paid' && order.aqState!=='recovered_paid_review' && order.paymentStatus !== 'pending' && (order.status === 'تحویل شده' || order.status === 'لغو شده');
}

export const shortOrderId = (id: string) => id.slice(0, 8).toUpperCase();
export const recipientMethodLabel = (recipient?: OrderRecipient) => recipient?.methodLabel || (recipient?.method==='pickup'?'تحویل حضوری':recipient?.method==='post'||!recipient?.method?'ارسال با پست':recipient.method);
export const recipientAddress = (recipient?: OrderRecipient) => [recipient?.delivery?.province, recipient?.delivery?.city, recipient?.delivery?.district, recipient?.delivery?.street, recipient?.delivery?.alley, recipient?.address, recipient?.delivery?.unit ? `پلاک / واحد ${recipient.delivery.unit}` : ''].filter(Boolean).join('، ');

export const MAX_PRINT_ORDERS = 50;
export const MAX_PRINT_LABELS = 1000;
export type PrintKind = 'invoice' | 'labels';

/** Treat print URLs as untrusted input; identifiers are never interpolated into SQL. */
export function parseOrderPrintRequest(query: Record<string, string | string[] | undefined>): {ids: string[]; kind: PrintKind} | null {
  if (typeof query.ids !== 'string' || typeof query.kind !== 'string' || !['invoice', 'labels'].includes(query.kind)) return null;
  if (query.ids.length > MAX_PRINT_ORDERS * 37) return null;
  const ids = query.ids.split(',');
  if (!ids.length || ids.length > MAX_PRINT_ORDERS || ids.some(id => !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id))) return null;
  return {ids: [...new Set(ids.map(id => id.toLowerCase()))], kind: query.kind as PrintKind};
}

export function orderPrintUrl(ids: string[], kind: PrintKind): string {
  return `/admin/orders/print?${new URLSearchParams({ids: ids.join(','), kind}).toString()}`;
}
