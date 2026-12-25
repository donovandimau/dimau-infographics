'use strict';
(()=>{
 const item=$('caseItem'),mode=$('caseMode'),input=$('caseValue'),result=$('outcome'),table=$('caseTable'),apply=$('applyCase'),save=$('caseCSV');
 let proposal,identity;
 function refresh(){
  const stamp=JSON.stringify([d.title,d.unit,d.labels,d.source]);
  if(stamp!==identity){
   if(identity!==undefined){$('reportBy').value='';$('reportNote').value=''}
   item.replaceChildren(...d.labels.map((name,i)=>new Option(name,i)));
   identity=stamp;input.value=-10;mode.value='percent';
  }
  if($('scenarios').open)calculate()
 }
 function calculate(){
  proposal=null;apply.disabled=save.disabled=true;table.replaceChildren();
  const i=+item.value,x=input.valueAsNumber,v=d.values[i];
  $('caseLabel').textContent=mode.value==='percent'?'Percentage change':mode.value==='set'?'New value in '+d.unit:'Amount to add or subtract in '+d.unit;
  const n=round(mode.value==='percent'?v*(1+x/100):mode.value==='delta'?v+x:x);
  if(!valid(n)||pay()&&n>50||mode.value==='percent'&&x< -100){
   result.textContent=pay()?'Keep both amounts between zero and FJ$50.':'Enter a change that leaves the value between zero and one billion.';return
  }
  const after=d.values.slice();after[i]=n;
  if(pay())after[1-i]=round(50-n);
  const total=sum(after),difference=round(total-sum(d.values));
  const delta=round(n-v);
  result.textContent=d.labels[i]+' moves from '+money(v)+' to '+money(n)+'. '+(pay()?'The seller keeps '+money(after[0])+' and the fee is '+money(after[1])+'. The payment stays at FJ$50.':'Total '+money(total)+' ('+(difference>0?'+':'')+(typeof StoryWords!=='undefined'&&StoryWords.gap(difference,d.unit)||money(difference))+'). '+(limit()?'Remaining '+money(round(limit()-total))+'. ':'')+(reference()?'Applying creates a separate editable copy.':''));
  const rows=[['Item','Now','What if','Change'],...d.labels.map((label,j)=>[label,d.values[j],after[j],round(after[j]-d.values[j])])];
  const grid=node('table');grid.style.tableLayout='fixed';grid.style.overflowWrap='anywhere';
  rows.forEach((row,j)=>{const tr=node('tr');for(const val of row)tr.append(node(j?'td':'th',typeof val==='number'?fmt(val):val));grid.append(tr)});
  table.append(grid);
  proposal={i,n,rows};apply.disabled=!delta;save.disabled=false;
  apply.textContent=reference()?'Apply to a copy':'Apply to chart'
 }
 apply.onclick=()=>{
  calculate();if(!proposal||apply.disabled)return;
  const {i,n}=proposal;
  if(reference())openProject({...d,values:d.values.slice(),source:('Scenario based on '+d.source).slice(0,160)});
  choose(i);change(n);$('scenarios').open=false;msg('Scenario applied. Use Undo to restore the previous values.')
 };
 save.onclick=()=>{
  calculate();if(!proposal)return;
  const csv=proposal.rows.map(row=>row.map(v=>typeof v==='number'?v:'"'+v.replace(/^\s*[=+@-]/,m=>"'"+m).replaceAll('"','""')+'"').join(',')).join('\r\n');
  download(new Blob([csv],{type:'text/csv'}),'csv')
 };
 input.oninput=item.onchange=mode.onchange=calculate;
 $('scenarios').ontoggle=refresh;window.addEventListener('chartupdate',refresh);refresh();
 if(params.get('tool')==='scenarios'){$('scenarios').open=true;requestAnimationFrame(()=>$('scenarios').scrollIntoView())}
})();
