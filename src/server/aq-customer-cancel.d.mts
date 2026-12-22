import type {OrderRow} from './payments';
export function canCustomerCancelAq(order: OrderRow | null | undefined): boolean;
export function customerCancelledAq(order: OrderRow | null | undefined): boolean;
