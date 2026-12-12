import test from 'node:test';
import assert from 'node:assert/strict';
import {imagePath,validSiteContent,cleanSiteContent,validSocialLink,validProductDetails,priceTotals,validRecipient,cleanCustomerData} from '../src/server/validation.mjs';

const content=()=>({texts:{},images:{},links:{},showBenefits:true,hiddenSections:[]});
test('only local raster assets and exact media UUID routes are accepted',()=>{
  for(const path of ['/images/categories/top.webp','/images/a/photo-1.jpg','/api/media/12345678-1234-1234-1234-123456789012'])assert.equal(imagePath(path),true,path);
  for(const path of ['/images/../secret.png','//evil.test/image.png','https://evil.test/image.png','/images/x.svg','/api/media/not-a-uuid','/api/media/12345678-1234-1234-1234-123456789012?x=1'])assert.equal(imagePath(path),false,path);
});
test('social links restrict HTTPS hosts and reject credential/traversal tricks',()=>{
  assert.equal(validSocialLink('instagram','https://www.instagram.com/shop/'),true);
  assert.equal(validSocialLink('rubika','https://rubika.ir/store'),true);
  for(const url of ['javascript:alert(1)','http://instagram.com/shop','https://instagram.com.evil.test/shop','https://evil.test@instagram.com/shop','https://instagram.com:444/','https://instagram.com\\@evil.test'])assert.equal(validSocialLink('instagram',url),false,url);
  assert.equal(validSocialLink('telegram','https://t.me/shop'),false);
});
test('page-scoped content remains independent and unknown page maps are rejected',()=>{
  const body={...content(),pageTexts:{home:{'عنوان':'خانه'},shop:{'عنوان':'فروشگاه'}}};
  assert.equal(validSiteContent(body),true);
  assert.equal(cleanSiteContent(body).pageTexts.shop['عنوان'],'فروشگاه');
  assert.equal(validSiteContent({...body,pageTexts:{unknown:{x:'y'}}}),false);
  assert.equal(validSiteContent({...body,pageTexts:{home:[]}}),false);
});
test('content validates category images, theme and hidden section keys',()=>{
  assert.equal(validSiteContent({...content(),images:{logo:'data:image/svg+xml,<svg/>'}}),false);
  assert.equal(validSiteContent({...content(),categoryItems:[{id:'one',name:'نام',image:'/images/x.webp'}]}),true);
  assert.equal(validSiteContent({...content(),categoryItems:[{id:'one',name:'نام',image:'javascript:alert(1)'}]}),false);
  assert.equal(validSiteContent({...content(),hiddenSections:[{}]}),false);
  assert.equal(validSiteContent({...content(),theme:{primary:'red'}}),false);
});
test('public content removes contact data and abandoned menu/social overrides',()=>{
  const cleaned=cleanSiteContent({...content(),phone:'private',address:'private',links:{instagram:'https://instagram.com/store',rubika:'https://rubika.ir/store',telegram:'https://t.me/store','nav:/':'https://evil.test'}});
  assert.deepEqual(Object.keys(cleaned.links).sort(),['instagram','rubika']);
  assert.equal(cleaned.phone,undefined);
  assert.equal(cleaned.address,undefined);
});
test('shipping threshold is based on discounted subtotal and quote arithmetic is integral',()=>{
  const shipping={fee:50000,freeAbove:1000000,description:''};
  assert.deepEqual(priceTotals(1000000,0,shipping),{subtotal:1000000,discount:0,shipping:0,total:1000000});
  assert.deepEqual(priceTotals(1000000,10,shipping),{subtotal:1000000,discount:100000,shipping:50000,total:950000});
  assert.deepEqual(priceTotals(100005,15,{fee:0,freeAbove:0,description:''}),{subtotal:100005,discount:15000,shipping:0,total:85005});
  assert.throws(()=>priceTotals(1000,100,shipping));
  assert.throws(()=>priceTotals(Number.MAX_SAFE_INTEGER+1,0,shipping));
});
test('product supplemental details reject invalid measurements, duplicate sizes and previous prices',()=>{
  const product={price:1000,previousPrice:1200,images:['/images/x.webp'],measurements:['height'],sizeChart:[{size:'M',limits:{height:170}}]};
  assert.equal(validProductDetails(product),true);
  assert.equal(validProductDetails({...product,previousPrice:900}),false);
  assert.equal(validProductDetails({...product,measurements:['height','height']}),false);
  assert.equal(validProductDetails({...product,sizeChart:[{size:'M',limits:{height:-1}}]}),false);
  assert.equal(validProductDetails({...product,sizeChart:[{size:'M',limits:{}},{size:'M',limits:{}}]}),false);
});
test('recipient fields validate postal code and coordinate pairs before ordering',()=>{
  const recipient={name:'نام',phone:'09123456789',address:'نشانی کامل',delivery:{province:'تهران',city:'تهران',district:'',postal:'۱۲۳۴۵۶۷۸۹۰',unit:'۱',kind:'شهر'}};
  assert.equal(validRecipient(recipient),true);
  assert.equal(validRecipient({...recipient,delivery:{...recipient.delivery,postal:'123'}}),false);
  for(const postal of ['12345678901','1234567890123','۱۲۳۴۵۶۷۸۹۰۱۲۳','١٢٣٤٥٦٧٨٩٠١٢٣'])assert.equal(validRecipient({...recipient,delivery:{...recipient.delivery,postal}}),true);
  for(const postal of ['12345678901234','123456789x'])assert.equal(validRecipient({...recipient,delivery:{...recipient.delivery,postal}}),false);
  assert.equal(validRecipient({...recipient,delivery:{...recipient.delivery,lat:0}}),false);
  assert.equal(validRecipient({...recipient,delivery:{...recipient.delivery,lat:100,lon:0}}),false);
});
test('account data rejects malformed values and excludes privilege fields',()=>{
  assert.equal(cleanCustomerData({favorites:[{}]}),null);
  assert.equal(cleanCustomerData({styles:'bad'}),null);
  assert.deepEqual(cleanCustomerData({name:'نام',admin:true,email_verified:true}),{name:'نام'});
  assert.deepEqual(cleanCustomerData({favorites:['a','a','b']}),{favorites:['a','b']});
  assert.deepEqual(cleanCustomerData({delivery:{postal:'۱۲۳۴۵۶۷۸۹۰۱۲۳',privateField:'not persisted'}}),{delivery:{postal:'1234567890123'}});
});
