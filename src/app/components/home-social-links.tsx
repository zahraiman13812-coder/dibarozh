'use client';

import {ArrowUpLeft} from 'lucide-react';
import StoreImage from './store-image';
import {useSiteContent,safeSocialLink} from './site-content';

const networks=[
  {id:'rubika',title:'روبیکا',description:'تازه‌ها و خبرهای دیبارژ را در روبیکا دنبال کنید.',image:'/images/social/rubika.png'},
  {id:'instagram',title:'اینستاگرام',description:'مدل‌ها و استایل‌های تازه دیبارژ در اینستاگرام.',image:'/images/social/instagram.webp'},
] as const;

export default function HomeSocialLinks(){
  const {t,content}=useSiteContent();
  const active=networks.filter(network=>Boolean(content.links[network.id]&&safeSocialLink(network.id,content.links[network.id])));
  if(!active.length)return null;
  return <section className="home-social-links section" aria-label={t('دیبارژ در شبکه‌های اجتماعی')}>
    {active.map(network=>{
      const value=content.links[network.id]??'';
      const href=value&&safeSocialLink(network.id,value)?value:'';
      const children=<><StoreImage src={network.image} alt="" sizes="64px"/><div><h2>{t(network.title)}</h2><p>{t(network.description)}</p><span>{t(href?'ورود به صفحه دیبارژ':'پیوند این شبکه هنوز تنظیم نشده است.')}</span></div>{href&&<ArrowUpLeft size={22} aria-hidden="true"/>}</>;
      const className=`home-social-card home-social-${network.id}`;
      return href?<a className={className} href={href} key={network.id} target="_blank" rel="noopener noreferrer" aria-label={`${t('دیبارژ در')} ${t(network.title)}`}>{children}</a>:<div className={className} key={network.id} aria-disabled="true">{children}</div>;
    })}
  </section>;
}
