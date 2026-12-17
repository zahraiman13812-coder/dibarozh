import type {Metadata} from 'next';
import {siteOrigin} from '../server/storefront';
import './globals.css';
import './uiverse-fields.css';
import './uiverse-buttons.css';
import './order-success.css';
import './navy-theme.css';
import './form-responsive.css';

export const viewport={width:'device-width',initialScale:1,maximumScale:5,colorScheme:'light' as const};

export const metadata:Metadata={
  metadataBase:siteOrigin(),
  title:'دیبارژ | فروشگاه پوشاک بانوان',
  description:'فروشگاه دیبارژ؛ خرید اینترنتی لباس زنانه و پوشاک بانوان، مشاهده محصولات، سایزبندی و قیمت در فروشگاه آنلاین دیبارژ.',
  applicationName:'فروشگاه دیبارژ',
  keywords:['دیبارژ','فروشگاه دیبارژ','خرید از دیبارژ','پوشاک زنانه دیبارژ','Diba Rozh'],
  icons:{
    icon:[{url:'/icon.png',type:'image/png'},{url:'/favicon.png',type:'image/png'}],
    shortcut:'/icon.png',
    apple:'/apple-icon.png',
  },
};

export default function RootLayout({children}:{children:React.ReactNode}){
  return <html lang="fa" dir="rtl"><body><div className="site-shell">{children}</div></body></html>;
}
