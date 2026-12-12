export type DeliveryMethod=string;
export type ShippingOption={id:string;name:string;fee:number;freeAbove:number;description:string};
export type Shipping={fee:number;freeAbove:number;description:string;postEnabled?:boolean;pickupEnabled?:boolean;pickupAddress?:string;pickupDescription?:string;customMethods?:ShippingOption[]};
export function validDeliveryMethodId(method:unknown):method is DeliveryMethod;
export function deliveryOptions(settings:Shipping|null):ShippingOption[];
export function deliveryEnabled(settings:Shipping|null,method:unknown):boolean;
export function resolveDeliveryMethod(settings:Shipping|null,preferred:unknown):DeliveryMethod|null;
export function estimateDeliveryFee(settings:Shipping|null,method:DeliveryMethod,subtotal:number):number|null;
