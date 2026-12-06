import type {Metadata} from 'next';
import {siteOrigin} from '../server/storefront';
import './globals.css';
import './uiverse-fields.css';
import './uiverse-buttons.css';
import './order-success.css';
import './navy-theme.css';

export const viewport={width:'device-width',initialScale:1,maximumScale:5};

export const metadata:Metadata={
  metadataBase:siteOrigin(),
  title:'دیبارژ | فروشگاه پوشاک بانوان',
  description:'فروشگاه آنلاین پوشاک بانوان دیبارژ',
  icons:{
    icon:[{url:'/icon.png',type:'image/png'},{url:'/images/diba-rozh.png',type:'image/png'}],
    shortcut:'/icon.png',
    apple:'/apple-icon.png',
  },
};

export default function RootLayout({children}:{children:React.ReactNode}){
  return <html lang="fa" dir="rtl"><body><div className="site-shell">{children}</div></body></html>;
}
