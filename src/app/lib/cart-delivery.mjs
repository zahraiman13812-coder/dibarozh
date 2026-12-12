export function validDeliveryMethodId(method){return typeof method==='string'&&method===method.trim()&&(/^(post|pickup)$/.test(method)||/^custom-[a-z0-9-]{1,48}$/.test(method));}
export function deliveryOptions(settings){
  if(!settings)return [];
  return [
    ...(settings.postEnabled!==false?[{id:'post',name:'ارسال با پست',fee:settings.fee,freeAbove:settings.freeAbove,description:settings.description||''}]:[]),
    ...(settings.pickupEnabled!==false?[{id:'pickup',name:'تحویل حضوری',fee:0,freeAbove:0,description:settings.pickupDescription||''}]:[]),
    ...(Array.isArray(settings.customMethods)?settings.customMethods:[])
  ];
}
export function deliveryEnabled(settings,method){return validDeliveryMethodId(method)&&deliveryOptions(settings).some(option=>option.id===method);}
export function resolveDeliveryMethod(settings,preferred){
  if(deliveryEnabled(settings,preferred))return preferred;
  return deliveryOptions(settings)[0]?.id??null;
}
// Cart totals are estimates before coupon; checkout recalculates on the server.
export function estimateDeliveryFee(settings,method,subtotal){
  if(!validDeliveryMethodId(method)||!Number.isSafeInteger(subtotal)||subtotal<0)return null;
  const option=deliveryOptions(settings).find(item=>item.id===method);
  if(!option||!Number.isSafeInteger(option.fee)||option.fee<0||!Number.isSafeInteger(option.freeAbove)||option.freeAbove<0)return null;
  return option.freeAbove>0&&subtotal>=option.freeAbove?0:option.fee;
}
