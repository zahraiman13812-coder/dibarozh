export type SiteTheme={
  primary:string;accent:string;background:string;text:string;line?:string;
  buttonRadius:number;iconStyle:'outline'|'filled';
};

export const defaultTheme:SiteTheme&{line:string}={
  primary:'#101f3d',accent:'#526b91',background:'#f5f7fb',text:'#152642',line:'#dce4ef',
  buttonRadius:8,iconStyle:'outline',
};

const legacyPalette={primary:'#571732',accent:'#9f446a',background:'#ffffff',text:'#5d1b37'};
const isColor=(value:unknown):value is string=>typeof value==='string'&&/^#[a-f0-9]{6}$/i.test(value);

/** Upgrade only the former default palette; an administrator's custom palette is kept. */
export function normalizeSiteTheme(value?:Partial<SiteTheme>):SiteTheme&{line:string}{
  const legacy=!!value&&Object.entries(legacyPalette).every(([key,color])=>value[key as keyof typeof legacyPalette]?.toLowerCase()===color)&&value.line===undefined;
  const colors=Object.fromEntries((['primary','accent','background','text','line'] as const).map(key=>[
    key,!legacy&&isColor(value?.[key])?value[key]:defaultTheme[key],
  ])) as Pick<typeof defaultTheme,'primary'|'accent'|'background'|'text'|'line'>;
  const radius=value?.buttonRadius;
  return {...colors,buttonRadius:typeof radius==='number'&&Number.isInteger(radius)&&radius>=0&&radius<=32?radius:defaultTheme.buttonRadius,iconStyle:value?.iconStyle==='filled'?'filled':'outline'};
}
