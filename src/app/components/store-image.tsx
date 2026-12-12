'use client';
import {useSiteContent} from './site-content';
import Image from 'next/image';
import {useState,type ComponentProps} from 'react';
import {availableImage,fallbackImage} from '../lib/available-image';

const dimensions:Record<string,[number,number]>={
  '/images/maps/balad.webp':[240,240],
  '/images/maps/google-maps.webp':[240,240],
  '/images/maps/neshan.webp':[240,240],

  '/images/banners/hero-always-chic.webp':[1600,900],
  '/images/banners/hero-clothing-accessories.webp':[1600,900],
  '/images/banners/hero-new-arrivals.webp':[1600,900],
  '/images/banners/hero-your-style.webp':[1600,900],
  '/images/banners/desktop-special.webp':[2048,682],
  '/images/banners/desktop-winter.webp':[2048,682],
  '/images/banners/desktop-sale.webp':[2048,682],
  '/images/diba-rozh.png':[1254,1254],
  '/images/banners/special.webp':[1672,941],
  '/images/banners/winter.webp':[1672,941],
  '/images/categories/accessories.webp':[1280,1280],
  '/images/categories/socks.webp':[1280,1280],
  '/images/categories/leather-coat.webp':[1280,1280],
  '/images/categories/jeans.webp':[1280,1280],
  '/images/categories/winter.webp':[1280,1280],
  '/images/categories/shomiz.webp':[1280,1280],
  '/images/categories/fabric-pants.webp':[1280,1280],
  '/images/categories/manto.webp':[1280,1280],
  '/images/categories/jacket.webp':[1280,1280],
  '/images/categories/kat.webp':[1280,1280],
  '/images/categories/homewear.webp':[1280,1280],
  '/images/categories/tshirt.webp':[1280,1280],
  '/images/categories/top.webp':[1280,1280],
  '/images/collections/accessories.webp':[848,1060],
  '/images/social/instagram.png':[207,213],
  '/images/social/instagram.webp':[207,213],
  '/images/social/telegram.png':[225,216],
  '/images/social/bale.png':[202,206],
  '/images/social/rubika.png':[512,512],
};

type Props=Omit<ComponentProps<typeof Image>,'src'|'width'|'height'|'fill'|'sizes'>&{src:string;sizes?:string;resolveOverrides?:boolean};

export default function StoreImage({src,alt,sizes='(max-width: 640px) 50vw, 320px',style,resolveOverrides=true,...props}:Props){
  const {content}=useSiteContent();
  const replacement=resolveOverrides?content.images[src]:undefined;
  const actual=availableImage(replacement)?replacement:availableImage(src)?src:fallbackImage;
  return <ResolvedImage key={actual} actual={actual} original={src} alt={alt} sizes={sizes} style={style} {...props}/>;
}
function ResolvedImage({actual,original,alt,sizes,style,...props}:Omit<Props,'src'|'resolveOverrides'>&{actual:string;original:string}){
  const [failed,setFailed]=useState(false);
  const image=failed?fallbackImage:actual;
  const missing=image===fallbackImage&&original!==fallbackImage;
  const [width,height]=dimensions[image]??dimensions[original]??[800,1000];
  return <Image {...props} alt={missing&&alt?`${alt}؛ تصویر اصلی موجود نیست`:alt} title={missing?'تصویر اصلی موجود نیست':props.title} src={image} width={width} height={height} sizes={sizes} style={style} unoptimized={image.startsWith('/api/media/')||props.unoptimized} onError={event=>{if(image!==fallbackImage)setFailed(true);props.onError?.(event);}}/>;
}
