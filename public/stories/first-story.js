(()=>{
  const style=document.createElement('style');
  style.id='dg-design-32';
  style.textContent=`
    main:has(>#layout){display:flex;flex-direction:column;reading-flow:flex-visual}
    main>nav{order:-2}
    main>#layout{order:-1}
    main>#layout #readout{font-variant-numeric:tabular-nums}
    main>#layout #readout strong{font-weight:650}
    main>#layout #editor{border-color:#5ebaae;box-shadow:0 8px 24px #04162214}
    main>#layout #slider{width:100%;cursor:ew-resize}
    main>#layout #editor #effect{font-weight:650;line-height:1.4}
    main>#layout #chart .row:is(:hover,:focus-visible){outline:2px solid #46ab9c;outline-offset:1px;border-radius:8px}
    @media(max-width:780px){
      main>#layout{display:flex;flex-direction:column;reading-flow:flex-visual;align-items:stretch!important;gap:12px;width:100%}
      main>#layout>article:not([hidden]),main>#layout>aside:not([hidden]){display:contents}
      main>#layout>article>*,main>#layout>aside>*{min-width:0;align-self:stretch!important;width:100%;box-sizing:border-box}
      main>#layout>article>:is(.line:first-child,#title,#intro,#special,#readout,.line:has(#views),#chart){order:-2;margin-block:0}
      main>#layout #editor{order:-1;padding:12px;margin-bottom:8px;position:static}
      main>#layout #readout{padding-block:9px}
      main>#layout #editor #item{font-size:23px;margin:0}
      main>#layout #editor #amountLabel{margin-top:4px}
      main>#layout #chart{padding-top:0}
      main>#layout #title{font-size:clamp(31px,8vw,40px)}
      main>#layout #intro{font-size:15px;line-height:1.45}
      main>#layout #views{flex-wrap:wrap}
      main>#layout #views button{padding-inline:8px}
      main>#layout #editor input[type=number]{min-width:0}
    }
    @media(prefers-reduced-motion:no-preference){
      main>#layout #chart .row i{transition:width .15s ease-out}
      @supports(animation-timeline:view()){main>#layout #editor{animation:dg32enter linear both;animation-timeline:view();animation-range:entry 0% entry 70%}
      @keyframes dg32enter{from{translate:0 8px}to{translate:0 0}}}
    }`;
  document.head.append(style);
  const layout=document.getElementById("layout"),tools=document.getElementById("inside");
  if(layout&&tools&&tools.parentElement===layout.parentElement)tools.before(layout);
})();
