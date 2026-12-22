// Never navigate to a URL supplied by the client or to a non-pending transaction.
export function checkoutPaymentOutcome(order) {
  if (['failed', 'cancelled', 'expired', 'refunded'].includes(order.paymentStatus)) {
    return {kind: 'failed', url: null};
  }
  if (order.paymentStatus === 'succeeded') return {kind: 'complete', url: null};
  if (order.paymentStatus !== 'pending') return {kind: 'pending', url: null};
  if (order.isTest === true) return {kind: 'test', url: null};
  if (order.aqState === 'ready' &&
    typeof order.paymentUrl === 'string' &&
    /^https:\/\/panel\.aqayepardakht\.ir\/startpay\/[A-Za-z0-9_-]{1,160}$/.test(order.paymentUrl) &&
    !/[\r\n]/.test(order.paymentUrl)) {
    return {kind: 'gateway', url: order.paymentUrl};
  }
  return {kind: 'pending', url: null};
}
