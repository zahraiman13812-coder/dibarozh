import { dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const production=process.env.NODE_ENV==='production';
const privateHeaders=[{key:'Cache-Control',value:'private, no-store, max-age=0'},{key:'X-Robots-Tag',value:'noindex, nofollow'}];
// Next's bootstrap scripts currently need inline script/style allowances. A nonce-based
// CSP should only be enforced after browser/integration testing on the final host.
const csp=["default-src 'self'","script-src 'self' 'unsafe-inline'"+(production?'':" 'unsafe-eval'"),"style-src 'self' 'unsafe-inline'","img-src 'self' data: blob: https://tile.openstreetmap.org https://trustseal.enamad.ir","font-src 'self' data:","connect-src 'self' https://nominatim.openstreetmap.org"+(production?'':' ws: wss:'),"media-src 'self' blob:","worker-src 'self' blob:","object-src 'none'","manifest-src 'self'","base-uri 'self'","frame-ancestors 'none'","form-action 'self'"].join('; ');
/** @type {import('next').NextConfig} */
const config = {
  outputFileTracingRoot: dirname(fileURLToPath(import.meta.url)),
  poweredByHeader: false,
  images: {
    localPatterns: [
      {pathname:'/images/**',search:''},
      {pathname:'/api/media/**',search:''},
    ],
  },
  async headers() {
    return [{source:'/:path*',headers:[
      {key:'X-Content-Type-Options',value:'nosniff'},
      {key:'X-Frame-Options',value:'DENY'},
      {key:'Referrer-Policy',value:'strict-origin-when-cross-origin'},
      {key:'Permissions-Policy',value:'camera=(), microphone=(), geolocation=(self)'},
      {key:'Cross-Origin-Opener-Policy',value:'same-origin'},
      {key:'X-DNS-Prefetch-Control',value:'off'},
      {key:'X-Permitted-Cross-Domain-Policies',value:'none'},
      ...(production?[{key:'Strict-Transport-Security',value:'max-age=31536000'}]:[]),
      {key:'Content-Security-Policy',value:csp},
    ]},...['admin','account','tracking','cart','checkout','payment','login','register','user','favorites','compare','search','api/store','api/aqayepardakht'].map(path=>({source:`/${path}/:path*`,headers:privateHeaders}))];
  },
};
export default config;
