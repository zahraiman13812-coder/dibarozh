import Link from 'next/link';
import {loadStorefront} from '../server/storefront';
export default async function NotFound(){
  const {content}=await loadStorefront();
  const t=(text:string)=>content.pageTexts?.['not-found']?.[text]??content.texts[text]??text;
  return <main className="container" style={{paddingBlock:80,textAlign:'center'}}><h1>{t('صفحه پیدا نشد')}</h1><p>{t('صفحه یا محصول موردنظر پیدا نشد.')}</p><Link className="primary" href="/shop">{t('رفتن به فروشگاه')}</Link></main>;
}
