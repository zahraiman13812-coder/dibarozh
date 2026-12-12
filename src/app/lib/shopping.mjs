/** @param {string} text */
export function normalize(text){return text.normalize('NFKC').replace(/[يى]/g,'ی').replace(/ك/g,'ک').replace(/[\u200c\u200d]/g,' ').replace(/\s+/g,' ').trim().toLowerCase();}
/** @param {string} name @param {string} query */
export function matchesProduct(name,query){return normalize(query).split(' ').every(token=>normalize(name).includes(token));}
/** @param {string} cat */
export function outfitCategories(cat){
  const groups={
    accessories:['manto','kat','shomiz'],
    socks:['homewear','jeans','winter'],
    'leather-coat':['fabric-pants','top','kat'],
    jeans:['shomiz','kat','manto'],
    winter:['jeans','kat','socks'],
    shomiz:['fabric-pants','jeans','kat'],
    'fabric-pants':['shomiz','kat','top'],
    manto:['top','fabric-pants','accessories'],
    jacket:['jeans','top','tshirt'],
    kat:['shomiz','fabric-pants','jeans'],
    homewear:['socks','accessories','tshirt'],
    tshirt:['jeans','jacket','accessories'],
    top:['fabric-pants','manto','accessories'],
  };
  return groups[cat]||['kat','shomiz','jeans'];
}
/** @param {string} cat @param {{bust?:number,waist?:number,hip?:number,foot?:number}} m */
export function recommendSize(cat,m){
  if(cat==='socks'){
    const foot=m.foot;
    if(!Number.isFinite(foot)||foot<22||foot>27)return null;
    return ['۳۶','۳۷','۳۸','۳۹','۴۰','۴۱','۴۲'][[23,23.5,24,24.5,25.5,26,27].findIndex(x=>foot<=x)]||null;
  }
  const keys=['jeans','fabric-pants'].includes(cat)?['waist','hip']:['bust','waist','hip'];
  if(keys.some(k=>!Number.isFinite(m[k])||m[k]<=0))return null;
  const chart=Array.from({length:33},(_,index)=>{const i=(index-2)/2;return [72+i*4,54+i*4,80+i*4];});
  const i=chart.findIndex(([b,w,h])=>(!keys.includes('bust')||m.bust<=b)&&m.waist<=w&&m.hip<=h);
  return i<0?null:(28+i).toLocaleString('fa-IR');
}
