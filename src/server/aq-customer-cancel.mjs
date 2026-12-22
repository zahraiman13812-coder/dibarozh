// A customer may abandon only their own normal, still-reserved real AQ order.
// Eligibility is checked again under the settlement row lock, not trusted from the UI.
export function canCustomerCancelAq(order) {
  return !!order && order.is_test !== true && !order.blu_id &&
    order.aq_state === 'ready' && !!order.aq_transid && !order.aq_recovery_only &&
    order.payment_status === 'pending' && !order.inventory_released &&
    order.status !== 'لغو شده';
}
export function customerCancelledAq(order) {
  return !!order && order.aq_state === 'closed' && order.payment_status === 'cancelled' &&
    order.inventory_released === true;
}
