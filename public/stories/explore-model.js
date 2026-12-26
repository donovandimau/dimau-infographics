// Studio owns the data, selection, challenge and history. Keep this view in step with the existing chart.
(function(){
  'use strict';
  const panel=document.getElementById('inside');
  if(!panel||!window.DimauInside||!window.DimauPractice||typeof kind==='undefined')return;
  const names={fijilearn:['transformer','motor','arm'],museum:['drua'],bible:['ark']};
  const first=names[kind]||[];
  const host=document.getElementById('inside-stage');
  const story=DimauPractice.model({
    read(){
      return {topic:kind,title:d.title,labels:d.labels,values:d.values,unit:d.unit,original:base,selected,
        reference:reference(),custom:project,detail:d.source,max:Number($('slider').max),step:Number($('slider').step),
        effect:pay()?'Seller keeps '+money(d.values[0]):limit()?$('effect').textContent.split(' · ')[0]:''};
    },
    pick(i){choose(i)},
    edit(n){if(!reference()){stop();change(n)}}
  });
  let viewer,custom;
  function update(){
    const blocked=$('layout').classList.contains('quiz');
    panel.hidden=blocked;
    if(!panel.open||blocked){if(viewer)viewer.pause();return}
    if(!viewer||custom!==project){
      if(viewer)viewer.dispose();
      custom=project;
      viewer=DimauInside.attach(host,custom?['story']:first.concat('story'),story);
    }else viewer.redraw();
  }
  panel.addEventListener('toggle',update);
  window.addEventListener('chartupdate',update);
  new MutationObserver(update).observe($('layout'),{attributes:true,attributeFilter:['class']});
  if(params.get('tool')==='inside')panel.open=true;
  update();
})();
