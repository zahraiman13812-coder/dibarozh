const palette:[readonly string[],string][]=[
  [["مشکی","black","ذغالی","charcoal"],"#111111"],
  [["سفید","white","شیری","ivory"],"#f8f6ef"],
  [["کرم","cream","نخودی","ivory","عاجی"],"#e8ddc7"],
  [["بژ","beige","شنی","sand"],"#d7c1a3"],
  [["قهوه","brown","نسکافه","کاکائویی","کاراملی","موکا","فندقی"],"#8b6744"],
  [["طلایی","gold"],"#caa64b"],
  [["زرد","yellow","خردلی","mustard"],"#d7b427"],
  [["نارنجی","orange","هلویی","peach"],"#df8b52"],
  [["قرمز","red","زرشکی","maroon","عنابی","burgundy"],"#b2383d"],
  [["صورتی","pink","گلبهی","رز","rose"],"#d98ea0"],
  [["بنفش","purple","یاسی","violet","lavender","ارغوانی"],"#8566b3"],
  [["آبی","blue","آسمانی","sky"],"#3e63d3"],
  [["سرمه","navy","کاربنی","نیلی","نفتی"],"#1e3464"],
  [["سبز","green","زیتونی","olive","یشمی","mint"],"#5f8b57"],
  [["فیروزه","turquoise","cyan","turquoise"],"#3ab4c7"],
  [["طوسی","grey","gray","خاکستری","نقره","silver"],"#b8bcc6"]
];
function normalize(value:string){return value.toLowerCase().replace(/[_-]+/g,' ').replace(/\s+/g,' ').trim();}
function hashColor(value:string){let hash=0;for(const ch of value){hash=(hash*31+ch.charCodeAt(0))>>>0;}return `hsl(${hash%360} 45% 68%)`;}
function matchedColors(name:string){
  const normalized=normalize(name);
  const colors:string[]=[];
  for(const [keywords,color] of palette){if(keywords.some(keyword=>normalized.includes(keyword))&&!colors.includes(color))colors.push(color);}
  return colors;
}
export function swatchBackground(name:string){
  const colors=matchedColors(name);
  if(colors.length===0)return hashColor(name||'color');
  if(colors.length===1)return colors[0];
  const step=100/colors.length;
  return `linear-gradient(135deg, ${colors.map((color,index)=>`${color} ${Math.round(index*step)}% ${Math.round((index+1)*step)}%`).join(', ')})`;
}
export function swatchStyle(name:string){return {background:swatchBackground(name)} as const;}
