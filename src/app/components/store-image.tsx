'use client';
import {useSiteContent} from './site-content';
import Image from 'next/image';
import type {ComponentProps} from 'react';
import {isImagePath} from '../lib/media-path';

const dimensions:Record<string,[number,number]>={
  '/images/maps/balad.webp':[240,240],
  '/images/maps/google-maps.webp':[240,240],
  '/images/maps/neshan.webp':[240,240],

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
  const actual=isImagePath(replacement)?replacement:isImagePath(src)?src:'/images/diba-rozh.png';
  const normalized=actual.startsWith('/')?actual:(actual.includes('/images/')?actual.slice(actual.indexOf('/images/')):actual);
  const [width,height]=dimensions[normalized]??dimensions[actual]??dimensions[src]??[800,1000];
  return <Image {...props} alt={alt} src={actual} width={width} height={height} sizes={sizes} style={style} unoptimized={actual.startsWith('/api/media/')||props.unoptimized}/>;
}
