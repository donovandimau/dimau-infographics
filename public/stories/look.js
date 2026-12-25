'use strict';
/* A person's own colours, lettering and word for the total, used on the chart card and in everything they save.
   The top half is plain sums with no page in it, so tests/story-look.test.mjs can check it on its own. */
const Look=(()=>{
 const standard=Object.freeze({bar:'#5de2cb',bg:'#091f32',ink:'#ffffff',font:'plain',total:'Total'});
 // Lettering every phone and computer already has, so nothing is downloaded and a saved picture keeps it.
 const fonts=Object.freeze({
  plain:{name:'Plain',family:'sans-serif',weight:400},
  bold:{name:'Bold',family:'sans-serif',weight:700},
  book:{name:'Book',family:'Georgia, "Noto Serif", serif',weight:400},
  typewriter:{name:'Typewriter',family:'"Courier New", "Droid Sans Mono", monospace',weight:400}
 });
 /** '#0A7D4B', '0a7d4b' or '#abc' to '#0a7d4b'. Anything else is null, never a guess. */
 function code(value){
  if(typeof value!=='string')return null;
  const m=/^#?([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(value.trim());
  if(!m)return null;
  const h=m[1].toLowerCase();
  return '#'+(h.length===3?[...h].map(c=>c+c).join(''):h);
 }
 const parts=hex=>[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16));
 const mix=(a,b,share)=>{const p=parts(a),q=parts(b);return '#'+p.map((v,i)=>Math.round(v+(q[i]-v)*share).toString(16).padStart(2,'0')).join('')};
 function light(hex){const [r,g,b]=parts(hex).map(v=>{v/=255;return v<=.04045?v/12.92:((v+.055)/1.055)**2.4});return .2126*r+.7152*g+.0722*b}
 /** How far apart two colours are, from 1 (the same) to 21 (black on white). */
 function contrast(a,b){const x=light(a),y=light(b);return (Math.max(x,y)+.05)/(Math.min(x,y)+.05)}
 const plainest=bg=>contrast('#ffffff',bg)>=contrast('#000000',bg)?'#ffffff':'#000000';
 const words=4.5,bars=3;
 /** What cannot be seen well: the words, the bars, both or neither. */
 function trouble(l){
  const poor=[];
  if(contrast(l.ink,l.bg)<words)poor.push('ink');
  if(contrast(l.bar,l.bg)<bars)poor.push('bar');
  return poor;
 }
 function sentence(l){
  const poor=trouble(l),dark=light(l.bg)<.18,way=dark?'lighter':'darker';
  if(!poor.length)return '';
  return poor.length===2?'The words and the bars are hard to see on this background. Choose '+way+' colours for them.':
   poor[0]==='ink'?'The words are hard to read on this background. Choose a '+way+' colour for the words.':
   'The bars are hard to see on this background. Choose a '+way+' colour for the bars.';
 }
 /** Only the colour that cannot be seen is moved, and the bars keep their own shade as far as they can. */
 function mended(l){
  const out={...l},poor=trouble(l);
  if(poor.includes('ink'))out.ink=plainest(l.bg);
  if(poor.includes('bar')){const end=plainest(l.bg);for(let s=.05;s<=1.001&&contrast(out.bar,l.bg)<bars;s+=.05)out.bar=mix(l.bar,end,Math.min(1,s))}
  return out;
 }
 /** The other shades a card needs, worked out from the three that were chosen. Each stays readable where the words are. */
 function shades(l){
  const keep=(share,least)=>{const c=mix(l.ink,l.bg,share);return contrast(c,l.bg)>=least?c:l.ink};
  const gold=['#ffce82','#865000'].sort((a,b)=>contrast(b,l.bg)-contrast(a,l.bg))[0];
  const field=mix(l.bg,l.ink,.08);
  return {soft:keep(.22,words),rule:mix(l.bg,l.ink,.28),field:contrast(l.ink,field)>=words?field:l.bg,gold,onBar:plainest(l.bar),rest:mix(l.bg,l.ink,.42)};
 }
 /** A look read from a file or from this device. Any wrong part refuses the whole look, so half of one is never used. */
 function read(v){
  if(!v||typeof v!=='object'||Array.isArray(v))return null;
  const bar=code(v.bar),bg=code(v.bg),ink=code(v.ink);
  if(!bar||!bg||!ink||typeof v.font!=='string'||!Object.hasOwn(fonts,v.font))return null;
  if(typeof v.total!=='string'||v.total.length>30||/[\x00-\x1f\x7f]/.test(v.total))return null;
  return {bar,bg,ink,font:v.font,total:v.total.trim()||standard.total};
 }
 return {standard,fonts,code,contrast,mix,trouble,sentence,mended,shades,read};
})();
if(typeof module!=='undefined')module.exports=Look;
