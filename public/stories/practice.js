/* Public practice tasks. The examples never read a visitor's account or send a request. */
(function(global){
  'use strict';
  const prompts = {
    'fiji-tap':'A customer pays FJ$50 for produce. Move the example fee and check the amount the seller keeps before handing over goods.',
    budget:'Your household has FJ$2,000. Increase food costs, then see which other item could make room for the difference.',
    village:'Your village has FJ$10,000 to plan with. Increase water funding and check what remains for the other projects.',
    museum:'Compare the subjects in this selection of events. A smaller count can point to a gap in the collection.',
    create:'Pick two days to compare. Change a value to see when the busiest day changes, or import your own figures in Story studio.',
    fijilearn:'Choose a subject. Compare the subject counts before deciding what to explore next.',
    'fiji-3d':'Choose a division. Compare how many areas it contains, then locate them on the map. These counts do not measure land area.',
    'debt-calculator':'Plan one month of payments. Check how changing one repayment affects the monthly total. This example excludes interest.',
    fhtb:'Compare the deposit with moving costs and fees. Increase the moving estimate and check the combined amount. This is a planning example only.',
    bible:'Plan time for Scripture this week. Try adding five minutes of reflection and see the new total.',
    'sota-kece':'Build a listening session for friends. Shorten a section to fit the time you have together.',
    sere:'Plan the length of a song. Change the number of bars in the chorus and compare it with the verse.',
    'fijian-lyrics-maker':'Plan a recording. Try a shorter intro and check how many seconds that leaves for a solo.',
    '3d-studio':'Fit a short film into one minute. Extend the interview and decide which other shot to shorten.',
    'dimau-visuals':'Plan a visual explanation. Give the main finding more screen time and check the full running time.',
    'fiji-transport-services':'Trace time spent moving and waiting. Reduce the queue and compare the effect on a sample journey.',
    'fiji-navigate':'Plan a bus and ferry trip. Add a longer wait to see if the journey still fits your day. These are example times.',
    'pacific-freight':'Follow a shipment from packing to delivery. Add a port delay and see how many hours the journey now takes.',
    lawa:'Organise a file review. Allow time to check the original records before putting events in order.',
    myfiji:'Plan a visit to a service counter. Add a longer queue and check when you can leave.',
    'dimau-ventures':'Compare the costs of running an office. Try a different premises budget to see the new total.',
    'dimau-group':'Plan a team review. Give one topic ten more minutes and check whether the meeting still fits an hour.',
    'dimau-capital':'Prepare a project budget. Compare equipment with training and keep the reserve visible.',
    'bula-score':'Compare how practice activities contribute to a sample total. These are demonstration points only.',
    lavo:'Plan a week of spending. Try adding FJ$10 for travel and check how much the week will cost.',
    'soli-fiji':'Make a collection target for a community event. Change the cost of meals and see how much the group would need.',
    'viti-market':'Compare sales across stalls. Try a second basket of produce and check the sales total before costs.',
    sema:'Work out a sample order cost. Include labour and delivery before comparing the total with a selling price.',
    'sema-balm':'Plan one batch. Increase the cost of containers and check how the packing share changes.',
    'fiji-homes':'Plan the cash needed on moving day. Compare the deposit and rent with one-off moving expenses.',
    'vanua-os':'Allocate volunteer hours. See what happens to the workload when a track needs more repairs.',
    'vanua-grow':'Divide a garden between crops. Leave room for fruit when you increase the area for greens.',
    teitei:'Compare a day’s harvest in kilograms. Enter another sack of taro to check the new load.',
    qele:'Plan a garden plot. Allow for paths and storage before deciding the planting area. This sketch uses example areas.',
    'ika-ni-viti':'Compare sample catch weights by time of day. See which period contributed the most kilograms.',
    vitiauto:'Plan running costs. Compare a rise in fuel spending with money set aside for servicing.',
    'viti-dispatch':'Follow a delivery. Add time at pickup and see the change in the handover estimate.',
    sala:'Compare fares for the legs of a trip. Set a leg to zero to see what you save by leaving it out.',
    'fiji-guide':'Fit a day out into eight hours. Plan travel and meal breaks before adding time at the beach.',
    'fiji-planner':'Estimate the cost of a trip. Try a different room budget and check what you have left for activities.',
    'culture-corner':'Plan a cultural programme. Allow more time for the storyteller and check the finish time with the performers.',
    'reading-room':'Plan a research session. Leave time to note each page reference after reading the book.',
    mataka:'Map out the morning. Make space for a break and check how many minutes you have scheduled.',
    raica:'Compare sample viewing times. Check which time of day drew the most views. Multiple views can come from one person.',
    'rating-hub':'Inspect the spread of ratings. Add two reviews to one category and compare the counts.',
    pulse:'Try an increase in household energy costs and compare the new basket with the old one. These are example prices.',
    'global-pulse':'Compare costs in pounds. Change the rent and see the effect on a monthly household budget.',
    demo:'Plan a short conversation. Leave a pause for a question and time for the listener to repeat the key point.',
    'forces-tender-brief':'Plan bid preparation. Allow enough time for costing and review before submission.',
    account:'Plan your account setup. Leave time to check your details and preferences. The sample uses no personal records.',
    corpus:'Compare pages at each stage of an archive exercise. Check how much of the work is still at the review stage.',
    corridor:'Follow a fictional call from intake to handover. Compare travel time with dispatch time. No incident is reported.',
    digital:'Plan a launch. Include testing time in the estimate before committing to a date.',
    lessons:'Plan a short lesson. Compare time spent explaining with time learners have to practise.',
    marketing:'Compare where example views came from. See how a change in social traffic affects total views.',
    ops:'Trace a release from build through review. Check how a longer review changes the plan. This exercise cannot publish.',
    pitch:'Rehearse a 90-second pitch. Make time for the demonstration without losing the closing request.',
    galala:'Set aside time for rehearsal and sound checks before deciding the performance length.',
    reels:'Fit a short video into 30 seconds. Extend the action and decide where to trim the opening.'
  };
  // Each question points to one row in its own worked example. The button makes a reversible trial.
  const trials={
    'fiji-tap':['Processing fee',2],budget:['Food',650],village:['Water',3500],create:['Tuesday',40],
    'debt-calculator':['Card',130],fhtb:['Moving',650],bible:['Reflection',40],
    'sota-kece':['Choir',20],sere:['Chorus',12],'fijian-lyrics-maker':['Intro',8],
    '3d-studio':['Interview',35],'dimau-visuals':['Reveal',16],'fiji-transport-services':['Queues',7],
    'fiji-navigate':['Wait',35],'pacific-freight':['Port',20],lawa:['Records',45],myfiji:['Queue',25],
    'dimau-ventures':['Premises',1100],'dimau-group':['Research',25],'dimau-capital':['Training',500],
    'bula-score':['Learning',20],lavo:['Travel',35],'soli-fiji':['Meals',400],
    'viti-market':['Produce',140],sema:['Labour',150],'sema-balm':['Packing',24],
    'fiji-homes':['Removal',180],'vanua-os':['Tracks',18],'vanua-grow':['Greens',45],
    teitei:['Taro',75],qele:['Paths',160],'ika-ni-viti':['Midday',14],vitiauto:['Fuel',230],
    'viti-dispatch':['Pickup',16],sala:['Taxi',0],'fiji-guide':['Travel',3],'fiji-planner':['Stay',440],
    'culture-corner':['Stories',20],'reading-room':['Notes',25],mataka:['Rest',60],raica:['Morning',80],
    'rating-hub':['Four stars',16],pulse:['Energy',55],'global-pulse':['Rent',950],demo:['Question',14],
    'forces-tender-brief':['Costing',12],account:['Review',4],corpus:['Review',20],corridor:['Travel',18],
    digital:['Testing',22],lessons:['Practise',10],marketing:['Social',500],ops:['Review',6],
    pitch:['Demo',55],galala:['Sound check',25],reels:['Action',22]
  };
  const targets={'3d-studio':60,'dimau-group':60,'fiji-guide':8,pitch:90,reels:30};
  const money=(n,u)=>['FJ$','£'].includes(u)?u+format(n):format(n)+' '+u;
  const format=n=>n.toLocaleString('en-GB',{maximumFractionDigits:2});
  const sequential=new Set(['fiji-navigate','pacific-freight','viti-dispatch','3d-studio','lessons','reels','ops','pitch','corridor','fijian-lyrics-maker','sere','sota-kece','galala','culture-corner','myfiji','demo','digital','forces-tender-brief','dimau-visuals']);
  // Bind to the host's data through a small adapter. Only trusted local functions can change the example.
  function model(adapter){
    let data,top,total,start,fractions;
    const result={
      title:'Explore the figures',tag:'Interactive example',span:5.85,yaw:-.32,tilt:.37,static:true,
      controls:[['Try another value',0,100,1,0,'']],
      pick:adapter.pick,
      edit(i,n){adapter.edit(n)},
      measure(i){return fractions[i]},
      trial(){
        if(data.reference||data.custom)return null;
        const pair=trials[data.topic];
        if(!pair)return null;
        const i=data.labels.indexOf(pair[0]);
        if(i<0)return null;
        const undo=data.values[i]===pair[1],value=undo?data.original[i]:pair[1];
        return {text:(undo?'Restore ':'Try ')+pair[0]+' at '+money(value,data.unit),
          run(){adapter.pick(i);adapter.edit(value)}};
      },
      sync(s){
        data=adapter.read();
        const {topic,title,labels,values,unit,original,detail,reference,custom}=data;
        const timed=!custom&&sequential.has(topic);
        const price=!custom&&topic==='fiji-tap';
        s.part=data.selected;s.v[0]=values[s.part];
        total=values.reduce((a,b)=>a+b,0);
        start=Math.floor(s.part/6)*6;
        top=Math.max(1,...values,...original);
        this.tag=custom?'Your project · local':reference?'Collection snapshot':'Practice · example only';
        this.title=title;
        this.hint=custom?'Choose a row to compare with the original. Edits stay in this project.':prompts[topic];
        this.source=detail+' Gold lines in the model show starting values. '+(price?'No money moves. The fee is an example.':'')+
          (values.length>6?' Model shows rows '+(start+1)+'–'+Math.min(start+6,values.length)+' of '+values.length+' on one scale.':'');
        fractions=[];
        let cumulative=0;
        this.parts=labels.map((label,i)=>{
          cumulative+=values[i];
          fractions.push(total?(timed?cumulative:values[i])/total:0);
          return [label,money(values[i],unit)+' · '+(timed?money(cumulative,unit)+' so far':
            total?format(fractions[i]*100)+'% of total':'Total is zero')];
        });
        this.partView=timed?'Steps':'Compare';
      },
      range(input,row,s){
        row.hidden=data.reference;
        input.min=0;input.max=data.max;input.step=data.step;
        const title='Adjust '+data.labels[s.part]+' ('+data.unit+')';
        row.firstChild.nodeValue=title;input.setAttribute('aria-label',title);
      },
      equation(){
        const {values,unit,labels,selected:i}=data;
        const target=!data.custom&&targets[data.topic];
        const delta=Math.round((total-data.original.reduce((sum,v)=>sum+v,0))*100)/100;
        const change=delta?money(Math.abs(delta),unit)+(delta>0?' more than at the start':' less than at the start'):'';
        const time=target?(target===total?'On target':money(Math.abs(target-total),unit)+(total>target?' over target':' to spare')):'';
        const effect=data.effect||time||change;
        return labels[i]+' '+money(values[i],unit)+' · Total '+money(total,unit)+(effect?' · '+effect:'');
      },
      detail(s){
        const i=s.part,delta=data.values[i]-data.original[i];
        return this.parts[i][1]+'. Original '+money(data.original[i],data.unit)+'. '+
          (delta?money(Math.abs(delta),data.unit)+(delta>0?' more.':' less.'):'Value unchanged.');
      },
      facts(){return data.labels.map((label,i)=>[label,money(data.values[i],data.unit)])},
      draw({box,pin,rod},s){
        const n=Math.min(6,data.values.length-start),width=Math.min(1.6,6.7/n);
        box(0,-1.82,0,n*width+.68,.16,1.78,'#355671');
        for(let j=0;j<n;j++){
          const i=start+j,x=(j-(n-1)/2)*width,h=data.values[i]*3.15/top,y=-1.69+h/2;
          const selected=i===s.part;
          box(x,y,0,width*.68,Math.max(.035,h),1,selected?'#69e1c5':'#438eeb');
          const base=-1.69+data.original[i]*3.15/top;
          rod([x-width*.39,base,.56],[x+width*.39,base,.56],.033,'#ffbd62');
          if(selected)box(x,-1.72,.82,width*.78,.044,.15,'#91ffe2');
          pin(i,[x,-1.35+h,0]);
        }
      }
    };
    return result;
  }
  global.DimauPractice={model,prompts};
})(window);
