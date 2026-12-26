/* Dimau | Inside • 2026-12-26
 * Canonical source in dimau-infographics/public/stories. First-party builds include only their own models.
 * Orthographic 3D. On-demand local films and stills. No library, tracking, web storage or account access. */
(function (global) {
  'use strict';
  const models = Object.create(null);
  const pi = Math.PI, tau = 2*pi, cos = Math.cos, sin = Math.sin;
  const clamp = (n,a,b) => Math.max(a,Math.min(b,n));
  const fmt = n => Number(n.toFixed(2)).toLocaleString('en-GB');
  const mix = (a,b,r) => a.map((v,i)=>v+(b[i]-v)*r);
  const add = (a,b) => a.map((v,i)=>v+b[i]);
  const copper = '#e18746', mint = '#54ddc3', amber = '#ffbd62', silver = '#a9c4d1',
        steel = '#537394', blue = '#438eeb', red = '#ed6659', ink = '#233f59', wood = '#aa6941';
  const hex = (c,k) => 'rgb('+[1,3,5].map(i=>clamp(Math.round(parseInt(c.slice(i,i+2),16)*k),0,255)).join(',')+')';
  const style = `
:host{display:block;min-width:0;color-scheme:dark;max-width:100%;text-align:left;container-type:inline-size}
*{box-sizing:border-box}
section{font:400 15px/1.45 system-ui,sans-serif;color:#edf7ff;background:#0d2338;border:1px solid #32516b;border-radius:20px;overflow:hidden;isolation:isolate;letter-spacing:normal;overflow-wrap:anywhere}
header,.bar,.line{display:flex;align-items:center;gap:7px;flex-wrap:wrap}
header{justify-content:space-between;padding:17px 19px 10px}
h2,h3,p{margin:0}
h2{font:650 clamp(20px,4cqw,27px)/1.2 system-ui;letter-spacing:-.035em;margin-top:3px}
h3{font-size:18px;line-height:1.25;margin-bottom:5px}
small,.hint,footer{color:#b4cde1;font-size:13px}
small{color:#80efd8;letter-spacing:.12em;font-weight:700;font-size:11px;text-transform:uppercase}
a{color:#8af5d8;text-underline-offset:3px;margin-right:10px;display:inline-block;padding:9px 0}
button,select{appearance:auto;cursor:pointer;font:600 14px/1.2 system-ui;color:#f3faff;border:1px solid #486780;padding:8px 12px;border-radius:11px;background:#18364f;min-height:44px;max-width:100%;white-space:normal;text-align:left;overflow-wrap:anywhere}
button:hover,select:hover{background:#2a506c}
button[aria-pressed=true],button.go{color:#062b2b;background:#76ebce;border-color:#76ebce}
:focus-visible{outline:3px solid #ffc361;outline-offset:2px}
.world{position:relative;overflow:hidden;background:radial-gradient(ellipse at 50% 46%,#1e445d,#071b30 75%);border-block:1px solid #294862}
canvas{width:100%;height:325px;height:clamp(240px,60cqw,435px);max-height:57vh;display:block;cursor:grab;touch-action:pan-y}
canvas:active{cursor:grabbing}canvas:focus-visible{outline-offset:-4px}
.hint{padding:5px 12px;text-align:center;background:#081e32}
.body{display:grid;grid-template-columns:minmax(0,1fr)}
.playbox,.copy{min-width:0}
.copy{padding:15px;display:flex;flex-direction:column;gap:12px;background:#102940}
.copy p{color:#d2e6f5}
.bar{padding:9px 12px;justify-content:center}
.bar button{min-width:44px;text-align:center}
.line>button{flex:1 1 auto}
.text{padding:12px 14px;border-left:3px solid #ffbf71;background:#0a2034;border-radius:3px 12px 12px 3px}
.meter{font-variant-numeric:tabular-nums;padding:11px 13px;font-size:16px;font-weight:600;color:#9df6e2;background:#061c2c;min-height:46px}
label{display:block;color:#d2e6f5;font-size:14px}
output{float:right;color:#fff;font-weight:700}
input{display:block;width:100%;accent-color:#7de6cf;margin:0;height:34px;cursor:pointer}
details{border-top:1px solid #36506a;padding-top:6px} summary{cursor:pointer;font-weight:600;padding:9px 0}
details p{padding-top:6px}
footer{padding:10px 16px;border-top:1px solid #2d4862}
[hidden]{display:none!important}
@container (min-width:790px){.body{grid-template-columns:minmax(0,1.6fr) minmax(315px,1fr)}.copy{padding:18px} .world{border-radius:0 15px 15px 0}.bar{justify-content:flex-start}}
@container (max-width:480px){header,.copy{padding:12px}.bar{gap:5px;padding:7px}.bar button{padding-inline:8px}.line>button{padding:7px 9px}.meter{font-size:15px}}
.steps{padding:12px}.steps button+button{margin-top:7px}.steps progress{display:block;width:100%;height:13px;margin:5px 0;accent-color:#5ce2c7}.steps button[aria-pressed=true] progress{accent-color:#075654}
.guide{font-size:13px;line-height:1.35;color:#c7dcec;padding:0 14px 12px;text-align:center}
@container(min-width:790px){.guide{text-align:left}}
.steps button{width:100%;line-height:1.45;padding:11px}.steps span{display:block;font-weight:400;margin-top:4px}.steps,.playbox table{overflow:auto;display:block}.steps.long,.playbox table{max-height:420px}.playbox table{width:100%;border-spacing:0;padding:12px}.playbox th,.playbox td{border-bottom:1px solid #33546b;padding:12px;text-align:left}.playbox td{text-align:right;color:#95f2d9;font-variant-numeric:tabular-nums}.playbox caption{text-align:left;padding:6px 12px}.chosen{background:#214864}.playbox [hidden]{display:none!important}.playbox table tbody{display:table;width:100%;table-layout:fixed}
section{background:#101820;border:1px solid #34414b;border-radius:18px;box-shadow:0 14px 30px #0002}
header{padding:19px 20px 9px}
small{color:#eac690;letter-spacing:.14em}
h2{color:#fffaf1;font-weight:620;letter-spacing:-.035em}
.guide,.hint,footer{color:#b5c3ce}
.world,.hint{background:#080e15;border-color:#33404e}
.photo canvas{height:auto;aspect-ratio:3/2;max-height:none;object-fit:contain}
.copy{background:linear-gradient(155deg,#1a2732,#101922)}
.copy p,label{color:#dae2e8}
.text,.meter{background:#0b131b;border-color:#e4b573}
.meter,a{color:#f0ce9f}
button,select{background:#1e2d3b;color:#edf3fa;border-color:#445667}
button:hover,select:hover{background:#354757}
button.go,button[aria-pressed=true]{background:#f2d2a1;color:#1c1915;border-color:#f2d2a1}
button.go:hover,button[aria-pressed=true]:hover{background:#ffe4ba}
input,.steps progress{accent-color:#eabe80}
.sceneFilm{position:absolute;inset:0 0 auto;width:100%;height:auto;aspect-ratio:3/2;pointer-events:none;object-fit:cover;display:block;background:#09121b}
.photo.drua .sceneFilm{aspect-ratio:100/62.97}
.screenPlay{position:absolute;z-index:1;right:10px;top:10px;background:#060d15cf;color:white;display:flex;gap:8px;align-items:center;justify-content:center;border:1px solid #ffffff70;border-radius:30px;min-width:88px;box-shadow:0 2px 14px #0003}
.screenPlay:before{content:'';width:0;height:0;border:6px solid transparent;border-left:9px solid currentColor;border-right:0}
.running .screenPlay:before{width:4px;height:12px;border:0;border-inline:3px solid currentColor}
@container(max-width:490px){.screenPlay{top:5px;right:6px;min-width:44px;font-size:0;gap:0;padding:0}.bar{gap:5px}.bar strong{width:100%}.bar button{font-size:13px;padding-inline:8px}}
.photo canvas{height:calc(66.67cqw + 66px);aspect-ratio:auto}
.photo.drua canvas{height:calc(62.97cqw + 66px)}
.world{container-type:inline-size}
@container(max-width:489px){.photo canvas{height:calc(66.67cqw + 52px)}.photo.drua canvas{height:calc(62.97cqw + 52px)}}

@media print{.bar,select,input,button,.hint{display:none!important}section{break-inside:avoid;print-color-adjust:exact}}
`;
  // Transform vertices once per primitive. Sort individual faces, wires and details in camera space.
  function camera(ctx,w,h,s,span) {
    const k = Math.min(w/1.47,h)*s.zoom/span, c=cos(s.yaw), q=sin(s.yaw), t=sin(s.tilt), u=cos(s.tilt);
    const queue=[], pins=[];
    function project([x,y,z]) {
      const depth=z*c-x*q;
      return [w*.5+k*(x*c+z*q),h*.51-k*(y*u-depth*t),depth*u+y*t];
    }
    function poly(vertices,col,light=1,edge=0) {
      const pts=vertices.map(project);
      queue.push({pts,col,light,edge,depth:pts.reduce((n,p)=>n+p[2],0)/pts.length});
    }
    function box(x,y,z,a,b,d,col) {
      const v=[[-1,-1,-1],[1,-1,-1],[1,1,-1],[-1,1,-1],[-1,-1,1],[1,-1,1],[1,1,1],[-1,1,1]]
        .map(([i,j,l])=>[x+a*i/2,y+b*j/2,z+d*l/2]);
      const side=(idx,l)=>poly(idx.map(i=>v[i]),col,l);
      side(c>0?[4,5,6,7]:[0,1,2,3],.92);
      side(q>0?[0,4,7,3]:[1,5,6,2],.67);
      side([2,3,7,6],1.29);
    }
    function rod(from,to,r,col) {
      const a=project(from),b=project(to);
      queue.push({a,b,r:Math.max(.65,k*r),col,depth:(a[2]+b[2])/2});
    }
    function wire(points,r,col){for(let i=1;i<points.length;i++)rod(points[i-1],points[i],r,col)}
    function disc(x,y,z,r,length,col,start=0,end=tau) {
      const rim=[],n=Math.ceil(28*(end-start)/tau);
      for(let i=0;i<=n;i++){
        const a=start+i*(end-start)/n;
        rim.push([x-length/2,y+r*cos(a),z+r*sin(a)]);
      }
      const cap=rim.map(v=>add(v,[length,0,0]));
      for(let i=1;i<rim.length;i++){
        const ang=start+(i-.5)*(end-start)/n;
        poly([rim[i-1],cap[i-1],cap[i],rim[i]],col,.85+.32*cos(ang-.45));
      }
      const front=q>0?rim:cap;
      poly([[front[0][0],y,z],...front],col,.8);
    }
    function pin(index,p){pins.push({index,p:project(p)})}
    function paint(){
      ctx.clearRect(0,0,w,h);
      ctx.lineJoin='round';ctx.lineCap='round';
      const backdrop=ctx.createRadialGradient(w*.43,h*.34,0,w*.45,h*.42,w*.72);
      backdrop.addColorStop(0,'#364758');backdrop.addColorStop(.58,'#16212c');backdrop.addColorStop(1,'#04090f');
      ctx.fillStyle=backdrop;ctx.fillRect(0,0,w,h);
      const finish=ctx.createLinearGradient(w*.12,0,w*.93,h*.25);
      for(const [at,color] of [[0,'#ffdb9f12'],[.24,'#fff1c83e'],[.29,'#e7b47618'],[.47,'#06111b46'],[.78,'#72acd51f'],[.86,'#eefaff36'],[1,'#070b1355']])finish.addColorStop(at,color);
      ctx.save();ctx.translate(w/2,h*.79);ctx.scale(1,.18);
      const shadow=ctx.createRadialGradient(0,0,0,0,0,w*.43);
      shadow.addColorStop(0,'#0009');shadow.addColorStop(1,'#0000');
      ctx.fillStyle=shadow;ctx.fillRect(-w,-w,2*w,2*w);ctx.restore();
      for(const e of queue.sort((a,b)=>a.depth-b.depth)){
        const {pts,col,light}=e;
        ctx.beginPath();
        if(pts){
          pts.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));ctx.closePath();
          const ys=pts.map(p=>p[1]),top=Math.min(...ys),bottom=Math.max(...ys);
          const gradient=ctx.createLinearGradient(0,top,0,bottom+.1);
          gradient.addColorStop(0,hex(col,light*1.25));
          gradient.addColorStop(.045,hex(col,light*1.05));
          gradient.addColorStop(.56,hex(col,light*.87));
          gradient.addColorStop(1,hex(col,light*.55));
          ctx.fillStyle=gradient;ctx.fill();ctx.lineWidth=.65;
          ctx.strokeStyle=e.edge?'#0b111854':'#090f1655';ctx.stroke();
          if(s.surface&&pts.length===4&&bottom-top>2){
            const sail=col==='#f3cb82'||col==='#eabc74';
            const timber=col===wood||['#cc8551','#c17f46','#d2945d','#bd854f','#dda664','#7e492d'].includes(col);
            const metal=col===steel||col===silver;
            if(timber||sail||metal){
              // Project a small piece of the scene material onto this face in local coordinates.
              const [a,b,,d]=pts,tex=s.surface;
              const source=sail?[.55,.39,.072,.091]:metal?[.341,.126,.142,.038]:
                tex.naturalWidth/tex.naturalHeight>1.55?[.18,.79,.046,.016]:[.57,.365,.057,.028];
              const u=b[0]-a[0],v=b[1]-a[1],r=d[0]-a[0],t=d[1]-a[1];
              if(Math.abs(u*t-v*r)>7){
                ctx.save();ctx.clip();ctx.transform(u,v,r,t,a[0],a[1]);
                ctx.globalAlpha=sail ? .55 : metal ? .19 : .44;
                ctx.drawImage(tex,source[0]*tex.naturalWidth,source[1]*tex.naturalHeight,source[2]*tex.naturalWidth,source[3]*tex.naturalHeight,0,0,1,1);
                ctx.restore();
              }
            }
          }
          if(bottom-top>2){
            ctx.save();ctx.clip();ctx.fillStyle=finish;
            ctx.fillRect(0,top,w,bottom-top);ctx.restore();
          }
        }else{
          ctx.moveTo(e.a[0],e.a[1]);ctx.lineTo(e.b[0],e.b[1]);
          ctx.lineWidth=e.r*2;ctx.strokeStyle=hex(col,.49);ctx.stroke();
          ctx.lineWidth=e.r*1.56;ctx.strokeStyle=col;ctx.stroke();
          if(e.r>1){
            ctx.save();ctx.translate(-e.r*.18,-e.r*.2);ctx.beginPath();ctx.moveTo(e.a[0],e.a[1]);ctx.lineTo(e.b[0],e.b[1]);
            ctx.lineWidth=e.r*.44;ctx.strokeStyle='#fff3d892';ctx.stroke();ctx.restore();
          }
        }
      }
      const used=[];
      for(const {index,p} of pins.sort((a,b)=>(b.index===s.part)-(a.index===s.part))){
        const on=index===s.part;
        let x=clamp(p[0],19,w-19),y=clamp(p[1],19,h-19);
        for(let i=0;i<15&&used.some(m=>Math.hypot(m.x-x,m.y-y)<36);i++){
          const a=i*2.4,r=38+5*i;
          x=clamp(p[0]+r*cos(a),19,w-19);y=clamp(p[1]+r*sin(a),19,h-19);
        }
        ctx.beginPath();ctx.moveTo(p[0],p[1]);ctx.lineTo(x,y);ctx.strokeStyle='#fff';ctx.lineWidth=1.4;ctx.stroke();
        ctx.beginPath();ctx.arc(x,y,on?15:12,0,tau);
        ctx.fillStyle=on?'#efc485':'#081019dd';ctx.fill();
        ctx.lineWidth=1.6;ctx.strokeStyle=on?'#fff3cc':'#cbd6df';ctx.stroke();
        ctx.fillStyle=on?'#142a3f':'#fff';ctx.textAlign='center';ctx.textBaseline='middle';
        ctx.font='bold 13px system-ui';ctx.fillText(String(index+1),x,y);
        used.push({index,x,y});
      }
      return used;
    }
    return {box,poly,rod,wire,disc,pin,paint};
  }
  models.transformer = {
    menu:'AC transformer',title:'Why change the voltage?',tag:'Electricity · Ideal transformer',span:5.4,yaw:-.46,
    hint:'Change the turns on the right. Watch the output and the journey to a home.',
    parts:[
      ['Input coil','Alternating current in the copper winding creates a changing magnetic field. The example starts with 12 V AC and 8 turns.'],
      ['Iron core','The steel loop guides changing magnetic flux through both coils. The dots indicate changing flux, not charges flowing between the coils.'],
      ['Output coil','Each turn links the same changing flux. Multiply 12 V by the number of output turns and divide by 8. More turns raise the voltage.'],
      ['Supply journey','A generating station can raise voltage for a line, then a second transformer lowers it near homes. Here the second ratio undoes the first. All values are scaled examples.']
    ],
    controls:[['Output turns',2,16,1,12,''],['Open the core',0,100,1,0,'%']],
    facts:([n,g])=>[['AC source','12 V · 8 turns'],['Line',fmt(12*n/8)+' V · '+n+' turns'],['Second stage',n+' → 8 turns'],['Home model','12 V AC'],['Core view',g?'Separated for inspection':'Closed']],
    equation:([n])=>'12 V × '+n+' ÷ 8 = '+fmt(12*n/8)+' V · '+(n===8?'Same voltage':n<8?'Step down':'Step up'),
    source:'Ideal AC ratios only. Opening parts changes the view, not the calculation. No losses or line drop.',
    links:[['OpenStax · induction','https://openstax.org/books/college-physics-ap-courses-2e/pages/23-section-summary']],
    quiz:['Which coil gives 24 V from this 12 V input?',['4 turns','16 turns'],1,'Twice the turns gives twice the voltage in this ideal model.'],
    draw({box,wire,rod,pin},s){
      const [turns,gap]=s.v, rise=gap*.009;
      for(let j=-1;j<=1;j+=2){
        box(0,j*1.48+rise*(j===1?1:0)-.25,0,4.1,.54,.77,steel);
        for(let k=-2;k<=2;k++)box(0,j*1.48+rise*(j===1?1:0)-.25,k*.145,4.11,.55,.025,silver);
        const x=j*1.72,n=j===1?turns:8,col=j===1?mint:copper;
        for(let k=0;k<14;k++)box(x,-.25+(k-6.5)*2.44/14,0,.66,2.44/14,.76,steel);
        for(const y of [-1.35,.85])box(x,y,0,1.17,.11,1.21,ink);
        const pitch=Math.min(.23,1.97/n),outside=j*.47;
        for(let i=0;i<n;i++){
          const y=-.25+(i-n*.5)*pitch;
          wire([[outside,y,.54],[-outside,y,.54],[-outside,y,-.54],[outside,y+pitch,-.54],[outside,y+pitch,.54]].map(v=>add(v,[x,0,0])),.052,col);
        }
        for(const d of [-1,1]){
          const y=-.25+d*n*pitch*.5;
          wire([[x+outside,y,.54],[j*2.8,y,.54],[j*2.8,y,1.03]],.053,col);
        }
        pin(j===1?2:0,[x,-.25,.6]);
      }
      if(!gap)for(let j=0;j<8;j++){
        const f=((j+sin(s.time*2.8)*.7+8)%8)/2,i=Math.floor(f);
        const p=[[-1.72,-1.73,.7],[-1.72,1.23,.7],[1.72,1.23,.7],[1.72,-1.73,.7],[-1.72,-1.73,.7]];
        rod(mix(p[i],p[i+1],f-i),mix(p[i],p[i+1],Math.min(1,f-i+.042)),.06,amber);
      }
      pin(1,[0,1.23+rise,.42]);pin(3,[2.8,-.25+Math.min(.23*turns,1.97)/2,1.04]);
    }
  };
  models.motor = {
    menu:'DC motor',title:'What turns the shaft?',tag:'Electricity · Brushed DC motor',span:5.7,yaw:-.63,
    hint:'Press Play. Open the magnets to see the coil swap contacts every half turn.',
    parts:[
      ['Magnets','The two poles set up a field across the gap. Move them apart to see inside the motor.'],
      ['Coil','Current runs in opposite directions along the two long sides. Opposite forces on those sides turn the loop about the shaft.'],
      ['Split ring','The two copper segments turn with the shaft. Every half turn the brushes swap segments, reversing the current in the loop so the turning effort keeps the same sense.'],
      ['Brushes','Stationary contacts connect the rotating ring to the supply. The ring changes the connection while the supply polarity stays fixed.'],
      ['Shaft','The coil turns the shaft. Follow the gold mark to see one revolution. The display uses slow motion, not a measured motor speed.']
    ],
    controls:[['Shaft angle',0,359,1,70,'°'],['Separate magnets',0,100,1,35,'%']],
    tick(s,dt){s.v[0]=(s.v[0]+dt*72)%360},
    facts:([a])=>[['Shaft',Math.floor(a)+'°'],['Brush pair',Math.abs(cos(a*pi/180))<.025?'Switching':cos(a*pi/180)>0?'A → B':'B → A'],['Supply','DC · fixed polarity'],['One turn','Two changes of contact']],
    equation:([a])=>Math.floor(a)+'° · '+(Math.abs(cos(a*pi/180))<.025?'Contacts switching':cos(a*pi/180)>0?'Coil current A → B':'Coil current B → A'),
    source:'Simplified single loop. Rotation is imposed to show the switching sequence. Speed and torque are not predicted.',
    links:[['Western Washington University · motor','https://physics.wwu.edu/electric-motor-st-louis']],
    quiz:['What changes every half turn?',['Current in the coil','Supply polarity'],0,'The split ring swaps the brushes that feed the coil.'],
    draw({box,disc,rod,wire,pin},s){
      const [degrees,apart]=s.v,a=degrees*pi/180,g=1.42+apart*.008;
      const spin=(x,r)=>[x,r*sin(a),r*cos(a)];
      for(const j of [-1,1]){
        box(-.76,j*g,0,2.96,.55,1.96,j===1?red:blue);
        box(-.76,j*(g+.33),0,3.02,.12,2,steel);
        box(1.71,0,j*.71,.49,.42,.52,ink);
        rod([1.71,0,j*.95],[2.5,-.69,j*1.35],.064,j===1?red:blue);
        const start=-a+(j===1?0:pi)+.06;
        disc(1.7,0,0,.44,.7,copper,start,start+pi-.12);
      }
      for(let x=-3;x<3;x+=.5)rod([x,0,0],[x+.5,0,0],.127,silver);
      for(let i=0;i<4;i++){
        const r=.82+i*.067;
        wire([spin(.77,r),spin(-2.18,r),spin(-2.18,-r),spin(.77,-r)],.04,copper);
      }
      for(const j of [-1,1]){
        rod(spin(.77,j*.9),spin(1.38,j*.38),.065,copper);
        const dir=(cos(a)>0?1:-1)*j;
        rod(spin(-.76-dir*.29,j*1.055),spin(-.76+dir*.29,j*1.055),.074,mint);
        for(const sign of [-1,1])rod(spin(-.76+dir*.29,j*1.055),spin(-.76+dir*.08,j*1.055+sign*.14),.051,mint);
      }
      rod([2.76,0,0],spin(2.76,.45),.072,amber);
      pin(0,[-1.85,g,1]);pin(1,spin(-1.05,1));pin(2,[1.73,.44,0]);pin(3,[1.76,0,.91]);pin(4,[2.87,0,0]);
    }
  };
  models.arm = {
    menu:'Robotic arm',title:'Can the arm reach its target?',tag:'Robotics · Feedback loop',span:5.5,yaw:-.28,
    hint:'Set a target. Press Play and watch the gap shrink. Set the correction to zero to stop feedback.',
    parts:[
      ['Target','The gold dot shows where you want the arm to point. Move the target to ask the controller for a new position.'],
      ['Controller','Subtract the measured angle from the target. At each step, apply the chosen fraction of that gap as a correction.'],
      ['Joint','The motor turns the arm by the correction. A negative correction moves it back. The green tip shows where it is now.'],
      ['Sensor','The measured angle returns to the controller. That starts another comparison. A correction of 100% closes the gap in one ideal step.']
    ],
    controls:[['Target angle',-65,65,1,48,'°'],['Correction per step',0,100,5,30,'%']],
    reset(s){s.angle=-42;s.elapsed=0;s.count=0},
    tick(s,dt){
      s.elapsed+=dt;
      if(s.elapsed>=.32){s.elapsed-=.32;s.count++;s.angle+=(s.v[0]-s.angle)*s.v[1]/100}
      if(Math.abs(s.v[0]-s.angle)<.05||!s.v[1])return false;
    },
    facts:([goal,g],s)=>[['Target',goal+'°'],['Measured',fmt(s.angle)+'°'],['Gap',fmt(goal-s.angle)+'°'],['Next change',fmt((goal-s.angle)*g/100)+'°'],['Steps',s.count+'']],
    equation:([goal,g],s)=>'Target '+goal+'° · Measured '+fmt(s.angle)+'° · Gap '+fmt(goal-s.angle)+'°'+(!g?' · Feedback off':''),
    source:'Discrete teaching model. It assumes perfect sensing, no load and instant motion at each step.',
    links:[['SIU · proportional control','https://engr.siu.edu/staff2/spezia/Web438A/Lecture%20Notes/lesson9et438a.pdf']],
    quiz:['A 20° gap with 25% correction gives which move?',['5°','15°'],0,'A quarter of 20° is 5°. The next gap will be 15°.'],
    draw({box,wire,rod,pin},s){
      const point=(a,r,z)=>[r*sin(a*pi/180),-1.03+r*cos(a*pi/180),z];
      box(0,-1.85,0,4.6,.35,1.95,steel);
      box(-1.65,-1.44,.25,1,.48,.91,ink);
      for(let i=0;i<5;i++)box(-2+i*.16,-1.39,.73,.08,.2,.06,i<s.v[1]/20?mint:steel);
      box(0,-1.34,0,1.34,.77,1.29,silver);
      rod([0,-1.03,-.52],[0,-1.03,.58],.47,blue);
      wire(Array.from({length:43},(_,i)=>point(-65+i*130/42,3,-.34)),.025,steel);
      for(let i=-60;i<=60;i+=15)rod(point(i,2.87,-.34),point(i,3.15,-.34),.026,silver);
      rod(point(s.v[0],0,-.17),point(s.v[0],3,-.17),.036,amber);
      rod(point(s.v[0],3,-.18),point(s.v[0],3,.05),.149,amber);
      for(const j of [-1,1])rod(point(s.angle,.1,j*.24),point(s.angle,2.9,j*.24),.145,silver);
      rod(point(s.angle,3,-.38),point(s.angle,3,.38),.19,mint);
      box(1.62,-1.44,.26,.86,.43,.92,blue);
      wire([[1.7,-1.46,.79],[1.7,-1.46,1.1],[-1.65,-1.46,1.1],[-1.65,-1.46,.75]],.04,mint);
      pin(0,point(s.v[0],3,0));pin(1,[-1.75,-1.37,.7]);pin(2,[0,-1,.65]);pin(3,[1.65,-1.44,.67]);
    }
  };
  models.ark = {finishAt100:true,
    title:'Inside Noah’s ark',tag:'Vakatekivu 6 · Genesis 6:14–16',span:5.85,yaw:-.47,tilt:.49,
    hint:'Slide the decks apart. Select a number, then compare the model with the verse.',
    parts:[
      ['Dimensions · verse 15','The length is six times the width. The solid outline uses the stated proportions. The exact shape is not given.'],
      ['Three decks · verse 16','Look for the lower, middle and upper decks. Separating them helps you count. The spaces between them are for display.'],
      ['Rooms · verse 14','The passage mentions rooms. The partitions here show one possible arrangement. Their number and positions are not specified.'],
      ['Side door · verse 16','Look for the gold panel on the side. The text gives its position on the side, but does not specify this size or exact location.']
    ],
    controls:[['Separate decks',0,100,1,44,'%']],
    tick(s,dt){s.v[0]=Math.min(100,s.v[0]+dt*20);return s.v[0]<100},
    facts:()=>[['Length','300 cubits'],['Width','50 cubits'],['Height','30 cubits'],['Decks','Lower, middle, upper']],
    equation:([n])=>'300 × 50 × 30 cubits · '+(n?'Decks separated':'Together at 6 : 1 length to width'),
    source:'Study model of Genesis 6:14–16. Deck heights, roof, rooms and door design are illustrative. No modern cubit length is assumed.',
    links:[['Read Vakatekivu 6:14–16','https://fijianbible.com/vakatekivu/6#v14']],
    quiz:['How many widths make up the length?',['Three','Six'],1,'300 divided by 50 is six. Three is the number of decks.'],
    draw({box,pin,poly,rod},s){
      const sep=s.v[0]*.0085;
      for(let i=0;i<3;i++){
        const y=(i-1.5)*(.24+sep);
        for(let j=0;j<8;j++)box((j-3.5)*.9,y,0,.9,.045,1.2,wood);
        for(const z of [-.58,.58]){
          for(let j=-8;j<=8;j++)box(j*.422,y+.128,z,.422,.223,.04,'#aa6941');
          for(let n=-8;n<=8;n++)box(.42*n,y+.125,z*1.045,.034,.24,.029,'#7e492d');
        }
        for(let x=-3.58;x<=3.59;x+=.895)box(x,y+.12,0,.038,.24,1.16,'#cc8551');
        for(let j=0;j<8;j++)box((j-3.5)*.89,y+.105,0,.89,.17,.035,wood);
        if(i===1)box(1.62,y+.13,.632,.49,.226,.034,amber);
      }
      const top=1.5*(.24+sep);
      for(let j=-12;j<12;j++){
        const x=j*.3;
        for(const side of [-1,1]){
          const edge=side*.61;
          poly([[x,top,edge],[x+.3,top,edge],[x+.3,top+.095,0],[x,top+.095,0]],j%2?'#c17f46':'#d2945d',side===1?1:.72,1);
          rod([x,top,edge],[x+.3,top,edge],.021,wood);
        }
        rod([x,top+.095,0],[x+.3,top+.095,0],.022,wood);
      }
      pin(0,[-3.58,top,0]);pin(1,[-2.2,-.5*(.24+sep),.6]);pin(2,[.4,.5*(.24+sep)+.23,0]);pin(3,[1.62,-.5*(.24+sep)+.13,.65]);
    }
  };
  models.drua = {finishAt100:true,
    title:'How does a drua turn?',tag:'Fiji · A double canoe',span:6.6,yaw:-.44,tilt:.31,
    hint:'Follow the foot of the sail from one end to the other. The smaller hull stays on the windward side.',
    parts:[
      ['Kata · Main hull','The longer hull carries the foot of the sail. Watch where that foot starts and where it ends.'],
      ['Cama · Smaller hull','The short hull stays towards the wind. Either end of the canoe can become the front.'],
      ['Deck and crossbeams','The beams join the hulls and support a platform. Separate the deck to see the beams below it.'],
      ['Laca · Sail','The crew shifts the sail to the other end. The former back becomes the front. This change of direction is called shunting.']
    ],
    controls:[['Move the sail',0,100,1,0,'%'],['Lift the deck',0,100,1,0,'%']],
    tick(s,dt){s.v[0]=Math.min(100,s.v[0]+dt*14);return s.v[0]<100},
    facts:([n,d])=>[['Sail',n<10?'At first end':n<90?'Moving across':'At other end'],['Windward hull','Cama'],['Hulls','Two, of different lengths'],['Deck',d?'Lifted for study':'On the beams']],
    equation:([n])=>n<10?'First bow · Wind crosses the cama first':n<90?'The sail shifts · The hulls keep their orientation':'New bow · The drua can travel the other way',
    source:'Museum interpretation. The rig movement, deck and hull shapes are simplified. Compare the model with the collection photographs.',
    links:[['Open the full cutaway','https://fijihistory.com/great-bure/drua/#open'],['Watch the turn','https://fijihistory.com/great-bure/drua/#turn'],['Te Papa · Drua','https://collections.tepapa.govt.nz/topic/2356'],['Cambridge · Sea of islands','https://maa.cam.ac.uk/sea-islands']],
    quiz:['What changes when the drua shunts?',['Which end leads','Which hull faces the wind'],0,'The rig shifts to the other end while the smaller hull stays windward.'],
    draw({box,poly,rod,wire,pin},s){
      const r=s.v[0]/100,lift=s.v[1]*.006;
      for(const j of [-1,1]){
        const L=j===1?4:3.26,z=j*.87,width=j===1?.48:.33;
        const pt=(i,k,level)=>{
          const x=i/12,shape=1-x*x;
          return [L*x,-1.5+.31*x**4+level*.68*shape,z+k*width*shape*(level?.45:1)];
        };
        for(let i=-12;i<12;i++){
          for(const k of [-1,1]){
            poly([pt(i,k,0),pt(i+1,k,0),pt(i+1,k,-1),pt(i,k,-1)],wood,k===1?.98:.68,1);
            rod(pt(i,k,0),pt(i+1,k,0),.048,copper);
          }
          if(i%2===0)wire([pt(i,-1,0),pt(i,0,-.88),pt(i,1,0)],.035,'#c6935d');
        }
      }
      for(let x=-2;x<=2;x+=.5)rod([x,-1.41,-1.28],[x,-1.41,1.33],.075,wood);
      for(let i=-7;i<=7;i++)for(const x of [-1.1125,1.1125])box(x,-1.27+lift,i*.16,2.225,.096,.148,i%2?'#bd854f':'#dda664');
      const mast=[0,2.33,.61], foot=[-3.45*cos(pi*r),-1.28+sin(pi*r)*1.02,.93],
            head=[1.06*cos(pi*r),2.72,1.16],clew=[2.84*cos(pi*r),-.24,1.22+1.45*sin(pi*r)];
      rod([0,-1.4,.69],mast,.102,wood);
      for(const x of [-1.92,1.92])rod(mast,[x,-1.38,-.93],.021,silver);
      for(let i=0;i<15;i++){
        const sample=(p,t)=>add(mix(foot,p,t),[0,0,.27*sin(t*pi)]);
        poly([sample(head,i/15),sample(clew,i/15),sample(clew,(i+1)/15),sample(head,(i+1)/15)],i%2?'#f3cb82':'#eabc74',1,1);
      }
      rod(foot,head,.06,wood);rod(foot,clew,.061,wood);
      for(const x of [-2.9,-2.2,-1.5]){
        wire([[x,-.5,-2.6],[x,-.5,-1.5],[x-.14,-.5,-1.77]],.031,mint);
        rod([x,-.5,-1.5],[x+.14,-.5,-1.77],.031,mint);
      }
      pin(0,[2.75,-1.47,1]);pin(1,[-2.65,-1.45,-.87]);pin(2,[-1,-1.2+lift,-.24]);pin(3,mix(foot,head,.67));
    }
  };
  // The photograph is a visual introduction. Dimensions and hidden mechanisms belong to the model.
  const tours={
    ark:{
      alt:'Illustrative reconstruction of a long timber ark at sea, with a door in its side.',
      points:[[.18,.49,'300 cubits long'],[.44,.49,'Three levels'],[.73,.44,'Rooms inside'],[.59,.51,'A door in the side']],
      lines:['The length is six times the width.','Lower, middle and upper decks.','The layout of the rooms is unknown.','Its exact position is illustrative.']
    },
    drua:{
      alt:'A Fijian drua under a triangular sail, with crew on the raised platform.',
      points:[[.8,.814,'Kata · main hull'],[.29,.748,'Cama · far side'],[.486,.645,'Deck and crossbeams'],[.65,.399,'Laca · sail']],
      lines:['Either end can lead.','The smaller hull stays windward.','The platform spans both hulls.','The crew shifts the rig to change ends.']
    },
    transformer:{
      alt:'Two copper windings around a common laminated iron core.',
      points:[[.293,.45,'Input winding'],[.5,.175,'Laminated core'],[.726,.456,'Output winding'],[.681,.765,'To the next stage']],
      lines:['Alternating current sets up a field.','Changing flux links both windings.','More turns give a higher voltage.','A second stage can lower the voltage.']
    },
    motor:{
      alt:'A brushed motor cutaway showing copper windings, a commutator, brushes and a shaft.',
      points:[[.39,.162,'Magnetic field'],[.443,.424,'Armature winding'],[.611,.439,'Commutator'],[.614,.304,'Brushes'],[.847,.471,'Drive shaft']],
      lines:['The poles create a field across the gap.','Forces on the winding turn the rotor.','The contacts switch each half turn.','The brushes stay in place.','The rotor drives the shaft.']
    },
    arm:{
      alt:'Orange industrial robot reaching towards a metal cylinder with its gripper.',
      points:[[.788,.782,'Target'],[.225,.817,'Control loop'],[.526,.174,'Driven joint'],[.709,.487,'Position feedback']],
      lines:['Set the position you want.','Compare the target with the reading.','Move through part of the gap.','Measure again and correct the error.']
    }
  };
  const beat=3.6;
  function showPhoto(ctx,w,h,s,photo,key,onScreen){
    const {points,lines}=tours[key],i=s.part,label=points[i][2];
    const a=s.clock>=beat*points.length?1:s.clock/beat%1,progress=Math.min(1,(i+a)/points.length);
    const imageH=w*photo.naturalHeight/photo.naturalWidth;
    const X=x=>w*x,Y=y=>imageH*y,light='#ffe2a7',ivory='#fffaf1';
    ctx.save();
    ctx.fillStyle='#09121b';ctx.fillRect(0,imageH,w,h-imageH);
    const pins=[],small=w<490;
    if(!onScreen){
    ctx.drawImage(photo,0,0,w,imageH);
    const stroke=(pts,color,width,portion=1)=>{
      ctx.beginPath();
      pts.forEach(([x,y],j)=>{
        if(!j){ctx.moveTo(X(x),Y(y));return}
        const p=clamp(portion*(pts.length-1)-j+1,0,1),[u,v]=pts[j-1];
        ctx.lineTo(X(u+(x-u)*p),Y(v+(y-v)*p));
      });
      ctx.lineWidth=width;ctx.strokeStyle=color;ctx.stroke();
    };
    ctx.lineJoin='round';ctx.lineCap='round';
    ctx.shadowColor='#050b0f';ctx.shadowBlur=4;
    const track=(pts,f=1)=>{
      stroke(pts,'rgba(0,12,18,.45)',4,f);
      stroke(pts,light,1.8,f);
    };
    const t=Math.min(1,a*1.8),phase=s.clock*1.8;
    if(key==='ark'){
      if(i===0)track([[.041,.377],[.814,.233]],t);
      if(i===1)for(let j=0;j<3;j++)track([[.15,.5-j*.044],[.74,.604-j*.115]],clamp(3*t-j,0,1));
      if(i===2)for(let j=0;j<6;j++)track([[.32+j*.078,.414-j*.011],[.32+j*.078,.536+j*.014]],clamp(t*6-j,0,1));
      if(i===3)track([[.559,.622],[.559,.435],[.622,.43],[.622,.631],[.559,.622]],t);
    }else if(key==='transformer'){
      const circuit=[[.295,.448],[.295,.18],[.712,.18],[.712,.716],[.295,.716],[.295,.448]];
      if(i===1){
        ctx.setLineDash([w*.018,w*.036]);ctx.lineDashOffset=w*.049*Math.sin(phase*2);
        track(circuit);ctx.setLineDash([]);
      }else if(i===3)track([[.728,.591],[.716,.72],[.667,.774]],t);
      else for(let j=0;j<7;j++){
        const x=i===0?.21:.66,y=.36+j*.035+.012*Math.sin(phase*3);
        track([[x,y],[x+.04,y+.007],[x+.123,y+.007],[x+.145,y]],clamp(7*t-j,0,1));
      }
    }else if(key==='drua'){
      if(i===0)track([[.037,.779],[.32,.83],[.71,.863],[.965,.841]],t);
      if(i===1)track([[.146,.724],[.3,.744],[.55,.746]],t);
      if(i===2)track([[.354,.655],[.561,.66],[.56,.618],[.366,.613],[.354,.655]],t);
      if(i===3)track(Array.from({length:33},(_,j)=>[.866-.72*j/32,.78-.026*j/32-.245*Math.sin(pi*j/32)]),t);
    }else if(key==='motor'){
      if(i===0)for(let j=0;j<3;j++)track([[.33+j*.071,.211],[.317+j*.071,.615]],t);
      else if(i===3)for(const dir of [-1,1])track([[.619,.432+dir*.179],[.614,.432+dir*.096]],t);
      else{
        const x=i===1?.484:i===2?.618:.834,r=i===1?.189:i===2?.123:.075;
        track(Array.from({length:36},(_,j)=>[x+.34*r*Math.cos(phase+j*.122),.45+r*Math.sin(phase+j*.122)]));
      }
    }else if(key==='arm'){
      if(i===0)track([[.772,.584],[.788,.771]],t);
      else if(i===1||i===3){
        const path=[[.286,.62],[.531,.167],[.719,.485],[.779,.656]];
        track(i===3?path.reverse():path,t);
      }else track(Array.from({length:24},(_,j)=>[.524+.09*Math.cos(j*.17+phase*.45),.175+.133*Math.sin(j*.17+phase*.45)]),t);
    }
    ctx.shadowBlur=0;
    const shade=ctx.createLinearGradient(0,imageH+1,0,imageH-24);
    shade.addColorStop(0,'#09121b');shade.addColorStop(1,'#09121b00');
    ctx.fillStyle=shade;ctx.fillRect(0,imageH-25,w,26);
    for(const [j,[x,y]] of points.entries()){
      const cx=X(x),cy=Y(y),on=i===j;
      ctx.beginPath();ctx.arc(cx,cy,on?11:7,0,tau);
      ctx.fillStyle=on?light:'#08131eba';ctx.fill();
      ctx.lineWidth=1.5;ctx.strokeStyle=on?'#fff8e3':'#fffc';ctx.stroke();
      ctx.fillStyle=on?'#08131e':'#fff';
      if(on){ctx.beginPath();ctx.arc(cx,cy,3.5,0,tau);ctx.fill();
        ctx.beginPath();ctx.arc(cx,cy,14+5*(.5-.5*Math.cos(a*tau*2)),0,tau);ctx.strokeStyle='#ffe1a699';ctx.stroke()}
      pins.push({index:j,x:cx,y:cy});
    }
    }
    ctx.textAlign='left';ctx.textBaseline='alphabetic';
    ctx.fillStyle=light;ctx.font='650 '+(small?14:19)+'px system-ui';
    ctx.fillText('0'+(i+1)+'   '+label,16,h-(small?31:41),w-30);
    ctx.fillStyle=ivory;ctx.font='500 '+(small?12:15)+'px system-ui';ctx.fillText(lines[i],16,h-(small?13:17),w-30);
    const cell=w/points.length;
    points.forEach((_,j)=>{
      ctx.fillStyle='#ffffff53';ctx.fillRect(j*cell,h-3,cell-3,3);
      ctx.fillStyle=light;ctx.fillRect(j*cell,h-3,(cell-3)*clamp(progress*points.length-j,0,1),3);
    });
    ctx.restore();return pins;
  }
  const sceneURL=key=>'/stories/inside-'+key+'.webp';
  function attach(host,choices,story) {
    if(!host || !host.attachShadow) return;
    const root=host.shadowRoot || host.attachShadow({mode:'open'});
    root.textContent='';
    const el=(tag,parent,text,cls)=>{
      const n=document.createElement(tag);
      if(cls)n.className=cls;
      if(text!=null)n.textContent=text;
      parent.appendChild(n);return n;
    };
    if('adoptedStyleSheets' in root && CSSStyleSheet.prototype.replaceSync){
      const sheet=new CSSStyleSheet();sheet.replaceSync(style);root.adoptedStyleSheets=[sheet];
    }else el('style',root,style);
    const btn=(p,t,click,cls)=>{const b=el('button',p,t,cls);b.type='button';b.onclick=click;return b};
    const empty=n=>{n.textContent=''};
    const wrap=el('section',root);wrap.lang='en';
    const top=el('header',wrap),head=el('div',top),tag=el('small',head),title=el('h2',head);
    const chooser=el('select',top);chooser.setAttribute('aria-label','Choose a model');
    const options=Object.assign(Object.create(null),models);
    if(story)options.story=story;
    for(const key of choices)chooser.add(new Option(options[key].menu||options[key].title,key));
    chooser.hidden=choices.length===1;
    const state=el('div',wrap,null,'bar');
    el('strong',state,'Show as');
    const guide=el('p',wrap,null,'guide');
    const views=['3D model','Steps','Table'];
    const modes=views.map((name,i)=>btn(state,name,()=>change(i)));
    const body=el('div',wrap,null,'body'),playbox=el('div',body,null,'playbox'),scene=el('div',playbox,null,'world');
    const canvas=el('canvas',scene);canvas.tabIndex=0;canvas.setAttribute('role','img');
    const help=el('div',scene,'','hint');
    const ctx=canvas.getContext('2d');
    if(!ctx)modes[0].hidden=true;
    const steps=el('div',playbox,null,'steps'),table=el('table',playbox),caption=el('caption',table),tbody=el('tbody',table);
    const meter=el('div',playbox,null,'meter'),cameraBar=el('div',playbox,null,'bar');
    const copy=el('div',body,null,'copy'),hint=el('p',copy),controls=el('div',copy);
    const trial=btn(copy,'',()=>{const task=model.trial();if(task){task.run();redraw()}},'go');
    trial.hidden=true;
    const motion=el('div',copy,null,'line');
    const play=btn(motion,'Play',toggle,'go');
    const nextFrame=btn(motion,'One step',()=>{pause();offer=false;if(filming()){s.part=(s.part+1)%model.parts.length;s.clock=s.part*beat}else advance(.32);redraw()});
    const reset=btn(motion,'Reset',()=>{pause();if(model.static){view();redraw()}else{const prior=mode;init(chooser.value);if(prior!==3)offer=false}});
    const tabs=el('div',copy,null,'line'),read=el('div',copy,null,'text');
    read.setAttribute('aria-live','polite');
    const name=el('h3',read),note=el('p',read),quiz=el('details',copy),summary=el('summary',quiz,'Check your understanding');
    const ask=el('p',quiz),answers=el('div',quiz,null,'line'),reply=el('p',quiz);reply.setAttribute('role','status');
    const foot=el('footer',wrap),source=el('p',foot),links=el('div',foot);
    const motionPref=global.matchMedia?.('(prefers-reduced-motion: reduce)');
    const hoverPref=global.matchMedia?.('(any-hover: hover)');
    let automatic=false,hovering=false,photo=null,offer=false,disposed=false,origin=0;
    const filming=()=>mode===3&&!!photo;
    const photoMode=btn(state,'Scene',()=>change(3));
    photoMode.remove();
    // Start networking only on actual intent. The still and its points remain usable offline.
    let film=null;
    function releaseFilm(){
      const old=film;
      if(!old)return;
      film=null;
      old.onplaying=old.onerror=null;
      old.pause();
      old.removeAttribute('src');
      old.load();
      old.remove();
    }
    function playFilm(){
      if(!film){
        const clip=film=el('video',scene,null,'sceneFilm');
        clip.hidden=true;
        clip.setAttribute('aria-hidden','true');
        clip.tabIndex=-1;
        clip.muted=clip.defaultMuted=clip.loop=clip.playsInline=true;
        clip.setAttribute('playsinline','');
        clip.disablePictureInPicture=true;
        clip.preload='none';
        clip.onplaying=()=>{
          if(film!==clip||!frame||!filming()||clip.paused)return;
          clip.hidden=false;
          pins=[];
        };
        clip.onerror=()=>{if(film===clip)releaseFilm()};
        clip.src="/stories/inside-"+chooser.value+".mp4";
      }
      const current=film;
      const failed=()=>{if(film===current&&current.paused)releaseFilm()};
      try{current.play()?.catch(failed)}catch{failed()}
    }
    const barPlay=btn(scene,'Play',toggle,'screenPlay');
    function change(i){
      offer=false;pause();mode=i;redraw();
    }
    function showModel(){
      offer=false;
      if(filming()){pause();mode=0}
    }
    function loadPhoto(key){
      releaseFilm();photo=null;photoMode.remove();offer=!!ctx&&!model.static&&!!tours[key];
      if(!offer)return;
      const asset=new Image();
      asset.referrerPolicy='no-referrer';
      asset.decoding='async';
      asset.onload=()=>{
        if(disposed||s.image!==asset||!asset.naturalWidth)return;
        photo=asset;
        s.surface=asset;
        scene.classList.toggle('drua',key==='drua');
        state.insertBefore(photoMode,modes[0]);
        if(offer&&mode===0&&!drag&&(!frame||automatic)){
          const resume=automatic;
          pause();mode=3;s.clock=s.part*beat;
          if(resume)run(true);
        }
        redraw();
      };
      s.image=asset;
      asset.src=sceneURL(key);
    }
    function run(auto){
      if(frame||disposed||document.hidden)return;
      if(!auto)offer=false;
      automatic=auto;origin=s.yaw;s.orbit=0;
      if(filming()){
        if(s.clock>=beat*model.parts.length){s.clock=0;s.part=0}
      }else{
        if(model.finishAt100&&Math.round(s.v[0])>=100)s.v[0]=0;
        if(model.reset&&Math.abs(s.v[0]-s.angle)<.05)model.reset(s);
      }
      scene.classList.add('running');
      play.textContent=barPlay.textContent='Pause';frame=requestAnimationFrame(loop);
      if(filming())playFilm();
    }
    function stopPreview(){if(automatic)pause()}
    function leave(){hovering=false;stopPreview()}
    canvas.onpointerenter=e=>{
      if(e.pointerType!=='mouse'||e.buttons||hovering||motionPref?.matches||!hoverPref?.matches)return;
      hovering=true;run(true);
    };
    scene.onpointerleave=leave;
    motionPref?.addEventListener?.('change',stopPreview);
    const visibility=global.IntersectionObserver?new IntersectionObserver(items=>{
      if(!items[items.length-1].isIntersecting){leave();if(film&&filming())pause()}
    }):null;
    visibility?.observe(canvas);

    let s,model,mode=ctx&&choices[0]!=='story'?0:1,frame=0,last=0,drag,pins=[],ranges=[],partButtons=[],stepButtons=[],cells=[],series='';
    const act=(dy,dt,dz)=>{
      showModel();stopPreview();s.yaw+=dy;s.tilt=clamp(s.tilt+dt,.04,1.39);s.zoom=clamp(s.zoom*dz,.65,1.9);redraw();
    };
    for(const [label,desc,delta] of [['↶','Turn left',[-.3,0,1]],['↷','Turn right',[.3,0,1]],['−','Zoom out',[0,0,.85]],['+','Zoom in',[0,0,1/.85]]]){
      btn(cameraBar,label,()=>act(...delta)).setAttribute('aria-label',desc);
    }
    btn(cameraBar,'Top view',()=>{showModel();stopPreview();s.tilt=1.37;redraw()});
    btn(cameraBar,'Home view',()=>{showModel();stopPreview();view();redraw()});
    function view(){s.yaw=model.yaw;s.tilt=model.tilt||.32;s.zoom=1}
    function pause(){
      if(film&&!film.paused)film.pause();
      if(film)film.hidden=true;
      cancelAnimationFrame(frame);frame=0;last=0;automatic=false;
      scene.classList.remove('running');play.textContent=barPlay.textContent='Play';
      if(film&&filming()&&!disposed)redraw();
    }
    function advance(dt){
      if(filming()){
        const end=beat*model.parts.length;
        s.clock=automatic?(s.clock+dt)%end:Math.min(end,s.clock+dt);
        s.part=Math.min(model.parts.length-1,Math.floor(s.clock/beat));
        return s.clock<end;
      }
      if(model.static){
        s.orbit=Math.min(1,s.orbit+dt/7);
        s.yaw=origin+.39*Math.sin(tau*s.orbit)*Math.sin(pi*s.orbit);
        return s.orbit<1;
      }
      s.time+=dt;return model.tick?model.tick(s,dt):true;
    }
    function loop(now){
      if(!host.isConnected||!host.getClientRects().length||document.hidden){pause();return}
      if(!last)last=now;
      if(now-last>= (motionPref?.matches?200:film&&!film.hidden?90:33)){
        const more=advance(Math.min(.32,(now-last)/1000));last=now;redraw();
        if(more===false){pause();return}
      }
      frame=requestAnimationFrame(loop);
    }
    function toggle(){
      if(frame){pause();return}
      run(false);
    }
    function choose(i){
      pause();offer=false;s.part=i;s.clock=i*beat;
      if(model.pick)model.pick(i);
      redraw();
    }
    function buildParts(){
      empty(tabs);empty(steps);empty(tbody);
      partButtons=[];stepButtons=[];cells=[];
      const long=model.parts.length>8;
      steps.classList.toggle('long',long);
      const pick=long?el('select',tabs):null;
      if(pick){pick.setAttribute('aria-label','Choose an item');pick.onchange=()=>choose(pick.selectedIndex)}
      model.parts.forEach(([label,detail],i)=>{
        const item=(i+1)+' · '+label;
        if(pick)pick.add(new Option(item,String(i)));
        else partButtons.push(btn(tabs,item,()=>choose(i)));
        const b=btn(steps,'',()=>choose(i));
        el('strong',b,item);
        if(model.measure){
          const bar=el('progress',b);
          bar.setAttribute('aria-hidden','true');
        }
        el('span',b,detail);stepButtons.push(b);
      });
      for(const [key,val] of model.facts(s.v,s)){
        const tr=el('tr',tbody),th=el('th',tr,key);th.scope='row';
        cells.push(el('td',tr,val));
      }
    }
    function init(key){
      pause();model=options[key];chooser.value=key;series='';
      if(mode===3)mode=0;

      s={part:0,v:model.controls.map(c=>c[4]),time:0,clock:0};
      loadPhoto(key);
      view();if(model.reset)model.reset(s);
      if(model.sync){model.sync(s);series=JSON.stringify(model.parts.map(item=>item[0]))}
      tag.textContent=model.tag;title.textContent=model.title;hint.textContent=model.hint;
      caption.textContent=model.title;wrap.setAttribute('aria-label',model.title);
      play.hidden=nextFrame.hidden=!!model.static;
      reset.textContent=model.static?'Reset view':'Reset';
      empty(controls);ranges=[];
      model.controls.forEach(([label,min,max,step,val,unit],i)=>{
        const row=el('label',controls,label),out=el('output',row),input=el('input',row);
        input.type='range';input.min=min;input.max=max;input.step=step;input.value=val;
        input.setAttribute('aria-label',label);
        input.oninput=()=>{
          showModel();if(model.tick&&key!=='arm')pause();
          s.v[i]=Number(input.value);if(model.edit)model.edit(i,s.v[i]);redraw();
        };
        ranges.push({input,out,unit,row});
      });
      trial.hidden=true;
      quiz.open=false;quiz.hidden=!model.quiz;empty(answers);empty(reply);
      if(model.quiz){
        const [q,a,yes,why]=model.quiz;ask.textContent=q;
        a.forEach((t,i)=>btn(answers,t,()=>{reply.textContent=(i===yes?'Correct. ':'Try again. ')+why}));
      }
      empty(links);
      for(const [text,url] of model.links||[]){
        const a=el('a',links,text);a.href=url;
        if(a.origin!==location.origin){a.target='_blank';a.rel='noopener noreferrer'}
      }
      buildParts();redraw();
    }
    function write(node,value){if(node.textContent!==value)node.textContent=value}
    function redraw(){
      if(!s)return;
      scene.hidden=mode!==0&&mode!==3;cameraBar.hidden=mode!==0;
      scene.classList.toggle('photo',filming());
      barPlay.hidden=scene.hidden;
      photoMode.setAttribute('aria-pressed',String(filming()));
      const canHover=hoverPref?.matches&&!motionPref?.matches;
      write(help,filming()&&film&&!film.hidden?'Pause to explore the parts · Drag to open 3D':filming()?(canHover?'Hover to play · ':'')+'Choose a point or drag to open 3D':(canHover?'Hover to play · ':'')+'Drag or use arrow keys to turn');
      if(!model.sync)write(hint,filming()?'Play the reconstruction. Pause to choose a point, or open the 3D model to explore.':model.hint);
      write(nextFrame,filming()?'Next part':'One step');
      controls.hidden=filming();
      steps.hidden=mode!==1;table.hidden=mode!==2;
      modes.forEach((b,i)=>b.setAttribute('aria-pressed',String(i===mode)));
      if(model.sync){
        model.sync(s);
        const task=model.trial();
        trial.hidden=!task;
        if(task)write(trial,task.text);
        modes[1].textContent=model.partView;
        tag.textContent=model.tag;
        const stamp=JSON.stringify(model.parts.map(item=>item[0]));
        if(series!==stamp){series=stamp;buildParts()}
        wrap.setAttribute('aria-label',model.title);
        hint.textContent=model.hint;caption.textContent=model.title;title.textContent=model.title;
      }
      const parts=model.parts;
      write(guide,filming()?(chooser.value==='drua'?'Museum interpretation · Select 3D model to move the sail.':'Illustrative reconstruction · Select 3D model for the working controls.'):model.sync
        ? (model.partView==='Steps'?'Follow the running total, or use the table for each stage on its own.':'Compare shares of the total, or use the table for exact figures.')
        : (ctx?'Turn the model to explore. ':'')+'Follow the steps to see how it works. Use the table for details.');
      if(!model.sync)write(modes[1],'Steps');
      for(let i=0;i<parts.length;i++){
        if(model.measure)stepButtons[i].querySelector('progress').value=model.measure(i);
        if(model.sync&&stepButtons[i].lastChild.textContent!==parts[i][1])stepButtons[i].lastChild.textContent=parts[i][1];
        for(const b of [partButtons[i],stepButtons[i]])if(b)b.setAttribute('aria-pressed',String(i===s.part));
      }
      if(tabs.firstChild&&tabs.firstChild.tagName==='SELECT')tabs.firstChild.selectedIndex=s.part;
      tabs.hidden=mode===1;
      const current=parts[s.part];
      const label=(s.part+1)+' · '+current[0];
      if(name.textContent!==label)name.textContent=label;
      const detail=model.detail?model.detail(s):current[1];
      if(note.textContent!==detail)note.textContent=detail;
      meter.hidden=filming();
      if(!filming())write(meter,model.equation(s.v,s));
      write(source,model.source);
      const facts=model.facts(s.v,s);
      facts.forEach((f,i)=>{write(cells[i],f[1]);cells[i].parentElement.classList.toggle('chosen',!!model.pick&&i===s.part)});
      ranges.forEach(({input,out,unit,row},i)=>{
        if(model.range)model.range(input,row,s);
        input.value=chooser.value==='motor'&&i===0?Math.floor(s.v[i]):s.v[i];
        write(out,fmt(Number(input.value))+unit);
        input.setAttribute('aria-valuetext',out.textContent);
      });
      if(scene.hidden||!ctx){pins=[];return}
      const w=canvas.clientWidth,h=canvas.clientHeight;
      if(w<2||h<2)return;
      const scale=Math.min(global.devicePixelRatio||1,2);
      if(canvas.width!==Math.round(w*scale))canvas.width=Math.round(w*scale);
      if(canvas.height!==Math.round(h*scale))canvas.height=Math.round(h*scale);
      ctx.setTransform(scale,0,0,scale,0,0);
      if(filming()){
        canvas.setAttribute('aria-label',tours[chooser.value].alt+' '+label);
        const onScreen=film&&!film.hidden;
        pins=showPhoto(ctx,w,h,s,photo,chooser.value,onScreen);
        return;
      }
      canvas.setAttribute('aria-label',model.title+'. '+label+'. '+meter.textContent);
      const cam=camera(ctx,w,h,s,model.span);
      model.draw(cam,s);pins=cam.paint();
    }
    chooser.onchange=()=>init(chooser.value);
    canvas.onpointerdown=e=>{
      if(!e.isPrimary||e.button!==0)return;
      offer=false;drag={x:e.clientX,y:e.clientY,yaw:s.yaw,tilt:s.tilt,moved:false};canvas.setPointerCapture(e.pointerId);
    };
    canvas.onpointermove=e=>{
      if(!drag||!e.isPrimary)return;
      const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
      if(Math.abs(dx)+Math.abs(dy)<5&&!drag.moved)return;
      showModel();stopPreview();drag.moved=true;s.yaw=drag.yaw+dx*.012;s.tilt=clamp(drag.tilt+dy*.009,.04,1.39);redraw();
    };
    canvas.onpointerup=e=>{
      if(drag&&!drag.moved){
        const r=canvas.getBoundingClientRect();
        const distance=b=>Math.hypot(e.clientX-r.left-b.x,e.clientY-r.top-b.y);
        const p=pins.filter(b=>distance(b)<22).sort((a,b)=>distance(a)-distance(b))[0];
        if(p)choose(p.index);
        else if(filming()&&(e.pointerType==='touch'||(film&&!film.hidden)))toggle();
      }
      drag=null;
    };
    canvas.onpointercancel=()=>{drag=null};
    canvas.onkeydown=e=>{
      if(e.altKey||e.ctrlKey||e.metaKey)return;
      const key=e.key,delta={ArrowLeft:[-.22,0,1],ArrowRight:[.22,0,1],ArrowUp:[0,.12,1],ArrowDown:[0,-.12,1],'+':[0,0,1.1],'-':[0,0,.9]}[key];
      if(Array.isArray(delta)){e.preventDefault();e.stopPropagation();act(...delta)}
    };
    const resize=global.ResizeObserver?new ResizeObserver(redraw):null;
    if(resize)resize.observe(playbox);else global.addEventListener('resize',redraw);
    document.addEventListener('visibilitychange',pause);
    init(choices[0]);
    return {pause,redraw,show(key){if(choices.includes(key))init(key)},dispose(){
      disposed=true;pause();releaseFilm();visibility?.disconnect();motionPref?.removeEventListener?.('change',stopPreview);
      if(resize)resize.disconnect();else global.removeEventListener('resize',redraw);
      document.removeEventListener('visibilitychange',pause);empty(root);
    }};
  }
  global.DimauInside={attach};
})(window);
