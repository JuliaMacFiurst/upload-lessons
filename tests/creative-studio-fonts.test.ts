import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {studioFonts,supportsLocale} from '../lib/creative-studio/fonts';

// Check actual cmap glyph IDs, not filenames or assumed language coverage.
function glyph(buffer:Buffer,code:number){
 const u16=(n:number)=>buffer.readUInt16BE(n),u32=(n:number)=>buffer.readUInt32BE(n);
 let cmap=0;for(let i=0;i<u16(4);i++){const at=12+i*16;if(buffer.toString('ascii',at,at+4)==='cmap')cmap=u32(at+8)}
 for(let i=0;i<u16(cmap+2);i++){
  const at=cmap+u32(cmap+8+i*8),format=u16(at);
  if(format===12){for(let j=0;j<u32(at+12);j++){const p=at+16+j*12;if(code>=u32(p)&&code<=u32(p+4))return u32(p+8)+code-u32(p)}}
  if(format===4&&code<=65535){const n=u16(at+6)/2,ends=at+14,starts=ends+n*2+2,deltas=starts+n*2,offsets=deltas+n*2;for(let j=0;j<n;j++){if(code<u16(starts+j*2)||code>u16(ends+j*2))continue;const offset=u16(offsets+j*2),delta=u16(deltas+j*2);if(!offset)return (code+delta)&65535;const id=u16(offsets+j*2+offset+(code-u16(starts+j*2))*2);return id?(id+delta)&65535:0}}
 }
 return 0;
}
test('local font registry language coverage matches real Latin, Cyrillic and Hebrew glyphs',async()=>{
 const files:Record<string,string>={'Nunito':'Nunito-VariableFont_wght.ttf','Varela Round':'VarelaRound-Regular.ttf','Caveat':'Caveat-VariableFont_wght.ttf','Amatic SC':'AmaticSC-Regular.ttf','Pacifico':'Pacifico-Regular.ttf','Hachi Maru Pop':'HachiMaruPop-Regular.ttf','Rampart One':'RampartOne-Regular.ttf','Rubik Doodle Shadow':'RubikDoodleShadow-Regular.ttf'};
 const samples={en:'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz',ru:'АБВГДЕЁЖЗИЙКЛМНОПРСТУФХЦЧШЩЪЫЬЭЮЯабвгдеёжзийклмнопрстуфхцчшщъыьэюя',he:'אבגדהוזחטיךכלםמןנסעףפץצקרשת'};
 for(const font of studioFonts){if(!files[font.family])continue;const buffer=await readFile(new URL(`../assets/fonts/${files[font.family]}`,import.meta.url));for(const locale of ['ru','en','he'] as const){const complete=[...samples[locale]].every(ch=>glyph(buffer,ch.codePointAt(0)!)>0);assert.equal(supportsLocale(font.css,locale),complete,`${font.family}: ${locale}`)}}
});
