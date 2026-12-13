import {fontCoverage} from './font-coverage';
import type { Locale } from '../../spikes/creative-studio-typography/src/contracts';
/** Served by the existing protected recipe-fonts route; never fetched from a CDN. */
export const studioFonts = [
 {family:'Arial',css:'Arial, sans-serif',weights:[400,700],variable:false,italic:true,locales:['ru','en','he']},
 {family:'Georgia',css:'Georgia, Arial, serif',weights:[400,700],variable:false,italic:true,locales:['ru','en']},
 {family:'Nunito',css:'Nunito, Arial, sans-serif',weights:[300,400,500,600,700,800,900],variable:true,italic:false,locales:['ru','en']},
 {family:'Varela Round',css:'Varela Round, Arial, sans-serif',weights:[400],variable:false,italic:false,locales:['en','he']},
 {family:'Caveat',css:'Caveat, Arial, sans-serif',weights:[400,500,600,700],variable:true,italic:false,locales:['ru','en']},
 {family:'Amatic SC',css:'Amatic SC, Arial, sans-serif',weights:[400,700],variable:false,italic:false,locales:['ru','en','he']},
 {family:'Pacifico',css:'Pacifico, Arial, sans-serif',weights:[400],variable:false,italic:false,locales:['ru','en']},
 {family:'Hachi Maru Pop',css:'Hachi Maru Pop, Arial, sans-serif',weights:[400],variable:false,italic:false,locales:['ru','en']},
 {family:'Rampart One',css:'Rampart One, Arial, sans-serif',weights:[400],variable:false,italic:false,locales:['ru','en']},
 {family:'Rubik Doodle Shadow',css:'Rubik Doodle Shadow, Arial, sans-serif',weights:[400],variable:false,italic:false,locales:['ru','en','he']},
] as const;
export function supportsLocale(css:string,locale:Locale){const font=studioFonts.find(f=>f.css===css||f.family===css.split(',')[0].trim().replace(/["']/g,''));return !!font&&font.locales.some(l=>l===locale)}

const availability=new Map<string,boolean>();
export function fontFamilyName(css:string){return css.split(',')[0].trim().replace(/["']/g,'')}
export function setFontAvailability(css:string,available:boolean){const name=fontFamilyName(css),changed=availability.get(name)!==available;availability.set(name,available);return changed}
export function fontAvailable(css:string){return Boolean(fontCoverage[fontFamilyName(css)])&&availability.get(fontFamilyName(css))!==false}
export function supportsText(css:string,text:string){const ranges=fontCoverage[fontFamilyName(css)]?.ranges;return Boolean(ranges)&&[...text.normalize('NFC')].every(ch=>/\s|[\u200e\u200f\u202a-\u202e\u2066-\u2069]/u.test(ch)||ranges!.some(([start,end])=>ch.codePointAt(0)!>=start&&ch.codePointAt(0)!<=end))}
export function resolveFont(css:string,locale:Locale,text?:string){
 const compatible=(family:string)=>fontAvailable(family)&&(text===undefined?supportsLocale(family,locale):supportsText(family,text));
 const family=compatible(css)?css:locale==='he'&&compatible('Varela Round, Arial, sans-serif')?'Varela Round, Arial, sans-serif':'Arial, sans-serif';
 const unavailableFamily=!fontAvailable(css)?css:locale==='he'&&!compatible(css)&&!fontAvailable('Varela Round, Arial, sans-serif')?'Varela Round, Arial, sans-serif':undefined;
 return {family,substituted:family!==css,unavailable:Boolean(unavailableFamily),unavailableFamily,missing:!compatible(family)};
}
