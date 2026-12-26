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
 const tidy=v=>[...String(v??'').trim().replace(/[\u0000-\u001f\u007f-\u009f\u2028\u2029]+/g,' ').replace(/[\u200b\u200e\u200f\u202a-\u202e\u2066-\u2069\ufeff]/g,'')].filter(c=>!/^[\ud800-\udfff]$/.test(c)).join('').replace(/\s+/g,' ').trim();
 const stop=t=>/[.!?…]$/.test(t)?t:t+'.';
 const list=names=>names.length<3?names.join(' and '):names.slice(0,-1).join(', ')+' and '+names.at(-1);
 function percent(part){
  const v=part*100;
  if(v>0&&v<.1)return 'under 0.1%';
  if(v<100&&v>99.9)return 'over 99.9%';
  return v.toLocaleString('en-GB',{maximumFractionDigits:1})+'%';
 }
 // Some figures do not add up to anything (percentages, averages, prices, ages, heights), so no total or share is claimed for them.
 // Leaving a total out is never untrue and claiming a wrong one is, so an unclear title gets none.
 const percentage=/[%％‰]|\b(percent\w*|pcts?|per cent)\b/i; // not "pc", which is also short for pieces
 const heat=/[°º℃℉]|\b(deg(rees?|c|f)?|celsius|centigrade|fahrenheit|kelvin|temperatures?|temps?)\b/i, warm=/[°º℃℉]|\b(celsius|fahrenheit)\b/i; // "Degrees awarded" is a count
 const goods='(?:kg|kilo|kilogram|gram|g|lb|pound|tonne|litre|l|gallon|metre|km|kilometre|mile|dozen|unit|item|piece|bottle|loaf|bag|bundle|heap|plate)s?';
 const each=new RegExp('\\b(average|avg|mean|median|typical|proportion|per (?:capita|hour|night|trip)|(?:per|each|every) (?:\\d+ ?)?(?:person|head|adult|child|student|pupil|household|'+goods+')|costs? (?:of|for) (?:an?|one|1) '+goods+'|(?:an?|one|1) '+goods+' costs?|how much (?:is|are) (?!spent|paid|left|owed|made|sold))\\b','i');
 // One body, one coconut, one walk from town: "Weight of the players", "My weight", "Cost of one coconut", "Distance from Suva".
 const person='(?:people|persons?|men|women|children|kids|bab(?:y|ies)|boys|girls|adults?|students?|pupils?|teachers?|workers?|staff|members?|players?|athletes?|boxers?|wrestlers?|patients?|team|squad|family|class|crew)';
 const alone=new RegExp('\\b((?:my|our|your|his|her) weight(?! (?:loss|lost|lifted))|weights? of (?:(?:the|my|our|your|each|every|all|rugby|school|new|young) )*'+person+'|'+person+"(?:'s?|’s?)? weights?|costs? (?:of|for) (?:one|1) (?!week|month|year|day|term|trip)[a-z]+|distances? (?:from|to|between))\\b",'i');
 const measured=/\/|\b(per|rates?|ratio|index|years? old|yrs? old|yo|ages?|each|tall|high|deep|prices?|kmh|kph|kmph|mph|kmpl|mpg|knots?|kts?|bpm|hz|khz|mhz|ghz|db|hpa|kpa|mbar|mmhg|psi|bmi|ph)\b/i;
 const people=/^(people|persons?|men|women|children|adults|students|pupils|teachers|workers|staff|members|players|villagers|visitors|guests|customers|users|voters|patients|families|households|homes|houses|villages|schools|shops|cars|boats|vehicles|reviews|ratings|votes|answers|replies|responses|calls|sales|tickets|records)$/i;
 // What is measured one by one, wherever it is in the name of the thing: "Bread price list", "Ages in the team", "Top speed".
 const single=/\b(prices?|pricing|fares?|tariffs?|ages?|expectanc(?:y|ies)|life ?spans?|speeds?|velocit(?:y|ies)|heights?|altitudes?|elevations?|depths?|humidity|densit(?:y|ies)|pressures?|temperatures?|wages?|salar(?:y|ies)|rates?|ratings?|rank(?:s|ings?)?|ratios?|index|indices|inflation|bmi|gpa|iq|(?:hourly|minimum|starting) (?:pay|earnings|charges?|costs?|fees?)|(?:birth|body|baby) ?weights?|marks|(?:exam|test) (?:marks?|scores?)|blood (?:sugars?|glucose|oxygen)|cholesterol|shoe sizes?|pulse|(?:water|tide|river|sea|sound|noise|battery|fuel|charge|sugar|oxygen|stress|energy) levels?)\b/g;
 // ...unless it only describes something that is counted: a price basket, age groups, speed cameras, wages paid.
 const counted=/\b(baskets?|groups?|bands?|brackets?|distribution|populations?|people|users|customers|homes|visitors|workers|earners|pensions?|pensioners?|cameras?|boats?|fines?|tickets?|sensors?|complaints?|claims?|reviews?|payments?|sales|sold|income|revenue|takings|budgets?|bills?|spending|subsid(?:y|ies)|tests|checks)\b/;
 const money=/^(wages?|salar(y|ies)|fares?|tariffs?|rates?|(hourly|minimum|starting) .*)$/,settled=/\b(paid|collected|taken|owed|received|costs?|expenses?)\b/;
 // Words that only introduce the real name of the thing: "Comparison of prices", "How has the change in price...".
 const opening=/^\s*(?:(?:the|an?|my|our|your|this|see|show|compare|explore|review|look|looking|read|what|how|is|are|has|have|did|do|does|changes?|rises?|falls?|increases?|decreases?|drops?|trends?|differences?|comparisons?|comparing|lists?|tables?|charts?|graphs?|surveys?|stud(?:y|ies)|reports?|guides?|histor(?:y|ies)|summar(?:y|ies)|range|figures?|data|breakdown|movements?|latest|new|recent|big|biggest)(?:\s+|$))*$/;
 /** Is a title about things measured one by one? Its subject comes before the first "of", "in", "at"...: "Sales at half price" is about sales. */
 function apart(title){
  if(/\bhow (much older|old|tall|high|deep|fast|quick|hot|warm|cold|steep|dense)\b/.test(title))return true;
  return title.split(/[:;,()[\]–—|?!/]+|\s-+\s|\b(?:and|vs|versus)\b|&|\+/).some(part=>{
   if(/^\s*(by|at|with) /.test(part))return false;
   const subject=part.split(/\b(?:of|for|in|at|by|from|to|with|on|across|between|during|since|until|over|per|around|among|before|after|while|when|as|above|below|under|without)\b/).find(t=>!opening.test(t))||'';
   return [...subject.matchAll(single)].some(m=>{
    const rest=subject.slice(m.index+m[0].length);
    return !(counted.test(rest)||money.test(m[0])&&settled.test(rest));
   });
  });
 }
 // The same people, money or stock counted again later: 2024 and 2025 are not two lots to add together.
 const standing=/\b(populations?|balances?|debts?|net worth|subscribers|followers|members(hip)?|residents|inhabitants|in stock)\b/i,moved=/\b(new|joined|added|left|paid|born)\b/i;
 function adds(unit,name,timed){
  const title=name.replace(/ ?\/ ?/g,' per '); // "Cost/litre"
  if([unit,title].some(t=>percentage.test(t)||each.test(t))||alone.test(title)||heat.test(unit)||warm.test(title)||/^[CFK]$/.test(unit)||measured.test(unit))return false;
  if(timed&&standing.test(title)&&!moved.test(title))return false;
  return people.test(unit)||!apart(title.toLowerCase());
 }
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
 /** From 4% to 6% is up 2 percentage points, not up 2%. Empty when the unit is not a percentage: 4‰ to 6‰ is up 2, not 2 in every hundred. */
 const gap=(n,unit)=>percentage.test(unit)&&!unit.includes('‰')?number(n)+' percentage point'+(Math.abs(n)===1?'':'s'):'';
 function describe(chart,{total='Total',example=false,period=null,before=null,every=false}={}){
  if(chart.values.length<2)return ''; // the studio draws two rows or more, so there is nothing to compare
  const unit=tidy(chart.unit),names=chart.labels.map(tidy),v=chart.values,all=sum(v),timed=overTime(chart.labels),whole=adds(unit,tidy(chart.title),timed);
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
  const points=percentage.test(unit),gapWords=n=>gap(n,unit)||amount(n);
  // 10 to 20 degrees is not twice as warm, and a percentage of a percentage misleads: those get the difference only.
  const plain=points||!front&&percentage.test(chart.title)||heat.test(unit+' '+chart.title)||/^[CFK]$/.test(unit);
  const move=(from,to)=>{const by=round(to-from);return (by>0?'up ':'down ')+gapWords(Math.abs(by))+(from>0&&!plain?' ('+percent(Math.abs(by)/from)+')':'')};
  if(hi!==lo&&timed){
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
     say(word+': '+who(ids)+', '+(ids.length>1?gapWords(Math.abs(n))+' each':'from '+amount(before.values[i])+' to '+amount(v[i]))+'.');
    }
   }
  }
  if(every)say('Every figure: '+names.map((name,i)=>name+' '+amount(v[i])).join('; ')+'.');
  if(tidy(chart.source))say('Source: '+stop(tidy(chart.source)));
  return out.join(' ');
 }
 return {describe,overTime,gap};
})();
if(typeof module!=='undefined')module.exports=StoryWords;
