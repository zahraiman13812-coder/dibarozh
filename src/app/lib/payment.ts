import {paymentLabels,type PaymentStatus} from './orders';
export type {PaymentStatus} from './orders';
export const paymentStatusLabels=paymentLabels;
export type PaymentOrder={
  id:string;date:string;createdAt?:string;status:string;isTest:boolean;
  paymentStatus:PaymentStatus;paymentUrl:string|null;paymentReference:string|null;trackingCode:string|null;
  paymentExpiresAt:string|null;paidAt:string|null;inventoryReleased:boolean;
  items:{id:string;name:string;price:number;size:string;color:string;qty:number;kind?:'wholesale';units?:number;packDescription?:string}[];
  subtotal:number;discount:number;shipping:number;total:number;
};
export const cartStorageKey='diba-gallery-store-v1';
export const checkoutRequestKey='diba-checkout-request-v1';
