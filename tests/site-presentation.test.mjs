import {test} from 'node:test';
import assert from 'node:assert/strict';
import {defaultTheme,normalizeSiteTheme} from '../src/app/lib/site-theme.ts';
import {getSiteBanners,isBannerHref,isSiteBanner} from '../src/app/lib/site-banners.ts';

const legacy={primary:'#571732',accent:'#9f446a',background:'#ffffff',text:'#5d1b37',buttonRadius:12,iconStyle:'filled'};

test('navy defaults upgrade the known former palette without changing saved button preferences',()=>{
  assert.deepEqual(normalizeSiteTheme(),defaultTheme);
  assert.deepEqual(normalizeSiteTheme(legacy),{...defaultTheme,buttonRadius:12,iconStyle:'filled'});
  assert.deepEqual(normalizeSiteTheme({...legacy,primary:'#571732'.toUpperCase()}),{...defaultTheme,buttonRadius:12,iconStyle:'filled'});
});

test('custom theme colors survive the navy upgrade',()=>{
  const custom={...legacy,primary:'#234567',line:'#112233'};
  assert.deepEqual(normalizeSiteTheme(custom),custom);
  assert.equal(normalizeSiteTheme({...legacy,primary:'#345678'}).primary,'#345678');
  assert.equal(normalizeSiteTheme({...legacy,primary:'#345678'}).accent,legacy.accent);
});

test('legacy banner image and destination replacements survive first opening the new editor',()=>{
  const upload='/api/media/4fbd7218-b2e1-4a81-91ad-09c9b567ba22';
  const banners=getSiteBanners({images:{'/images/banners/desktop-special.webp':upload,'/images/banners/special.webp':'/images/banners/winter.webp'},links:{'banner:desktop-special.webp':'/shop?sale=1&category=winter'}});
  assert.equal(banners[0].desktopImage,upload);
  assert.equal(banners[0].mobileImage,'/images/banners/winter.webp');
  assert.equal(banners[0].href,'/shop?sale=1&category=winter');
  assert.ok(banners.every(isSiteBanner));
});

test('an empty banner list deliberately stays empty and custom ordering is retained',()=>{
  assert.deepEqual(getSiteBanners({banners:[]}),[]);
  const banners=getSiteBanners({}).reverse();
  const read=getSiteBanners({banners});
  assert.deepEqual(read.map(banner=>banner.id),banners.map(banner=>banner.id));
  assert.notEqual(read[0],banners[0]);
  read[0].title='عنوان آزمایشی';
  assert.notEqual(read[0].title,banners[0].title);
});

test('banner destinations accept shop routes and reject off-site or ambiguous paths',()=>{
  for(const href of ['/','/shop?sale=1','/category/winter','/shop?q=%D8%B4%D8%A7%D9%84','/shop?next=https%3A%2F%2Fexample.test'])assert.equal(isBannerHref(href),true,href);
  for(const href of ['https://example.test','//example.test','javascript:alert(1)','/\\example.test','/shop\n','/%2f%2fexample.test','/%5Cexample.test'])assert.equal(isBannerHref(href),false,href);
  const banner=getSiteBanners({})[0];
  assert.equal(isSiteBanner({...banner,title:' '}),false);
  assert.equal(isSiteBanner({...banner,mobileImage:'https://example.test/photo.png'}),false);
});
