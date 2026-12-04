import type {Metadata} from 'next';
import './globals.css';
import './uiverse-fields.css';
import './uiverse-buttons.css';
import './order-success.css';
import MoltenMetal from '@/components/core/MoltenMetal';

export const metadata:Metadata={
  title:'دیبارژ | فروشگاه پوشاک بانوان',
  description:'فروشگاه آنلاین پوشاک بانوان دیبارژ',
  icons:{
    icon:[{url:'/icon.png',type:'image/png'},{url:'/images/diba-rozh.png',type:'image/png'}],
    shortcut:'/icon.png',
    apple:'/apple-icon.png',
  },
};

export default function RootLayout({children}:{children:React.ReactNode}){
  return <html lang="fa" dir="rtl"><body><MoltenMetal colors={['#9f446a','#d47d8c']} coreColor="#d47d8c" backgroundColor="#ffffff" speed={0.35} scale={4} detail={3} glow={1.6} thickness={1} haze={0.75} mouseInteraction flareOnClick offsetX={-0.32} offsetY={-0.38} drift={0.45} mouseStrength={0.22}/><div className="site-shell">{children}</div></body></html>;
}
