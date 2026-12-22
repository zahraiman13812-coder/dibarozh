import type {PaymentStatus} from './orders';
export type CheckoutPaymentOutcome =
  | {kind: 'gateway'; url: string}
  | {kind: 'failed' | 'complete' | 'test' | 'pending'; url: null};
export function checkoutPaymentOutcome(order: {
  paymentStatus?: PaymentStatus;
  isTest?: boolean;
  aqState?: string | null;
  paymentUrl?: string | null;
}): CheckoutPaymentOutcome;
