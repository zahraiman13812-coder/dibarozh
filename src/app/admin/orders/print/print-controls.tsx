'use client';

import {useState} from 'react';
import Link from 'next/link';
import {Printer} from 'lucide-react';

export default function PrintControls({title, count, canPrint = true, kind = 'invoice'}: {title: string; count: string; canPrint?: boolean; kind?: 'invoice'|'labels'}) {
  const [busy, setBusy] = useState(false);
  async function print() {
    setBusy(true);
    try { await document.fonts.ready; window.print(); }
    finally { setBusy(false); }
  }
  return <header className="order-print-controls">
    <div><h1>{title}</h1><p>{count}</p><small>{kind === 'invoice' ? 'کاغذ A5 عمودی' : 'کاغذ A4 عمودی'}، مقیاس ۱۰۰٪؛ سربرگ و پابرگ مرورگر را خاموش کنید. برای فایل PDF، مقصد «ذخیره PDF» را انتخاب کنید.</small></div>
    <div className="order-print-control-actions"><button type="button" className="primary" disabled={busy || !canPrint} onClick={print}><Printer size={18}/>{busy ? 'در حال آماده‌سازی…' : 'چاپ / ذخیره PDF'}</button><Link className="outline" href="/admin?tab=orders">بازگشت به سفارش‌ها</Link></div>
  </header>;
}
