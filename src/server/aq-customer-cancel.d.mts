import type {OrderRow} from './payments';
export function canCustomerCancelAq(order: OrderRow | null | undefined): boolean;
export function customerCancelledAq(order: OrderRow | null | undefined): boolean;
export function canAutoExpireAq(order: (OrderRow & {auto_expired?:boolean;elapsed?:boolean}) | null | undefined): boolean;
