import type {Metadata} from 'next';
import {notFound, redirect} from 'next/navigation';
import {currentStaff,allowed} from '../../../../server/staff-access';
import {readOrdersForPrint} from '../../../../server/order-print';
import {formatFaCurrency, formatFaNumber} from '../../../lib/format';
import {MAX_PRINT_LABELS, displayOrderStatus, orderPaymentLabel, parseOrderPrintRequest, recipientAddress, recipientMethodLabel, shortOrderId, type AdminOrder} from '../../../lib/orders';
import PrintControls from './print-controls';
import './print.css';
import QRCode from './qr-vendor/index.cjs';
function MapQR({url}:{url:string}) {
  const qr=new QRCode(0,0);qr.addData(url);qr.make();const count=qr.getModuleCount();const cells:string[]=[];for(let y=0;y<count;y++)for(let x=0;x<count;x++)if(qr.isDark(y,x))cells.push(`M${x+4} ${y+4}h1v1h-1z`);return <svg className="postal-map-qr" viewBox={`0 0 ${count+8} ${count+8}`} xmlns="http://www.w3.org/2000/svg" role="img" aria-label="کد QR باز کردن موقعیت گیرنده در گوگل مپ"><rect width={count+8} height={count+8} fill="white"/><path d={cells.join('')} fill="black"/></svg>;
}
function mapLink(order:AdminOrder){const d=order.recipient?.delivery;if(d&&typeof d.lat==='number'&&typeof d.lon==='number'&&Number.isFinite(d.lat)&&Number.isFinite(d.lon)&&Math.abs(d.lat)<=90&&Math.abs(d.lon)<=180)return `https://www.google.com/maps/search/?api=1&query=${d.lat},${d.lon}`;const address=recipientAddress(order.recipient);return address?`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address)}`:null;}


export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const metadata: Metadata = {
  title: 'چاپ فاکتور و برچسب سفارش | مدیریت دیبارژ',
  robots: {index: false, follow: false, nocache: true, noarchive: true},
  referrer: 'no-referrer',
};

function displayDate(order: AdminOrder) {
  if (!order.createdAt) return order.date;
  const date = new Date(order.createdAt);
  if (Number.isNaN(date.getTime())) return order.date;
  return new Intl.DateTimeFormat('fa-IR', {dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Tehran'}).format(date);
}

function Invoice({order, storeAddress}: {order: AdminOrder; storeAddress: string}) {
  const subtotal = order.subtotal ?? order.total + (order.discount ?? 0) - (order.shipping ?? 0);
  return <article className="order-invoice" data-invoice-id={order.id}>
    <header className="invoice-header"><div><p className="invoice-brand">دیبارژ</p><h2>{order.isTest ? 'فاکتور سفارش آزمایشی' : 'فاکتور سفارش'}</h2>{storeAddress && <p>{storeAddress}</p>}</div><div className="invoice-identifiers"><strong>سفارش <bdi>#{shortOrderId(order.id)}</bdi></strong><p>{displayDate(order)}</p><span>{displayOrderStatus(order.status)||'—'}</span></div></header>
    {order.isTest && <p className="invoice-test-note">سفارش آزمایشی — هیچ مبلغ واقعی پرداخت نشده است.</p>}
    <section className="invoice-recipient"><h3>مشخصات گیرنده</h3><p>روش دریافت: {recipientMethodLabel(order.recipient)}</p><div className="invoice-recipient-grid"><p><strong>نام:</strong> {order.recipient?.name || order.customer}</p>{order.recipient?.phone && <p><strong>تلفن گیرنده:</strong> <bdi>{order.recipient.phone}</bdi></p>}<p className="invoice-address"><strong>نشانی:</strong> {recipientAddress(order.recipient) || 'ثبت نشده'}</p>{order.recipient?.delivery?.postal && <p><strong>کد پستی:</strong> <bdi>{order.recipient.delivery.postal}</bdi></p>}</div></section>
    <div className="invoice-table-wrap"><table className="invoice-table"><thead><tr><th scope="col">ردیف</th><th scope="col">محصول / شناسه</th><th scope="col">سایز / رنگ</th><th scope="col">تعداد</th><th scope="col">قیمت واحد (تومان)</th><th scope="col">جمع (تومان)</th></tr></thead><tbody>{order.items.map((item, index) => <tr key={`${item.id}-${index}`}><td>{formatFaNumber(index + 1, 0)}</td><td>{item.name || item.id}<small><bdi>{item.id}</bdi></small></td><td>{item.size} / {item.color}{item.packDescription&&<small>{item.packDescription}</small>}</td><td>{formatFaNumber(item.qty, 0)}{item.kind==='wholesale'?' جین':''}</td><td>{typeof item.price === 'number' ? formatFaNumber(item.price, 0) : 'ثبت نشده'}</td><td>{typeof item.price === 'number' ? formatFaNumber(item.price * item.qty, 0) : 'ثبت نشده'}</td></tr>)}</tbody></table></div>
    <div className="invoice-bottom"><section className="invoice-payment"><h3>وضعیت پرداخت</h3><p>{orderPaymentLabel(order)}</p>{order.paymentReference && <p>کد پیگیری: <bdi>{order.paymentReference}</bdi></p>}<small>شناسه کامل سفارش: <bdi>{order.id}</bdi></small></section><dl className="invoice-totals"><div><dt>جمع کالاها</dt><dd>{formatFaCurrency(subtotal)}</dd></div><div><dt>تخفیف</dt><dd>{formatFaCurrency(order.discount ?? 0)}</dd></div><div><dt>هزینه ارسال</dt><dd>{formatFaCurrency(order.shipping ?? 0)}</dd></div>{!!order.gatewayFee&&<div><dt>کارمزد درگاه (سفارش قدیمی)</dt><dd>{formatFaCurrency(order.gatewayFee)}</dd></div>}<div className="invoice-grand-total"><dt>مبلغ کل سفارش</dt><dd>{formatFaCurrency(order.total)}</dd></div></dl></div>
    <footer className="invoice-footnote">مقادیر این فاکتور از اطلاعات ثبت‌شدهٔ سفارش خوانده شده‌اند.{!order.isTest && order.paymentStatus !== 'succeeded' && ' این سند به‌تنهایی تأیید دریافت وجه نیست.'}</footer>
  </article>;
}

function PostalLabel({order, sender}: {order: AdminOrder; sender: {name: string; address: string; phone: string; postal: string}}) {
  const recipient = order.recipient;
  const address = recipientAddress(recipient);
  const mapUrl=mapLink(order);
  return <article className="order-postal-label" data-label-order={order.id}>
    <header className="postal-label-heading"><strong>برچسب ارسال مرسوله | دیبارژ</strong><span>سفارش <bdi dir="ltr">#{shortOrderId(order.id)}</bdi></span></header>
    {order.isTest && <p className="postal-test">سفارش آزمایشی — برای ارسال واقعی استفاده نشود</p>}
    <section className="postal-party"><h2>فرستنده</h2><p><strong>نام:</strong> {sender.name}</p><p><strong>نشانی:</strong> {sender.address || 'نشانی فرستنده تکمیل نشده'}</p><div className="postal-pair"><p><strong>تلفن:</strong> <bdi dir="ltr">{sender.phone || 'ثبت نشده'}</bdi></p><p><strong>کد پستی:</strong> <bdi dir="ltr">{sender.postal || 'ثبت نشده'}</bdi></p></div></section>
    <section className="postal-party postal-recipient"><h2>گیرنده</h2><p><strong>نام:</strong> {recipient?.name || order.customer || 'ثبت نشده'}</p><p><strong>نشانی:</strong> {address || 'نشانی گیرنده ثبت نشده'}</p><div className="postal-pair"><p><strong>تلفن:</strong> <bdi dir="ltr">{recipient?.phone || 'ثبت نشده'}</bdi></p><p><strong>کد پستی:</strong> <bdi dir="ltr">{recipient?.delivery?.postal || 'ثبت نشده'}</bdi></p></div></section>
    {mapUrl&&<div className="postal-map"><MapQR url={mapUrl}/><div><strong>اسکن موقعیت گیرنده</strong><p>برای باز کردن در Google Maps اسکن کنید.</p>{recipient?.delivery?.lat===undefined&&<small>موقعیت تقریبی بر اساس متن نشانی است.</small>}</div></div>}
    <footer className="postal-label-footer"><span>شناسه سفارش: <bdi dir="ltr">{order.id}</bdi></span><span>{formatFaNumber(order.items.reduce((sum,item)=>sum+item.qty*(item.kind==='wholesale'?(item.units??1):1),0),0)} عدد کالا</span></footer>
  </article>;
}

export default async function OrderPrintPage({searchParams}: {searchParams: Promise<Record<string, string | string[] | undefined>>}) {
  const staff = await currentStaff();
  if (!staff) redirect('/admin');
  if (!allowed(staff.role, 'admin/orders', 'GET')) notFound();
  const request = parseOrderPrintRequest(await searchParams);
  if (!request) notFound();
  const data = await readOrdersForPrint(request.ids);
  if (!data) notFound();
  const sender = {
    name: process.env.POSTAL_SENDER_NAME?.trim() || 'فروشگاه دیبارژ',
    address: data.storeAddress,
    phone: process.env.POSTAL_SENDER_PHONE?.trim() || '',
    postal: process.env.POSTAL_SENDER_POSTAL_CODE?.trim() || '',
  };
  const senderReady = Boolean(sender.address && sender.phone && /^\d{10}$/.test(sender.postal));
  const recipientsReady = data.orders.every(order => Boolean(order.recipient?.method!=='pickup' && order.recipient?.name && order.recipient.phone && recipientAddress(order.recipient) && /^\d{10}$/.test(order.recipient.delivery?.postal || '')));
  const labelCount = data.orders.length;
  const paymentSafe = data.orders.every(order=>!order.externalPayment||(order.paymentStatus==='succeeded'&&order.status!=='لغو شده'&&order.aqState!=='late_paid'&&order.aqState!=='recovered_paid_review'));
  const labelsAllowed = labelCount <= MAX_PRINT_LABELS && paymentSafe;
  const invoices = request.kind === 'invoice';
  return <main className={`order-print-document ${invoices ? 'print-invoices' : 'print-labels'}`}>
    <PrintControls title={invoices ? 'پیش‌نمایش فاکتور سفارش‌ها' : 'پیش‌نمایش برچسب پستی سفارش‌ها'} count={`${formatFaNumber(data.orders.length, 0)} سفارش${invoices ? '' : ` · ${formatFaNumber(labelCount, 0)} برچسب (یک برچسب برای هر سفارش)`}`} canPrint={invoices || (labelsAllowed && senderReady && recipientsReady)} kind={invoices ? 'invoice' : 'labels'}/>
    {!invoices && (!senderReady || !recipientsReady) && <p className="print-limit-error" role="alert">اطلاعات پستی ناقص است. نشانی فرستنده را در تنظیمات تماس منتشر کنید و POSTAL_SENDER_PHONE و POSTAL_SENDER_POSTAL_CODE را در متغیرهای محیطی تنظیم کنید. نام، تلفن، نشانی و کد پستی ۱۰ رقمی گیرنده نیز باید در سفارش ثبت شده باشد. چاپ تا تکمیل اطلاعات غیرفعال است.</p>}
    {invoices ? data.orders.map(order => <Invoice order={order} storeAddress={data.storeAddress} key={order.id}/>) : !paymentSafe ? <p className="print-limit-error" role="alert">برای سفارش دارای پرداخت بلاتکلیف، لغوشده یا بازپرداخت‌شده برچسب پستی صادر نمی‌شود.</p> : !labelsAllowed ? <p className="print-limit-error" role="alert">تعداد برچسب‌ها بیشتر از {formatFaNumber(MAX_PRINT_LABELS, 0)} است. تعداد سفارش‌های انتخابی را کاهش دهید و دوباره چاپ کنید.</p> : <div className="product-label-grid">{data.orders.map(order => <PostalLabel key={order.id} order={order} sender={sender}/>)}</div>}
  </main>;
}
