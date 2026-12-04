'use client';
import {useSiteContent} from './site-content';
import Image from 'next/image';
import type { ComponentProps } from 'react';

const dimensions: Record<string, [number, number]> = {
  "/images/banners/desktop-special.webp": [2048, 682],
  "/images/banners/desktop-winter.webp": [2048, 682],
  "/images/banners/desktop-sale.webp": [2048, 682],

  "/images/diba-rozh.png": [
    1254,
    1254
  ],
  "/images/banners/special.webp": [
    1672,
    941
  ],
  "/images/banners/winter.webp": [
    1672,
    941
  ],
  "/images/categories/set.webp": [
    848,
    1060
  ],
  "/images/categories/sneakers.webp": [
    848,
    1060
  ],
  "/images/categories/jeans.webp": [
    848,
    1060
  ],
  "/images/categories/shomiz.webp": [
    848,
    1060
  ],
  "/images/categories/kat.webp": [
    848,
    1060
  ],
  "/images/categories/winter.webp": [
    848,
    1060
  ],
  "/images/categories/fabric-pants.webp": [
    848,
    1060
  ],
  "/images/collections/accessories.webp": [
    848,
    1060
  ],
  "/images/social/instagram.png": [
    207,
    213
  ],
  "/images/social/telegram.png": [
    225,
    216
  ],
  "/images/social/bale.png": [
    202,
    206
  ]
};

type Props = Omit<ComponentProps<typeof Image>, 'src' | 'width' | 'height' | 'fill' | 'sizes'> & {
  src: string;
  sizes?: string;
};

export default function StoreImage({src, alt, sizes = '(max-width: 640px) 50vw, 320px', style, ...props}: Props) {
  const {content}=useSiteContent();
  const replacement=content.images[src];
  const actual=replacement&&/^\/(?!\/)[^\s\\]+$/.test(replacement)?replacement:src;
  const [width, height] = dimensions[actual] ?? [800, 1000];
  return <Image {...props} alt={alt} src={actual} width={width} height={height} sizes={sizes} style={style} />;
}
