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
  gatewayFee?: number;
  finalRial?: number|null;
  paymentUrl?: string | null;
  inventoryReleased?: boolean;
};

export const orderStatuses = ['در انتظار پرداخت', 'در انتظار پرداخت آزمایشی', 'ثبت شده', 'در حال آماده‌سازی', 'ارسال شده', 'تحویل شده', 'لغو شده'] as const;
export const paymentLabels: Record<PaymentStatus, string> = {
  legacy: 'بدون سابقه پرداخت آنلاین',
  pending: 'در انتظار پرداخت آزمایشی',
  succeeded: 'پرداخت آزمایشی موفق',
  failed: 'پرداخت آزمایشی ناموفق',
  cancelled: 'پرداخت آزمایشی لغوشده',
  expired: 'مهلت پرداخت پایان یافته',
  refunded: 'سفارش آزمایشی لغو و موجودی آزاد شد',
};

export function orderPaymentLabel(order: Pick<AdminOrder, 'paymentStatus' | 'isTest'>): string {
  if (!order.isTest && order.paymentStatus==='pending') return 'در انتظار پرداخت';
  if (!order.isTest && order.paymentStatus==='cancelled') return 'پرداخت لغو شد';
  if (!order.isTest && order.paymentStatus==='failed') return 'پرداخت ناموفق';
  if (order.paymentStatus === 'succeeded' && !order.isTest) return 'پرداخت موفق';
  return paymentLabels[order.paymentStatus ?? 'legacy'] ?? paymentLabels.legacy;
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
