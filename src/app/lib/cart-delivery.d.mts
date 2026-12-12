export type DeliveryMethod='post'|'pickup';
export type Shipping={fee:number;freeAbove:number;description:string;postEnabled?:boolean;pickupEnabled?:boolean;pickupAddress?:string;pickupDescription?:string};
export function deliveryEnabled(settings:Shipping|null,method:unknown):boolean;
export function resolveDeliveryMethod(settings:Shipping|null,preferred:unknown):DeliveryMethod|null;
export function estimateDeliveryFee(settings:Shipping|null,method:DeliveryMethod,subtotal:number):number|null;
