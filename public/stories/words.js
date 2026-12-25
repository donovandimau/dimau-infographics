'use strict';
/* Says in plain words what a Story studio chart shows, from its own figures. Rules only: no AI, no network.
   It states what the figures prove (total, highest, lowest, first to last, what changed) and never a cause.
   No page in here, so tests/story-words.test.mjs can check it on its own. Shared idea: Dimau Visuals chart-words.js.
   chart    {title, unit, labels, values, source}: values are 0 or more, with up to two decimals
   total    the person's own word for the total
   example  true when the figures are made up
   period   {name, changed} when the chart is one column of a table over time
   before   {name, values} to say what changed since then
   every    true to list each figure, for a picture that has to stand on its own */
const StoryWords=(()=>{
 const round=n=>Math.round(n*100)/100,sum=a=>round(a.reduce((v,n)=>v+n,0));
 const number=n=>n.toLocaleString('en-GB',{maximumFractionDigits:2});
 // Line breaks, invisible direction marks and half characters from a file would spoil a sentence.
 const tidy=v=>[...String(v??'').replace(/[\u0000-\u001f\u007f-\u009f\u2028\u2029]+/g,' ').replace(/[\u200b\u200e\u200f\u202a-\u202e\u2066-\u2069\ufeff]/g,'')].filter(c=>!/^[\ud800-\udfff]$/.test(c)).join('').replace(/\s+/g,' ').trim();
 const stop=t=>/[.!?…]$/.test(t)?t:t+'.';
 const list=names=>names.length<3?names.join(' and '):names.slice(0,-1).join(', ')+' and '+names.at(-1);
 function percent(part){
  const v=part*100;
  if(v>0&&v<.1)return 'under 0.1%';
  if(v<100&&v>99.9)return 'over 99.9%';
  return v.toLocaleString('en-GB',{maximumFractionDigits:1})+'%';
 }
 // Percentages, averages, temperatures, prices and rates do not add up to anything, so no total or share is claimed for them.
 const adds=chart=>!/%|°|\/|\b(per|percent|percentage|average|avg|mean|median|rate|ratio|index|degrees?|celsius|years? old|age)\b/i.test(chart.unit)&&!/%|\b(average|median|percent|percentage|temperatures?|rates?|prices|price (?:of|per|by)|price$|per (kg|kilo|litre|person|head|hour|dozen|unit))\b/i.test(chart.title);
 const months=['jan','feb','mar','apr','may','jun','jul','aug','sep','oct','nov','dec'],days=['mon','tue','wed','thu','fri','sat','sun'];
 /** Where a label sits in time: {kind, at, loop}. Null when it is not a time. */
 function moment(label){
  const t=label.toLowerCase().trim();let m;
  if(/^(1[89]|20)\d\d$/.test(t))return {kind:'year',at:+t};
  if(/^\d{4}-\d\d-\d\d$/.test(t)){const day=new Date(t+'T00:00:00Z');return !isNaN(day)&&day.toISOString().slice(0,10)===t?{kind:'date',at:+day}:null}
  if(m=/^(day|week|month|quarter|term|year|q) ?(\d{1,3})$/.exec(t))return {kind:m[1],at:+m[2]};
  if(m=/^(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sept?(?:ember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)(?: ((?:19|20)\d\d))?$/.exec(t)){
   const n=months.indexOf(m[1].slice(0,3));return m[2]?{kind:'dated month',at:m[2]*12+n}:{kind:'month',at:n,loop:12};
  }
  if(m=/^(mon(?:day)?|tue(?:s|sday)?|wed(?:nesday)?|thu(?:rs|rsday)?|fri(?:day)?|sat(?:urday)?|sun(?:day)?)$/.exec(t))return {kind:'weekday',at:days.indexOf(m[1].slice(0,3)),loop:7};
  return null;
 }
 /** True only when every label is a time of one kind and they run forwards. November, December, January counts. */
 function overTime(labels){
  const at=labels.map(moment);
  if(labels.length<2||at.some(m=>!m||m.kind!==at[0].kind))return false;
  const loop=at[0].loop;let gone=0;
  for(let i=1;i<at.length;i++){
   const step=at[i].at-at[i-1].at;
   // Past the end of the year or week only by a short step: December to January, not March to February.
   if(step>0)gone+=step;else if(loop&&step&&step+loop<=3)gone+=step+loop;else return false;
  }
  return !loop||gone<loop;
 }
 function describe(chart,{total='Total',example=false,period=null,before=null,every=false}={}){
  if(chart.values.length<2)return ''; // the studio draws two rows or more, so there is nothing to compare
  const unit=tidy(chart.unit),names=chart.labels.map(tidy),v=chart.values,all=sum(v),whole=adds(chart);
  // FJ$ goes in front and % behind. Any other unit is said once, so nobody reads "1 bananas".
  const front=/^[A-Za-z]{0,3}[$£€]$/.test(unit),amount=n=>front?unit+number(n):unit==='%'?number(n)+'%':number(n);
  const out=[],say=t=>out.push(t);
  const who=ids=>list(ids.length>3?[...ids.slice(0,2).map(i=>names[i]),ids.length-2+' more']:ids.map(i=>names[i]));
  const where=(values,n)=>values.flatMap((x,i)=>x===n?[i]:[]);
  if(example)say('Made-up example, not real figures.');
  say(stop(tidy(chart.title)));
  say(v.length+' items'+(unit&&!front&&unit!=='%'?', counted in '+unit:'')+'.');
  if(period)say('Figures for '+tidy(period.name)+(period.changed?', with some changed by hand':'')+'.');
  if(whole)say((tidy(total).replace(/[\s:.]+$/,'')||'Total')+': '+amount(all)+'.');
  const hi=Math.max(...v),lo=Math.min(...v);
  if(hi===lo)say((v.length===2?'Both':'All '+v.length)+' are the same: '+amount(hi)+'.');
  else for(const [word,n] of [['Highest',hi],['Lowest',lo]]){
   const ids=where(v,n);
   say(word+': '+who(ids)+', '+amount(n)+(ids.length>1?' each':'')+(whole&&word==='Highest'&&ids.length===1?' ('+percent(n/all)+' of the total)':'')+'.');
  }
  // 10 to 20 degrees is not twice as warm, so a temperature gets the difference only.
  const warmth=/°|\b(degrees?|celsius|temperatures?)\b/i.test(chart.unit+' '+chart.title);
  const move=(from,to)=>{const gap=round(to-from);return (gap>0?'up ':'down ')+amount(Math.abs(gap))+(from>0&&unit!=='%'&&!warmth?' ('+percent(Math.abs(gap)/from)+')':'')};
  if(hi!==lo&&overTime(chart.labels)){
   const a=v[0],b=v.at(-1);
   say('First to last: '+names[0]+' '+amount(a)+', '+names.at(-1)+' '+amount(b)+', '+(a===b?'the same':move(a,b))+'.');
  }
  if(before){
   const gaps=v.map((n,i)=>round(n-before.values[i])),was=sum(before.values),since=tidy(before.name);
   if(gaps.every(g=>g===0))say('Nothing is different from '+since+'.');
   else{
    if(whole)say('Compared with '+since+', the total is '+(was===all?'the same':move(was,all))+'.');
    else say('Compared with '+since+':');
    for(const [word,n] of [['Biggest rise',Math.max(...gaps)],['Biggest fall',Math.min(...gaps)]]){
     if(word==='Biggest rise'?n<=0:n>=0)continue;
     const ids=where(gaps,n),i=ids[0];
     say(word+': '+who(ids)+', '+(ids.length>1?amount(Math.abs(n))+' each':'from '+amount(before.values[i])+' to '+amount(v[i]))+'.');
    }
   }
  }
  if(every)say('Every figure: '+names.map((name,i)=>name+' '+amount(v[i])).join('; ')+'.');
  if(tidy(chart.source))say('Source: '+stop(tidy(chart.source)));
  return out.join(' ');
 }
 return {describe,overTime};
})();
if(typeof module!=='undefined')module.exports=StoryWords;
