/** Public rendering data only. No source assets, document, editor IDs, commands or UI state. */
export type PublicLocale='ru'|'en'|'he';
export type PublicBox={x:number;y:number;width:number;height:number};
export type PublicTypography={fontFamily:string;fontPx:number;fontWeight:number;color:string;lineHeight:number;letterSpacingPx:number;paddingPx:number;align:'start'|'center'|'end';direction:'ltr'|'rtl';flows:Array<{box:PublicBox;lines:string[]}>};
export type PublicText={box:PublicBox;rotation:number;locales:Record<PublicLocale,PublicTypography>};
export type PublicPage={kind:'creative-publication-v1';pageId:string;width:number;height:number;mode:'A'|'B';texts:PublicText[]};
export const PUBLIC_FONT_FAMILIES=['Nunito, Arial, sans-serif','Varela Round, Arial, sans-serif','Caveat, Arial, sans-serif','Amatic SC, Arial, sans-serif'] as const;
export function isPublicPage(value:unknown):value is PublicPage {
 try{
 if(!value||typeof value!=='object')return false;const page=value as PublicPage;
 const keys=(value:object,allowed:string[])=>Object.keys(value).every(k=>allowed.includes(k));
 const box=(b:PublicBox)=>b&&keys(b,['x','y','width','height'])&&Object.values(b).every(Number.isFinite)&&b.x>=0&&b.y>=0&&b.width>0&&b.height>0&&b.x+b.width<=1.000001&&b.y+b.height<=1.000001;
 return keys(page,['kind','pageId','width','height','mode','texts'])&&page.kind==='creative-publication-v1'&&typeof page.pageId==='string'&&page.pageId.length<=120&&Number.isInteger(page.width)&&page.width>0&&page.width<=8192&&Number.isInteger(page.height)&&page.height>0&&page.height<=8192&&['A','B'].includes(page.mode)&&Array.isArray(page.texts)&&page.texts.length<=100&&(page.mode==='A'||page.texts.length===0)&&page.texts.every(t=>keys(t,['box','rotation','locales'])&&box(t.box)&&Number.isFinite(t.rotation)&&Math.abs(t.rotation)<=3600&&t.locales&&keys(t.locales,['ru','en','he'])&&(['ru','en','he'] as const).every(lang=>{
 const p=t.locales[lang];return p&&keys(p,['fontFamily','fontPx','fontWeight','color','lineHeight','letterSpacingPx','paddingPx','align','direction','flows'])&&PUBLIC_FONT_FAMILIES.some(f=>f===p.fontFamily)&&Number.isFinite(p.fontPx)&&p.fontPx>=1&&p.fontPx<=500&&Number.isFinite(p.fontWeight)&&p.fontWeight>=100&&p.fontWeight<=1000&&/^#[a-f0-9]{6}$/i.test(p.color)&&Number.isFinite(p.lineHeight)&&p.lineHeight>=.5&&p.lineHeight<=5&&Number.isFinite(p.letterSpacingPx)&&Math.abs(p.letterSpacingPx)<=100&&Number.isFinite(p.paddingPx)&&p.paddingPx>=0&&p.paddingPx<=500&&['start','center','end'].includes(p.align)&&['ltr','rtl'].includes(p.direction)&&Array.isArray(p.flows)&&p.flows.length>0&&p.flows.length<=4&&p.flows.every(f=>keys(f,['box','lines'])&&box(f.box)&&Array.isArray(f.lines)&&f.lines.length<=1000&&f.lines.every(line=>typeof line==='string'&&line.length<=10000));
 }));
 }catch{return false}
}
