export function deliveryEnabled(settings,method){
  return !!settings && (method==='post'?settings.postEnabled!==false:method==='pickup'&&settings.pickupEnabled!==false);
}
export function resolveDeliveryMethod(settings,preferred){
  if(deliveryEnabled(settings,preferred))return preferred;
  if(deliveryEnabled(settings,'post'))return 'post';
  if(deliveryEnabled(settings,'pickup'))return 'pickup';
  return null;
}
// Cart totals are estimates before coupon; checkout recalculates on the server.
export function estimateDeliveryFee(settings,method,subtotal){
  if(!deliveryEnabled(settings,method)||!Number.isSafeInteger(subtotal)||subtotal<0)return null;
  if(method==='pickup')return 0;
  if(!Number.isSafeInteger(settings.fee)||settings.fee<0||!Number.isSafeInteger(settings.freeAbove)||settings.freeAbove<0)return null;
  return settings.freeAbove>0&&subtotal>=settings.freeAbove?0:settings.fee;
}
