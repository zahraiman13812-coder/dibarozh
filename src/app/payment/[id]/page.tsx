import type {Metadata} from 'next';
import {notFound} from 'next/navigation';
import TestPaymentPage from '../../components/test-payment-page';
import {loadStorefront} from '../../../server/storefront';
import {canTestCheckout} from '../../../server/test-checkout.mjs';
import {isUuid} from '../../../server/validation.mjs';

export const dynamic='force-dynamic';
export const metadata:Metadata={title:'پرداخت آزمایشی | دیبارژ',robots:{index:false,follow:false}};

export default async function PaymentRoute({params}:{params:Promise<{id:string}>}){
  const {id}=await params;
  if(!isUuid(id)||!canTestCheckout(true))notFound();
  const snapshot=await loadStorefront();
  return <TestPaymentPage orderId={id} initialContent={snapshot.content}/>;
}
