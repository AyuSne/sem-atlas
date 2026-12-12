'use strict';
const Studio=(()=>{
 const C='#dfedf5',T='#64efcc',B='#ffc171',M='#9bb4c7',R='#ff8a83',P='#70b9ff',G='#385268',bg='#0d1c29';
 const tau=Math.PI*2,rad=Math.PI/180;
 const fixed=(x,d=1)=>Number(x).toFixed(d);
 const lerp=(a,b,t)=>a+(b-a)*t;
 const sq=x=>x*x;
 const color=(n,a=1)=>{const k=clamp(Math.round(n*255),0,255);return 'rgba('+k+','+k+','+k+','+a+')'};
 const palette=[T,B,P,R,C];
 function paint(el){
   const c=el.getContext('2d'),w=el.clientWidth,h=el.clientHeight,d=Math.min(2,devicePixelRatio);
   if(!w||!h)return;
   if(el.width!==Math.round(w*d)||el.height!==Math.round(h*d)){el.width=w*d;el.height=h*d}
   c.setTransform(d,0,0,d,0,0);c.globalAlpha=1;c.lineJoin='round';c.lineCap='round';
   const gradient=c.createRadialGradient(w*.42,h*.43,0,w*.48,h*.5,Math.max(w,h)*.75);
   gradient.addColorStop(0,'#1c3549');gradient.addColorStop(1,'#091621');
   c.fillStyle=gradient;c.fillRect(0,0,w,h);
   function rect(x,y,a,b,col,r=0){
    c.fillStyle=col;
    if(!r){c.fillRect(x,y,a,b);return}
    c.beginPath();c.roundRect(x,y,a,b,r);c.fill()
   }
   function line(x1,y1,x2,y2,col=G,s=1){
    c.strokeStyle=col;c.lineWidth=s;c.beginPath();c.moveTo(x1,y1);c.lineTo(x2,y2);c.stroke();
   }
   function path(points,col=C,s=1,fill=false){
    if(!points.length)return;
    c.beginPath();for(const [x,y] of points)c.lineTo(x,y);
    if(fill){c.closePath();c.fillStyle=fill;c.fill()}
    if(s){c.strokeStyle=col;c.lineWidth=s;c.stroke()}
   }
   function dot(x,y,r,col=C,ring=0){
    c.beginPath();c.arc(x,y,Math.max(0,r),0,tau);
    if(ring){c.strokeStyle=col;c.lineWidth=ring;c.stroke()}else{c.fillStyle=col;c.fill()}
   }
   function ball(x,y,r,col){
    const g=c.createRadialGradient(x-.31*r,y-.34*r,.01*r,x,y,r);
    g.addColorStop(0,'#f5ffff');g.addColorStop(.32,col);g.addColorStop(1,'#112335');dot(x,y,r,g)
   }
   function text(x,y,t,col=C,align='center',sz=12,width=w-12){
    c.font='500 '+sz+'px system-ui, sans-serif';c.textAlign=align;c.textBaseline='middle';c.fillStyle=col;
    c.fillText(t,x,y,Math.max(1,width));
   }
   function arrow(x,y,u,v,col=T,th=1.6){
    const t=Math.atan2(v-y,u-x);
    line(x,y,u,v,col,th);
    if(Math.hypot(u-x,v-y)>7)for(const d of [-.52,.52])line(u,v,u-7*Math.cos(t+d),v-7*Math.sin(t+d),col,th)
   }
   function panel(box,title,caption=''){
    const [x,y,a,b]=box;
    rect(x,y,a,b,'#09172297',10);
    const compact=b<178;
    text(x+12,y+(compact?14:18),title,C,'left',12,a-24);
    if(caption)text(x+12,y+b-(compact?12:15),caption,M,'left',11,a-23);
    if(compact)return [x+12,y+26,a-24,Math.max(1,b-(caption?49:34))];
    return [x+12,y+37,a-24,b-(caption?68:49)]
   }
   function split(ratio=.53){
    if(w<530)return [[8,8,w-16,(h-24)*ratio],[8,16+(h-24)*ratio,w-16,(h-24)*(1-ratio)]];
    return [[12,12,(w-34)*ratio,h-24],[22+(w-34)*ratio,12,(w-34)*(1-ratio),h-24]];
   }
   function axes(box,title,cap){
    const [x,y,a,b]=panel(box,title,cap);
    for(let k=0;k<=4;k++)line(x,y+b*k/4,x+a,y+b*k/4,G,.55);
    line(x,y,x,y+b,G);return [x,y,a,b];
   }
   function graph(box,f,col=T,sz=1.7,steps=145){
    const [x,y,a,b]=box;
    path(Array.from({length:steps+1},(_,i)=>[x+a*i/steps,y+b*(1-clamp(f(i/steps,i),0,1))]),col,sz)
   }
   function image(box,source,fit=true){
    let [x,y,a,b]=box;
    if(fit){const f=Math.min(a/source.width,b/source.height);x+=(a-source.width*f)/2;y+=(b-source.height*f)/2;a=source.width*f;b=source.height*f}
    c.drawImage(source,x,y,a,b);return [x,y,a,b]
   }
   function cross(x,y,r=9,col=B){dot(x,y,r,col,1.4);line(x-r-4,y,x+r+4,y,col);line(x,y-r-4,x,y+r+4,col)}
   function clip(box,fn){c.save();c.beginPath();c.rect(...box);c.clip();fn();c.restore()}
   function view(box,yaw,pitch,span=2.8,vspan=span){
    const [x,y,a,b]=box,S=Math.min(a/span,b/vspan);
    const cs=Math.cos(yaw),sn=Math.sin(yaw),ct=Math.cos(pitch),st=Math.sin(pitch);
    function pt(u,v,z){
     const X=cs*u-sn*v,Y=sn*u+cs*v;
     return [x+a/2+X*S,y+b/2+(Y*st+z*ct)*S,(Y*ct-z*st)*S];
    }
    const curve=(f,n=64)=>Array.from({length:n+1},(_,i)=>pt(...f(i/n)));
    const poly=(arr,col,fill,sz=.8)=>path(arr.map(p=>pt(...p)),col,sz,fill);
    const ring=(r,z,col,s=1,x=0,y=0)=>path(curve(t=>[x+r*Math.cos(t*tau),y+r*Math.sin(t*tau),z]),col,s);
    function band(r,z,depth,hole=0,col='#86a0b2',x=0,y=0){
      const sx=pt(x,y,z)[0],sy=pt(x,y,z)[1],R=r*S;
      const g=c.createLinearGradient(sx-R,sy,sx+R,sy);
      for(const [t,k] of [[0,'#23394b'],[.19,col],[.32,'#d1e3ec'],[.53,col],[.78,'#324857'],[1,col]])g.addColorStop(t,k);
      const arc=(a,b,h,side)=>curve(t=>[x+a*Math.cos(t*side*Math.PI-yaw),y+a*Math.sin(t*side*Math.PI-yaw),z+h],b);
      const top=arc(r,32,0,1),rear=arc(r,32,0,-1),base=arc(r,32,depth,1);
      path(top.concat(base.reverse()),'#c1daec66',.65,g);
      c.beginPath();
      for(const p of top.concat(rear.reverse()))c.lineTo(p[0],p[1]);
      c.closePath();
      if(hole){const inner=arc(hole,32,0,1).concat(arc(hole,32,0,-1).reverse());c.moveTo(...inner[0].slice(0,2));for(const p of inner)c.lineTo(p[0],p[1]);c.closePath()}
      c.fillStyle=col;c.fill('evenodd');c.strokeStyle='#d6ebfb99';c.lineWidth=.8;c.stroke();
    }
    function box3(x0,y0,z,a,b,depth,col){
     const upper=[[x0,y0,z],[x0+a,y0,z],[x0+a,y0+b,z],[x0,y0+b,z]];
     const lower=upper.map(([u,v])=>[u,v,z+depth]);
     for(let i=0;i<4;i++){
       const j=(i+1)%4;
       if(pt(...upper[j])[0]>pt(...upper[i])[0])continue;
       poly([upper[i],upper[j],lower[j],lower[i]],'#abcde344',col);
       poly([upper[i],upper[j],lower[j],lower[i]],G,i%2?'#0004':'#0006',.35)
     }
     poly(upper,'#cee5f988',col)
    }
    function line3(start,end,col,s=1){path([pt(...start),pt(...end)],col,s)}
    return {pt,S,poly,curve,ring,band,box3,line3};
   }
   return {w,h,c,rect,line,path,dot,ball,text,arrow,panel,split,axes,graph,image,cross,clip,view};
 }
 function pixels(w,h,fn){
   const el=document.createElement('canvas');el.width=w;el.height=h;
   const c=el.getContext('2d'),data=c.createImageData(w,h);
   for(let j=0;j<w*h;j++){
    const v=fn(j%w,Math.floor(j/w),j);
    if(typeof v==='number')data.data[4*j]=data.data[4*j+1]=data.data[4*j+2]=v*255;
    else for(let i=0;i<3;i++)data.data[4*j+i]=255*v[i];
    data.data[4*j+3]=255;
   }
   c.putImageData(data,0,0);return el
 }
 function memo(){
   const cache=new Map();
   return (key,args,fn)=>{
     const sig=JSON.stringify(args);
     if(cache.get(key)?.sig!==sig)cache.set(key,{sig,value:fn()});
     return cache.get(key).value;
   }
 }
 return {C,T,B,M,R,P,G,bg,tau,rad,sq,lerp,fixed,color,palette,paint,pixels,memo};
})();

'use strict';
const workshop={};
const labVisibility={
 journey:s=>({rotate:s.inspect===0}),
 quanta:s=>({time:s.show<3,rotate:s.show<3,temp:s.show<3,spacing:s.show<2,tip:s.show>=3,strength:s.show>=3,imageForce:s.show>=3}),
 section:s=>({threshold:s.shape===1}),
 stage:s=>({time:s.task===1}),
 vacuumline:s=>({rotate:s.mode===2,time:s.mode!==0||s.pressure>0}),
 transfer:s=>({time:s.mode!==1}),
 frames:s=>({time:s.mode!==2}),
 magnet:s=>({gap:s.part===4,bore:s.part===4,cone:s.part===4,branch:s.part>=3||s.plot===1}),
 preparation:s=>({size:s.feature!==2}),
 spectra:s=>({time:true}),
};
const routesLab=[
 ['走进电镜','从电子枪到样品台，拆开仪器看各部件如何配合。','column magnet vacuumline stage','gun coil lens'],
 ['跟随电子','改变电子的初始条件，观察轨迹、能量与束斑。','atom transport lattice quanta guns phase stop electrostatic immersion airy correct','electron scan aberration'],
 ['理解成像','沿信号的来路，追到记录它的那一个像素。','journey origin et inlens quadrant solid transfer electronics2',''],
 ['操作与诊断','比较不同时间的同一位置，找出下一条证据。','stigma wobble history preparation frames metrics',''],
 ['分析材料','联系结构、元素、晶体取向与测量结果。','texture section spectra datacube kikuchi',''],
 ['自由探索','切换通道、组装镜筒，挑战看起来相同的两张图。','coupling channels faults blind design mystery','']
];
const linksLab=[
 'section','transfer','transfer','journey','electrostatic','lattice','magnet','quanta',
 'column','journey','vacuumline','quadrant','guns','column','quanta','phase','magnet','immersion','stop','column',
 'airy','stigma','correct','wobble','column','journey','frames','history','transport','origin','origin','spectra',
 'inlens','quadrant','solid','electronics2','vacuumline','vacuumline','stage','frames',
 'section','preparation','preparation','vacuumline','stage','stigma','channels','frames',
 'history','history','faults','mystery','datacube','kikuchi','transfer','section','immersion','section','channels','metrics'
];
function register(id,title,lesson,desc,controls,draw,options={}){
 const parts=controls.map(([key,name,min,max,initial,step=1,unit='',when])=>{
  if(Array.isArray(min))return {key,name,items:min,min:0,max:min.length-1,initial:max??0,step:1,unit:'',when:initial};
  return {key,name,min,max,initial,step,unit,when}
 });
 const defaults=Object.fromEntries(parts.map(p=>[p.key,p.initial]));
 workshop[id]={title,lesson,desc,parts,defaults,draw,id,dynamic:labVisibility[id],...options};
}
const knob={
 energy:['energy','着陆能量',3,20,10,1,' keV'],
 current:['current','探针电流',10,500,100,10,' pA'],
 aperture:['aperture','会聚半角',1,20,8,.5,' mrad'],
 focus:['focus','相对离焦',-5,5,0,.1],
 spread:['spread','能量展宽',.1,3,1,.1,' eV'],
 dwell:['dwell','每点驻留',.2,8,1,.2,' µs'],
 wd:['wd','工作距离',4,18,8,.5,' mm'],
 channel:['channel','探测通道',channels],
 sample:['sample','参考样品',sampleTypes],
 gate:['gate','孔径半径',.05,1.3,.62,.01,' mm'],
 source:['source','电子源',['钨丝','LaB₆','冷场','肖特基']],
 view:['view','信号种类',['SE1','SE2','BSE','X 射线']],
};
const sharedKeys=['energy','current','aperture','focus','spread','dwell','wd','channel','sample','gate','source','view','thickness','geometry','beam','incidence','bulk','angleX','angleY', 'vib'];
const scopeBridge={energy:'kv',current:'current',focus:'focus',wd:'wd',sample:'sample',channel:'channel',dwell:'dwell',angleX:'stigma',angleY:'angle'};
const gunSpecs=[['钨丝',2750,4.5,2.5,.85],['LaB₆',1800,2.7,1.45,1.25],['冷场',300,4.5,.32,.58],['肖特基',1800,2.8,.72,1.62]];
function emitter(s,i=s.source){
 const drive=1-Math.exp(-2*s.drive*s.drive),output=gunSpecs[i][4]*drive;
 return {output,spread:Math.hypot(gunSpecs[i][3],s.boersch?output*.38:0),current:[30,60,100,140][i]*drive}
}
const designCurrent=s=>[.36,.69,1.2,1.75][s.source]*s.aperture**2*.94**s.lenses;
function shareValues(id,s){
 const values=Object.fromEntries(sharedKeys.filter(k=>k in s).map(k=>[k,s[k]]));
 if(id==='guns'){
  const example=emitter(s);
  values.spread=example.spread;
  if(example.current)values.current=example.current;
 }
 if(id==='immersion'&&s.column>s.retard)values.energy=s.column-s.retard;
 if(id==='design'){
  values.current=designCurrent(s);values.spread=gunSpecs[s.source][3];
 }
 if(id==='coupling'){
  const recipe=opticsBench.recipe(s);
  values.current=recipe.I;values.spread=recipe.sp;
 }
 if(id==='stigma'){
   const theta=s.axis*Math.PI/90;
   values.angleX=s.amp*Math.cos(theta)+(s.show===2?0:s.angleX);
   values.angleY=s.amp*Math.sin(theta)+(s.show===1?0:s.angleY);
 }
 return values
}
const labHash=id=>'#lab/'+id;
function labLink(id){
 const e=workshop[id];
 return `<a class="station" href="${labHash(id)}"><div><strong>${e.title}</strong><small>${e.desc}</small></div>${icon('ArrowRight',18)}</a>`
}
function directory(groups){
 const last=store.read('recentLab','journey'),lead=Object.hasOwn(workshop,last)?last:'journey';
 main.innerHTML=`<div class="wrap directory">
 ${heading('物理实验室','沿着电子的路径学习，或从图像上的一个疑问开始。','<button id="findLab" class="btn">'+icon('Search')+'查找实验</button>')}
 <div class="showpiece"><div><h2>一幅图像怎样诞生？</h2><p>暂停一次扫描，沿着坐标找到贡献灰度的电子。再换一个探测器，看看同一处样品会变成什么样。</p>
 <div class="row">${jump('#lab/journey','开始逐点扫描')}${lead==='journey'?jump('#lab/column','沿镜筒追踪','ghost'):jump(labHash(lead),'继续 · '+workshop[lead].title,'ghost')}</div></div>
 <a href="#lab/journey" aria-label="进入逐点成像"><canvas></canvas></a></div>
 <div class="entry3d"><div><h2>三维设备实验室</h2><p>拆开器件，看一颗电子怎样穿过镜筒。沿着光轴测场，或组装一台电镜。</p></div>
 ${jump('#lab/'+(Object.hasOwn(deviceLinks,store.read('lastDevice'))?store.read('lastDevice'):'d-round'),'进入三维台','primary','Box')}</div>
 <div class="deskReading"><a href="optics/equipment.html">设备观察手册</a><a href="SEM-Atlas-equipment.pdf" download>下载 40 页 PDF</a></div>
 <details class="apparatus"><summary>按设备查找 · 39 个实验</summary>${equipmentGroups.map(([title,,items])=>'<div><h3>'+title+'</h3>'+items.map(([key,t])=>'<a href="#lab/d-'+key+'">'+t+'</a>').join('')+'</div>').join('')}</details>
 <div class="routeTabs">${tabs(routesLab.map(([t],i)=>[i,t]),'path',store.read('path',0),'实验路线')}</div>
 <div id="stations"></div>
 <details class="classic"><summary>基础实验与公式</summary>${groups.map(([title,ids])=>`<section class="shelf"><h2>${title}</h2><div>${ids.map(id=>`<a href="#lab/${id}"><div><strong>${experiments[id][0]}</strong><small>${experiments[id][1]}</small></div>${icon('ArrowRight')}</a>`).join('')}</div></section>`).join('')}</details></div>`;
 const canvas=$('.showpiece canvas'),cached=Studio.memo();
 function cover(){
   const g=Studio.paint(canvas);
   if(g)workshop.journey.draw(g,{...workshop.journey.defaults,t:.724,yaw:.33,pitch:.4,memo:cached,cover:true});
 }
 watch(canvas,cover);cover();
 $('#findLab').onclick=searchDrawer;
 function section(i){
   const [title,desc,names,old]=routesLab[i];
   const el=$('#stations');
   el.innerHTML=`<h2>${title}</h2><p>${desc}</p><div class="stationList">${names.split(' ').map(labLink).join('')}
   ${old?old.split(' ').map(k=>`<a class="station" href="#lab/${k}"><div><strong>${opticsList[k][0]}</strong><small>${opticsList[k][1]}</small></div>${icon('Box')}</a>`).join(''):''}</div>`;
   selectIn($('.routeTabs'),'path',i);store.set('path',i);appear(el);
 }
 section(store.read('path',0));choices(main,'path',k=>section(+k))
}

'use strict';
// 每组只覆盖与当前观察有关的变量，用户可撤销或继续调整。
const guidedChanges={
 blind:[{intervention:0,reveal:0,t:0},{intervention:2,t:.65},{reveal:1}],
 atom:[{distance:4},{atom:4},{inelastic:1}],
 airy:[{energy:18},{aperture:3},{display:1}],
 lattice:[{amps:1},{amps:2},{amps:0,initial:850}],
 electrostatic:[{voltage:7},{voltage:14},{voltage:0}],
 coupling:[{source:2},{aperture:15},{spreadOn:1,ideal:0}],
 column:[{t:.42,group:3},{c1:1.04,c2:.5,gate:.17,t:.61},{obj:.58,t:1}],
 phase:[{size:.5,alpha:120},{gate:1.3,lens:.5,t:.5},{gate:.19}],
 stop:[{offset:0,dirt:0,gate:.48,charge:0},{gate:.82,offset:.24,dirt:45},{charge:-.7}],
 stigma:[{focus:-2,show:0},{angleX:-1.4,angleY:-1.4,axis:22.5,amp:2,show:0},{focus:2}],
 wobble:[{decenter:1.2,drift:0,t:.15},{slope:-1.5,t:.51},{drift:.8,t:.8}],
 magnet:[{part:4,gap:1.2,bore:3,plot:0},{amp:2.4,plot:1},{amp:.3,branch:1,plot:1}],
 quanta:[{show:2,temp:2700},{show:4,strength:2},{show:5,strength:3}],
 guns:[{source:1},{source:2},{source:3}],
 immersion:[{column:5,retard:0,field:80},{column:5,retard:4,t:1},{column:1,retard:0,t:1}],
 correct:[{aperture:14,corr:0},{corr:100},{aperture:8}],
 journey:[{level:0,inspect:0,t:0},{level:3,inspect:1,t:.77,radius:1.6},{radius:0,lag:5,level:2,inspect:2,t:.94}],
 transport:[{geometry:0,energy:5,thickness:100,t:1},{energy:20,thickness:500,t:1},{count:1000}],
 origin:[{beam:-100,geometry:1,view:0,layer:0},{view:1,layer:1},{layer:2}],
 et:[{grid:15,t:.3},{t:.535},{t:1}],
 inlens:[{theta:70},{kin:38},{mag:26,bias:120}],
 quadrant:[{slope:35,angle:0},{slope:-35,output:1},{output:2,angle:90}],
 solid:[{type:1,t:.2},{type:0,t:.49},{keV:10,t:.73}],
 vacuumline:[{mode:0,bore:.6},{pressure:110},{gaspath:16}],
 spectra:[{element:22,line:0,energy:6},{energy:12,resolution:170},{pile:38}],
 datacube:[{x:22,y:20,center:2310},{width:108,x:42,y:27},{absorb:78}],
 kikuchi:[{theta:36},{what:1,theta:26,tilt:18},{what:3,candidate:1}],
 stage:[{task:0,z:1,tilt:30},{shift:-.5,y:0},{task:1,t:.82}],
 history:[{effect:0,t:0},{t:.9},{interval:90,wait:30}],
 preparation:[{feature:0,coat:4,size:30},{contact:0},{feature:2,defects:1}],
 texture:[{mix:0,look:0,slope:55},{look:1},{depth:0,slope:0,mix:.44}],
 section:[{shape:0,t:.5},{shape:1,t:.5},{every:3}],
 channels:[{mode:0},{mode:1,one:7,two:8},{one:9,two:10,mode:1}],
 transfer:[{mode:0,sigma:2,step:1},{sigma:.2,step:5},{step:5.5}],
 electronics2:[{dwell:.4},{response:.1},{gain:2.45}],
 frames:[{mode:0,t:1},{mode:1},{mode:2,freq:65}],
 metrics:[{focus:0,kind:0,noise:0},{noise:.3},{noise:0,sharp:3}],
 faults:[{focus:-1.8},{isolate:1},{isolate:3,charge:0,vib:0}],
 design:[{task:0,ideal:0},{aperture:16},{task:1}],
 mystery:[{reveal:0},{reveal:1},{reveal:2}]
};

'use strict';
function runStudio(id){
 const lab=workshop[id],guide=guidesLab[id];
 const pathIndex=routesLab.findIndex(row=>row[2].split(' ').includes(id));
 const sequence=routesLab[pathIndex][2].split(' '),next=sequence[sequence.indexOf(id)+1]||routesLab[(pathIndex+1)%6][2].split(' ')[0];
 const key='room.'+id, backup='beforeGuide.'+id, noteKey=()=>'prediction.'+id+'.'+state.case;
 const start={...lab.defaults,t:lab.start??.54,yaw:lab.yaw??.37,pitch:lab.pitch??.38};
 const state={...start},memo=Studio.memo();
 function load(from){
   for(const p of lab.parts){
    if(!Number.isFinite(from[p.key]))continue;
    state[p.key]=clamp(+((Math.round((from[p.key]-p.min)/p.step)*p.step)+p.min).toFixed(6),p.min,p.max)
   }
   for(const k of ['t','yaw','pitch'])if(Number.isFinite(from[k]))state[k]=from[k]
 }
 load(store.read(key,{}));store.set('recentLab',id);store.set('path',pathIndex);
 const label=p=>p.items?p.items[state[p.key]]:state[p.key]+p.unit;
 const controls=lab.parts.map(p=>`<div class="param" data-field="${p.key}">${p.items?`<label>${p.name}<select id="p-${p.key}">${p.items.map((t,i)=>`<option value="${i}">${t}</option>`).join('')}</select></label>`:range('p-'+p.key,p.name,state[p.key],p.min,p.max,p.step,p.unit)}</div>`).join('');
 const mapping=lab.parts.filter(p=>sharedKeys.includes(p.key));
 const shareable=Object.keys(shareValues(id,state)).length||id==='immersion';
 const common=mapping.filter(p=>Object.hasOwn(scopeBridge,p.key));
 const time=lab.time;
 const shared=store.read('sharedLab',null);
 const compatible=shared?mapping.filter(p=>Number.isFinite(shared.values[p.key])):[];
 const timeline=routesLab.flatMap(r=>r[2].split(' '));
 main.innerHTML=`<div class="studio">
  <div class="between roomTop"><a href="#lab" class="back">${icon('ChevronLeft',16)}${routesLab[pathIndex][0]}</a>
    <div class="row">${jump('#learn/'+lab.lesson,'原理课','ghost','BookOpen')}${jump('#lab/'+next,'下一实验','ghost')}</div></div>
  <div class="between roomTitle"><h1>${lab.title}</h1>${tabs([[0,'引导'],[1,'自由'],[2,'挑战']],'method',0,'实验方式')}</div>
  <div class="worktop"><div class="picture">
   <figure><canvas id="scene" role="img" aria-label="${lab.title}"></canvas>
    <div id="referenceView" hidden><canvas role="img" aria-label="保留的实验对照"></canvas></div>
   </figure>
   <div class="deckTools">${time?`${tool('runBtn','播放','Play')}<label for="clock">${time}</label><input aria-label="${time}" id="clock" min="0" max="1000" type="range" step="1"><output id="tick"></output>`:''}
    ${lab.rotate?tool('orient','恢复视角','Rotate3d'):''}
    ${tool('freeze','留一张对照','Split')}${tool('saveFig','保存当前图','Download')}</div>
   <div class="readback" role="status"></div>
   <p class="help">${lab.rotate?'拖动图形或使用方向键旋转。':''}${lab.hint||''}${time?'拖动时间轴可停在任一时刻。':''}</p>
   <div id="kept" hidden><label for="comparePosition">拖动分界，左侧为参照</label><input id="comparePosition" type="range" min="0" max="100" value="50"><p></p></div>
  </div>
  <aside class="instruments">
   <div id="guideMode"><div class="between"><strong>观察步骤</strong><div class="row">${tool('prevStep','上一步','ChevronLeft')}<small id="stepNo"></small>${tool('nextStep','下一步','ChevronRight')}</div></div>
   <p id="guidance"></p><div class="between"><button id="example">${icon('Play',15)}试试这组条件</button><button id="restoreLab" hidden>恢复原参数</button></div></div>
   <div id="openMode" hidden><h2>${guide.title}</h2><p>${lab.desc}</p></div>
   <div id="challengeMode" hidden><div id="practiceQ" class="quiz"></div></div>
   ${compatible.length&&shared.name!==lab.title?`<button id="carry" class="carry">${icon('Replace',16)}沿用${esc(shared.name)}的 ${compatible.length} 项条件</button>`:''}
   <div class="between adjust"><h2>实验条件</h2><div class="row">${tool('undoRoom','撤销上一次改变','Undo2')}${tool('homeRoom','复位','RotateCcw')}</div></div>
   <div class="adjusters">${controls}</div>
   ${lab.note?'<label class="prediction">我的预测<textarea id="prediction" rows="3" placeholder="哪种变化能区分两种解释？"></textarea></label>':''}
   ${shareable?`<details><summary>带入或传递条件</summary><p class="small">各实验单独保存。只传递同名参数，超出范围时取最近刻度。</p><div class="exchange">
   ${compatible.length?`<button id="adopt">从${esc(shared.name)}带入 ${compatible.length} 项</button>`:''}
   ${common.length?'<button id="benchIn">读取虚拟电镜</button>':''}
   <button id="pin">留给其他实验</button>
   ${common.length?'<button id="benchOut">带到虚拟电镜</button>':''}
   </div><small id="exchangeRead">${mapping.map(p=>p.name).join('、')}</small><div id="pinNext" hidden></div></details>`:''}
  </aside></div>
  <section class="belowRoom"><div><h2>${guide.title}</h2><p>${md(guide.text)}</p></div>
  <div><h2>怎样理解这张图</h2><p>${lab.limit}</p></div></section>
  <details class="sources"><summary>来源与延伸阅读</summary>${guide.refs.map(([name,url])=>outside(url,name)).join('')}</details>
  <div class="between labEnd">${jump('#lab','全部实验','ghost','FlaskConical')}${jump('#lab/'+next,workshop[next].title)}</div>
 </div>`;
 document.title=lab.title+' · SEM Atlas';
 const el=$('#scene'),read=$('.readback'),scrub=$('#clock');
 let lastFrame,paused=true,step=0,raf=0,dirty=true,drag=null,previous=null,compare=null,seen=true,delay=0,focusKey=null;
 if(lab.rotate||lab.touch)el.tabIndex=0;
 if(lab.rotate)el.classList.add('orbit');
 function save(){store.set(key,state)}
 function mark(){if(!raf&&!life.signal.aborted&&seen&&!document.hidden)raf=requestAnimationFrame(frame)}
 function request(){dirty=true;mark()}
 function halt(){
    paused=true;lastFrame=null;
    if(!time)return;
    const btn=$('#runBtn');btn.innerHTML=icon('Play');btn.title=btn.ariaLabel=state.t>=1?'重播':'播放';btn.setAttribute('aria-pressed',false)
 }
 function play(){
    if(!paused){halt();save();return}
    if(state.t>=1)state.t=0;
    const btn=$('#runBtn');btn.innerHTML=icon('Pause');btn.title=btn.ariaLabel='暂停';btn.setAttribute('aria-pressed',true);paused=false;mark()
 }
 function draw(){
   const g=Studio.paint(el);if(!g)return;
   if(compare){
     const ref=$('#referenceView canvas');
     if(compare.dirty||ref.width!==el.width||ref.height!==el.height){
       const left=Studio.paint(ref);
       if(left){lab.draw(left,{...compare.state,memo:Studio.memo()});compare.dirty=false}
     }
   }
   const sentence=lab.draw(g,{...state,memo});
   if(sentence!==read.textContent){read.textContent=sentence;el.ariaLabel=lab.title+'。'+sentence}
   if(time){
     scrub.value=Math.round(state.t*1000);fillSlider(scrub);$('#tick').textContent=Math.round(state.t*100)+'%';
   }
   dirty=false
 }
 function frame(now){
   raf=0;if(!seen||document.hidden)return;
   if(!paused){
    state.t=Math.min(1,state.t+(lastFrame?Math.min(now-lastFrame,65):0)/(lab.duration||9500));lastFrame=now;
    dirty=true;
    if(state.t>=1){halt();save()}else mark()
   }
   if(dirty)draw()
 }
 function record(){previous={...state};$('#undoRoom').disabled=false;$('#undoRoom').title=$('#undoRoom').ariaLabel='撤销上一次改变'}
 const table=id==='spectra'?mountElements(state,change):null;
 function sync(){
   if(table)table();
   const visible=typeof lab.dynamic==='function'?lab.dynamic(state):{};
   if(time){
     const off=visible.time===false;
     if(off&&!paused)halt();
     for(const node of [scrub,$('#runBtn'),$('#tick'),$('label[for=clock]')])node.hidden=off;
   }
   if(lab.rotate){
    $('#orient').hidden=visible.rotate===false;
    el.classList.toggle('orbit',visible.rotate!==false)
   }
   for(const p of lab.parts){
    const input=$('#p-'+p.key);input.closest('.param').hidden=Boolean((p.when&&!p.when(state))||visible[p.key]===false);input.value=state[p.key];
    if(p.key==='case'&&lab.note)$('#prediction').value=store.read(noteKey(),'');
    if(!p.items){fillSlider(input);$('#p-'+p.key+'Out').textContent=label(p)}
   }
   request();clearTimeout(delay);delay=setTimeout(save,110)
 }
 function change(obj){record();halt();load(obj);sync()}
 for(const p of lab.parts){
   const input=$('#p-'+p.key);
   input.oninput=()=>{
    if(focusKey!==p.key){record();focusKey=p.key}
    state[p.key]=+input.value;
    if(p.key==='case'&&lab.note){
      halt();state.reveal=0;read.textContent='';
      if(id==='blind')Object.assign(state,{first:0,second:0,intervention:0,t:0});
    }
    sync()
   };
   input.onchange=()=>{focusKey=null;save()};
 }
 $('#undoRoom').disabled=true;
 $('#undoRoom').onclick=e=>{
   if(!previous)return;
   const tmp={...state};halt();load(previous);previous=tmp;sync();
   const b=e.currentTarget;b.title=b.ariaLabel=b.title==='重做'?'撤销上一次改变':'重做';notify('已恢复实验条件');
 };
 $('#homeRoom').onclick=()=>{change(start);notify('已复位，可撤销')};
 if(time){
   $('#runBtn').onclick=play;
   scrub.oninput=()=>{halt();state.t=+scrub.value/1000;request()};
   scrub.onchange=save;
   listen(reduced,'change',()=>{if(reduced.matches)halt()});
 }
 if(lab.rotate||lab.touch){
   const coords=e=>{const r=el.getBoundingClientRect();return [e.clientX-r.x,e.clientY-r.y]};
   el.onpointerdown=e=>{drag={...state,xy:coords(e)};el.setPointerCapture(e.pointerId)};
   el.onpointermove=e=>{
    if(!drag||!lab.rotate||$('#orient').hidden)return;
    const [x,y]=coords(e);
    state.yaw=drag.yaw+(x-drag.xy[0])*.008;state.pitch=clamp(drag.pitch+(y-drag.xy[1])*.006,.04,1.54);request()
   };
   el.onpointerup=e=>{
    if(!drag)return;
    const [x,y]=coords(e);
    if(lab.touch&&Math.hypot(x-drag.xy[0],y-drag.xy[1])<6){
     if(compare&&x/el.clientWidth<divider.value/100){notify('左侧是固定参照，请在右侧选点');return}
     const patch=lab.touch(x,y,state);if(patch)change(patch)
    }
    drag=null;save()
   };
   el.onlostpointercapture=()=>drag=null;
   el.onkeydown=e=>{
     const delta={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[e.key];
     if(!delta)return;e.preventDefault();
     if(lab.rotate&&!$('#orient').hidden){state.yaw+=delta[0]*.12;state.pitch=clamp(state.pitch+delta[1]*.12,.04,1.54)}
     else if(lab.touch){
       const keys=['channels','journey'].includes(id)?['px','py']:['x','y'];
       const key=keys[delta[0]?0:1],p=lab.parts.find(p=>p.key===key);
       if(p)change({[key]:clamp(state[key]+delta[0]+delta[1],p.min,p.max)});
     }
     request();save()
   };
 }
 if(lab.rotate)$('#orient').onclick=()=>change({yaw:start.yaw,pitch:start.pitch});
 const divider=$('#comparePosition');
 divider.oninput=()=>{
    const dest=$('#referenceView');
    dest.getAnimations().forEach(a=>a.cancel());
    dest.style.setProperty('--divider',divider.value+'%');
    fillSlider(divider)
 };
 $('#freeze').onclick=()=>{
   const dest=$('#referenceView');
   if(!compare){compare={state:{...state},dirty:true};$('#kept p').textContent='左侧参照　'+lab.parts.filter(p=>!p.when||p.when(state)).map(p=>p.name+' '+label(p)).join(' · ')+(time?' · 进度 '+Math.round(state.t*100)+'%':'')}
   else compare=null;
   dest.hidden=$('#kept').hidden=!compare;
   $('#freeze').setAttribute('aria-pressed',!!compare);
   $('#freeze').title=$('#freeze').ariaLabel=compare?'结束对照':'留一张对照';
   if(compare){draw();divider.value=50;divider.oninput()}
   if(compare)animate(dest,[{clipPath:'inset(0 100% 0 0)'},{clipPath:'inset(0 50% 0 0)'}]);
 };
 $('#saveFig').onclick=()=>{draw();download('SEM-Atlas-'+lab.id+'-模拟.png',el.toDataURL());notify('已导出当前实验图')};
 function guideStep(n){
   step=clamp(n,0,guide.steps.length-1);
   $('#prevStep').disabled=!step;$('#nextStep').disabled=step===guide.steps.length-1;
   $('#stepNo').textContent=(step+1)+' / '+guide.steps.length;$('#guidance').textContent=guide.steps[step];appear($('#guidance'),3);
 }
 $('#nextStep').onclick=()=>guideStep(step+1);$('#prevStep').onclick=()=>guideStep(step-1);
 choices(main,'method',v=>{
   selectIn($('.roomTitle'),'method',v);
   ['guideMode','openMode','challengeMode'].forEach((k,i)=>{$('#'+k).hidden=+v!==i;if(i===+v)appear($('#'+k),3)});
 });
 if(lab.note){
    const area=$('#prediction');
    const loadNote=()=>{area.value=store.read(noteKey(),'')};
    area.oninput=()=>store.set(noteKey(),area.value);
    listen($('#p-case'),'change',loadNote);loadNote();
 }
 const restore=$('#restoreLab');
 restore.hidden=!store.read(backup);
 restore.onclick=()=>{
    const original=store.read(backup);
    if(original)change(original);
    store.set(backup,null);restore.hidden=true;notify('已恢复演示前的条件')
 };
 $('#example').onclick=()=>{
    if(restore.hidden){store.set(backup,state);restore.hidden=false}
    const patch=guidedChanges[id][step];
    change(patch);
    if(time&&!scrub.hidden&&['column','phase','wobble','journey','et','solid','history','frames','transport'].includes(id)){
      if(!reduced.matches&&patch.t===undefined){state.t=0;play()}
    }
    const fields=Object.keys(guidedChanges[id][step]).filter(k=>k!=='t');
    for(const k of fields)animate($('#p-'+k)?.closest('.param'),[{background:'var(--pale)'},{background:'transparent'}],440);
    notify('已应用示例，可撤销')
 };
 guideStep(0);quiz($('#practiceQ'),null,guide.q,false);
 if(shareable){
   const read=$('#exchangeRead');
   const collected=(list,from,renameIn,renameOut)=>{
     const patch=Object.fromEntries(list.map(p=>[renameOut?.[p.key]||p.key,from[renameIn?.[p.key]||p.key]]));
     if(id==='coupling'&&patch.spread!=null)patch.variable=1;
     if(id==='stigma'&&patch.angleX!=null){patch.amp=0;patch.show=0}
     return patch
   };
   $('#pin').onclick=()=>{const values=shareValues(id,state);
     if(!Object.keys(values).length){notify('当前没有可传递的正着陆能量');return}
     store.set('sharedLab',{name:lab.title,values});
     const fields=Object.keys(values).map(k=>mapping.find(p=>p.key===k)||{key:k,name:({current:'演示束流',spread:'源能散',energy:'着陆能量'})[k],unit:({current:' pA',spread:' eV',energy:' keV'})[k]});
     read.textContent='已保留 · '+fields.map(p=>p.name+' '+(p.items?p.items[values[p.key]]:+values[p.key].toFixed(3)+p.unit)).join('，');
     const peers=timeline.filter(k=>k!==id&&workshop[k].parts.some(p=>sharedKeys.includes(p.key)&&Object.hasOwn(values,p.key)));
     const area=$('#pinNext');area.hidden=false;
     area.innerHTML='<p class="small">带着条件继续观察</p>'+peers.map(k=>'<a href="#lab/'+k+'">'+workshop[k].title+'</a>').join('');
     notify('其他实验可带入兼容条件')};
   if(compatible.length)$('#adopt').onclick=()=>{change(collected(compatible,shared.values));read.textContent='已带入 · '+compatible.map(p=>p.name+' '+label(p)).join('，')};
   if($('#carry'))$('#carry').onclick=()=>{
     $('#adopt').click();notify(read.textContent);
   };
   if(common.length){
    $('#benchIn').onclick=()=>{change(collected(common,store.read('scope',instrumentDefault),scopeBridge));read.textContent='已带入 · '+common.map(p=>p.name+' '+label(p)).join('，')};
    $('#benchOut').onclick=()=>{
     const prev=store.read('scope',instrumentDefault),next={...prev,...collected(common,state,null,scopeBridge)};
     if(id==='stigma'){
       const theta=state.axis*Math.PI/90;
       next.stigma=state.amp*Math.cos(theta)+(state.show===2?0:state.angleX);
       next.angle=state.amp*Math.sin(theta)+(state.show===1?0:state.angleY);
     }
     if(id==='coupling'||id==='design')next.current=shareValues(id,state).current;
     for(const [id,,lo,hi,step] of params)next[id]=clamp(+((Math.round((next[id]-lo)/step)*step)+lo).toFixed(4),lo,hi);
     store.set('benchUndo',prev);store.set('scope',next);location.hash='scope'
    };
   }
 }
 listen(document,'visibilitychange',()=>{lastFrame=null;if(!document.hidden)request()});
 listen(window,'pagehide',save);
 const io=new IntersectionObserver(([entry])=>{seen=entry.isIntersecting;lastFrame=null;if(seen)request()});io.observe(el);
 watch(el,request);
 onEnd(()=>{save();cancelAnimationFrame(raf);clearTimeout(delay);io.disconnect()});
 sync();draw()
}

'use strict';
(()=>{
const {C,T,B,M,R,G,P,rad,tau,sq,fixed}=Studio;
function ray(q,h,v){
 let u=h,angle=v,prev=0;
 const out=[];
 for(const [plane,k] of [[0,0],[2,q.c1],[5,q.c2],[6,0],[8,q.obj],[10,0]]){
   u+=(plane-prev)*angle;prev=plane;
   if(plane===6&&Math.abs(u)>q.gate)return {out:out.concat([[plane,u]]),blocked:true};
   out.push([plane,u]);angle-=k*u;
 }
 return {out,blocked:false}
}
function along(out,z){
 for(let j=1;j<out.length;j++){
  const [l,a]=out[j-1],[r,b]=out[j];
  if(z<=r)return a+(b-a)*(z-l)/(r-l)
 }
}
register('column','完整电子光路',9,'选一圈入射电子，从枪口追到最终束斑。',[
 ['c1','第一聚光镜',0,1.25,.9,.01],['c2','第二聚光镜',0,1.25,.42,.01],
 ['gate','光阑半径',0,1.3,.25,.01,' mm'],['obj','物镜焦度',0,1.5,.83,.01],
 ['group','追踪电子',['全部','内圈','中圈','外圈']],['current','入射电流',10,500,100,10,' pA'],['div','发散半角',40,300,220,5,' mrad'],['diam','有效源直径',0,80,18,2,' µm']
],(g,q)=>{
 const [left,right]=g.split(.56),z=q.t*10;
 const A=g.panel(left,'镜筒剖面','金色为外圈，红点为被挡轨迹');
 const [x,y,w,h]=A;
 const v=g.view(A,q.yaw,q.pitch,5.6,12.9);
 const point=(r,a,d)=>v.pt(r*Math.cos(a),r*Math.sin(a),d-5);
 const rays=q.memo('rays',[q.div,q.diam,q.c1,q.c2,q.gate,q.obj],()=>{
  const rng=randomSource(72);
  return Array.from({length:420},(_,i)=>{
   const r=Math.sqrt((i+.5)/420),a=i*2.399963;
   return {...ray(q,(rng()-.5)*q.diam/1000,r*q.div/1000),a,r,group:Math.floor(3*r)}
  })
 });
 const passed=rays.filter(r=>!r.blocked);
 const scale=Math.max(.02,...rays.map(o=>Math.abs(along(o.out,z)||0)));
 const [u,j,a,b]=g.panel(right,'横截面　z = '+fixed(z)+' mm','截面半径刻度 ±'+fixed(scale,2)+' mm');
 const cx=u+a/2,cy=j+b/2,D=Math.min(a,b)*.44;
 g.line(cx-D,cy,cx+D,cy);g.line(cx,cy-D,cx,cy+D);
 for(let k=1;k<=3;k++)g.dot(cx,cy,k*D/3,G,.65);
 g.clip(A,()=>{
  v.band(.89,-6.05,.44,.22,'#7d91a5');
  v.band(.47,-5.95,.4,.08,'#c68852');
  v.band(.97,-4.36,.18,.44,'#67878e');
  const labelY=[];
  for(const [d,title] of [[0,'枪口交叉点'],[2,'聚光镜 1'],[5,'聚光镜 2'],[6,'光阑'],[8,'物镜'],[10,'样品']]){
    const H=d-5;
    if(d!==0){v.band(d===10?1.6:d===6?Math.max(1.28,q.gate*1.9+.12):1.28,H,.2,d===10?0:d===6?q.gate*1.9:1,d===6?'#ba7859':'#668398');if(d!==6&&d!==10)v.band(1.23,H+.22,.18,1,'#be723f')}
    const [,yy]=v.pt(0,0,H);
    const step=Math.min(16,(h-14)/5);
    const Y=clamp(yy,(labelY.at(-1)??y+7-step)+step,y+h-7-step*(5-labelY.length));
    labelY.push(Y);
    g.text(x+3,Y,title,M,'left',11,Math.min(68,w*.27));
    if(Math.abs(Y-yy)>3)g.line(x+Math.min(68,w*.27)+6,Y,x+w*.38,yy,G,.8)
  }
  for(let i=0;i<rays.length;i+=7){
    const o=rays[i],col=[T,P,B][o.group],on=!q.group||o.group===q.group-1;
    const pts=o.out.map(([d,r])=>point(r*1.9,o.a,d));
    g.path(pts,col+(on?'9e':'15'),on?.95:.55);
    const r=along(o.out,z);
    if(r!=null&&on){const [px,py]=point(r*1.9,o.a,z);g.dot(px,py,1.85,col)}
    if(o.blocked){const [px,py]=pts.at(-1);g.dot(px,py,1.5,R)}
  }
  v.ring(1.55,z-5,T,1.5)
 });
 for(const o of rays){
   const r=along(o.out,z);
   if(r==null)continue;
   const col=[T,P,B][o.group];
   g.dot(cx+r*Math.cos(o.a)*D/scale,cy+r*Math.sin(o.a)*D/scale,1.45,col+(!q.group||q.group===o.group+1?'df':'22'))
 }
 const rms=Math.sqrt(passed.reduce((s,r)=>s+sq(r.out.at(-1)[1]),0)/Math.max(1,passed.length));
 return '420 条射线通过 '+passed.length+' 条，束流 '+fixed(q.current*passed.length/rays.length)+' pA。'+(passed.length?'样品面均方根半径 '+fixed(rms*1000,1)+' µm。':'没有电子到达样品。')+'截面沿轴移动，样品位置固定。'
},{rotate:true,time:'截面',pitch:.18,limit:'近轴薄透镜，焦度单位 mm⁻¹。沿轴坐标以交叉点为零，透镜示意环不截束，仅光阑截束。枪极为结构示意。光路横向放大，截面独立缩放。每条射线携带相同份额的入射电流。改变镜片焦度为零可观察缺少该片时的束路。'});
function emittance(pts){
 if(!pts.length)return 0;
 const mean=fn=>pts.reduce((s,p)=>s+fn(p),0)/pts.length;
 const x=mean(p=>p[0]),v=mean(p=>p[1]);
 return Math.sqrt(Math.max(0,mean(p=>sq(p[0]-x))*mean(p=>sq(p[1]-v))-sq(mean(p=>(p[0]-x)*(p[1]-v)))))
}
register('phase','相空间与亮度',16,'同一批点，为什么束腰更细，方向却更散？',[
 ['size','源半径',.1,.7,.3,.05,' mm'],['alpha','角度上限',10,140,80,5,' mrad'],['lens','透镜焦度',0,.6,.35,.01,' mm⁻¹'],knob.gate,knob.current
],(g,q)=>{
 const boxes=g.split(.5),pts=[],end=[],all=[];
 for(let i=0;i<900;i++){
   const r=Math.sqrt(i/900),h=r*Math.cos(i*2.4)*q.size,a=r*Math.sin(i*2.4)*q.alpha;
   const x=h+.004*a,v=a-q.lens*x*1000,p=[x+v*q.t*.006,v];
   pts.push([h,a]);all.push(p);if(Math.abs(x)<=q.gate)end.push(p)
 }
 const X=Math.max(1.2,...all.map(p=>Math.abs(p[0]))),Y=Math.max(260,...all.map(p=>Math.abs(p[1])));
 [pts,end].forEach((arr,k)=>{
   const [x,y,w,h]=g.panel(boxes[k],k?'透镜后 '+fixed(6*q.t)+' mm':'入射分布','位置 ±'+fixed(X)+' mm  ·  倾角 ±'+fixed(Y,0)+' mrad');
   g.line(x,y+h/2,x+w,y+h/2);g.line(x+w/2,y,x+w/2,y+h);
   for(const [u,v] of arr)g.dot(x+w/2+u*w*.47/X,y+h/2-v*h*.47/Y,1.4,k?T:B);
   g.text(x+w/2+6,y+7,'倾角',M,'left');g.text(x+w-3,y+h/2+12,'位置',M,'right');
 });
 return `发射度从 ${fixed(emittance(pts),2)} 到 ${fixed(emittance(end),2)} mm·mrad，透过 ${fixed(q.current*end.length/900)} pA。若保留全部点，出射发射度为 ${fixed(emittance(all),2)}。`
},{time:'传播',limit:'单方向相空间。固定能量下用协方差矩阵行列式的平方根估计几何均方根发射度。截束时只统计保留的射线。'});
register('stop','光阑、偏心与污染',19,'同时看透过孔的电子和它们落下的位置。',[
 knob.gate,['offset','孔心偏移',-.8,.8,0,.02,' mm'],['dirt','右侧遮挡',0,80,12,1,'%'],['charge','孔边电场',-1,1,.15,.05],knob.current
],(g,q)=>{
 const box=g.split(.5),frames=[g.panel(box[0],'孔前 · 俯视','青色通过，灰色被截获'),g.panel(box[1],'孔后 · 样品面','理想点位于十字中心')];
 const [x,y,w,h]=frames[0],D=Math.min(w,h)*.35,a=x+w/2,b=y+h/2;
 const [u,v,W,H]=frames[1],cx=u+W/2,cy=v+H/2;
 g.clip(frames[0],()=>{
  g.dot(a+q.offset*D,b,D*q.gate,B,1.6);
  for(let i=0;i<11;i++)if(q.dirt)g.dot(a+(q.offset+.95*q.gate)*D,b+q.gate*D*(i/10-.5),q.gate*D*q.dirt/100,'#a76247aa')
 });
 g.cross(cx,cy,10,M);let pass=0,sum=0;
 const rng=randomSource(725);
 for(let i=0;i<1800;i++){
   const r=Math.sqrt(rng()),X=r*Math.cos(i*2.4),Y=r*Math.sin(i*2.4),s=X-q.offset;
   const dist=Math.hypot(s-.95*q.gate,Math.max(0,Math.abs(Y)-.5*q.gate));
   const ok=Math.hypot(s,Y)<=q.gate&&dist>=q.dirt/100*q.gate;
   g.dot(a+X*D,b+Y*D,1.15,ok?T+'bd':'#849cad56');
   if(!ok)continue;
   const px=.45*X*r*r+q.charge*.8/(1+4*dist);
   g.dot(cx+px*D,cy+.45*Y*D*r*r,1.2,B+'aa');sum+=px;pass++
 }
 return `透过 ${pass} / 1800，约 ${fixed(q.current*pass/1800)} pA。${pass?'束心横向偏移 '+fixed(sum/pass,3)+' 相对单位。':'束流已被遮挡。'}`
},{limit:'孔前为均匀圆束，右侧颗粒形成局部几何遮挡。孔后图分开模拟三阶球差和随孔边距离变化的偏转，电场采用相对强度。'});
register('stigma','四极场与消像散',22,'两组相差 45° 的补偿场，共同改变焦线方向。',[
 knob.focus,['angleX','补偿 X',-3,3,-.5,.1],['angleY','补偿 Y',-3,3,.25,.05],
 ['axis','原始像散方向',0,180,22.5,2.5,'°'],['amp','原始幅度',0,3,2,.1],
 ['show','四极分量',['合成','仅 X','仅 Y']],['panel','观察',['样品束斑','双焦线','微球成像']]
],(g,q)=>{
 const boxes=g.split(.48),left=g.panel(boxes[0],'四极场 · 沿束轴看','箭头为补偿的等效横向力');
 const [x,y,w,h]=left,D=Math.min(w,h)*.37,cx=x+w/2,cy=y+h/2;
 const X=q.show===2?0:q.angleX,Y=q.show===1?0:q.angleY;
 const u=q.amp*Math.cos(2*q.axis*rad)+X,v=q.amp*Math.sin(2*q.axis*rad)+Y;
 const m=Math.hypot(u,v),theta=Math.atan2(v,u)/2;
 g.dot(cx,cy,D,G,1);
 for(let k=0;k<8;k++){
   const a=k*tau/8,b=cx+D*Math.cos(a),d=cy+D*Math.sin(a);
   g.ball(b,d,D*.125,k%2?B:T);
   g.text(cx+D*1.24*Math.cos(a),cy+D*1.24*Math.sin(a),k%2?'Y':'X',k%2?B:T)
 }
 for(let i=-4;i<=4;i++)for(let j=-4;j<=4;j++){
   if(i*i+j*j>17)continue;
   const dx=i*D/5,dy=j*D/5;
   if(!X&&!Y){g.dot(cx+dx,cy+dy,.85,G);continue}
   g.arrow(cx+dx,cy+dy,cx+dx-.082*(X*dx+Y*dy),cy+dy+.082*(X*dy-Y*dx),T,1)
 }
 const right=g.panel(boxes[1],['样品面 · 横截面','两条焦线 · 沿轴观察','同一组模拟微球'][q.panel],'两主轴最佳焦面相距 '+fixed(2*m,2));
 const [a,b,W,H]=right,s=Math.min(W,H)*.43/9;
 const f=q.focus;
 if(q.panel===1){
   const cy=b+H/2,scale=W/21,fold=z=>a+W/2+z*scale;
   for(const side of [1,-1]){
     const x=fold(side*m);
     g.line(x,b,x,b+H,side===1?B:T);
     for(let k=-5;k<=5;k++)g.line(a,cy+H*k*.075,a+W,cy-H*k*.075*(a+W-x)/(x-a),side===1?B+'a0':T+'a0');
   }
   g.line(fold(f),b,fold(f),b+H,C,2);
 }else if(q.panel===2){
   const im=scanFrame({...instrumentDefault,focus:f,stigma:u,angle:v,zoom:3.5,current:300,dwell:4},220,166);
   const buffer=document.createElement('canvas');buffer.width=220;buffer.height=166;buffer.getContext('2d').putImageData(im.image,0,0);
   g.image(right,buffer)
 }else{
 g.c.save();g.c.translate(a+W/2,b+H/2);g.c.rotate(theta);
 for(let i=0;i<900;i++){
  const r=Math.sqrt(i/900)*s;
  g.dot(Math.hypot(.35,f-m)*Math.cos(i*2.4)*r,Math.hypot(.35,f+m)*Math.sin(i*2.4)*r,1.12,B+'b0')
 }
 g.c.restore();
 }
 return `剩余像散 ${fixed(m,2)}。理想补偿 X = ${fixed(-q.amp*Math.cos(2*q.axis*rad),1)}，Y = ${fixed(-q.amp*Math.sin(2*q.axis*rad),1)}。在 ±${fixed(m,1)} 比较两条焦线。`
},{limit:'正交基的两重像散向量按双角相加，主方向取合成角的一半。场图表示等效横向作用，蓝绿和金色球是两组磁极位置，忽略镜筒旋转。'});
register('wobble','光轴对中与摆动',24,'焦点来回变化，跟踪同一颗粒的中心。',[
 ['decenter','束横向偏移',-2,2,.8,.1],['slope','束倾角',-2,2,.25,.05],['axis','光阑偏心',-2,2,0,.1],['swing','调焦幅度',0,2,1,.1],['drift','单向漂移',-1,1,0,.1]
],(g,q)=>{
 const boxes=g.split(),[x,y,w,h]=g.panel(boxes[0],'调焦中的参考颗粒','十字固定在理想落点');
 const t=q.t,k=q.decenter+.6*q.slope-q.axis,focus=t=>Math.sin(3*t*tau)*q.swing;
 const drift=t=>3*(t-.5)*q.drift+k*focus(t);
 const u=x+w/2+w*drift(t)/26,v=y+h/2;
 const grad=g.c.createRadialGradient(u,v,0,u,v,Math.min(w,h)*(.1+Math.abs(focus(t))*.12));
 grad.addColorStop(0,'#eef5ff');grad.addColorStop(1,'#e4faff00');g.dot(u,v,Math.min(w,h)*.36,grad);
 g.cross(x+w/2,v,13,T);
 const plot=g.axes(boxes[1],'连续三周期','橙色为调焦，青色为束心');
 g.graph(plot,t=>.5+.17*focus(t),B);g.graph(plot,t=>.5-.035*drift(t),T);
 g.line(plot[0]+plot[2]*t,plot[1],plot[0]+plot[2]*t,plot[1]+plot[3],C);
 return '调焦引起的往返振幅 '+fixed(Math.abs(k*q.swing),2)+'，当前相对位移 '+fixed(drift(t),2)+'。调整偏心使青色曲线不再随调焦起伏。';
},{time:'周期',limit:'一维几何对中示意，位移、倾角与传递系数均为相对值。多个偏差可互相抵消，单次摆动实验无法唯一定位误差源。'});
})();

'use strict';
(()=>{
const {C,T,B,M,R,P,G,rad,tau,sq,fixed,palette}=Studio;
register('magnet','从导线到磁透镜',17,'改变极靴形状，观察磁场分布和磁化历史。',[
 ['part','展开结构',['直导线','单匝','线圈','磁轭','极靴','磁畴'],4],['amp','励磁',-3,3,1.6,.1,' A'],
 ['branch','励磁方向',['逐渐增加','逐渐减小']],['gap','极靴间隙',1,6,2.4,.2,' mm'],['bore','通孔直径',2,8,3,.2,' mm'],['cone','极靴半角',15,65,40,1,'°'],['plot','显示',['轴上场','磁滞回线']]
],(g,s)=>{
 const boxes=g.split(.56),box=g.panel(boxes[0],['直导线','单个圆环','绕组','软磁回路','极靴截面','磁畴取向'][s.part],'铜色为电流路径，青色为场');
 const v=g.view(box,s.yaw,s.pitch,4.4,4.5),{pt,curve}=v;
 const r=s.bore/13,d=s.gap/11;
 const H=(a,sign)=>Math.tanh((a-sign*.26)*.92),amp=s.amp;
 const width=s.part>=4?.38+d+1.4*r:1.43;
 const field=s.part<3?amp*(s.part===2?.09:.015):H(amp,s.branch?-1:1)*(s.part===3?.33:.72/width*(1+.15*Math.sin(s.cone*rad)));
 const profile=x=>field/(1+sq((x-.5)*6/width));
 g.clip(box,()=>{
   if(s.part===0){
    v.line3([0,0,-1.7],[0,0,1.7],B,6);
    for(let i=1;i<=6;i++){
     if(!amp)break;
     v.ring(i*.29,0,T,1);
     const p=pt(i*.29,0,0),q=pt(i*.29,.17*Math.sign(amp),0);g.arrow(...p.slice(0,2),...q.slice(0,2))
    }
   }else if(s.part===5){
    const rng=randomSource(755);
    for(let i=0;i<13;i++)for(let j=0;j<11;j++){
      const [x,y,w,h]=box,a=x+(i+.5)*w/13,b=y+(j+.5)*h/11;
      const t=H(amp,s.branch?-1:1),angle=(rng()-.5)*tau*(1-Math.abs(t))+(t<0?Math.PI:0);
      const dx=Math.cos(angle)*w/32,dy=Math.sin(angle)*w/32;
      g.arrow(a-dx,b-dy,a+dx,b+dy,t>0?T:B,1.1)
    }
   }else{
    for(let i=0;i<(s.part===1?1:12);i++)v.ring(1.24,s.part===1?0:i*.106-.58,B,3);
    if(s.part>=3)for(const side of [-1,1]){
       v.box3(side*1.57-.12,-.22,-1.12,.25,.44,2.24,'#748ea4');
       for(const j of [-1,1]){
         v.box3(side<0?-1.69:.48,-.22,j*1.1-.12,1.21,.44,.24,'#91aabc');
         if(s.part>=4){
           const edge=r+.35+.35*Math.sin(s.cone*rad);
           v.poly([[side*r,0,j*d],[side*(r+.19),0,j*d],[side*edge,0,j*1.07],[side*r,0,j*1.07]],C,'#7994a6')
         }
       }
    }
    for(let i=0;i<7;i++){
     if(Math.abs(field)<1e-6)break;
     const t=i*tau/7;
     g.path(curve(a=>{
       const u=a*tau,e=.99-.84*Math.cos(u);
       return [e*Math.cos(t),e*Math.sin(t),Math.sin(u)*1.51]
     }),T+'78',1);
    }
    const end=pt(0,0,Math.sign(field)*1.8),start=pt(0,0,-1.8*Math.sign(field));
    g.arrow(...start.slice(0,2),...end.slice(0,2),T,2)
   }
 });
 if(s.plot||s.part===5){
   const plot=g.axes(boxes[1],'磁化历史 · 相对值','−3 A                              +3 A');
   for(const sign of [1,-1])g.graph(plot,t=>.5+.42*H(t*6-3,sign),sign===1?B:T);
   g.dot(plot[0]+plot[2]*(amp+3)/6,plot[1]+plot[3]*(.5-.42*H(amp,s.branch?-1:1)),5,C)
 }else{
   const plot=g.axes(boxes[1],s.part===0?'距导线的相对场强':'轴向磁场 · 相对值',s.part===0?'离开导线，场强衰减':'上游　　　　　中心　　　　　下游');
   g.graph(plot,t=>s.part===0?.5+.44*amp/(3+30*t):.5+.4*profile(t),T)
 }
 return s.part===0?'绕线磁场的方向随电流反转。':`相对轴上场 ${fixed(field,3)}。切换增、减支路查看同一励磁下的差异。`;
},{rotate:true,limit:'结构图按功能分层，磁通线表示闭合方向。回线用平移双曲正切表示，极靴场以洛伦兹线型近似。磁畴是示意，实际场需材料曲线和边界求解。'});
register('quanta','金属里的电子',6,'从晶格、能带到势垒，看温度和电场如何分工。',[
 ['show','观察',['晶格与电子海','能带形成','占据概率','尖端增强','镜像势垒','隧穿波函数'],4],
 ['temp','温度',300,3000,2100,50,' K'],['strength','参考电场',.1,4,1,.1,' V/nm'],['tip','相对曲率半径',.4,3,.7,.1],
 ['spacing','晶格间距',.56,1.3,1,.02],['imageForce','镜像电荷',['忽略','计入'],1]
],(g,s)=>{
 const boxes=g.split(),a=g.panel(boxes[0],['金属晶格','原子靠近','晶格与传导电子','尖端附近','表面能量','势垒内外'][s.show],'放大示意 · 金属在左');
 const [x,y,w,h]=a,rng=randomSource(7),kT=8.61733e-5*s.temp,E=s.strength/s.tip,phi=4.5;
 const barrier=z=>phi-E*z-(s.imageForce?.36/z:0);
 const max=phi-(s.imageForce?1.2*Math.sqrt(E):0);
 if(s.show<3){
   const v=g.view(a,s.yaw,s.pitch,5,5),nodes=[];
   for(let i=-2;i<=2;i++)for(let j=-1;j<=1;j++)for(let k=-2;k<=2;k++){
     const t=s.t*tau*3+rng()*tau,A=.16*Math.sqrt(kT);
     nodes.push(v.pt(i*s.spacing+A*Math.sin(t),j*s.spacing,k*s.spacing+A*Math.cos(t)))
   }
   g.clip(a,()=>{
     for(const [u,vv] of nodes.sort((a,b)=>a[2]-b[2])){
      g.dot(u,vv,v.S*.64,T+'0a');g.ball(u,vv,v.S*.19,B)
     }
     for(let i=0;i<96;i++)g.dot(x+((rng()+s.t*.27)%1)*w,y+rng()*h,1.5,T)
   });
 }else{
   const base=y+h*.5;
   g.rect(x,base-h*.35,w*.22,h*.7,'#546e80');
   const length=w*.59;
   const points=Array.from({length:101},(_,i)=>[x+length*(1-sq((i-50)/50)),base+(i-50)/50*h*.34*Math.sqrt(s.tip)]);
   g.path(points,B,1,'#8598a6');
   g.clip(a,()=>{for(let j=-8;j<=8;j++){
    const Y=j/8;
    g.line(x+length*(1-.45*Y*Y),base+Y*h*.2*Math.sqrt(s.tip),x+w,base+Y*h*.49,T+'ad',1.3)
   }});
   g.text(x+w*.82,base-13,'真空',C)
 }
 if(s.show===1){
  const plot=g.axes(boxes[1],'能级分裂 · 示意','单个原子　　　　　　　晶体');
  for(let i=0;i<27;i++)for(const level of [.25,.71])g.graph(plot,t=>level+(i-13)/52*t*t/s.spacing,i<12?T:B,.75);
  return '缩小间距，相互作用增强，密集能级形成更宽的能带。'
 }
 if(s.show<3){
  const plot=g.axes(boxes[1],'费米分布 · 态占据率','−1 eV　　　　 EF　　　　 +1 eV');
  g.graph(plot,t=>1/(1+Math.exp((2*t-1)/.02585)),M);g.graph(plot,t=>1/(1+Math.exp((2*t-1)/kT)),T);
  return '热能尺度 '+fixed(kT,3)+' eV。费米能级上方 0.5 eV 的占据概率约 '+(1/(1+Math.exp(.5/kT))).toExponential(2)+'，灰线为 300 K。'
 }
 const p=g.axes(boxes[1],'表面势垒 · eV','金属表面　　　　　　　　 4 nm');
 const U=t=>barrier(.001+4*t);
 g.graph(p,t=>.2+(phi-E*4*t)/6,M);g.graph(p,t=>.2+U(t)/6,B);g.graph(p,()=>.2,G);
 if(s.show===5){
  let exponent=0;
  g.graph(p,t=>{exponent+=Math.sqrt(Math.max(U(t),0))*4/145*5.12;return .2+.6*Math.exp(-exponent)},T,2);
 }
 return `局部场 ${fixed(E,2)} V/nm，势垒峰值 ${fixed(max,2)} eV。${s.show===5?'青线是势垒内衰减的振幅包络。':'灰线是忽略镜像作用的三角势垒。'}`
},{rotate:true,time:'热运动',limit:'晶格振动和电子云为示意。局部场用反比尺度，平面镜像势取 −0.36/x eV，x 单位 nm，近表面仅示趋势。波函数用半经典衰减包络，不能读作实际电子发射率。'});
const guns=gunSpecs;
register('guns','四种电子枪',13,'比较能散、饱和和电子间排斥。',[
 knob.source,['drive','相对驱动',0,2,1,.02],['space','空间电荷',['关','开'],1],['boersch','库仑能散',['关','开'],1]
],(g,q)=>{
 const [left,right]=g.split(.48),[x,y,w,h]=g.panel(left,'发射区 · '+guns[q.source][0],'示意电流与能量分布');
 const rng=randomSource(82);
 const current=i=>emitter(q,i).output;
 const width=i=>emitter(q,i).spread;
 const A=x+.5*w;g.rect(A-w*.27,y,w*.54,h*.09,'#8294a2',4);
 if(q.source<2){
   for(const i of [-1,1])g.line(A+i*w*.19,y+h*.09,A,y+h*.39,B,4);
   if(q.source)g.rect(A-10,y+h*.29,20,h*.1,'#d39871');
 }else{
   g.path([[A-14,y+.08*h],[A,y+.39*h],[A+14,y+.08*h]],C,1,'#8eafc2');
   if(q.source===3)g.ball(A,y+.38*h,5,B)
 }
 for(let j=0;j<2;j++)for(let i of [-1,1]){
   const Y=y+h*(.45+.26*j);
   g.rect(A+(i<0?-.41:.10)*w,Y,w*.31,h*.064,j?'#7793ab':'#4f7a7a',2)
 }
 for(let i=0;i<110*current(q.source);i++){
   const t=(rng()+q.t)%1;
   g.dot(A+(rng()-.5)*w*(.056+t*t*(q.space?.32*current(q.source):.08)),y+h*(.39+t*.61),1.35,B);
 }
 const plot=g.axes(right,'等面积能谱 · 中心对齐','−4 eV　　　　　　　　 +4 eV');
 for(const i of [0,1,2,3]){
   const s=width(i)/2.355;
   g.graph(plot,u=>Math.exp(-.5*sq((u*8-4)/s))*.13/s,i===q.source?B:T+'89',i===q.source?2.5:1);
   g.text(plot[0]+3,plot[1]+13+i*16,guns[i][0]+' '+fixed(width(i),2),i===q.source?B:M,'left',11)
 }
 return `${guns[q.source][0]} · 参考温度 ${guns[q.source][1]} K，相对输出 ${fixed(current(q.source),2)}，半高宽 ${fixed(width(q.source),2)} eV。演示束流 ${fixed(emitter(q).current)} pA。${q.drive===0?'无发射，右侧只显示固有谱形。':'调高驱动，观察输出趋向饱和。'}`
},{time:'传播',limit:'参考量级用于比较概念。电流用饱和响应示意，空间电荷展宽和 Boersch 效应用独立趋势项表示，忽略实际电极场和电子间逐对作用。'});
register('immersion','浸没磁场与束流减速',57,'让两束电子以相同着陆能量通过不同镜筒。',[
 ['column','镜筒能量',1,20,5,.5,' keV'],['retard','减速量',0,19,4,.5,' keV'],['field','浸没程度',0,100,55,1,'%'],['electric','静电透镜强度',0,2,.7,.1]
],(g,q)=>{
 const boxes=g.split(),box=g.panel(boxes[0],'透镜与样品','金色入射，青色返回');
 const v=g.view(box,q.yaw,q.pitch,3.8,4.6);
 const E=t=>q.column-q.retard*clamp((t-.58)/.42,0,1);
 v.band(1.32,-1.13,.55,.72,'#8396a6');v.band(1.18,1.68,.16,0,'#477584');
 for(let j=0;j<9;j++)v.ring(.54+j*.07,-.8+.023*q.field*(1-j/15),T+'58');
 for(let j=0;j<16;j++){
  let a=j*tau/16;
  g.path(v.curve(t=>{let r=.4*(1-1.48*Math.max(0,t-.35)-q.electric*.36*sq(Math.max(t-.58,0)));return [r*Math.cos(a+t*q.field/65),r*Math.sin(a+t*q.field/65),t*3.38-1.7]},40).slice(0,1+Math.floor(40*clamp(q.retard?(.58+.42*q.column/q.retard):1,0,1))),B+'ac',1);
 }
 if(E(1)>0)for(let i=0;i<5;i++)g.path(v.curve(t=>{const a=i*1.2+t*q.field*.19,r=t*2/(1+q.field*.05+q.retard*.25);return [r*Math.sin(a),r*Math.cos(a),1.68-t*3]}),T+'bb',1);
 const plot=g.axes(boxes[1],'沿束能量 · keV','镜筒入口　　　　　　　 样品面');
 g.graph(plot,t=>E(t)/q.column,B);g.graph(plot,t=>.08+.78*Math.exp(-sq((t-.34)/(.12+q.field*.003))),T);
 g.dot(plot[0]+plot[2]*q.t,plot[1]+plot[3]*(1-clamp(E(q.t)/q.column,0,1)),4,C);
 return E(1)>0?'着陆能量 '+fixed(E(1))+' keV。橙线为动能，青线为归一化磁场，游标处动能 '+fixed(E(q.t))+' keV。':'减速量达到或超过镜筒能量，电子在到达表面前或表面处停转。'
},{rotate:true,time:'位置',limit:'能量按静电势差计算。几何束路、浸没场和静电透镜聚焦为定性示意，反射分支只绘制到转折处。'});
register('correct','复合像差与理想极限',21,'叠加多种误差，再逐项关掉，找出剩下的限制。',[
 knob.aperture,knob.energy,knob.spread,['corr','多极补偿',0,130,55,1,'%'],['sphere','球差',['关闭','开启'],1],
 ['chroma','色差',['关闭','开启'],1],['diff','衍射',['关闭','开启'],1],['sourceBlur','有限源像',['关闭','开启'],1],
 ['stigma','残余像散',0,5,.6,.1,' nm'],knob.focus
],(g,q)=>{
 const boxes=g.split(),[x,y,w,h]=g.panel(boxes[0],'复合束斑 · 固定坐标','视野宽 50 nm');
 const terms=a=>[.61*1.226/Math.sqrt(1000*q.energy)*1000/a*q.diff,.0025*a**3*(1-q.corr/100)*q.sphere,2*a*q.spread/q.energy*q.chroma,q.sourceBlur*1.4,q.stigma,q.focus];
 const values=terms(q.aperture),sum=Math.hypot(...values),rng=randomSource(71);
 g.clip([x,y,w,h],()=>{
  for(let i=0;i<1500;i++){
    const [dif,sp,ch,src,ast,df]=values,r=Math.sqrt(rng()),a=i*2.4,k=w/50;
    const scatter=()=>Math.sqrt(-2*Math.log(rng()))*Math.sin(rng()*tau);
    const A=sp*r**3+ch*scatter()*r+df*r;
    const D=Math.hypot(dif,src)*.5;
    g.dot(x+w/2+k*((A+ast*r)*Math.cos(a)+D*scatter()),y+h/2+k*((A-ast*r)*Math.sin(a)+D*scatter()),1,B+'90')
  }
 });
 const plot=g.axes(boxes[1],'宽度项 · 0 到 20 nm','半角 1 到 20 mrad，超界截顶');
 for(let j=0;j<3;j++)g.graph(plot,x=>Math.abs(terms(1+x*19)[j])/20,palette[j]);
 g.graph(plot,x=>Math.hypot(...terms(1+x*19))/20,C);g.line(plot[0]+(q.aperture-1)/19*plot[2],plot[1],plot[0]+(q.aperture-1)/19*plot[2],plot[1]+plot[3],R);
 return `青色衍射 ${fixed(values[0],2)}、橙色球差 ${fixed(Math.abs(values[1]),2)}、蓝色色差 ${fixed(values[2],2)}，白色合计 ${fixed(sum,2)} nm。`
},{limit:'球差系数 5 mm，色差系数 2 mm，源像 1.4 nm。焦偏按附加等效展宽表示。曲线合成采用平方和开方，点云为方向与趋势示意。补偿按有效球差系数缩放，允许过补偿。'});
})();

'use strict';
const transportModel=(()=>{
 const {fixed,rad,tau,sq,B,P,C,R,M,G,T}=Studio;
 const materials=[['Al',26.98154,13,2.699],['Si',28.085,14,2.329],['C',12.01,6,2.2],['Cu',63.55,29,8.96],['Au',196.97,79,19.3]];
 const range=(E,i)=>.0276*materials[i][1]*E**1.67/(materials[i][3]*materials[i][2]**.889);
 const surface=(s,x,y)=>{
   const r=s.thickness/2000;
   switch(s.geometry){
     case 2:return x*x+y*y>=r*r?2*r:r-Math.sqrt(Math.max(0,r*r-x*x-y*y));
     case 3:return .12*Math.sin(x*18)*Math.cos(y*12);
     case 4:return Math.abs(x)<r?s.thickness/1000:0;
     case 5:return 0;
     default:return 0;
   }
 };
 function material(s,x,y,z){
   const h=s.thickness/1000;
   switch(s.geometry){
    case 0:return z<h?0:1;
    case 1:return x<0?0:1;
    case 2:return x*x+y*y+sq(z-h/2)<sq(h/2)?0:1;
    case 3:return 2;
    case 4:return 1;
    case 5:return x<0?3:4;
    case 6:return z<h*.3?0:z<h?3:1;
    case 7:return s.bulk;
    case 8:return 2;
   }
 }
 function simulate(s,count){
   const rng=randomSource(72301),X=s.beam/1000;
   const poreRadius=s.thickness/2000,poreZ=poreRadius+.035;
   let crossed=0;
   const paths=[],events=[[],[],[],[]];let silicon=0,returns=0,deposited=0,escaped=0;
   const h=surface(s,X,0),incl=s.incidence*rad;
   const hit=(kind,x,y,z,weight,exit,az,inc)=>{
     const collected=exit*(.25+.65*sq(Math.cos(.5*(az-s.direction*rad))))*(kind===3?.36:.84);
     events[kind].push({x,y,z,amount:weight,exit:exit*weight,collect:weight*collected,inc});
   };
   for(let j=0;j<count;j++){
     let x=X+(rng()-.5)*.004,y=(rng()-.5)*.004,z=surface(s,x,y)+1e-7,E=s.energy,pore=false;
     let u=Math.sin(incl),v=0,w=Math.cos(incl),si=false,back=false;
     const pts=[[x,y,z,E]];
     for(let k=0;k<72&&E>.05;k++){
       const m=material(s,x,y,z);
       if(m===1)si=true;
       const stepU=-Math.log(1-rng())*.021;
       const dE=Math.min(E,stepU*s.energy);
       const length=range(E,m)-range(E-dE,m);
       const depth=Math.max(0,z-surface(s,x,y));
       const loss=dE;
       if(depth<.05||k===0)hit(w>=0?0:1,x,y,z,loss,Math.exp(-depth/.004),tau*rng(),j);
       if(E>[1.56,1.84,.284,8.98,11.92][m])hit(3,x,y,z,loss,Math.exp(-depth/.7),tau*rng(),j);
       E-=dE;deposited+=dE;
       const x0=x,y0=y,z0=z;
       let distance=length;
       if(s.geometry===8){
         // 射线穿过球孔的弦长不计入固体内的能损步长。
         const proj=-(x*u+y*v+(z-poreZ)*w);
         const d=proj*proj-(sq(x)+sq(y)+sq(z-poreZ)-sq(poreRadius));
         if(proj>0&&d>0&&proj-Math.sqrt(d)<length){
           const half=Math.sqrt(d),entry=Math.max(0,proj-half),free=proj+half-entry;
           const energyAtEdge=E+dE*(1-entry/length);
           for(const a of [entry,entry+free])pts.push([x+u*a,y+v*a,z+w*a,energyAtEdge]);
           distance+=free;pore=true
         }
       }
       x+=u*distance;y+=v*distance;z+=w*distance;
       if(z<surface(s,x,y)){
         let l=0,r=1;
         for(let n=0;n<12;n++){
           const a=(l+r)/2;
           if(z0+(z-z0)*a<surface(s,x0+(x-x0)*a,y0+(y-y0)*a))r=a;else l=a;
         }
         x=x0+(x-x0)*r;y=y0+(y-y0)*r;z=surface(s,x,y);
         if(E>.05){
           back=true;returns++;
           hit(2,x,y,z,E/s.energy,1,Math.atan2(v,u),j);
           hit(1,x,y,z,.08*E/s.energy,1,tau*rng(),j);
         }
         pts.push([x,y,z,E]);escaped+=E;break;
       }
       if(material(s,x,y,z)===1)si=true;
       pts.push([x,y,z,E]);
       const Z=materials[m][2],kappa=.009*(Z/13)**.72*(s.energy/(E+.6))**.67;
       const r=rng(),co=1-2*kappa*r/(1-r+kappa);
       const sin=Math.sqrt(Math.max(0,1-co*co)),az=tau*rng(),p=sin*Math.cos(az),q=sin*Math.sin(az),mxy=Math.hypot(u,v);
       if(mxy<1e-8){u=p;v=q;w=Math.sign(w)*co}
       else [u,v,w]=[co*u+(p*u*w-q*v)/mxy,co*v+(p*v*w+q*u)/mxy,co*w-p*mxy];
       if(E<=.05||k===71){deposited+=E;E=0;pts.at(-1)[3]=0}
     }
     if(si)silicon++;
     if(pore)crossed++;
     paths.push({pts,back,si,pore})
   }
   return {paths,events,crossed,silicon,returns,h,X,deposited,escaped}
 }
 const common=[['geometry','样品',['铝膜 / 硅','铝硅界面','铝颗粒 / 硅','起伏碳表面','硅沟槽','铜金界面','铝铜硅三层','均匀块体','碳中球孔']],
 ['bulk','块体材料',materials.map(m=>m[0]),1,s=>s.geometry===7],knob.energy,
 ['thickness','膜厚或特征直径',20,1000,100,10,' nm',s=>[0,2,4,6,8].includes(s.geometry)],
 ['beam','入射点 X',-600,600,0,10,' nm'],['incidence','束倾角',-50,50,0,1,'°']];
 function set(s,n){return s.memo('mc',[n,s.energy,s.geometry,s.thickness,s.beam,s.incidence,s.direction,s.bulk],()=>simulate(s,n))}
 function show(g,s,data,box,layer=0){
   const {X,h,paths}=data;
   const r=Math.max(.08,range(s.energy,material(s,X,0,h+.001)),range(s.energy,1)*.28);
   const v=g.view(box,s.yaw,s.pitch,r*2.08,r*1.8),z0=h+r*.27;
   const pt=(x,y,z)=>v.pt(x-X,y,z-z0);
   g.clip(box,()=>{
    const extent=r*.73;
    for(let i=0;i<2;i++){
     for(let k=-6;k<=6;k++){
       const seg=[];
       for(let j=-25;j<=25;j++){
        const x=X+extent*(i?k/6:j/25),y=extent*(i?j/25:k/6);
        seg.push(pt(x,y,surface(s,x,y)))
       }
       g.path(seg,'#91b8d678',.75)
     }
    }
    if([0,2,6].includes(s.geometry))for(const factor of s.geometry===6?[.3,1]:[1]){
      const plane=s.thickness/1000*factor;
      g.path([[-1,-1],[1,-1],[1,1],[-1,1],[-1,-1]].map(([x,y])=>pt(X+x*extent,y*extent,plane)),P,1,'#6aaefa18');
    }
    if(s.geometry===8){
      const R=s.thickness/2000;
      for(const a of [0,.25,.5,.75])g.path(Array.from({length:65},(_,j)=>{
        const t=tau*j/64;
        return pt(R*Math.cos(a*Math.PI)*Math.sin(t),R*Math.sin(a*Math.PI)*Math.sin(t),R+.035+R*Math.cos(t))
      }),P+'be',1)
    }
    if(s.geometry===1||s.geometry===5)g.path([[-1,0],[1,0],[1,1],[-1,1]].map(([y,z])=>pt(0,y*extent,h+z*r)),P,.7,'#72aeff22');
    const p=pt(X,0,h);
    g.path([pt(X-Math.sin(s.incidence*rad)*r*.6,0,h-Math.cos(s.incidence*rad)*r*.6),p],B,2.5);
    const take=s.single?1:Math.min(paths.length,190);
    for(let i=take-1;i>=0;i--){
     const {pts,back,si}=paths[s.single?(s.ray??0):i];
     const end=1+Math.floor((pts.length-1)*s.t);
     const coords=pts.slice(0,end).map(([x,y,z])=>pt(x,y,z));
     if(layer===1){
       for(let j=1;j<end;j++)g.dot(coords[j][0],coords[j][1],Math.min(5,9*Math.sqrt((pts[j-1][3]-pts[j][3])/s.energy)),B+'50');
     }else{
       g.path(coords,i===0?C:back?B+'92':si?P+'59':T+'68',i===0?1.8:.84);
       if(i===0)g.dot(coords.at(-1)[0],coords.at(-1)[1],3,B)
     }
    }
    g.dot(p[0],p[1],4,B,1.6);
   });
   g.text(box[0]+5,box[1]+9,'跨度 '+fixed(box[2]/v.S,2)+' µm',M,'left',11);
 }
 register('transport','三维电子输运',29,'入射、偏转、能量损失与返回真空，共用一组轨迹。',[
  ...common,['count','入射轨迹数',10,1000,160,10,' 条'],['single','追踪',['电子群','单条轨迹']],['ray','轨迹编号',0,9,0,1,'',s=>s.single],['plot','绘制',['电子轨迹','沉积事件']]
 ],(g,q)=>{
  const data=set({...q,direction:0},q.count),boxes=g.split(.63);
  const box=g.panel(boxes[0],'材料剖面 · 蒙特卡洛','X = '+q.beam+' nm · '+(q.geometry===8?'蓝色球孔，孔内能量不变':'橙色返回，蓝色进入硅'));
  show(g,q,data,box,q.plot);
  const trace=data.paths[q.single?q.ray:0].pts,idx=Math.floor((trace.length-1)*q.t);
  const u=g.axes(boxes[1],'选中电子 · 剩余能量','按事件顺序　0 至 '+q.energy+' keV');
  g.graph(u,t=>trace[Math.round(t*(trace.length-1))][3]/q.energy,B,1.6);
  g.dot(u[0]+q.t*u[2],u[1]+u[3]*(1-trace[idx][3]/q.energy),4,T);
  const observed=q.geometry===8?data.crossed:data.silicon;
  const statistic=q.geometry===8?'穿过孔洞':'进入硅';
  return `${observed} / ${q.count} 条${statistic}（${fixed(observed/q.count*100)}%），${data.returns} 条返回。选中轨迹在事件 ${idx} 后剩余 ${fixed(trace[idx][3],2)} keV。${q.count>190?'绘制前 190 条，统计全部。':''}`
 },{time:'事件进度',start:1,rotate:true,limit:'简化三维蒙特卡洛，步长按能量损失与经验射程差估计，散射角采用屏蔽散射的近似分布，单步跨界按起点材料处理。仅用于比较趋势。坐标随射程缩放，颗粒按球内判定铝相，球下狭缝近似为硅。碳中孔顶深 35 nm，孔内直线飞行，不计能量损失。'});
 register('origin','像素的来源',30,'同一次入射，哪些位置最终贡献了信号？',[
  knob.view,['layer','观察阶段',['产生','逸出','收集'],2],...common,['direction','收集方位',-180,180,0,5,'°']
 ],(g,q)=>{
  const data=set(q,240),boxes=g.split(.52);
  const left=g.panel(boxes[0],'入射与散射','入射 X = '+q.beam+' nm · 第一条轨迹为白色');
  show(g,{...q,t:1,single:0},data,left);
  const [x,y,w,h]=g.panel(boxes[1],knob.view[2][q.view]+' · 来源俯视','十字为入射点 · 亮度按当前通道归一');
  const pts=data.events[q.view],field=['amount','exit','collect'][q.layer];
  const scale=Math.max(.003,range(q.energy,1)*(q.view===0?.003:.5));
  const sum=k=>pts.reduce((n,p)=>n+p[k],0);
  const total=sum(field),max=pts.reduce((v,p)=>Math.max(v,p[field]),0);
  let outside=0,rms=0;
  g.clip([x,y,w,h],()=>{
   for(const p of pts){
     if(!p[field])continue;
     const r=Math.hypot(p.x-data.X,p.y);
     rms+=sq(r)*p[field];
     if(Math.abs(p.x-data.X)>scale*w/Math.min(w,h)||Math.abs(p.y)>scale*h/Math.min(w,h))outside++;
     const f=Math.sqrt(p[field]/max);
     const u=x+w/2+(p.x-data.X)*Math.min(w,h)/2/scale,v=y+h/2+p.y*Math.min(w,h)/2/scale;
     g.c.globalAlpha=f*.8;
     g.dot(u,v,1.2+f*2,T)
   }
   g.c.globalAlpha=1;
   g.cross(x+w/2,y+h/2,9,B)
  });
  g.text(x+3,y+8,'短边 ±'+fixed(scale*1000,0)+' nm',M,'left',11);
  const phi=q.direction*rad;g.arrow(x+w-28,y+24,x+w-28+18*Math.cos(phi),y+24+18*Math.sin(phi),P);
  return total?`相对权重　产生 ${fixed(sum('amount'),2)} → 逸出 ${fixed(sum('exit'),2)} → 收集 ${fixed(sum('collect'),2)}。横向均方根半径 ${fixed(1000*Math.sqrt(rms/total))} nm。${outside?'统计含图外事件。':''}`:'本批没有可用事件。检查激发阈值、样品和能量。';
 },{rotate:true,limit:'SE1、SE2 按传播方向和出射事件分组，BSE 标在出射点，X 射线在阈值以上按能量沉积取权。深度衰减与方位接受率为教学权重，只比较同一通道。统计 240 条，绘制前 190 条。'});
 return {range,simulate,material}
})();

'use strict';
const pixelChain=(()=>{
 const {T,B,M,P,C,G,R,tau,fixed,pixels,sq}=Studio;
 let region;
 const W=96,H=64;
 function simulate(q){
   const base={...instrumentDefault,channel:q.channel,sample:q.sample,current:q.current,dwell:q.dwell,kv:q.energy,focus:q.focus,wd:q.wd,zoom:2,stigma:q.angleX,angle:q.angleY};
   const source=scanFrame(base,W,H,0);
   const optics=Math.hypot(.0025*q.aperture**3,2*q.aperture*q.spread/q.energy,24/Math.sqrt(q.energy)/q.aperture);
   const blur=Math.hypot(q.radius,optics/10);
   const local=Float32Array.from({length:W*H},(_,i)=>source.trace(i%W,Math.floor(i/W)).signal);
   const before=local.slice();
   for(let i=0;i<2;i++){
     const temp=new Float32Array(local.length);
     boxPass(local,temp,W,H,blur,1);boxPass(local,temp,W,H,blur,W)
   }
   const raw=new Float32Array(W*H),times=[],coords=[];
   const rng=randomSource(963);
   const rise=1-Math.exp(-q.dwell/Math.max(.001,q.lag));
   for(let y=0,n=0;y<H;y++){
    let last=0;
    for(let j=0;j<W;j++,n++){
      const x=q.reverse?W-j-1:j,idx=y*W+x;
      const beam=clamp(Math.round(x+q.osc*Math.sin(y*.38)),0,W-1);
      const count=q.current*q.dwell/.1602176634;
      const N=local[beam+W*y];
      const noise=(rng()+rng()+rng()-1.5)*2*Math.sqrt(Math.max(0,N)/(count*.23));
      const V=clamp(N+noise,0,1);
      last=j?last+rise*(V-last):V;
      raw[idx]=last;
      times.push([N,last,V]);coords.push([x,y,beam]);
    }
   }
   return {image:pixels(W,H,(x,y,i)=>raw[i]),times,coords,local,blur,before,rise}
 }
 function origin(frame,n){
   const {blur,coords,rise,times,before}=frame;
   const [x,y,cx]=coords[n],start=y*W,weights=[];
   let residual=1,exact=0;
   // 一阶滤波沿采样顺序回溯；每行的第一个读数单独初始化。
   for(let k=n;k>=start;k--){
     const share=k===start?residual:residual*rise;
     weights.push([k,share]);residual-=share;exact+=share*times[k][2]
   }
   const spatial=(index,size)=>{
     let out=new Float64Array(size);out[index]=1;
     const r=Math.floor(blur),extra=blur-r;
     for(let pass=0;pass<2&&blur>=.04;pass++){
       const temp=new Float64Array(size);
       for(let i=0;i<size;i++){
         if(!out[i])continue;
         for(let j=-r-1;j<=r+1;j++)temp[clamp(i+j,0,size-1)]+=out[i]*(Math.abs(j)>r?extra:1)/(1+2*blur);
       }
       out=temp
     }
     return out
   };
   const horizontal=spatial(cx,W),vertical=spatial(y,H);
   let signal=0;
   for(let k=0;k<H;k++)if(vertical[k])for(let j=0;j<W;j++)signal+=horizontal[j]*vertical[k]*before[k*W+j];
   return {x,y,cx,signal,exact,weights,horizontal,vertical}
 }
 function position(q){
   const x=q.reverse?W-q.px:q.px-1,idx=x+(q.py-1)*W;
   return q.level===3?Math.floor(q.t*(W*H-1)):q.level===2?(q.py-1)*W+Math.floor(q.t*(W-1)):idx
 }
 function display(g,q){
   const source=q.memo('frame',[q.wd,q.spread,q.aperture,q.channel,q.current,q.dwell,q.energy,q.focus,q.sample,q.angleX,q.angleY,q.radius,q.lag,q.reverse,q.osc],()=>simulate(q));
   const {image,times,coords,blur}=source;
   const n=position(q),[x,y,bx]=coords[n],fx=(x+.5)/W,fy=(y+.5)/H;
   const focus=q.level<=1;
   const phase=focus?q.t:(n%W)/W;
   const narrow=g.w<530&&!q.cover;
   const A=narrow?[9,9,g.w-18,g.h*.37]:[9,9,g.w*.423-10,g.h-18];
   const rest=narrow?[9,g.h*.37+17,g.w-18,g.h*.63-26]:[g.w*.423+9,9,g.w*.577-18,g.h-18];
   const frame=[rest[0],rest[1],rest[2],rest[3]*.695];
   const trace=[rest[0],rest[1]+frame[3]+7,rest[2],rest[3]-frame[3]-7];
   let extra='';
   if(q.inspect){
     const r=origin(source,n);
     const box=g.panel(A,q.inspect===1?'当前落点 · 空间权重':'沿扫描行 · 读出权重',A[3]>205?'橙色十字为写入位置':'');
     const pts=r.weights,weights=new Float64Array(W);
     for(const [k,wt] of pts)weights[coords[k][0]]=wt;
     const k=q.inspect===1?Math.max(...r.horizontal)*Math.max(...r.vertical):Math.max(...weights);
     const heat=pixels(W,H,(u,v)=>{
       const wt=q.inspect===1?r.horizontal[u]*r.vertical[v]:v===y?weights[u]:0;
       const z=Math.sqrt(wt/k),base=source.before[u+v*W]*.33;
       return [base+.09*z,base+.88*z,base+.71*z]
     });
     g.c.imageSmoothingEnabled=false;
     const [X,Y,a,b]=g.image(box,heat);g.cross(X+fx*a,Y+fy*b,6,B);
     g.c.imageSmoothingEnabled=true;
     extra=q.inspect===1?`附加方窗中落点所在格占 ${fixed(100*k,1)}%，加权信号 ${fixed(r.signal,3)}。`:
      `前序读数占 ${fixed(100*(1-pts[0][1]),1)}%，重算灰度 ${Math.round(255*r.exact)}。`;
   }else{
   const box=g.panel(A,focus?'单次入射与返回':'束路 · '+channels[q.channel],A[3]>210?'入射束  /  样品  /  返回信号':'');
   const v=g.view(box,q.yaw,q.pitch,4.4,5.55);
   g.clip(box,()=>{
     for(const [z,r] of [[-2.37,.42],[-1.89,.59],[-1.04,.81],[-.25,.74]]){
       v.band(r,z,.21,r*.54,'#7d96aa');v.band(r*.94,z+.22,.085,r*.56,'#c27b43');
     }
     v.box3(-1.36,-1.05,1.72,2.72,2.1,.26,'#355465');
     for(let j=0;j<9;j++)for(let i=0;i<6;i++){
       const u=(j-4)*.285,Y=(i-2.5)*.36;
       const [a,b]=v.pt(u,Y,1.69);
       g.dot(a,b,1.2,M)
     }
     const target=[(bx/W-.5)*2.4,(fy-.5)*1.8,1.7];
     const dest=q.channel===0?[1.64,-.25,.58]:[.45,.06,q.channel===1?-1.62:.45];
     if(q.channel===0)v.box3(1.33,-.68,.42,.68,.8,.4,'#18877d');
     else v.band(.87,dest[2],.11,.39,'#18877d');
     const beam=(t,dx=0,dy=0)=>{
       const r=Math.sin(Math.PI*t*3)*.22*(1-t)+blur*.015*t;
       return [target[0]*t**3+r*dx,target[1]*t**3+r*dy,-2.58+t*4.28]
     };
     const exit=(t,a=0)=>target.map((w,j)=>w+(dest[j]-w)*t+Math.sin(Math.PI*t)*(j===2?-.65:j===0?.32:a));
     for(let i=0;i<12;i++){
       g.path(v.curve(t=>beam(t,Math.cos(i*2.4),Math.sin(i*2.4)),36),B+'92',1);
       g.path(v.curve(t=>exit(t,.48*Math.sin(i*2.4)),22),T+'78',.85)
     }
     const arg=phase<.62?beam(phase/.62,.92,.2):exit((phase-.62)/.38,.32);
     const [u,l]=v.pt(...arg);g.ball(u,l,focus?5:3.5,phase<.62?B:T);
     const point=v.pt(...target);g.dot(point[0],point[1],3.5+blur,T,1);
   });
   }
   const canvas=g.panel(frame,'模拟 · '+(x+1)+' 列 '+(y+1)+' 行');
   const [u,l,w,h]=g.image(canvas,image);
   region=[u,l,w,h];
   if(q.level>=2||q.cover){
    g.rect(u,l+Math.ceil(fy*H)*h/H,w,h*(1-Math.ceil(fy*H)/H),'#0d1926f5');
    const rx=q.reverse?u:u+(x+1)*w/W;
    g.rect(rx,l+y*h/H,(q.reverse?x:W-1-x)*w/W,h/H,'#0d1926f5')
   }
   g.line(u,l+fy*h,u+w,l+fy*h,T+'ad');
   g.cross(u+fx*w,l+fy*h,5,B);
   if(q.osc)g.dot(u+(bx+.5)*w/W,l+fy*h,3,T);
   const brightness=times[n][1],norm=q.level===1?q.t:q.level===0?Number(q.t>.95):1;
   const plot=g.panel(trace,'信号 → 灰度 '+Math.round(255*norm*brightness));
   if(q.level===1){
     g.graph(plot,t=>t*brightness,B);
     g.dot(plot[0]+plot[2]*q.t,plot[1]+plot[3]*(1-norm*brightness),3,T)
   }else{
     for(let j=0;j<2;j++)g.graph(plot,t=>times[y*W+Math.round(t*(W-1))][j],j?T:B,1.35,96);
     const x0=plot[0]+(n%W)/(W-1)*plot[2];g.line(x0,plot[1],x0,plot[1]+plot[3],C)
   }
   const count=q.current*q.dwell/.1602176634;
   if(extra)return extra+'青色越亮权重越高。重算值对应驻留结束时的完整读数。';
   return q.level===0?`${phase<.62?'入射电子正穿过镜筒。':'返回信号正飞向探测器。'}单次事件只示意载体转换，灰度取整点期望值。`:
     q.level===1?`第 ${n+1} 个采样位置，平均入射 ${fixed(count*q.t,0)} 个电子。读数按驻留进度积分。`:
     `已写 ${n+1} / ${W*H}。指令列 ${x+1}，实际列 ${bx+1}。附加展宽 ${fixed(blur,2)} px。橙线为局部响应，青线含噪声与滞后。`;
 }
 register('journey','一幅图像的诞生',4,'从一个电子到一帧图像，放慢扫描看每一步。',[
  ['level','时间尺度',['单电子','单像素','一行','整帧'],3],['inspect','追溯',['镜筒轨迹','空间权重','读出历史']],knob.sample,knob.channel,
  ['px','选中列',1,96,46,1,'',s=>s.level<2],['py','选中行',1,64,29,1,'',s=>s.level<3],
  ['radius','附加探针半宽',0,4,.25,.05,' px'],['lag','响应时间',0,8,.4,.1,' µs'],knob.dwell,knob.energy,knob.current,knob.focus,
  ['angleX','像散 X',-3,3,0,.1],['angleY','像散 Y',-3,3,0,.1],knob.wd,knob.spread,knob.aperture,
  ['reverse','快扫方向',['向右','向左']],['osc','周期偏移',0,10,0,1,' px']
 ],display,{rotate:true,time:'回放',duration:14000,start:.69,hint:'点选图像可追到单像素。',touch:(x,y,s)=>{
   const [u,v,w,h]=region;if(x<u||x>=u+w||y<v||y>=v+h)return;
   return {level:1,inspect:s.inspect||1,px:1+Math.floor(W*(x-u)/w),py:1+Math.floor(H*(y-v)/h),t:1}
 },limit:'镜筒轨迹为放大示意。图像从虚拟电镜同一合成样品取 96 × 64 点，每行首点复位。为便于分辨，将近似球差、色差和衍射的合成宽度按每 10 nm 对应 1 显示像素放大，加到探针半宽。局部信号经方窗平均、近似计数噪声及一阶响应，再写入指令坐标。单电子和单像素分别拉长时间。空间权重按末级方窗反推，底图已包含探针和样品影响。时间权重包含探测器历史和噪声；两者都不代表实测单电子定位。'});
 return {simulate,position,origin};
})();

'use strict';
(()=>{
 const {B,T,R,C,G,P,M,sq,tau,fixed,rad,pixels}=Studio;
 register('et','ET 探测器',33,'跟踪一次电子、光子和光电子之间的传递。',[
 ['grid','收集作用',0,100,60,1,'%'],['stages','倍增级数',2,10,7],['gain','每级平均增益',1,5,3,.5,' 倍']
 ],(g,s)=>{
  const panel=g.panel([9,9,g.w-18,g.h-18],'ET · '+(s.t<.32?'栅网收集':s.t<.54?'闪烁与导光':'光电转换与倍增'),'路径和时间已放大。每个光点代表一组粒子。');
  const [x,y,w,h]=panel,wide=w>500;
  const v=g.view([x,y,w,wide?h:h*.53],s.yaw,s.pitch,8.4,3.1);
  const project=(a,b,c)=>v.pt(a,b,c).slice(0,2);
  const path=(p,u)=>{const j=clamp(u,0,.99999)*(p.length-1),k=j|0;return p[k].map((x,i)=>x+(p[k+1][i]-x)*(j-k))};
  const rng=randomSource(24);let hits=0;
  g.clip(panel,()=>{
    v.box3(-3.55,-.4,.76,1.2,.8,.12,'#7090a4');
    v.box3(-1.23,-.55,-.83,.17,1.1,1.1,'#48897a');
    v.box3(-1.06,-.4,-.67,1.54,.8,.8,'#416b8977');
    v.box3(.5,-.5,-.77,.12,1,1,'#9bbacc');
    for(let k=0;k<7;k++)v.line3([-1.8,-.45+.15*k,-.9],[-1.8,-.45+.15*k,.41],M,1);
    for(let i=0;i<40;i++){
      const a=rng()*2-1,f=rng()-.44;
      const target=a*(1-s.grid*.009)*1.55;
      const p=v.curve(t=>[-3+t*1.8+f*(1-s.grid/100)*t,f*t,.75-1.04*t+target*t-.49*Math.sin(Math.PI*t)],16);
      const hit=Math.abs(target)<.51&&Math.abs(f)<.49;
      if(hit)hits++;
      g.path(p,hit?T+'80':M+'38',.75);
      if(s.t<.32&&i%3===0){const pos=path(p,s.t/.32);g.dot(pos[0],pos[1],2,hit?T:M)}
    }
    for(let i=0;i<7;i++){
      const pts=Array.from({length:7},(_,k)=>project(-1.06+k*.26,(i-3)*.09,-.27+Math.sin(k*2+i)*.34));
      g.path(pts,P+'96',1);if(s.t>=.32&&s.t<=.54){const p=path(pts,(s.t-.32)/.22);g.dot(...p,2,C)}
    }
    const nodes=[project(.58,0,-.27)];
    for(let k=0;k<s.stages;k++){
      const u=.81+2.38*k/s.stages,z=k%2?.17:-.75;
      v.box3(u,-.42,z,.22,.84,.10,'#9faeba');
      nodes.push(project(u+.1,0,z+.04))
    }
    nodes.push(project(3.45,0,-.27));v.box3(3.45,-.43,-.81,.12,.86,1.06,'#a97143');
    g.path(nodes,B,1.25);
    if(s.t>=.54){
      const p=path(nodes,(s.t-.54)/.46);
      for(let j=0;j<1+Math.floor(24*(s.t-.54));j++)g.dot(p[0]+rng()*9-4,p[1]+rng()*9-4,1.9,B);
    }
  });
  const step=Math.min(s.stages,Math.floor(clamp((s.t-.54)/.46,0,1)*(s.stages+1)));
  const cells=wide?4:2;
  const names=['收集栅网','闪烁体与光导','光阴极','倍增极与阳极'];
  const phase=s.t<.32?0:s.t<.54?1:s.t<.6?2:3;
  for(let i=0;i<4;i++){
    const X=x+i%cells*w/cells,Y=y+h-(wide?38:79)+40*Math.floor(i/cells);
    g.rect(X,Y,w/cells-4,29,i===phase?'#275b60':'#253c51',6);
    g.text(X+w/cells/2-2,Y+15,names[i],i===phase?T:C)
  }
  return `40 条示例轨迹有 ${hits} 条进入接收范围。${s.t<.54?'等待光电转换。':`每个初始光电子经过 ${step} 级，平均对应 ${fixed(s.gain**step,1)} 个电子。`}末级总增益 ${fixed(s.gain**s.stages,1)} 倍。`
 },{rotate:true,time:'传递',start:.82,yaw:.08,limit:'收集轨迹为简化几何，统计口径为通过示意接收窗。倍增按独立平均增益的乘积计算，未计量子效率、饱和和时间展宽。'});
 function helical(E,theta,Bm,V,t){
   const speed=5.931e5*Math.sqrt(E),axial=speed*Math.cos(rad*theta),lateral=speed*Math.sin(rad*theta);
   const L=.004,acc=1.75882e11*V/L,omega=1.75882e11*Bm*.001;
   const duration=2*L/(Math.sqrt(sq(axial)+2*acc*L)+axial),turn=omega*t*duration;
   const r=omega?lateral/omega:0;
   return [(omega?r*Math.sin(turn):lateral*t*duration)*1000,r*(1-Math.cos(turn))*1000,2-(axial*duration*t+.5*acc*sq(duration*t))*1000]
 }
 register('inlens','镜筒内收集',33,'改变能量、出射角和场强，寻找孔口的接收边界。',[
 ['kin','出射能量',1,50,14,1,' eV'],['theta','出射极角',0,85,52,1,'°'],['mag','轴向磁场',0,70,9,1,' mT'],['bias','抽取电势差',0,200,45,5,' V'],['bore','接收孔半径',.2,2,1,.05,' mm']
 ],(g,q)=>{
  const boxes=g.split(),panel=g.panel(boxes[0],'螺旋轨迹','上方孔口 · 下方样品');
  const v=g.view(panel,q.yaw,q.pitch,5.2,5.4);
  const point=(e,a,t)=>helical(e,a,q.mag,q.bias,t);
  const r=(e,a)=>Math.hypot(...point(e,a,1).slice(0,2));
  const radius=r(q.kin,q.theta),ok=radius<=q.bore;
  g.clip(panel,()=>{
   v.band(2.2,2,.2,0,'#477080');v.band(2.18,-2,.18,q.bore,'#7898b1');
   v.ring(q.bore,-2,T,2);
   for(let i=0;i<6;i++){
    const p0=i*tau/6;
    v.line3([1.8*Math.cos(p0),1.8*Math.sin(p0),-2],[1.8*Math.cos(p0),1.8*Math.sin(p0),2],'#74cbbc55')
   }
   g.path(v.curve(t=>point(q.kin,q.theta,t),180),ok?T:R,1.8);
   const [x,y]=v.pt(...point(q.kin,q.theta,q.t));g.ball(x,y,4,B)
  });
  const [x,y,w,h]=g.panel(boxes[1],'能量与角度 · 接收图','横轴 1–50 eV，纵轴 0–85°');
  const map=q.memo('map',[q.mag,q.bias,q.bore],()=>pixels(130,86,(u,v)=>r(1+u*49/129,85-v)<=q.bore?[.14,.58,.52]:[.11,.20,.3]));
  g.image([x,y,w,h],map,false);g.cross(x+w*(q.kin-1)/49,y+h*(1-q.theta/85),8,B);
  return `落点半径 ${fixed(radius,2)} mm，${ok?'通过孔口':'超出孔口'}。青色为可接收的组合。孔外轨迹在画面边缘截断。`
 },{rotate:true,time:'飞行',limit:'在 4 mm 均匀平行电磁场中求解析螺旋轨迹。仅判断末端是否进入圆孔，忽略镜筒内部遮挡与真实探测器响应。'});
 register('quadrant','四象限背散射探测',34,'让坡度转过 90°，在四路读数里找出方向。',[
 ['angle','坡向',-180,180,0,5,'°'],['slope','倾角',-50,50,22,1,'°'],knob.wd,['contrast','材料产额差',0,.6,.24,.02],
 ['output','组合',['四路求和','左右差','前后差','左','右','前','后','高角','低角']],['imbalance','右路相对增益',.5,1.5,1,.05]
 ],(g,q)=>{
  const boxes=g.split(),box=g.panel(boxes[0],'分区探测 · 四路读数','编号跟随探测器旋转');
  const v=g.view(box,q.yaw,q.pitch,4.25,4.3);
  const factor=Math.sin(q.slope*rad),dx=Math.cos(q.angle*rad),dy=Math.sin(q.angle*rad);
  const plane=(x,y)=>[x,y,1.17+(x*dx+y*dy)*factor];
  const coeff=clamp(7/q.wd,.3,1.1);
  const readings=[-dx,dx,dy,-dy].map((d,i)=>(1+.78*factor*d*coeff)*(i===1?q.imbalance:1)*25);
  g.clip(box,()=>{
    v.poly([[-1,-1],[1,-1],[1,1],[-1,1]].map(a=>plane(...a)),C,'#406380');
    for(let j=0;j<10;j++)v.line3(plane(-1,j*.2-1),plane(1,j*.2-1),M,.5);
    v.line3([0,0,-1.9],plane(0,0),B,2);
    for(let i=0;i<4;i++){
     const a=[Math.PI,0,Math.PI/2,-Math.PI/2][i],z=-.25-q.wd*.052;
     const arc=(r,t)=>[r*Math.cos(a+t),r*Math.sin(a+t),z];
     const col=[T,B,P,R][i];
     g.path(v.curve(t=>arc(1.45,(t-.5)*1.49),22).concat(v.curve(t=>arc(.45,(.5-t)*1.49),22)),col,1,col+'70');
     const rng=randomSource(423+i);
     for(let j=0;j<readings[i]/3;j++)v.line3([0,0,1.17],arc(.5+rng()*.8,(rng()-.5)*1.4),col+'94',.7);
     const p=v.pt(...arc(1.74,0));g.text(p[0],p[1],['左','右','前','后'][i]+fixed(readings[i],0),C)
    }
  });
  const area=g.panel(boxes[1],'模拟 · '+['求和','右减左','前减后','左','右','前','后','高角','低角'][q.output],'同一条斜脊，上半与下半材料不同');
  const img=q.memo('quad',[q.angle,q.slope,q.wd,q.contrast,q.output,q.imbalance],()=>pixels(220,180,(x,y)=>{
    const d=((x-110)*dx+(y-90)*dy)/29;
    const m=.45+(y<90?.5:-.5)*q.contrast,f=1.5*d*Math.exp(-sq(d))*factor*coeff;
    const l=m*(1-f*dx),r=m*(1+f*dx)*q.imbalance,u=m*(1+f*dy),v=m*(1-f*dy);
    return [(l+r+u+v)/4,.5+r-l,.5+u-v,l,r,u,v,m+.08*f,m+.66*f][q.output]
  }));
  g.image(area,img);
  return `四区相对读数　左 ${fixed(readings[0])}，右 ${fixed(readings[1])}，前 ${fixed(readings[2])}，后 ${fixed(readings[3])}。差图的中灰表示零。`
 },{rotate:true,pitch:.71,limit:'左侧单点几何按正弦倾角分配四路相对信号，右图把分区规律用于一条起伏的脊。高角与低角为示例权重，未指定某台设备的收集角范围。'});
 register('solid','半导体与硅漂移探测器',35,'让一次能量沉积变成电荷和脉冲。',[
 ['type','输入',['X 射线 · SDD','背散射电子']],['keV','沉积能量',.1,20,5.9,.1,' keV'],['collect','收集效率',10,100,95,1,'%']
 ],(g,q)=>{
  const boxes=g.split(),area=g.panel(boxes[0],'硅探测器剖面','青色电子 · 橙色空穴');
  const v=g.view(area,q.yaw,q.pitch,4.6,3.6),n=q.keV*1000/3.6;
  v.box3(-1.55,-1.12,-.5,3.1,2.24,1,'#46657b');
  if(!q.type)for(let j=0;j<7;j++)v.ring(.19+j*.14,-.53,M,1);
  v.band(q.type?.9:.13,-.62,.07,0,'#e7ae65');
  const event=[-.8,.1,q.type?-.38:.13],begin=[-.8,.1,-1.7];
  v.line3(begin,event,P,1.5);
  const rng=randomSource(41),p=clamp((q.t-.18)/.62,0,1);
  for(let i=0;i<n/25;i++){
   const base=event.map(t=>t+(rng()-.5)*.34);
   if(q.t>=.18)for(let j=0;j<2;j++){
     const to=j?[base[0],base[1],.52]:q.type?[base[0],base[1],-.64]:[0,0,-.6];
     const xyz=to.map((d,k)=>base[k]+(d-base[k])*p);
     const [x,y]=v.pt(...xyz);g.dot(x,y,1.7,j?B:T)
   }
  }
  const signal=t=>t<.18?0:q.keV/20*q.collect/100*(1-Math.exp(-10*(t-.18)))*Math.exp(-Math.max(0,t-.76)*11);
  const plot=g.axes(boxes[1],'读出脉冲','同一增益 · 时间向右');
  g.graph(plot,signal,T);g.dot(plot[0]+plot[2]*q.t,plot[1]+plot[3]*(1-signal(q.t)),4,B);
  return `约 ${Math.round(n).toLocaleString()} 对电子与空穴，约收集 ${Math.round(n*q.collect/100)} 个电子，电荷约 ${fixed(n*q.collect/100*.0001602177,3)} fC。`
 },{rotate:true,time:'收集',limit:'按硅中平均 3.6 eV 产生一对载流子计算。每个标记代表约 25 个载流子。运动方向和电路成形波形为教学示意。'});
})();

'use strict';
(()=>{
 const {C,T,B,M,R,G,P,sq,tau,rad,fixed}=Studio;
 register('vacuumline','分区真空与电子束裙边',37,'沿气路查看各级泵，改变压力看哪些电子偏离束心。',[
 ['mode','剖视',['整机气路','前级机械泵','涡轮分子泵','离子泵']],
 ['pressure','样品室压力',1,150,40,1,' Pa'],['gaspath','气体路径',1,18,6,1,' mm'],['bore','限流孔倍率',.1,3,1,.1,'×'],knob.energy
 ],(g,s)=>{
   const [a,b]=g.split(.55),box=g.panel(a,['差分抽气','容积变化','叶片与动量','电离与捕获'][s.mode],'气路剖面 · 运动速度放慢');
   const [x,y,w,h]=box;
   const p2=s.pressure*s.bore**2/3e4,p1=p2*s.bore**2/1e4;
   const rng=randomSource(7);
   const gas=1-Math.exp(-s.pressure*s.gaspath/(80*s.energy));
   g.clip(box,()=>{
    if(!s.mode){
     const names=['电子源','镜筒','样品室'];
     for(let j=0;j<3;j++){
       const y0=y+j*h/3,W=w*.6,H=h*.29;
       g.rect(x,y0,W,H,'#314658',5);g.rect(x+3,y0+3,W-6,H-6,'#102132',4);
       for(let i=0;i<[1,7,Math.round(s.pressure/3)][j];i++){
         g.dot(x+8+((rng()+s.t*.26)%1)*(W-16),y0+8+((rng()+s.t*.3)%1)*(H-16),2,P+'80')
       }
       g.text(x+7,y0+H*.28,names[j],C,'left');
       g.text(x+7,y0+H*.72,[p1,p2,s.pressure][j].toExponential(1)+' Pa',T,'left',11);
       if(j<2)g.rect(x+W*.8-s.bore*2,y0+H-4,4*s.bore,h*.05+10,'#638399');
       g.line(x+W,y0+H/2,x+w*.72,y0+H/2,M,3);
       g.dot(x+W+w*.12*s.t,y0+H/2,3,B);
       g.rect(x+w*.72,y0+H*.2,w*.28,H*.6,'#32615f',5);
       g.text(x+w*.86,y0+H*.49,['离子泵','分子泵','前级泵'][j],C,'center',11,w*.25);
     }
     g.arrow(x+.86*w,y+.58*h,x+.86*w,y+.71*h,B);
    }else if(s.mode===1){
      const D=Math.min(w,h)*.43,cx=x+w/2,cy=y+h/2;
      g.dot(cx,cy,D,'#132636');g.dot(cx,cy,D,M,5);g.dot(cx-D*.22,cy,D*.67,'#526c7f');
      for(let j=0;j<3;j++){
        const t=(s.t+j/3)*tau,L=D*(.22*Math.cos(t)+Math.sqrt(1-.22**2*sq(Math.sin(t))));
        g.line(cx-D*.22,cy,cx-D*.22+L*Math.cos(t),cy+L*Math.sin(t),B,4);
        for(let i=0;i<17;i++){
          const a=t+.1+rng()*1.88,l=D*(.22*Math.cos(a)+Math.sqrt(1-.22**2*sq(Math.sin(a))));
          const r=(l-.67*D)*rng()+.67*D;g.dot(cx-D*.22+r*Math.cos(a),cy+r*Math.sin(a),1.7,T)
        }
      }
    }else if(s.mode===2){
     const v=g.view(box,s.yaw,s.pitch,3.6,4);
     for(let j=3;j>=0;j--){
       const z=j*.8-1.25;v.band(.38,z,.38,0,'#658398');
       for(let i=0;i<16;i++){
        const t=tau*(i/16+(j%2?0:s.t));
        const p=(r,d,h)=>[r*Math.cos(t+d),r*Math.sin(t+d),z+h];
        v.poly([p(.3,0,0),p(1.3,0,0),p(1.34,.28,.28),p(.35,.28,.28)],'#b4ccdd',j%2?'#365464':'#5a8996')
       }
     }
     for(let i=0;i<30;i++){
       const f=s.t+i*.1;
       const [u,vv]=v.pt(Math.sin(f*6),Math.cos(f*6),(f%1)*3.8-1.9);g.dot(u,vv,2,B)
     }
    }else{
     g.rect(x,y,w*.08,h,'#8095a8');g.rect(x+.92*w,y,w*.08,h,'#8095a8');
     for(let i=0;i<20;i++){
       const f=(s.t+i/20)%1;g.dot(x+w*(.5+.2*Math.sin(f*tau*4)),y+f*h,2,T);
       g.dot(x+w*(.5+(i%2?1:-1)*.42*f),y+rng()*h,2.6,B)
     }
     g.text(x+w/2,y+h*.5,'正离子移向阴极',C)
    }
   });
   const right=g.panel(b,'落点俯视 · 外围散射','点密度为示意，中心束斑放大');
   const [u,v,W,H]=right,D=Math.min(W,H)*.46;
   g.clip(right,()=>{
     for(let j=0;j<1100;j++){
       const wide=rng()<gas,r=D*Math.sqrt(-2*Math.log(rng()))*(wide?.075*s.gaspath**.66:.036);
       const t=tau*rng();g.dot(u+W/2+r*Math.cos(t),v+H/2+r*Math.sin(t),1.15,wide?B+'bc':T+'85')
     }
   });
   return '本例偏离核心的概率 '+fixed(100*gas)+'%。同样宽的中心斑，在不同气压下仍可有不同的外围贡献。'
 },{time:'气体运动',rotate:true,limit:'分区压强采用两个简化传输比。不同泵结构为工作原理分镜，分子泵由前级泵提供排气环境。裙边概率采用假设的指数衰减，忽略气体成分和真实泵速。'});
 register('stage','五轴样品台与拼接',39,'对齐同一颗金色标记，对比台移、束移和共心高度。',[
 ['task','任务',['共心与投影','视场拼接','空间包络']],['x','台面 X',-5,5,0,.05,' mm'],['y','台面 Y',-5,5,0,.05,' mm'],['z','目标高度差 Z',-3,3,1,.1,' mm'],
 ['tilt','倾转 T',-70,70,30,1,'°'],['rot','旋转 R',-180,180,20,1,'°'],
 ['shift','束移 Y',-4,4,0,.05,' mm'],['overlap','拼接重叠',0,50,22,1,'%',s=>s.task===1],['error','每步偏差',-.4,.4,.1,.05,' mm',s=>s.task===1],
 ['clearance','上方示意间距',1,12,6,.1,' mm',s=>s.task===2]
 ],(g,s)=>{
   const t=s.tilt*rad,r=s.rot*rad,ct=Math.cos(t),st=Math.sin(t),cr=Math.cos(r),sr=Math.sin(r);
   const map=(u,v,z=0)=>[u*cr-v*sr+s.x,(v*cr+u*sr)*ct+s.y-(s.z+z)*st,-(s.z+z)*ct-(v*cr+u*sr)*st];
   const target=map(0,0);
   const boxes=g.split(),box=g.panel(boxes[0],'机械坐标 · mm','金色为目标，青色为束轴');
   const v=g.view(box,s.yaw,s.pitch,23,19);
   const grid=Array.from({length:89},(_,i)=>[5*Math.cos(i*tau/88),5*Math.sin(i*tau/88)]);
   const dots=Array.from({length:96},(_,i)=>{
     const a=i*2.4,d=Math.sqrt(i/96)*4.8;return map(d*Math.cos(a),d*Math.sin(a))
   });
   const pitch=2.4*(1-s.overlap/100);
   const tile=Math.floor(s.t*8.999),gx=(tile%3-1)*(Math.floor(tile/3)%2?-1:1),gy=(Math.floor(tile/3)-1);
   g.clip(box,()=>{
    v.band(5.8,4.7,.88,0,'#5d7c91');
    v.box3(s.x*.5-4.4,-3.2,3.65,8.8,6.4,.69,'#577c95');
    v.box3(s.x-3.2,s.y-2.9,2.94,6.4,5.8,.66,'#7d9aab');
    v.band(1.4,1.9,1.06,0,'#456377',s.x,s.y);
    for(let i=0;i<88;i++){
      const p=grid[i],q=grid[i+1];
      const A=v.pt(...map(...p)),D=v.pt(...map(...q));
      if(A[0]>D[0])v.poly([map(...p),map(...q),map(...q,-.55),map(...p,-.55)],'#527186','#66889d')
    }
    g.path(grid.map(([u,z])=>v.pt(...map(u,z))),M,1.2,'#284c64');
    for(let j=-4;j<=4;j++){
      const L=Math.sqrt(25-j*j);
      v.line3(map(-L,j),map(L,j),'#a1bfd847');v.line3(map(j,-L),map(j,L),'#a1bfd847')
    }
    v.line3([-9,s.y,0],[9,s.y,0],B,1);
    v.band(2.25,-s.clearance-.6,.6,.65,'#7495aa');v.band(2.65,-s.clearance-1.15,.55,.69,'#57778c');
    v.line3([0,0,-s.clearance],[0,s.shift,0],T,2);
    const axes=[[1,0,0],[0,1,0],[0,0,-1]];
    for(const [k,axis] of axes.entries()){
      const a=v.pt(-6,-6,3),b=v.pt(...axis.map((n,i)=>[-6,-6,3][i]+n*2.4));
      g.arrow(...a.slice(0,2),...b.slice(0,2),[R,T,B][k]);g.text(b[0],b[1]-8,'XYZ'[k],C,'center',11);
    }
    for(const p of dots){const [x,y]=v.pt(...p);g.dot(x,y,1.4,C)}
    g.ball(...v.pt(...target).slice(0,2),5,B)
   });
   const [x,y,w,h]=g.panel(boxes[1],['扫描坐标','九格蛇形采样','倾转包络'][s.task],s.task===1?'橙色为当前视场，青色为理想位置':'倾转轴沿 X，Y 向上');
   const cx=x+w/2,cy=y+h/2,S=Math.min(w,h)/13;
   g.clip([x,y,w,h],()=>{
    g.line(x,cy,x+w,cy);g.line(cx,y,cx,y+h);
    for(const [u,v] of dots)g.dot(cx+u*S,cy-(v-s.shift)*S,2.3,M);
    g.cross(cx,cy,10,T);g.ball(cx+target[0]*S,cy-(target[1]-s.shift)*S,5,B);
    if(s.task===1)for(let k=0;k<=tile;k++){
      const X=(k%3-1)*(Math.floor(k/3)%2?-1:1),Y=(Math.floor(k/3)-1);
      for(const d of [0,1]){
        g.c.strokeStyle=d?B:T;g.c.strokeRect(cx+(X*pitch-1.2+s.error*k*d)*S,cy-(Y*pitch+1.2)*S,2.4*S,2.4*S)
      }
    }
    if(s.task===2){
      for(let i=0;i<=20;i++){const a=s.tilt*rad*i/20;g.line(cx-5*S*Math.cos(a),cy+(5*Math.sin(a)-s.z*Math.cos(a))*S,cx+5*S*Math.cos(a),cy-(5*Math.sin(a)+s.z*Math.cos(a))*S,T+'80')}
      g.line(x,cy-s.clearance*S,x+w,cy-s.clearance*S,R,2)
    }
   });
   const height=5*Math.abs(st)+s.z*ct;
   return s.task===2?'简化平面余量 '+fixed(s.clearance-height,2)+' mm。红线是虚拟上界，不可用于设备判断。':s.task===1?
   `第 ${tile+1} 格 · 指令中心 (${fixed(gx*pitch,2)}, ${fixed(gy*pitch,2)}) mm，累计横向误差 ${fixed(s.error*tile,2)} mm。`:
   `相对束心 X ${fixed(target[0],2)}，Y ${fixed(target[1]-s.shift,2)} mm。令 Z 为零，再转动样品。`
 },{rotate:true,time:'拼接',pitch:.92,limit:'刚体点先绕 Z 旋转，再绕 X 倾转，最后叠加台面平移。束移只改变视野坐标。包络只演示一个平面与圆盘的几何关系，忽略真实夹具和传感器。'});
})();

'use strict';
(()=>{
 const {C,T,B,M,R,G,P,sq,tau,rad,fixed,pixels}=Studio;
 register('history','照射历史与时间回放',50,'从同一起点分出两条时间线，比较连续和间隔照射。',[
   ['effect','显示',['所有作用','只看荷电','只看污染','只看收缩']],knob.current,knob.dwell,
   ['interval','B 线回访间隔',0,120,65,5,' ms'],['leak','泄放时间常数',5,300,75,5,' ms'],
   ['yield','总电子逸出比',.2,1.6,.58,.02],['wait','结束后等待',0,600,0,10,' ms'],['breakdown','模拟放电',['关','开']]
 ],(g,q)=>{
   const n=Math.floor(q.t*32),charge=q.current*q.dwell/.1602176634/400;
   const doses=charge*n;
   const boxes=g.split(.5);
   const results=boxes.map((box,i)=>{
    let residual=0,flashes=0;
    const points=[0],dt=i?q.interval:0;
    for(let j=0;j<n;j++){
      residual=residual*Math.exp(-(3+dt)/q.leak)+charge*(q.yield-1);
      if(q.breakdown&&Math.abs(residual)>8){residual*=.03;flashes++}
      points.push(residual)
    }
    residual*=Math.exp(-q.wait/q.leak);
    const field=q.effect===0||q.effect===1?Math.tanh(residual/10):0;
    const coat=q.effect===0||q.effect===2?.49*(1-Math.exp(-doses/60)):0;
    const width=q.effect===0||q.effect===3?36-14*(1-Math.exp(-doses/80)):36;
    const [x,y,w,h]=g.panel(box,i?'模拟 B · 间隔 '+dt+' ms':'模拟 A · 连续照射','电荷 '+fixed(residual)+'  ·  放电 '+flashes+' 次');
    const sample=q.memo('history'+i,[field,coat,width],()=>pixels(175,112,(x,y)=>{
     const zone=x>24&&x<150&&y>14&&y<98;
     const u=Math.abs(x-87+(zone?field*6*Math.sin(y*.16):0));
     const line=1/(1+Math.exp((u-(zone?width:36)/2)/1.15));
     return (.34+.48*line)*(1-(zone?coat:0))+(zone?field*.24:0)+.015*Math.sin(x*y)
    }));
    const d=g.image([x,y,w,h*.72],sample);
    g.line(d[0]+5,d[1]+d[3]-7,d[0]+5+d[2]*40/175,d[1]+d[3]-7,C,2);
    const base=y+h*.86;
    g.line(x,base,x+w,base,G);
    if(n)g.graph([x,base-.13*h,w*n/32,h*.26],u=>.5+.46*Math.tanh(points[Math.round(u*n)]/10),i?T:B,1.65,n*3);
    return [width,coat,field]
   });
   return `回访 ${n}/32，平均注量均为 ${fixed(doses,2)} e⁻/nm²。框内胶线宽 ${fixed(results[0][0])} nm，沉积衰减 ${fixed(100*results[0][1],0)}%。白尺 40 nm。`
 },{time:'回访',start:.67,limit:'假定像素面积 400 nm²，显示图像按 1 nm/显示点插值。净荷电采用带符号的注入与指数泄放，色阶与边缘偏转为定性结果。放电阈值、沉积和收缩系数均为示意。'});
 register('preparation','制样改变了什么',42,'查看导电路径、镀层形状和抛光后的暗坑。',[
  ['feature','结构',['沟槽','纳米细丝','抛光颗粒']],['coat','膜厚',0,15,4,.5,' nm'],
  ['size','原始尺寸',10,80,30,1,' nm'],['contact','接地路径',['断开','连续'],1],
  ['defects','表面变化',['原样','颗粒拉脱','划痕','涂抹']],['material','膜的颗粒尺度',['细','粗']]
 ],(g,q)=>{
   const boxes=g.split(),[x,y,w,h]=g.panel(boxes[0],'制样剖面','金色为镀层，青色为导电路径');
   const d=Math.min(w/134,h/91),cx=x+w/2,cy=y+h*.43,base=cy+27*d;
   const r=q.size*d/2,t=q.coat*d;
   g.clip([x,y,w,h],()=>{
     g.rect(x,base,w,h*.12,'#5d7688',3);
     if(q.feature===1){
       g.dot(cx,cy,r+t,B);g.dot(cx,cy,r,'#537084');
       g.line(cx-r,cy,cx+r,cy,C);
     }else{
       g.rect(x,cy,w,base-cy,'#476883');g.rect(x,cy-t,w,t,B);
       g.rect(cx-r,cy-t,2*r,20*d+t,B);
       g.rect(cx-Math.max(0,r-t),cy-t,Math.max(0,2*(r-t)),20*d,'#102130');
       g.line(cx-r,cy+23*d,cx+r,cy+23*d,C)
     }
     const p=q.feature===1?cx+r+t:x+w-5;
     g.line(p,cy,p,base-(q.contact?0:10*d),q.contact?T:R,3);
     if(!q.contact)g.cross(p-4,base-6*d,5,R)
   });
   const box=g.panel(boxes[1],'表面观察','同一批颗粒 · 合成图');
   const img=q.memo('prep',[q.coat,q.contact,q.feature,q.size,q.defects,q.material],()=>{
    const rng=randomSource(145);
    const grains=Array.from({length:13},()=>[rng()*175,rng()*135,rng()*7+4]);
    return pixels(175,135,(a,b)=>{
      let value=.37;
      if(q.feature<2){
        const half=q.size/2+(q.feature===1?q.coat:-q.coat);
        if(Math.abs(a-87)<half)value=q.feature?.69:.17;
      }else for(const [i,[u,v,r]] of grains.entries())if(sq(a-u)+sq(b-v)<sq(r))value=q.defects===1&&i%3===0?.06:.77;
      if(q.defects===2&&Math.abs((a+b*.5)%35-20)<1.4)value=.09;
      if(q.defects===3&&b>68&&b<85)value=.6;
      const jump=q.material?4:1;
      const texture=Math.sin((a/jump|0)*5.94+(b/jump|0)*62.29);
      return value+texture*q.coat*.014+(!q.contact||!q.coat?.31*Math.sin(b*.05):0)
    })
   });
   g.image(box,img);
   return q.feature===2?(q.defects===1?'移除每三颗中的一颗。暗坑可能被误判为原始孔隙。':'切换表面变化，对照原有标志点。'):
    `理想${q.feature?'外径':'开口'}从 ${q.size} 变为 ${Math.max(0,q.size+(q.feature?2:-2)*q.coat)} nm。${q.contact&&q.coat?'存在连续导电路径。':'局部电荷可能难以导走。'}`
 },{limit:'两侧均匀等厚附着的几何上限。表面颗粒、划痕和亮度扰动为示意。开口闭合后，模型只报告剩余宽度为零。'});
 register('texture','坡面、沟槽与材料',44,'转动探测方向，区分遮挡、边缘和层间反差。',[
 ['slope','坡面高度',0,80,37,1,' nm'],['depth','槽深',0,135,55,5,' nm'],
 ['look','探测方向',['从左','从右','轴上']],['takeoff','出射仰角',5,85,28,1,'°'],
 ['mix','层间产额差',0,.6,.3,.02],['energy','着陆能量',3,20,8,1,' keV']
 ],(g,q)=>{
  const boxes=g.split(),box=g.panel(boxes[0],'表面剖面','橙线受阻 · 青线可达');
  const [x,y,w,h]=box;
  const dx=[-1,1,0][q.look],tan=Math.tan(q.takeoff*rad);
  const z=i=>q.slope*Math.exp(-sq((i-65)/26))-q.depth/(1+Math.exp((Math.abs(i-152)-16)/2));
  const py=i=>y+h*(.39-z(i)/250);
  const bright=[],blocked=[];
  for(let i=0;i<220;i++){
    let hidden=false;
    if(dx)for(let j=1;i+j*dx>=0&&i+j*dx<220;j++)if(z(i+j*dx)>z(i)+j*tan){hidden=true;break}
    blocked.push(hidden);
    const gradient=(z(i+1)-z(i-1))/2;
    bright.push((.36+.25*(1-1/Math.hypot(1,gradient))-.19*gradient/Math.hypot(1,gradient)*dx)*(hidden?.29:1))
  }
  g.path([[x,y+h],...bright.map((_,i)=>[x+i*w/220,py(i)]),[x+w,y+h]],M,1,'#426176');
  g.clip(box,()=>{
    for(let i=12;i<216;i+=12)g.line(x+i*w/220,py(i),x+(i+dx*150)*w/220,py(i)-(dx?tan*150:200)*h/250,blocked[i]?R:T,1.2);
  });
  const img=pixels(220,135,(i,j)=>bright[i]+q.mix*(j>72?.6:-.4)*(1-Math.exp(-12/q.energy)));
  g.image(g.panel(boxes[1],'模拟 · 同一视场','上、下两层的反差与方向独立'),img);
  return '220 个横向位置中有 '+blocked.filter(Boolean).length+' 处被遮挡。把槽深和坡高都设为零，再看材料反差。'
 },{limit:'剖面上逐点判断直线视线是否被表面截断。电子还会受收集场影响，不能把几何方向当作真实轨迹。信号取坡度与假设层间权重的组合。'});
 register('section','二维切面与三维孔道',58,'移动切面，观察直径变化和容易漏掉的连接。',[
 ['shape','对象',['球形颗粒','双孔与窄桥']],['every','层间步长',1,9,3],['threshold','分割阈值',0,100,40,1,'%']
 ],(g,s)=>{
  const boxes=g.split(),box=g.panel(boxes[0],'透明体 · 虚拟切片','青色为当前截面');
  const v=g.view(box,s.yaw,s.pitch,4.4,3.8);
  const layer=Math.round(s.t*20),z=layer/10-1,r=Math.sqrt(Math.max(0,1-z*z)),join=layer===10&&s.threshold<=62;
  if(!s.shape){
    for(let i=-9;i<10;i++)v.ring(Math.sqrt(1-sq(i/10)),i/10,B+'70',1);
    for(let i=0;i<7;i++)g.path(v.curve(t=>[Math.sin(t*tau)*Math.cos(i*.45),Math.sin(t*tau)*Math.sin(i*.45),Math.cos(t*tau)]),B+'66',.8);
  }else{
   for(const x of [-.79,.79])for(let i=-10;i<=10;i+=2)v.ring(.51,i/10,T+'ab',1,x);
   v.box3(-.79,-.11,-.05,1.58,.22,.1,'#cc9258')
  }
  v.poly([[-1.45,-1.25,z],[1.45,-1.25,z],[1.45,1.25,z],[-1.45,1.25,z]],T,'#64efcc22');
  if(!s.shape)v.ring(r,z,T,2);
  const [x,y,w,h]=g.panel(boxes[1],'第 '+(layer+1)+' 层 · 分割结果','底部刻度为保留层');
  const D=Math.min(w,h)*.31,cx=x+w/2,cy=y+h*.43;
  if(!s.shape)g.dot(cx,cy,r*D,C);
  else{
   for(const sign of [-1,1])g.dot(cx+sign*.82*D,cy,D*.46,C);
   if(join)g.rect(cx-.82*D,cy-.09*D,1.64*D,.18*D,C)
  }
  for(let i=0;i<=20;i++)g.rect(x+w*i/21,y+h-13,w/21-2,10,i===layer?B:i%s.every?G:T);
  return s.shape?`第 11 层存在窄桥。${10%s.every?'采样跳过该层。':s.threshold>62?'采样保留了它，阈值却去掉了连接。':'保留层中可以看到连接。'}`:
   `直径 2 µm 的球在本层截圆直径 ${fixed(2*r,3)} µm。离球心越远，截圆越小。`
 },{time:'切面',start:.5,rotate:true,limit:'21 层等距截面。窄桥只占中间一层，赋予 62% 相对强度。每隔指定层数取一次，从第一层开始。'});
})();

// XrayDB 10.0 · 线能量和对应吸收边，单位 eV。
const lineDB={"Be":{"Z":4,"Ka1":[108.5,111.5],"Ka2":[108.5,111.5]},
"B":{"Z":5,"Ka1":[183.3,188],"Ka2":[183.3,188]},
"C":{"Z":6,"Ka1":[277,284.2],"Ka2":[277,284.2]},
"N":{"Z":7,"Ka1":[392.4,409.9],"Ka2":[392.4,409.9]},
"O":{"Z":8,"Ka1":[524.9,543.1],"Ka2":[524.9,543.1]},
"F":{"Z":9,"Ka1":[676.8,696.7],"Ka2":[676.8,696.7]},
"Ne":{"Z":10,"Ka1":[848.6,870.2],"Ka2":[848.5,870.2]},
"Na":{"Z":11,"Ka1":[1040.3,1070.8],"Ka2":[1040.4,1070.8]},
"Mg":{"Z":12,"Ka1":[1253.79,1303],"Ka2":[1253.4,1303],"Kb1":[1302,1303]},
"Al":{"Z":13,"Ka1":[1486.5,1559],"Ka2":[1486.1,1559],"Kb1":[1557,1559]},
"Si":{"Z":14,"Ka1":[1739.8,1839],"Ka2":[1739.2,1839],"Kb1":[1837,1839]},
"P":{"Z":15,"Ka1":[2010.5,2145.5],"Ka2":[2009.5,2145.5],"Kb1":[2139.5,2145.5]},
"S":{"Z":16,"Ka1":[2309.5,2472],"Ka2":[2308.4,2472],"Kb1":[2465,2472]},
"Cl":{"Z":17,"Ka1":[2622,2822],"Ka2":[2620,2822],"Kb1":[2812,2822]},
"Ar":{"Z":18,"Ka1":[2957.5,3205.9],"Ka2":[2955.3,3205.9],"Kb1":[3190.2,3205.9]},
"K":{"Z":19,"Ka1":[3313.8,3608.4],"Ka2":[3311.1,3608.4],"Kb1":[3590.1,3608.4]},
"Ca":{"Z":20,"Ka1":[3692.3,4038.5],"Ka2":[3688.8,4038.5],"Kb1":[4013.1,4038.5]},
"Sc":{"Z":21,"Ka1":[4093.3,4492],"Ka2":[4088.4,4492],"Kb1":[4463.7,4492]},
"Ti":{"Z":22,"Ka1":[4512.2,4966],"Ka2":[4505.8,4966],"Kb1":[4933.4,4966],"La1":[451.8,453.8],"Lb1":[458.2,460.2]},
"V":{"Z":23,"Ka1":[4952.9,5465],"Ka2":[4945.2,5465],"Kb1":[5427.8,5465],"La1":[510.1,512.1],"Lb1":[517.8,519.8]},
"Cr":{"Z":24,"Ka1":[5414.9,5989],"Ka2":[5405.2,5989],"Kb1":[5946.8,5989],"La1":[572.1,574.1],"Lb1":[581.8,583.8]},
"Mn":{"Z":25,"Ka1":[5900.3,6539],"Ka2":[5889.1,6539],"Kb1":[6491.8,6539],"La1":[636.7,638.7],"Lb1":[647.9,649.9]},
"Fe":{"Z":26,"Ka1":[6405.2,7112],"Ka2":[6392.1,7112],"Kb1":[7059.3,7112],"La1":[704.8,706.8],"Lb1":[717.9,719.9]},
"Co":{"Z":27,"Ka1":[6930.9,7709],"Ka2":[6915.8,7709],"Kb1":[7649.1,7709],"La1":[775.1,778.1],"Lb1":[790.2,793.2]},
"Ni":{"Z":28,"Ka1":[7480.3,8333],"Ka2":[7463,8333],"Kb1":[8266.8,8333],"La1":[848.7,852.7],"Lb1":[866,870]},
"Cu":{"Z":29,"Ka1":[8046.3,8979],"Ka2":[8026.7,8979],"Kb1":[8903.9,8979],"La1":[927.7,932.7],"Lb1":[947.3,952.3]},
"Zn":{"Z":30,"Ka1":[8637.2,9659],"Ka2":[8614.1,9659],"Kb1":[9570.4,9659],"La1":[1011.7,1021.8],"Lb1":[1034.7,1044.9]},
"Ga":{"Z":31,"Ka1":[9250.6,10367],"Ka2":[9223.8,10367],"Kb1":[10267,10367],"La1":[1097.7,1116.4],"Lb1":[1124.5,1143.2]},
"Ge":{"Z":32,"Ka1":[9886,11103],"Ka2":[9854.9,11103],"Kb1":[10982.2,11103],"La1":[1187.8,1217],"Lb1":[1218.3,1248.1]},
"As":{"Z":33,"Ka1":[10543.4,11867],"Ka2":[10507.9,11867],"Kb1":[11725.8,11867],"La1":[1281.9,1323.6],"Lb1":[1317.4,1359.1]},
"Se":{"Z":34,"Ka1":[11224.1,12658],"Ka2":[11183.7,12658],"Kb1":[12497.3,12658],"La1":[1379.3,1433.9],"Lb1":[1418.8,1474.3]},
"Br":{"Z":35,"Ka1":[11924,13474],"Ka2":[11878,13474],"Kb1":[13292,13474],"La1":[1481,1550],"Lb1":[1526,1596]},
"Kr":{"Z":36,"Ka1":[12647.6,14326],"Ka2":[12595.1,14326],"Kb1":[14111.6,14326],"La1":[1584.6,1678.4],"Lb1":[1635.9,1730.9]},
"Rb":{"Z":37,"Ka1":[13396,15200],"Ka2":[13336,15200],"Kb1":[14960.9,15200],"La1":[1692,1804],"Lb1":[1751,1864]},
"Sr":{"Z":38,"Ka1":[14165,16105],"Ka2":[14098,16105],"Kb1":[15835,16105],"La1":[1805.8,1940],"Lb1":[1871,2007]},
"Y":{"Z":39,"Ka1":[14958,17038],"Ka2":[14882,17038],"Kb1":[16739.2,17038],"La1":[1924.2,2080],"Lb1":[1998.3,2156]},
"Zr":{"Z":40,"Ka1":[15775,17998],"Ka2":[15691,17998],"Kb1":[17668.2,17998],"La1":[2044.2,2223],"Lb1":[2125.9,2307]},
"Nb":{"Z":41,"Ka1":[16615,18986],"Ka2":[16521,18986],"Kb1":[18625.4,18986],"La1":[2168.7,2371],"Lb1":[2260,2465]},
"Mo":{"Z":42,"Ka1":[17480,20000],"Ka2":[17375,20000],"Kb1":[19606,20000],"La1":[2292.1,2520],"Lb1":[2393.9,2625]},
"Tc":{"Z":43,"Ka1":[18367,21044],"Ka2":[18251,21044],"Kb1":[20626.3,21044],"La1":[2423.1,2677],"Lb1":[2535.4,2793]},
"Ru":{"Z":44,"Ka1":[19279,22117],"Ka2":[19150,22117],"Kb1":[21655.5,22117],"La1":[2558,2838],"Lb1":[2682.8,2967]},
"Rh":{"Z":45,"Ka1":[20216,23220],"Ka2":[20074,23220],"Kb1":[22723.5,23220],"La1":[2696.8,3004],"Lb1":[2834.1,3146]},
"Pd":{"Z":46,"Ka1":[21177,24350],"Ka2":[21020,24350],"Kb1":[23817.7,24350],"La1":[2837.8,3173],"Lb1":[2989.5,3330]},
"Ag":{"Z":47,"Ka1":[22163,25514],"Ka2":[21990,25514],"Kb1":[24941,25514],"La1":[2982.7,3351],"Lb1":[3150,3524]},
"Cd":{"Z":48,"Ka1":[23173,26711],"Ka2":[22984,26711],"Kb1":[26092.6,26711],"La1":[3132.8,3538],"Lb1":[3315.1,3727]},
"In":{"Z":49,"Ka1":[24210,27940],"Ka2":[24002,27940],"Kb1":[27274.7,27940],"La1":[3286.1,3730],"Lb1":[3486.6,3938]},
"Sn":{"Z":50,"Ka1":[25271,29200],"Ka2":[25044,29200],"Kb1":[28485.4,29200],"La1":[3444.1,3929],"Lb1":[3662.8,4156]},
"Sb":{"Z":51,"Ka1":[26359,30491],"Ka2":[26111,30491],"Kb1":[29724.6,30491],"La1":[3603.8,4132],"Lb1":[3842.5,4380],"Ma":[528.2,528.2]},
"Te":{"Z":52,"Ka1":[27473,31814],"Ka2":[27202,31814],"Kb1":[30993.2,31814],"La1":[3768,4341],"Lb1":[4028.6,4612],"Ma":[573,573]},
"I":{"Z":53,"Ka1":[28612,33169],"Ka2":[28317,33169],"Kb1":[32294,33169],"La1":[3937.7,4557],"Lb1":[4221.2,4852],"Ma":[619.3,619.3]},
"Xe":{"Z":54,"Ka1":[29775,34561],"Ka2":[29454,34561],"Kb1":[33620.4,34561],"La1":[4109.6,4786],"Lb1":[4418,5107],"Ma":[676.4,676.4]},
"Cs":{"Z":55,"Ka1":[30973,35985],"Ka2":[30626,35985],"Kb1":[34982,35985],"La1":[4285.4,5012],"Lb1":[4618.5,5359],"Ma":[726.6,726.6]},
"Ba":{"Z":56,"Ka1":[32194,37441],"Ka2":[31817,37441],"Kb1":[36378,37441],"La1":[4466.5,5247],"Lb1":[4828.3,5624],"Ma":[780.5,780.5]},
"La":{"Z":57,"Ka1":[33442,38925],"Ka2":[33034,38925],"Kb1":[37797,38925],"La1":[4647,5483],"Lb1":[5038,5891],"Ma":[836,836]},
"Ce":{"Z":58,"Ka1":[34720,40443],"Ka2":[34279,40443],"Kb1":[39256,40443],"La1":[4839.2,5723],"Lb1":[5261.6,6164],"Ma":[883.7,883.8]},
"Pr":{"Z":59,"Ka1":[36027,41991],"Ka2":[35551,41991],"Kb1":[40749,41991],"La1":[5035.2,5964],"Lb1":[5491.7,6440],"Ma":[926.8,928.8]},
"Nd":{"Z":60,"Ka1":[37361,43569],"Ka2":[36847,43569],"Kb1":[42272,43569],"La1":[5227.6,6208],"Lb1":[5718.7,6722],"Ma":[978.9,980.4]},
"Pm":{"Z":61,"Ka1":[38725,45184],"Ka2":[38171,45184],"Kb1":[43827,45184],"La1":[5432,6459],"Lb1":[5961,7013],"Ma":[1023,1027]},
"Sm":{"Z":62,"Ka1":[40118,46834],"Ka2":[39522,46834],"Kb1":[45414.2,46834],"La1":[5632.6,6716],"Lb1":[6201.1,7312],"Ma":[1078.2,1083.4]},
"Eu":{"Z":63,"Ka1":[41542,48519],"Ka2":[40902,48519],"Kb1":[47038,48519],"La1":[5849.5,6977],"Lb1":[6458.4,7617],"Ma":[1121.5,1127.5]},
"Gd":{"Z":64,"Ka1":[42996,50239],"Ka2":[42309,50239],"Kb1":[48695,50239],"La1":[6053.4,7243],"Lb1":[6708.1,7930],"Ma":[1181,1189.6]},
"Tb":{"Z":65,"Ka1":[44482,51996],"Ka2":[43744,51996],"Kb1":[50385,51996],"La1":[6272.9,7514],"Lb1":[6975.1,8252],"Ma":[1233.4,1241.1]},
"Dy":{"Z":66,"Ka1":[45999,53789],"Ka2":[45208,53789],"Kb1":[52113,53789],"La1":[6498,7790],"Lb1":[7248,8581],"Ma":[1284,1292]},
"Ho":{"Z":67,"Ka1":[47547,55618],"Ka2":[46700,55618],"Kb1":[53877,55618],"La1":[6720,8071],"Lb1":[7526,8918],"Ma":[1342.4,1351]},
"Er":{"Z":68,"Ka1":[49128,57486],"Ka2":[48222,57486],"Kb1":[55674,57486],"La1":[6949,8358],"Lb1":[7811,9264],"Ma":[1404.3,1409]},
"Tm":{"Z":69,"Ka1":[50742,59390],"Ka2":[49773,59390],"Kb1":[57505,59390],"La1":[7180,8648],"Lb1":[8102,9617],"Ma":[1463.4,1468]},
"Yb":{"Z":70,"Ka1":[52388,61332],"Ka2":[51354,61332],"Kb1":[59382,61332],"La1":[7416,8944],"Lb1":[8402,9978],"Ma":[1525.5,1528]},
"Lu":{"Z":71,"Ka1":[54070,63314],"Ka2":[52965,63314],"Kb1":[61290,63314],"La1":[7655,9244],"Lb1":[8710,10349],"Ma":[1580.1,1589]},
"Hf":{"Z":72,"Ka1":[55790,65351],"Ka2":[54612,65351],"Kb1":[63244,65351],"La1":[7899,9561],"Lb1":[9023,10739],"Ma":[1646.1,1662]},
"Ta":{"Z":73,"Ka1":[57535,67416],"Ka2":[56280,67416],"Kb1":[65222,67416],"La1":[8146,9881],"Lb1":[9343,11136],"Ma":[1711.5,1735]},
"W":{"Z":74,"Ka1":[59318,69525],"Ka2":[57981,69525],"Kb1":[67244,69525],"La1":[8398,10207],"Lb1":[9672,11544],"Ma":[1775.4,1809]},
"Re":{"Z":75,"Ka1":[61141,71676],"Ka2":[59717,71676],"Kb1":[69309,71676],"La1":[8652,10535],"Lb1":[10010,11959],"Ma":[1840.1,1883]},
"Os":{"Z":76,"Ka1":[63000,73871],"Ka2":[61486,73871],"Kb1":[71414,73871],"La1":[8911,10871],"Lb1":[10354,12385],"Ma":[1906.6,1960]},
"Ir":{"Z":77,"Ka1":[64896,76111],"Ka2":[63287,76111],"Kb1":[73560,76111],"La1":[9175,11215],"Lb1":[10708,12824],"Ma":[1976.2,2040]},
"Pt":{"Z":78,"Ka1":[66831,78395],"Ka2":[65122,78395],"Kb1":[75750,78395],"La1":[9442,11564],"Lb1":[11071,13273],"Ma":[2047.5,2122]},
"Au":{"Z":79,"Ka1":[68806,80725],"Ka2":[66991,80725],"Kb1":[77982,80725],"La1":[9713,11919],"Lb1":[11443,13734],"Ma":[2118.4,2206]},
"Hg":{"Z":80,"Ka1":[70818,83102],"Ka2":[68893,83102],"Kb1":[80255,83102],"La1":[9989,12284],"Lb1":[11824,14209],"Ma":[2191,2295]},
"Tl":{"Z":81,"Ka1":[72872,85530],"Ka2":[70832,85530],"Kb1":[82573,85530],"La1":[10269,12658],"Lb1":[12213,14698],"Ma":[2266.8,2389]},
"Pb":{"Z":82,"Ka1":[74970,88005],"Ka2":[72805,88005],"Kb1":[84939,88005],"La1":[10551,13035],"Lb1":[12614,15200],"Ma":[2342.3,2484]},
"Bi":{"Z":83,"Ka1":[77107,90526],"Ka2":[74815,90526],"Kb1":[87349,90526],"La1":[10839,13419],"Lb1":[13023,15711],"Ma":[2417.7,2580]},
"Po":{"Z":84,"Ka1":[79291,93105],"Ka2":[76861,93105],"Kb1":[89803,93105],"La1":[11131,13814],"Lb1":[13446,16244],"Ma":[2499,2683]},
"At":{"Z":85,"Ka1":[81516,95730],"Ka2":[78945,95730],"Kb1":[92304,95730],"La1":[11427,14214],"Lb1":[13876,16785],"Ma":[2577,2787]},
"Rn":{"Z":86,"Ka1":[83785,98404],"Ka2":[81067,98404],"Kb1":[94866,98404],"La1":[11727,14619],"Lb1":[14315,17337],"Ma":[2654,2892]},
"Fr":{"Z":87,"Ka1":[86106,101137],"Ka2":[83230,101137],"Kb1":[97474,101137],"La1":[12031,15031],"Lb1":[14771,17907],"Ma":[2732,3000]},
"Ra":{"Z":88,"Ka1":[88478,103922],"Ka2":[85438,103922],"Kb1":[100130,103922],"La1":[12339,15444],"Lb1":[15236,18484],"Ma":[2806,3105]},
"Ac":{"Z":89,"Ka1":[90884,106755],"Ka2":[87672,106755],"Kb1":[102846,106755],"La1":[12652,15871],"Lb1":[15713,19083],"Ma":[2900,3219]},
"Th":{"Z":90,"Ka1":[93351,109651],"Ka2":[89958,109651],"Kb1":[105605,109651],"La1":[12968,16300],"Lb1":[16202,19693],"Ma":[2989.6,3332]},
"Pa":{"Z":91,"Ka1":[95868,112601],"Ka2":[92287,112601],"Kb1":[108427,112601],"La1":[13291,16733],"Lb1":[16703,20314],"Ma":[3071,3442]},
"U":{"Z":92,"Ka1":[98440,115606],"Ka2":[94658,115606],"Kb1":[111303,115606],"La1":[13614,17166],"Lb1":[17220,20948],"Ma":[3163.8,3552]},
"Np":{"Z":93,"Ka1":[101059,118669],"Ka2":[97069,118669],"Kb1":[114234,118669],"La1":[13946,17610],"Lb1":[17751,21600],"Ma":[3250,3664]},
"Pu":{"Z":94,"Ka1":[103734,121791],"Ka2":[99525,121791],"Kb1":[117228,121791],"La1":[14282,18057],"Lb1":[18296,22266],"Ma":[3339,3775]},
"Am":{"Z":95,"Ka1":[106472,124982],"Ka2":[102030,124982],"Kb1":[120284,124982],"La1":[14620,18510],"Lb1":[18856,22952],"Ma":[3429,3890]},
"Cm":{"Z":96,"Ka1":[109271,128241],"Ka2":[104590,128241],"Kb1":[123403,128241],"La1":[14961,18970],"Lb1":[19427,23651],"Ma":[3525,4009]},
"Bk":{"Z":97,"Ka1":[112121,131556],"Ka2":[107185,131556],"Kb1":[126580,131556],"La1":[15308,19435],"Lb1":[20018,24371],"Ma":[3616,4127]},
"Cf":{"Z":98,"Ka1":[115032,134939],"Ka2":[109831,134939],"Kb1":[129823,134939],"La1":[15660,19907],"Lb1":[20624,25108],"Ma":[3709,4247]}};

'use strict';
const spectrumKeys=['Ka1','Ka2','Kb1','La1','Lb1','Ma'],spectrumLabels=['Kα₁','Kα₂','Kβ₁','Lα₁','Lβ₁','Mα'];
function mountElements(state,change){
 const symbols=Object.keys(lineDB);
 const rows=['H . . . . . . . . . . . . . . . . He',
 'Li Be . . . . . . . . . . B C N O F Ne',
 'Na Mg . . . . . . . . . . Al Si P S Cl Ar',
 'K Ca Sc Ti V Cr Mn Fe Co Ni Cu Zn Ga Ge As Se Br Kr',
 'Rb Sr Y Zr Nb Mo Tc Ru Rh Pd Ag Cd In Sn Sb Te I Xe',
 'Cs Ba 57–71 Hf Ta W Re Os Ir Pt Au Hg Tl Pb Bi Po At Rn',
 'Fr Ra 89–103 Rf Db Sg Bh Hs Mt Ds Rg Cn Nh Fl Mc Lv Ts Og',
 '. . La Ce Pr Nd Pm Sm Eu Gd Tb Dy Ho Er Tm Yb Lu .',
 '. . Ac Th Pa U Np Pu Am Cm Bk Cf Es Fm Md No Lr .'];
 const fields=rows.flatMap(row=>row.split(' ')).map(symbol=>{
   const idx=symbols.indexOf(symbol);
   if(idx<0)return '<span>'+(symbol==='.'?'':symbol)+'</span>';
   const z=lineDB[symbol].Z;
   return '<button data-atom="'+idx+'" aria-label="'+symbol+'，原子序数 '+z+'"><small>'+z+'</small>'+symbol+'</button>'
 }).join('');
 $('[data-field=element]').insertAdjacentHTML('afterend',`<div class="elementPick"><button id="elements" aria-haspopup="dialog">在元素周期表中选择</button>
 <dialog id="periodic" aria-labelledby="periodicTitle"><div class="between"><h2 id="periodicTitle">元素周期表</h2>${tool('doneElement','关闭周期表','X')}</div>
 <p id="edgeGuide"></p><div class="elementsScroll"><div class="elementsGrid">${fields}</div></div>
 <p>方格中为可选元素，青色表示入射能量超过当前谱线的吸收边。超过阈值仍需足够的计数才能观察到峰。</p></dialog></div>`);
 const dialog=$('#periodic'),buttons=$$('[data-atom]',dialog);
 $('#elements').onclick=()=>{
   dialog.showModal();
   $('[aria-pressed=true]',dialog).focus({preventScroll:true});
   $('[aria-pressed=true]',dialog).scrollIntoView({block:'nearest',inline:'center'})
 };
 $('#doneElement').onclick=()=>dialog.close();
 for(const b of buttons)b.onclick=()=>{
    const element=+b.dataset.atom,atom=lineDB[symbols[element]];
    const line=atom[spectrumKeys[state.line]]?state.line:spectrumKeys.findIndex(k=>atom[k]);
    change({element,line});dialog.close()
 };
 return ()=>{
    $('#edgeGuide').textContent=state.energy+' keV · '+spectrumLabels[state.line]+'　已选 '+symbols[state.element];
    for(const b of buttons){
      const atom=lineDB[symbols[+b.dataset.atom]],edge=atom[spectrumKeys[state.line]]?.[1];
      b.classList.toggle('excited',state.energy*1000>edge);
      b.title=edge?'吸收边 '+edge+' eV':'该谱线未收录';
      b.setAttribute('aria-pressed',String(+b.dataset.atom===state.element));
    }
    const atom=lineDB[symbols[state.element]];
    [...$('#p-line').options].forEach((opt,i)=>opt.textContent=spectrumLabels[i]+(atom[spectrumKeys[i]]?'':' · 未收录'))
 }
}
(()=>{
 const {T,B,M,P,C,G,R,tau,rad,fixed,sq,pixels}=Studio;
 const elements=Object.keys(lineDB);
 const lines=spectrumKeys,labels=spectrumLabels;
 const gaussian=(E,E0,fwhm)=>Math.exp(-.5*sq((E-E0)*2.355/fwhm));
 register('spectra','特征线与伪峰',53,'跨过吸收边，辨认连续谱、和峰与逃逸峰。',[
 ['element','元素 · 按原子序数',elements.map(e=>lineDB[e].Z+'　'+e),elements.indexOf('Fe')],
 ['line','目标谱线',labels],['energy','着陆能量',.5,30,12,.1,' keV'],
 ['resolution','半高全宽',8,220,100,2,' eV'],['pile','脉冲堆积',0,45,12,1,'%'],
 ['escape','硅逃逸峰',['隐藏','显示'],1],['zoom','观察',['全谱','目标峰附近']],['rate','输入率',1,150,40,1,' kcps']
 ],(g,s)=>{
  const symbol=elements[s.element],atom=lineDB[symbol],beam=s.energy*1000;
  const l=lines[s.line],target=atom[l];
  const [a,b]=g.split(.39),area=g.panel(a,symbol+'　·　能级跃迁','点为示意，非实际电子排布');
  const [x,y,w,h]=area,u=x+w/2,v=y+h/2,d=Math.min(w,h)/9;
  g.ball(u,v,.46*d,R);
  for(let i=1;i<=4;i++){
    g.dot(u,v,d*i,M,.8);
    const n=Math.min([0,2,8,12,16][i],Math.max(0,atom.Z-[0,0,2,10,22][i]));
    for(let j=0;j<n;j++)g.dot(u+d*i*Math.cos(tau*j/n),v+d*i*Math.sin(tau*j/n),2.3,P);
    g.text(u-d*i*.72,v+d*i*.72,'KLMN'[i-1],C)
  }
  const start=[2,2,3,3,3,4][s.line],end=[1,1,1,2,2,3][s.line];
  const active=target&&beam>target[1],phase=s.t;
  if(active){
    g.arrow(u+d*start,v,u+d*end,v,B);
    g.ball(u+d*(start-(start-end)*Math.min(1,phase*2)),v,4,T);
    if(phase>.5)g.path(Array.from({length:40},(_,i)=>[u+end*d+i*d/35,v-i*d*(phase-.5)*.14+3*Math.sin(i*.9)]),B,1.5)
  }
  const e=target?.[0]||0,window=s.zoom?Math.max(170,2.25*s.resolution):0;
  const lo=window?Math.max(0,e-window):0,hi=window?e+window:Math.max(beam*1.1,active?2.16*e:e*1.08);
  const plot=g.axes(b,'光子能谱 · 相对计数',fixed(lo/1000,3)+' 到 '+fixed(hi/1000,3)+' keV');
  const peaks=[];
  lines.forEach((k,j)=>{
   if(!atom[k]||beam<=atom[k][1])return;
   const [E,edge]=atom[k];
   const weight=(j===s.line?1:[.72,.36,.15,.42,.16,.22][j])*Math.min(1,Math.log(beam/edge)*2);
   peaks.push([E,weight,j===s.line?B:T,labels[j]]);
   if(E>1839&&s.escape)peaks.push([E-1739.8,weight*.078,P,'逸出']);
   if(s.pile)peaks.push([E*2,weight*s.pile/100,R,'和峰'])
  });
  const full=energy=>.12*Math.max(0,1-energy/beam)/(1+energy/1500);
  const lineY=E=>peaks.reduce((sum,[p,wt])=>sum+wt*gaussian(E,p,s.resolution),full(E));
  const max=Math.max(.25,...peaks.map(([E])=>lineY(E)*1.18));
  g.graph(plot,t=>full(lo+t*(hi-lo))/max,M);
  g.graph(plot,t=>lineY(lo+t*(hi-lo))/max,T,1.6,Math.min(1600,Math.max(400,(hi-lo)/s.resolution*3)));
  for(const [k,amp,col,title] of peaks){
   if(k<lo||k>hi)continue;
   const x=plot[0]+plot[2]*(k-lo)/(hi-lo),y=plot[1]+plot[3]*(1-lineY(k)/max);
   g.dot(x,y,2.7,col);if(k===e||title==='和峰'&&k===2*e)g.text(x,y-11,title,col)
  }
  const recorded=s.rate/(1+s.rate*.004);
  return target?`${symbol} ${labels[s.line]} · ${e} eV，吸收边 ${target[1]} eV，过压比 ${fixed(beam/target[1],2)}，${active?'可激发':'未越过阈值'}。示例死时间下输出 ${fixed(recorded)} kcps。`:'此元素没有收录所选谱线，请换壳层。图中保留可激发的其他谱线。'
 },{time:'跃迁',limit:'XrayDB 10.0 提供线能量与吸收边。峰形为高斯，谱高为相对值，蓝点为硅逃逸峰，红点为同能和峰，仅画所选能窗。另用 4 µs 非延长型死时间估计总输出率。谱图不能直接给出元素浓度。'});
 let imageBox;
 register('datacube','像素背后的整张谱',53,'沿能量方向切开数据立方体，追踪亮斑的谱线。',[
 ['x','列',0,63,22],['y','行',0,47,23],['center','能窗中心',2200,2460,2310,2,' eV'],['width','能窗全宽',6,180,30,2,' eV'],
 ['absorb','吸收',0,100,15,1,'%'],['resolution','半高全宽',8,120,62,2,' eV']
 ],(g,q)=>{
   const boxes=g.split(.52),area=g.panel(boxes[0],'模拟切片 · 局部计数图','点选图像，取出该像素的谱');
   const {cube,img}=q.memo('spectra',[q.absorb,q.resolution,q.center,q.width],()=>{
     const cube=new Float32Array(64*48*131);
     const a=Array.from({length:131},(_,i)=>gaussian(2200+2*i,lineDB.S.Ka1[0],q.resolution));
     const b=Array.from({length:131},(_,i)=>gaussian(2200+2*i,lineDB.Pb.Ma[0],q.resolution));
     const img=pixels(64,48,(x,y,j)=>{
       const A=90*Math.exp(-(sq(x-22)+sq(y-20))/125)*Math.exp(-q.absorb/55),B=83*Math.exp(-(sq(x-42)+sq(y-27))/128)*Math.exp(-q.absorb/105);
       let sum=0,k=0;
       for(let t=0;t<131;t++){
        const n=3+A*a[t]+B*b[t];cube[j*131+t]=n;
        if(Math.abs(2200+2*t-q.center)<=q.width/2){sum+=n;k++}
       }
       return sum/Math.max(1,k)/92;
     });
     return {cube,img}
   });
   const [x,y,w,h]=area,L=Math.min(w/64,h/58),left=x+(w-64*L)/2,top=y+(h-48*L)/2;
   const dh=(q.center-2200)/260;
   for(let k=3;k>0;k--)g.rect(left+k*L,top-k*L,64*L,48*L,'#3a5977');
   g.line(left,top-3*L*dh,left+64*L,top-3*L*dh,B,1.5);
   imageBox=g.image([left,top,64*L,48*L],img);
   g.cross(left+(q.x+.5)*L,top+(q.y+.5)*L,7,T);
   const plot=g.axes(boxes[1],'S Kα₁ 与 Pb Mα','2.20 到 2.46 keV · 131 道');
   const start=(q.y*64+q.x)*131,signal=cube.subarray(start,start+131);
   const min=Math.max(0,(q.center-q.width/2-2200)/260),max=Math.min(1,(q.center+q.width/2-2200)/260);
   g.rect(plot[0]+min*plot[2],plot[1],plot[2]*(max-min),plot[3],B+'35');
   g.graph(plot,(_,i)=>signal[i]/108,T,1.8,130);
   const integral=signal.reduce((s,c,i)=>s+(i/130>=min&&i/130<=max?c:0),0);
   return `像素 (${q.x}, ${q.y}) · 窗内期望计数 ${fixed(integral)}。两峰相距 ${fixed(lineDB.Pb.Ma[0]-lineDB.S.Ka1[0])} eV。逐渐加宽能窗，找出邻峰混入的区域。`
 },{touch:(x,y)=>{const [u,v,w,h]=imageBox;if(x>=u&&x<u+w&&y>=v&&y<v+h)return {x:Math.floor((x-u)*64/w),y:Math.floor((y-v)*48/h)}},hint:'图上点选或调整行列。',limit:'64 × 48 × 131 个合成期望计数。采用 XrayDB 线能量，两个区域的自吸收权重分别设置。亮度按窗内每道平均计数显示，数值报告总和，窗口在谱段边缘截断。'});
 register('kikuchi','晶体与菊池带',54,'转动晶格，让预测条带与未知花样重合。',[
 ['theta','绕轴转角',-90,90,12,1,'°'],['tilt','晶体俯仰',-65,65,16,1,'°'],['spacing','所选晶面间距',.1,.4,.2,.01,' nm'],['energy','着陆能量',5,30,20,.5,' keV'],
 ['what','观察',['自由旋转','取向匹配','相似结构','结合 EDS']],['candidate','候选相',['含铁相','含铌相'],0,s=>s.what>=2],
 ['use','标记晶面族',['100','110','111']]
 ],(g,s)=>{
   const [a,b]=g.split(.42),v=g.view(g.panel(a,'立方晶格','青色标出所选晶面上的点'),s.theta*rad,s.tilt*rad,4,4);
   const miller=[[1,0,0],[1,1,0],[1,1,1]][s.use];
   const pts=[];
   for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++)for(let k=-1;k<=1;k++){
    const p=[i,j,k],q=v.pt(...p);
    pts.push([q,p.reduce((u,x,i)=>u+x*miller[i],0)]);
    for(let axis=0;axis<3;axis++)if(p[axis]<1){const o=p.slice();o[axis]++;v.line3(p,o,G)}
   }
   pts.sort((a,b)=>a[0][2]-b[0][2]).forEach(([[x,y],d])=>g.ball(x,y,d===0?4:2.8,d===0?T:M));
   const [x,y,w,h]=g.panel(b,'衍射屏 · 几何投影',s.what?'橙线目标 · 青色预测':'带宽随晶面间距而变');
   const cx=x+w/2,cy=y+h/2,S=Math.min(w,h)/2;
   const normals=[[1,0,0],[0,1,0],[0,0,1],[1,1,0],[1,-1,0],[0,1,1],[1,0,1],[1,1,1],[1,-1,1],[1,1,-1]];
   const wavelength=1.2264/Math.sqrt(s.energy*1000*(1+s.energy/1022));
   const lattice=s.spacing*Math.hypot(...miller);
   const bragg=n=>Math.asin(wavelength*Math.hypot(...n)/(2*lattice));
   const theta=bragg(miller);
   g.clip([x,y,w,h],()=>{
     function pattern(yaw,pitch,ref){
       const p=g.view([0,0,2,2],yaw*rad,pitch*rad,2,2);
       for(const n of normals){
        const [xx,yy,z]=p.pt(...n),X=xx-1,Y=yy-1,l=Math.hypot(X,Y);
        if(l<.01)continue;
        const dx=X/l,dy=Y/l,dist=-z*S*.86/l;
        const mx=cx+dx*dist,my=cy+dy*dist;
        const highlight=miller.join()===n.join();
        const color=ref?B:highlight?T:P;
        const width=bragg(n)*S*2*Math.hypot(1,z/l);
        g.line(mx-4*S*dy,my+4*S*dx,mx+4*S*dy,my-4*S*dx,color+(ref?'cc':'40'),ref?1.4:Math.max(2,width));
        if(!ref)for(const j of [-.5,.5])g.line(mx-4*S*dy+dx*width*j,my+4*S*dx+dy*width*j,mx+4*S*dy+dx*width*j,my-4*S*dx+dy*width*j,color+'aa',.8)
       }
     }
     pattern(s.theta,s.tilt,false);
     if(s.what)pattern(26,18,true);
   });
   const aligned=s.theta===26&&s.tilt===18;
   return `波长 ${fixed(wavelength*1000,2)} pm，所选晶面布拉格半角约 ${fixed(theta/rad,2)}°。${s.what?(aligned?'满足本例目标角度。':'目标 26°、18°，逐组核对。'):''}${s.what===3?(s.candidate?'BSE 亮区伴随 Nb 峰，支持含铌候选。':'本例 EDS 指向富铌区，需复核含铁相。'):s.what===2?'两种候选共享几何花样。试试结合 EDS。':''}`
 },{limit:'以立方晶面法向在平面投影屏上构造带中心，按相对论电子波长、指定晶面间距与一级布拉格条件估计带宽。每次换晶面族时保持指定间距，用它反推晶格常数。忽略动力学强度、晶体等价取向与真实仪器几何。EDS 为设定的互补证据。'});
})();

'use strict';
const imageLab=(()=>{
 const {T,B,G,C,M,P,R,sq,fixed,pixels,tau,rad}=Studio;
 register('transfer','从点扩散到混叠',2,'看单点怎样摊开，再看细条纹如何消失或变成粗纹。',[
  ['what','对象',['变频条纹','两个点','细缝','方格']],['sigma','扩散标准差',.15,8,1.3,.05,' nm'],
  ['step','采样间距',.5,10,1,.25,' nm'],['shape','探针',['圆形','椭圆','单侧拖尾','双峰','宽底座']],['zoom','数字放大',1,4,1,.25,'×'],
  ['mode','观察',['成像结果','传递函数','卷积过程']]
 ],(g,q)=>{
   const boxes=g.split(),width=256/q.zoom,N=Math.floor(width/q.step),L=256;
   const kernel=q.memo('kernel',[q.sigma,q.shape],()=>{
     const a=[],rng=randomSource(42);
     for(let i=0;i<180;i++){
       const r=q.sigma*Math.sqrt(-2*Math.log(Math.max(.0001,rng()))),theta=rng()*tau;
       const X=r*Math.cos(theta),Y=r*Math.sin(theta);
       const scale=q.shape===4&&i%5===0?4:1;
       a.push([q.shape===1?X*3:q.shape===2?X+sq(Y)/q.sigma:q.shape===3?X+(i%2?-2:2)*q.sigma:X*scale,Y*scale])
     }
     return a
   });
   function src(x,y){
     if(!q.what)return .5+.47*Math.sin(tau*(x*.025+.0011*x*x));
     if(q.what===1)return .08+.92*Math.exp(-.5*(sq((Math.abs(x-128)-7)/1.6)+sq((y-64)/1.6)));
     if(q.what===2)return Math.abs(x-128)<3?.07:.86;
     return (((x+512)/6|0)+((y+512)/6|0))%2?.8:.17
   }
   const offset=(L-width)/2;
   const transfer=f=>Math.hypot(...[Math.cos,Math.sin].map(trig=>kernel.reduce((a,p)=>a+trig(tau*f*p[0]),0)/kernel.length));
   const convolve=(u,v)=>{
     let sum=0,used=0;
     for(let k=0;k<kernel.length;k++){
       const dx=u+kernel[k][0],dy=v+kernel[k][1];
       if(q.what===1&&(Math.abs(dy-64)>8||Math.abs(dx-128)>15))continue;
       sum+=src(dx,dy);used++
     }
     return (sum+.08*(kernel.length-used))/kernel.length
   };
   const [x,y,w,h]=g.panel(boxes[0],q.mode===2?'逐点加权 · 输入':'理想响应','视野宽 '+fixed(width)+' nm');
   const ideal=q.memo('ideal',[q.zoom,q.what],()=>pixels(520,260,(i,j)=>src(offset+i*width/520,offset/2+j*width/520)));
   const [u,v,a,b]=g.image([x,y,w,h*.65],ideal);
   const target=u+q.t*a;
   for(const [dx,dy] of kernel)g.dot(target+dx*a/width,v+b/2+dy*a/width,1.25,B+'ab');
   g.graph([x,y+h*.72,w,h*.26],t=>src(offset+t*width,64),M,1.2,360);
   g.line(x+q.t*w,y+h*.68,x+q.t*w,y+h,B);
   if(q.mode===1){
     const axis=g.axes(boxes[1],'MTF · 横向反差传递','0 到 0.6 周期 / nm · 橙线为采样上限');
     g.graph(axis,t=>transfer(t*.6),T);
     const fx=.5/q.step;
     if(fx<=.6)g.line(axis[0]+fx*axis[2]/.6,axis[1],axis[0]+fx*axis[2]/.6,axis[1]+axis[3],B);
     return '奈奎斯特频率 '+fixed(fx,3)+' 周期/nm。在 0.1 周期/nm 处的相对反差 '+fixed(transfer(.1),2)+'。'
   }
   const res=q.memo('blur',[q.zoom,q.sigma,q.step,q.shape,q.what],()=>{
    const nx=Math.min(q.what===1||q.what===3?127:512,N),ny=q.what===0||q.what===2?1:Math.min(61,Math.ceil(N/2));
    const row=Array.from({length:nx},(_,i)=>convolve(offset+(Math.floor(i*N/nx)+.5)*q.step,64));
    const img=pixels(nx,ny,(i,j)=>ny===1?row[i]:convolve(offset+(Math.floor(i*N/nx)+.5)*q.step,offset/2+(Math.floor(j*N/2/ny)+.5)*q.step));
    return {row,img}
   });
   const area=g.panel(boxes[1],'模拟采样 · '+N+' 列','青线为经过模糊及采样的中心剖面');
   const [l,m,W,H]=area;
   g.c.imageSmoothingEnabled=false;
   g.image([l,m,W,H*.65],res.img,false);
   g.graph([l,m+H*.72,W,H*.26],t=>res.row[Math.round(t*(res.row.length-1))],T,1.3,res.row.length-1);
   if(q.mode===2)g.rect(l+W*q.t,m,W*(1-q.t),H,'#0f2132eb');
   return '当前横向坐标 '+fixed(offset+width*q.t)+' nm。局部加权结果 '+fixed(convolve(offset+width*q.t,64),3)+'。图像和剖面独立适配显示宽度。';
 },{time:'扫描',start:.47,limit:'以固定的 180 个探针样本近似卷积，MTF 取其横向傅里叶变换的模。二维图最多预览 127 × 61 个位置，单行最多 512 个，曲线显示中心行，数字放大只截取中央视野。'});
 register('electronics2','从电压到数字灰度',35,'观察信号带宽、量化台阶和直方图截断。',[
  knob.dwell,['response','响应时间',.05,8,1.5,.05,' µs'],['gain','增益',.5,4,1.2,.05,'×'],['offset','灰度偏置',-.5,.5,0,.02],
  ['depth','转换位数',['3 bit','8 bit','12 bit','16 bit'],1],['reverse','扫描方向',['向右','向左']]
 ],(g,s)=>{
  const boxes=g.split(.56),n=160,max=2**[3,8,12,16][s.depth]-1;
  const ideal=[],analog=[],digital=[],hist=new Uint16Array(40);
  let v=.1,saturated=0;
  for(let j=0;j<n;j++){
    const i=s.reverse?n-1-j:j,d=i>42&&i<103?.66+.16*Math.sin(i*.53):i>119&&i<127?.92:.1;
    ideal[i]=d;v+=(d-v)*(1-Math.exp(-s.dwell/s.response));
    const a=analog[i]=v*s.gain+s.offset;
    digital[i]=Math.round(max*clamp(a,0,1))/max;
    if(a>=1||a<=0)saturated++;
    hist[Math.min(39,Math.floor(40*digital[i]))]++
  }
  const axis=g.axes(boxes[0],'探测与量化 · 0 到满量程','灰色输入，橙色模拟电压，青色数字量');
  for(const [i,arr] of [ideal,analog,digital].entries())g.graph(axis,(_,k)=>arr[k],[M,B,T][i],i===2?2:1,n-1);
  const [x,y,w,h]=g.panel(boxes[1],'灰度与直方图','暗　　　　　　　　　　　 亮');
  digital.forEach((v,i)=>g.rect(x+w*i/n,y,w/n+.3,h*.37,Studio.color(v)));
  const peak=Math.max(...hist);
  hist.forEach((n,i)=>g.rect(x+w*i/40,y+h-h*.54*n/peak,w/40*.84,h*.54*n/peak,T));
  return `160 个位置中有 ${saturated} 个达到或超过上下限。当前 0–${max}，最亮一组有 ${hist[39]} 个点。${saturated?'调回增益，再看亮区细节。':''}`
 },{limit:'一阶指数响应后加增益和偏置，再量化、截断。直方图合并成 40 个区间。屏幕使用 8 位预览，右上限分组也包括接近饱和的值。'});
 register('frames','帧平均、配准与频谱',48,'固定总驻留，比较慢扫、多帧和位移补偿。',[
  ['mode','多帧处理',['直接平均','帧间配准','频谱']],['frames','快帧数',2,12,5],
  ['drift','整段漂移',0,20,8,1,' px'],['freq','振动频率',1,140,50,1,' Hz'],['vib','振幅',0,8,2,.5,' px'],['noise','统计起伏',0,.18,.05,.01],
  ['duration','总时长',.1,1,.5,.1,' s']
 ],(g,s)=>{
   const boxes=g.split(.5),W=160,H=160,k=s.frames,now=Math.min(k,Math.floor(s.t*k)+1);
   const shift=t=>s.drift*t+s.vib*Math.sin(t*tau*s.freq*s.duration);
   const val=x=>.12+.7/(1+Math.exp(2*(Math.abs(x%54-27)-11)));
   const rng=randomSource(8424);
   const noise=()=>2*(rng()+rng()+rng()-1.5)*s.noise;
   const cfg=[s.drift,s.vib,s.freq,s.duration,s.noise];
   const one=s.memo('slow',cfg,()=>pixels(W,H,(x,y)=>val(x+shift(y/H))+noise()));
   const many=s.memo('fast',[...cfg,s.mode,k,now],()=>{
     const offsets=Array.from({length:H},(_,y)=>Array.from({length:now},(_,j)=>shift((j+y/H)/k)-(s.mode===1?s.drift*(j+.5)/k:0)));
     const line=Array.from({length:W+65},(_,i)=>val(i-20));
     const rng2=randomSource(1782);
     return pixels(W,H,(x,y)=>{
       let sum=0;
       for(let j=0;j<now;j++){
        const d=x+offsets[y][j],i=Math.floor(d),f=d-i;
        sum+=(1-f)*line[i+20]+f*line[i+21]+(rng2()+rng2()+rng2()-1.5)*2*s.noise*Math.sqrt(k);
       }
       return sum/now
     })
   });
   g.image(g.panel(boxes[0],'模拟 · 单慢帧','行周期 '+fixed(s.duration*1000/H,2)+' ms'),one);
   if(s.mode!==2){
    g.image(g.panel(boxes[1],s.mode?'模拟 · 帧间配准后平均':'模拟 · 直接平均','已叠加 '+now+' / '+k+' 帧'),many);
   }else{
    const spec=g.axes(boxes[1],'行位移频谱 · 像素','0–'+fixed(H/(2*s.duration),0)+' Hz · 去掉线性漂移');
    const accum=Array.from({length:H/2+1},(_,n)=>Math.hypot(...[Math.sin,Math.cos].map(f=>{
     let sum=0;for(let j=0;j<H;j++)sum+=f(tau*j*n/H)*(shift(j/H)-s.drift*j/H);return sum*2/H
    })));
    g.graph(spec,(_,i)=>accum[i]/8,T,1.6,H/2);
   }
   return `单帧每周期约 ${fixed(H/(s.freq*s.duration))} 行，快帧约 ${fixed(k*H/(s.freq*s.duration))} 行。${s.freq>H/(2*s.duration)?'单帧行采样可能混叠。':'帧间平移校正仍保留帧内形变。'}`
 },{time:'叠帧',start:1,limit:'假设同一行同时读出。配准仅抵消已知的各帧中点漂移，频谱对行位移作离散傅里叶变换。总时长相同时令快帧起伏按帧数平方根增加，未计回扫。'});
 const N=64;
 const rng=randomSource(713);
 const noiseTex=Float32Array.from({length:N*N},()=>2*(rng()+rng()+rng()-1.5));
 const stripesTex=Float32Array.from({length:N*N},(_,i)=>.15*Math.sin(.79*Math.floor(i/N)));
 const chargeTex=Float32Array.from({length:N*N},(_,i)=>Math.exp(-(sq(i%N-20)+sq(Math.floor(i/N)-40))/80));
 function defocused(kind,focus){
   const a=new Float32Array(N*N),tmp=a.slice();
   for(let i=0;i<a.length;i++){
     const x=i%N,y=i/N|0;
     const d=kind===0?Math.min(Math.abs(x-28),Math.abs(x-36)):kind===1?Math.abs(y%18-9):kind===2?99:Math.abs(Math.hypot(x-32,y-30)-16);
     a[i]=.18+.64*Math.exp(-.5*sq(d/1.22))
   }
   for(let k=0;k<2;k++){boxPass(a,tmp,N,N,Math.abs(focus),1);boxPass(a,tmp,N,N,Math.abs(focus),N)}
   return a
 }
 function target(s,focus){
   const radius=Math.abs(focus);
   const template=s.memo('base'+radius,[s.kind],()=>defocused(s.kind,radius));
   const a=new Float32Array(N*N),tmp=new Float32Array(N*N);
   for(let i=0;i<a.length;i++)a[i]=clamp(template[i]+s.noise*noiseTex[i]+s.stripes*stripesTex[i]+s.charge*chargeTex[i],0,1);
   const enhanced=a.slice();
   boxPass(enhanced,tmp,N,N,1,1);boxPass(enhanced,tmp,N,N,1,N);
   for(let i=0;i<a.length;i++)enhanced[i]=clamp(a[i]+(a[i]-enhanced[i])*s.sharp,0,1);
   return {a,enhanced}
 }
 const names=['拉普拉斯方差','梯度能量','Tenengrad','Brenner','高频能量','灰度熵','边缘响应','平坦区信噪比','方向性'];
 function score(a){
   let lap=0,m=0,grad=0,sobel=0,bren=0,hi=0,edges=0,dx=0,dy=0,sn=0,sn2=0,n=0;
   const bins=Array(64).fill(0);
   for(let y=1;y<N-2;y++)for(let x=1;x<N-2;x++){
     const i=x+y*N,u=a[i],L=a[i-1]+a[i+1]+a[i+N]+a[i-N]-4*u;
     lap+=L*L;m+=L;
     const X=a[i+1]-u,Y=a[i+N]-u;
     const gx=a[i-N+1]+2*a[i+1]+a[i+N+1]-a[i-N-1]-2*a[i-1]-a[i+N-1];
     const gy=a[i+N-1]+2*a[i+N]+a[i+N+1]-a[i-N-1]-2*a[i-N]-a[i-N+1];
     dx+=X*X;dy+=Y*Y;grad+=X*X+Y*Y;sobel+=gx*gx+gy*gy;
     bren+=sq(a[i+2]-u)+sq(a[i+2*N]-u);
     edges+=Math.sqrt(X*X+Y*Y);
     hi+=sq(u-a[i+1]+a[i+N+1]-a[i+N])+sq(u+a[i+2]-2*a[i+1])+sq(u+a[i+2*N]-2*a[i+N]);
     if(x<11&&y<11){sn+=u;sn2+=u*u}
     bins[Math.min(63,Math.floor(u*64))]++;n++
   }
   const entropy=-bins.reduce((v,c)=>c?v+c/n*Math.log2(c/n):v,0);
   return [Math.max(0,lap/n-sq(m/n)),grad/n,sobel/n,bren/n,hi/n,entropy,edges/n,sn/100/Math.sqrt(Math.max(1e-8,sn2/100-sq(sn/100))),Math.abs(dx-dy)/(dx+dy+1e-8)]
 }
 register('metrics','清晰度算法擂台',60,'让噪声、锐化和纹理挑战九种清晰度读数。',[
   ['metric','评价指标',names],['kind','结构',['相邻细线','单向纹理','空白','圆环']],knob.focus,
   ['noise','随机噪声',0,.4,.04,.01],['sharp','锐化倍数',0,4,.5,.1],['stripes','周期条纹',0,1,0,.1],['charge','局部亮斑',0,1,0,.1]
 ],(g,s)=>{
   const boxes=g.split(),data=target(s,s.focus),[x,y,w,h]=g.panel(boxes[0],'模拟 · 原始与锐化','中间一行 · 灰色原始，青色锐化');
   for(const [i,a] of [data.a,data.enhanced].entries()){
     g.image([x+i*w/2,y,w/2-3,h*.65],pixels(N,N,(_,y,j)=>a[j]));
     g.graph([x,y+.7*h,w,.29*h],(_,k)=>a[32*N+k],i?T:M,1.2,N-1);
   }
   const positive=s.memo('scores',[s.kind,s.noise,s.stripes,s.charge,s.sharp],()=>Array.from({length:21},(_,i)=>{
     const pair=target(s,i/4);
     return [score(pair.enhanced),score(pair.a)]
   }));
   const profile=positive.slice(1).reverse().concat(positive);
   const val=score(data.enhanced)[s.metric],max=Math.max(1e-9,val,...profile.flatMap(v=>v.map(t=>t[s.metric])));
   const p=g.axes(boxes[1],names[s.metric],'离焦 −5 到 +5 · 各指标独立归一');
   for(const i of [1,0])g.graph(p,(_,k)=>profile[k][i][s.metric]/max,i?M:T,1.6,40);
   g.dot(p[0]+p[2]*(s.focus+5)/10,p[1]+p[3]*(1-val/max),4,B);
   return `${names[s.metric]}　原始 ${fixed(score(data.a)[s.metric],4)} → 锐化 ${fixed(val,4)}。注意高分是否真的保留了两线之间的暗谷。`
 },{limit:'对同一 64² 场景做 41 档扫焦。梯度用前向差分，Tenengrad 用 Sobel 平方和，Brenner 用两点差，高频用二阶差分能量，熵用 64 箱，边缘取平均梯度模，方向性取两轴能量差比。左上角 10² 区域估计信噪比，标准差下限 0.0001。'});
 return {target,score}
})();

'use strict';
const opticsBench=(()=>{
 const {C,T,B,P,M,R,G,sq,fixed,pixels,rad,tau}=Studio;
 const elements=['碳','铝','硅','铜','金'],Z=[6,13,14,29,79];
 register('atom','一颗电子与一个原子',29,'扫过原子核附近，分开看偏转与能量转移。',[
  ['atom','原子',elements,3],knob.energy,['distance','瞄准距离',1,35,7,.5,' pm'],
  ['inelastic','事件',['弹性散射','附加能量损失']],['loss','损失能量',10,1000,200,10,' eV',s=>s.inelastic]
 ],(g,q)=>{
  const boxes=g.split(.58),box=g.panel(boxes[0],elements[q.atom]+' · Z = '+Z[q.atom],'正电荷中心与吸引轨迹');
  const [x,y,w,h]=box,X=x+w*.5,Y=y+h*.5,L=Math.min(w,h)/104;
  const a=.71998*Z[q.atom]/q.energy;
  const b=q.distance;
  const delta=2*Math.atan(a/b);
  // 吸引型开普勒双曲线，入射方向为 +x，原点是散射中心。
  function pos(t){
    const f=Math.PI-Math.atan(b/a);
    const u=(1-2*t)*(f-.018);
    const r=(b*b/a)/(1+Math.sqrt(1+sq(b/a))*Math.cos(u));
    return [X+L*r*Math.cos(u+Math.PI-f),Y-L*r*Math.sin(u+Math.PI-f)]
  }
  g.clip(box,()=>{
   for(const r of [12,25,42])g.dot(X,Y,r*L,G,.7);
   g.line(x,Y-b*L,x+w,Y-b*L,M,.9);g.line(X,Y,X,Y-b*L,C,.8);
   g.ball(X,Y,4,R);
   const coords=Array.from({length:401},(_,i)=>pos(i/400));
   const inside=coords.filter(([u,v])=>u>=x&&u<=x+w&&v>=y&&v<=y+h);
   g.path(coords,B,1.5);
   if(inside.length){const p=inside[Math.floor(q.t*(inside.length-1))];g.ball(p[0],p[1],4,T)}
   if(q.inelastic&&q.t>.5)g.arrow(X+5,Y-5,X+32,Y-36,P);
  });
  const plot=g.axes(boxes[1],'偏转角 · 0 至 180°','瞄准距离 1 到 35 pm');
  g.graph(plot,t=>2*Math.atan(a/(1+t*34))/Math.PI,T);
  g.dot(plot[0]+plot[2]*(b-1)/34,plot[1]+plot[3]*(1-delta/Math.PI),4,B);
  return `理想弹性偏角 ${fixed(delta/rad)}°。初能 ${q.energy*1000} eV，扣除设定损失后剩余 ${q.energy*1000-(q.inelastic?q.loss:0)} eV。`
 },{time:'沿轨迹',limit:'采用非相对论吸引库仑场的双曲线与 Rutherford 偏角，忽略核反冲和电子云屏蔽。附加损失单列收支，不重算该弹性轨迹。标记按轨迹序号移动。'});
 // 圆孔的标量衍射近似，积分 J₁(u) 的实数表示，按无量纲半径查表。
 function airyTable(){
  const out=new Float32Array(4097);out[0]=1;
  for(let i=1;i<out.length;i++){
   const u=i/64;
   let total=0;
   for(let j=0;j<100;j++){
    const t=Math.PI*(j+.5)/100;
    total+=Math.cos(t-u*Math.sin(t));
   }
   out[i]=sq(2*total/100/u)
  }
  return out
 }
 register('airy','电子衍射与艾里斑',21,'用波的叠加看清有限圆孔带来的分辨极限。',[
  knob.energy,knob.aperture,['sep','两点中心距',0,12,2,.1,' nm'],['display','亮度',['线性','对数']],['span','视野宽',5,55,14,1,' nm']
 ],(g,q)=>{
  const boxes=g.split(),box=g.panel(boxes[0],'圆孔衍射 · '+q.span+' nm','橙环为第一暗环，左侧单点为中心');
  const V=q.energy*1000,lambda=1.2264/Math.sqrt(V*(1+V/1022000)),first=.609835*lambda*1000/q.aperture;
  const table=q.memo('airy',[],airyTable);
  const scale=3.831706/first*64;
  const psf=(x,y)=>table[Math.round(Math.sqrt(x*x+y*y)*scale)]||0;
  const p=(x,y)=>psf(x+q.sep/2,y)+psf(x-q.sep/2,y);
  const max=Math.max(...Array.from({length:400},(_,i)=>p(i*q.span/800,0)));
  const lum=value=>q.display?Math.log1p(800*value/max)/Math.log(801):value/max;
  const img=pixels(250,250,(x,y)=>lum(p((x-125)*q.span/250,(y-125)*q.span/250)));
  const [x,y,w,h]=g.image(box,img);
  g.clip([x,y,w,h],()=>g.dot(x+w/2-q.sep*w/2/q.span,y+h/2,first*w/q.span,B,1));
  const plot=g.axes(boxes[1],'沿中心的强度 · 线性','灰色为单点，青色为两点强度和');
  for(const i of [-1,1])g.graph(plot,t=>psf((t-.5)*q.span+i*q.sep/2,0)/Math.max(1,max),M,.9,310);
  g.graph(plot,t=>p((t-.5)*q.span,0)/max,T,1.9,310);
  return `波长 ${fixed(lambda*1000,2)} pm，第一暗环半径 ${fixed(first,3)} nm。${q.sep>=q.span?'两点已超出显示范围，请增大视野。':'只改变亮度映射，线性曲线保持不变。'}`
 },{limit:'含相对论修正的电子波长。无像差圆孔模型按 [2 J₁(u)/u]² 计算，两个独立点的强度相加。忽略相干干涉与有限源尺寸，极弱远端旁瓣截断。'});
 register('lattice','灯丝里的能量交换',6,'跟随一笔输入功率，看电子、晶格和温度怎样联系。',[
  ['amps','加热电流',0,3,1,.05,' A'],['resist','电阻',1,10,5,.1,' Ω'],['heat','热容',.01,.2,.04,.01,' J/K'],
  ['leak','散热系数',5,40,15,1,' mW/K'],['initial','初始温度',300,1500,300,50,' K']
 ],(g,s)=>{
  const P0=s.resist*sq(s.amps),k=s.leak/1000,T0=300+P0/k;
  const temp=t=>T0+(s.initial-T0)*Math.exp(-k*10*t/s.heat);
  const current=temp(s.t),rng=randomSource(34);
  const boxes=g.split(),box=g.panel(boxes[0],'热振动与电子漂移','粒子与能量交换示意');
  const [x,y,w,h]=box,S=Math.min(w/9,h/5),a=Math.sqrt(current/300)*.062;
  g.clip(box,()=>{
   for(let i=0;i<9;i++)for(let j=0;j<5;j++){
    const angle=s.t*tau*6+5*i+1.3*j;
    const u=x+w*(i+.5)/9,v=y+h*(j+.5)/5;
    g.dot(u,v,S*(a+.17),G,.6);
    g.ball(u+a*S*Math.sin(angle),v+a*S*Math.cos(angle*.89),.235*S,current>1000?B:M);
   }
   for(let i=0;i<72;i++){
    const u=x+w*((rng()+s.t*s.amps*.44)%1),v=y+rng()*h;
    g.dot(u,v,1.8,T)
   }
  });
  const axis=g.axes(boxes[1],'温度 · 0 至 '+fixed(Math.max(1200,temp(0),temp(1)),0)+' K','0 至 10 s');
  const f=t=>temp(t)/Math.max(1200,temp(0),temp(1));
  g.graph(axis,f,B);g.dot(axis[0]+axis[2]*s.t,axis[1]+axis[3]*(1-f(s.t)),4,T);
  return `功率 ${fixed(P0,2)} W，${fixed(s.t*10,2)} s 时温度 ${fixed(current,0)} K。${current>3000?'已远离常规工作区，模型不考虑相变。':'发射机会取决于能量分布的高能部分。'}`
 },{time:'热过程',limit:'集中热容模型 C dT/dt = I²R − k(T−300 K)。电阻、热容、散热系数固定，忽略辐射的非线性和材料变化。微观动画只表示能量传递关系。'});
 function einzel(voltage,offset){
   const V=z=>10+voltage*Math.exp(-sq(z/1.4));
   const dz=.02,pts=[];
   let x=offset,r=0;
   for(let j=0;j<=600;j++){
     const z=-6+j*dz,U=V(z);
     pts.push([z,x,U]);
     const grad=(V(z+dz)-V(z-dz))/(2*dz),curv=(V(z+dz)-2*U+V(z-dz))/sq(dz);
     r-=dz*(r*grad/(2*U)+x*curv/(4*U));x+=r*dz
   }
   return pts
 }
 register('electrostatic','三电极静电透镜',5,'入口与出口等势，为什么电子仍会拐弯？',[
  ['voltage','中间电势增量',-6,20,10,.5,' kV'],['r','入射半径',.1,.8,.5,.05,' mm']
 ],(g,s)=>{
  const boxes=g.split(),box=g.panel(boxes[0],'三段电极 · 轴向剖面','两端等势 · 光轴沿水平方向');
  const [x,y,w,h]=box,tracks=s.memo('tracks',[s.voltage,s.r],()=>einzel(s.voltage,s.r));
  const idx=Math.floor(s.t*600);
  g.line(x,y+h/2,x+w,y+h/2,M);
  for(const k of [-1,0,1])for(const j of [-1,1]){
   const X=x+w*(.4+k*.255);
   g.rect(X,y+h*(j===1?.78:.05),w*.2,h*.17,k===0?'#be8049':'#748da3',3)
  }
  g.clip(box,()=>{
   for(const k of [-1,-.5,.5,1])g.path(tracks.map(([z,u])=>[x+(z/12+.5)*w,y+h/2+k*u*h*.3]),B,1.25);
   g.ball(x+s.t*w,y+h/2+tracks[idx][1]*h*.3,4.6,T)
  });
  const axis=g.axes(boxes[1],'束能 · 0 至 30 keV','−6 mm　　　　　 0　　　　　　 6 mm');
  g.graph(axis,(_,k)=>tracks[k][2]/30,T,1.5,600);g.dot(axis[0]+axis[2]*s.t,axis[1]+axis[3]*(1-tracks[idx][2]/30),4,B);
  return `游标动能 ${fixed(tracks[idx][2],2)} keV。初末均约 10 keV，出射斜率 ${fixed((tracks[600][1]-tracks[599][1])*50000)} mrad。`
 },{time:'位置',limit:'假设轴上电势呈高斯形，非相对论小角近轴方程数值积分。横向比例放大。极端电压下仅看趋势。'});
 const widths=gunSpecs.map(g=>g[3]),sourceSize=[8,4,.68,1.25];
 function recipe(s){
    const E=s.energy,A=s.aperture,sp=s.variable?s.spread:widths[s.source];
    const I=[.3,.58,1.4,1.85][s.source]*A*A;
    const diameter=s.ideal?0:Math.hypot(sourceSize[s.source],24/Math.sqrt(E)/A,.0025*A**3*(s.wd/8),2*A*sp/E,Math.abs(s.focus)*2);
    const mix=s.spreadOn&&!s.ideal?(.03+.01*s.wd)*E**1.3*[1,.6,2.7][s.channel]:0;
    return {diameter,mix,I,sp,count:I*s.dwell/.1602176634*[.13,.17,.12][s.channel]}
 }
 register('coupling','整条链路，哪个环节限制细节？',47,'从电子源、会聚角和样品共同推演探针、计数和图像。',[
  knob.source,['variable','能散',['随电子源','自定义']],['spread','能量展宽',.1,3,1,.1,' eV',s=>s.variable],
  knob.energy,knob.aperture,knob.wd,knob.focus,knob.channel,knob.dwell,
  ['spreadOn','信号扩散',['忽略','计入'],1],['withNoise','计数起伏',['忽略','计入'],1],['ideal','图像',['当前条件','理想参照']]
 ],(g,s)=>{
   const [a,b]=g.split(),{I,mix,sp,count,diameter}=recipe(s),rng=randomSource(80);
   const [x,y,w,h]=g.panel(a,'同一中心 · 探针与信号','橙色探针 · 青色有效来源');
   const total=Math.hypot(mix,diameter);
   const scale=Math.min(w,h)/Math.max(30,total*1.6);
   for(let i=0;i<650;i++){
      const t=tau*rng(),r=scale*Math.sqrt(-2*Math.log(1-rng()))/2.355;
      const c=Math.cos(t)*r,v=Math.sin(t)*r;
      for(const [width,color] of [[total,T],[diameter,B]])g.dot(x+w/2+c*width,y+h/2+v*width,1.3,color+'aa')
   }
   const sigma=Math.max(.3,total/2.355);
   const row=Array.from({length:120},(_,i)=>{
     let sum=0,weight=0;
     for(let j=-60;j<=60;j++){
       const f=Math.exp(-.5*sq(j/sigma));
       weight+=f;sum+=f*(Math.abs(Math.abs(i+j-60)-7)<4?.84:.15);
     }
     return sum/weight
   });
   const im=pixels(120,64,(i,j)=>row[i]+(s.ideal||!s.withNoise?0:(rng()+rng()+rng()-1.5)*2*Math.sqrt(row[i]/Math.max(.001,count))));
   const [u,v,W,H]=g.panel(b,'模拟细线 · 1 nm / 格','曲线为噪声前的期望灰度');
   g.image([u,v,W,H*.63],im,false);g.graph([u,v+.67*H,W,.32*H],t=>row[Math.round(t*119)],T);
   return `能散 ${fixed(sp,2)} eV → 估计束流 ${fixed(I,1)} pA → 探针 ${fixed(diameter,2)} nm → 合成宽度 ${fixed(total,2)} nm。参考检测计数 ${fixed(count,1)} / 点。`
 },{limit:'固定线距 14 nm。束流按源系数和会聚角平方估计，源像、衍射、球差、色差、离焦与通道展宽取平方和开根，用高斯核模糊后加计数起伏。参数为教学假设。理想参照只保留图形和采样。'});
 return {einzel,airyTable,recipe}
})();

'use strict';
(()=>{
 const {T,B,P,C,G,M,R,fixed,pixels,sq,tau,rad}=Studio;
 const labels=['ET · SE','镜筒内 SE','环形 BSE','分段差','高角 BSE','低角 BSE','低损失 BSE','EDS','EBSD','CL','EBIC','吸收电流'];
 const sample=(x,y)=>{
  const region=x-.49+.09*Math.sin(10*y),dist=Math.hypot(x-.32,y-.33),pit=Math.hypot(x-.68,y-.68);
  const edge=Math.exp(-Math.abs(region)/.025),m=region>=0?.72:.34;
  const A=Math.exp(-sq(dist/.15)),H=Math.exp(-sq(pit/.115));
  const slope=clamp(7*(x-.32)*A-9*(x-.68)*H,-.55,.55);
  const fine=Math.exp(-sq((dist-.15)/.013))+Math.exp(-sq((pit-.115)/.012));
  return [m,A,H,edge,slope,fine,region]
 };
 function modalities(x,y){
  const [m,A,H,e,s,f,z]=sample(x,y);
  return [.28+.36*A-.24*H+.38*s+.2*f+.14*e,.24+.29*A-.21*H+.4*f+.21*e,m+.09*f,.5+.8*s,m+.04*f,m+.31*s+.19*f,m+.16*f,
   .47+.41*Math.tanh(z*13),z<0?[.84,.48,.26]:[.18,.62,.82],.32+.55*A+.41*(z>0)-.34*e,.74-.58*e-.38*H,.84-.5*m-.27*A+.25*H];
 }
 let bounds;
 register('channels','同一样品的十二个通道',59,'移动十字，逐通道追踪同一处晶界、颗粒和孔洞。',[
   ['mode','显示',['全通道','两路对照']],['one','通道 A',labels,0,s=>s.mode],['two','通道 B',labels,2,s=>s.mode],
   ['px','横向位置',0,100,41,1,'%'],['py','纵向位置',0,100,43,1,'%']
 ],(g,s)=>{
   const images=s.memo('multi',[],()=>Array.from({length:12},(_,i)=>pixels(122,96,(x,y)=>modalities(x/121,y/95)[i])));
   const ids=s.mode?[s.one,s.two]:labels.map((_,i)=>i),cols=s.mode?(g.w<430?1:2):g.w<630?3:4;
   const rows=ids.length/cols,w=(g.w-16)/cols,h=(g.h-34)/rows;
   g.text(12,15,'模拟 · 同一视场',M,'left',11);
   bounds=[];
   ids.forEach((k,i)=>{
     const x=i%cols*w+8,y=Math.floor(i/cols)*h+26;
     const area=g.image([x+4,y+2,w-8,h-23],images[k]);bounds.push(area);
     const [u,v,a,b]=area;
     g.clip(area,()=>g.cross(u+s.px/100*a,v+s.py/100*b,Math.max(3,Math.min(8,a*.08)),B));
     g.text(x+w/2,y+h-10,labels[k],C,'center',g.w<500?11:12,w-3)
   });
   const vals=modalities(s.px/100,s.py/100);
   const show=k=>k===8?(vals[k][0]>.5?'取向 A':'取向 B'):fixed(clamp(vals[k],0,1),2);
   return s.mode?labels[s.one]+' '+show(s.one)+'　·　'+labels[s.two]+' '+show(s.two):
   '十字处　BSE '+show(2)+'　EDS '+show(7)+'　'+show(8)+'　CL '+show(9)+'　EBIC '+show(10)+'。';
 },{touch:(x,y)=>{for(const [u,v,a,b] of bounds)if(x>=u&&x<=u+a&&y>=v&&y<=v+b)return {px:(x-u)/a*100,py:(y-v)/b*100}},hint:'轻点任意通道，十字同步定位。',limit:'假想异质材料的同位置合成图。地形、材料分区、取向、发光及载流子响应分别建模。读数为相对显示强度。实际设备、样品和采集条件未必允许十二路同时观测。'});
 function disturb(s,k){
  const rng=randomSource(16+k);
  const w=176,h=138;
  const frame=scanFrame({...instrumentDefault,sample:s.sample,focus:s.focus,stigma:s.angleX,angle:s.angleY,kv:s.energy,channel:s.channel,current:500,dwell:8},w,h,0);
  return pixels(w,h,(x,y)=>{
   const u=Math.sin(tau*(y/h*3.5*(s.speed??1)+k/9))*s.vib;
   const q=s.charge*Math.exp(-sq((x/w-.55)*5)-sq((y/h-.42)*5));
   const i=clamp(Math.round(x+u+q*6+s.drift*(k+y/h)),0,w-1);
   return frame.trace(i,y).signal+(rng()+rng()+rng()-1.5)*s.noise+.72*q+s.stripes*.08*Math.cos(.57*y)
  })
 }
 register('faults','复合异常与排查',51,'在同一片视野叠加扰动，再逐项关掉核对。',[
   knob.sample,knob.channel,knob.energy,knob.focus,['angleX','像散 X',-3,3,1.6,.1],['angleY','像散 Y',-3,3,.4,.1],
   ['vib','振幅',0,8,2,.2,' px'],['noise','噪声',0,.4,.1,.01],['charge','荷电',0,1,.6,.1],['drift','漂移',0,1,.4,.1],['stripes','干扰条纹',0,1,0,.1],
   ['isolate','暂时关闭',['保留全部','振动','荷电','噪声','像散','漂移','全部异常']]
 ],(g,s)=>{
  const [a,b]=g.split(.5),j=Math.floor(s.t*9);
  const q={...s,...[{}, {vib:0},{charge:0},{noise:0},{angleX:0,angleY:0},{drift:0},{angleX:0,angleY:0,focus:0,drift:0,charge:0,noise:0,vib:0,stripes:0}][s.isolate]};
  const cfg=v=>[v.sample,v.channel,v.energy,v.focus,v.angleX,v.angleY,v.vib,v.noise,v.charge,v.drift,v.stripes];
  const ideal={...s,angleX:0,angleY:0,focus:0,vib:0,noise:0,charge:0,drift:0,stripes:0};
  const img=s.memo('ideal',cfg(ideal),()=>disturb(ideal,0));
  const now=s.memo('faults',[...cfg(q),j],()=>disturb(q,j));
  g.image(g.panel(a,'模拟 · 无附加干扰','保留原有样品和通道响应'),img);
  g.image(g.panel(b,'模拟 · 第 '+(j+1)+' 帧','当前条件'),now);
  return '实际生效　振幅 '+fixed(q.vib)+' px，荷电 '+fixed(q.charge)+'，噪声 '+fixed(q.noise,2)+'，像散幅度 '+fixed(Math.hypot(q.angleX,q.angleY))+'。'
 },{time:'十帧',limit:'沿用虚拟电镜的探针模糊与样品场，附加周期位移、漂移、局部电场和噪声。只改一个因素时保持相同的随机序列，便于判断贡献。'});
 const defectNames=['像散','振动','荷电','随机噪声','缓慢漂移'];
 const combos=defectNames.flatMap((_,i)=>defectNames.map((_,j)=>[i,j]).filter(([i,j])=>i<j));
 const examOrder=[3,6,0,8,9,2,5,7,4,1];
 register('blind','未知视场诊断',51,'锁定同一区域，选择一项干预，找出同时存在的两个原因。',[
   ['case','未知视场',examOrder.map((_,i)=>'视场 '+pad(i+1))],
   ['intervention','对照',['保持原状','补偿像散','改变行周期','泄放电荷','增加计数','校正漂移','改变焦面']],
   ['first','推测一',['待定',...defectNames]],['second','推测二',['待定',...defectNames]],['reveal','检验',['继续观察','提交并揭晓']]
 ],(g,s)=>{
   const [left,right]=g.split();
   const active=combos[examOrder[s.case]],t=Math.floor(s.t*12);
   const config={sample:s.case%2?2:0,focus:.8,angleX:0,angleY:0,energy:5,channel:0,vib:0,noise:0,charge:0,drift:0,stripes:0};
   const keys=['angleX','vib','charge','noise','drift'];
   for(const i of active)config[keys[i]]=[2.35,4,.85,.24,.95][i];
   const patch=[{}, {angleX:0},{speed:.48},{charge:0},{noise:config.noise/3},{drift:0},{focus:-.8}][s.intervention];
   g.image(g.panel(left,'模拟 · 初始帧','固定参考'),s.memo('initial',[s.case],()=>disturb(config,0)));
   g.image(g.panel(right,'模拟 · 当前帧 '+(t+1),'只改变一个条件'),s.memo('now',[s.case,t,s.intervention],()=>disturb({...config,...patch},t)));
   const score=new Set([s.first-1,s.second-1].filter(i=>active.includes(i))).size;
   if(s.reveal)return '命中 '+score+' / 2。本题叠加了'+active.map(i=>defectNames[i]).join('和')+'。切换对照，检查哪个异常仍然保留。';
   return s.first&&s.first===s.second?'两个推测相同。可以保留一项待定。':'先看是否有整帧移动、波浪边缘、局部亮变或颗粒拉长。提交前可以任意切换对照。';
 },{time:'回放',start:0,limit:'每题由预设的两个干扰合成，题号固定，便于回访。同一个现象在真实仪器上可能有更多成因。时间轴分为十三个离散时刻。',note:true});
 const ideals=['源尺寸','能散','球差','像散','衍射','散射','漂移','噪声','采样'];
 register('design','设计自己的电镜',16,'从理想极限逐项恢复误差，在细节、景深和计数之间取舍。',[
 ['task','设计目标',['精细线条','弱信号','大起伏']],knob.source,['lenses','聚光镜级数',1,3,2],
 knob.aperture,knob.energy,knob.wd,['objective','物镜',['常规','浸没','校正']],['scan','偏转',['单级','双级'],1],knob.channel,
 ['vac','环境',['高真空','低真空']],['stage','台面',['平移','五轴']],
 ['ideal','限制项',['全部开启','理想极限','自选组合'],0],
 ...ideals.map((name,i)=>['factor'+i,name,['忽略','计入'],1,s=>s.ideal===2])
 ],(g,s)=>{
  const [a,b]=g.split(.44);
  const box=g.panel(a,'镜筒配置','金色光阑 · 青色透镜');
  const v=g.view(box,s.yaw,s.pitch,3.5,6);
  v.band(.52,-2.8,.54,.08,'#ae7a53');
  for(let i=0;i<s.lenses;i++)v.band(.88,-1.87+i*.56,.27,.29,'#4e9c9a');
  v.band(1.08,-.21,.1,.03+s.aperture*.032,'#bd8a4c');
  for(let i=0;i<=s.scan;i++)v.band(.67,.2+.32*i,.19,.35,'#5981ae');
  v.band(.94,.98,.45,.28,'#809db1');v.band(1.45,2.02+s.wd*.03,.16,0,'#4a7b85');
  for(let k=-4;k<=4;k++)v.line3([k*.065,0,-2.4],[0,0,2.02+s.wd*.03],B,1);
  const f=i=>s.ideal===2?s['factor'+i]:s.ideal===0?1:0;
  const a0=s.aperture,E=s.energy;
  const I=designCurrent(s);
  const terms=[f(0)*[11,6,1.4,2.5][s.source]/s.lenses,f(1)*a0*gunSpecs[s.source][3]/E,
   f(2)*.0025*a0**3*[1,.62,.1][s.objective]*(s.wd/8),f(3)*1.5,f(4)*24/Math.sqrt(E)/a0,
   f(5)*(.02+.04*s.vac)*E**1.6*(s.channel===2?3:1),f(6)*.9,f(7)*12/Math.sqrt(I),f(8)*1.5];
  const effective=Math.hypot(...terms.filter((v,i)=>i!==7));
  const scene=g.panel(b,'限制项 · 相对影响','分项已缩放，用于比较趋势');
  const [x,y,w,h]=scene;
  const max=Math.max(1,...terms);
  terms.forEach((t,i)=>{
    const Y=y+(i+.5)*h/9;
    g.text(x,Y,ideals[i],M,'left',11);
    g.rect(x+49,Y-3,(w-53)*t/max,6,t===max?B:T,3)
  });
  const aim=[`等效展宽 ${fixed(effective,2)} nm`,`期望收集 ${fixed(I*[.2,.28,.14][s.channel]*6.24,0)} 个事件/µs`,`按 10 nm 容许模糊估计景深 ${fixed(10/a0,2)} µm`];
  return aim[s.task]+'。估计束流 '+fixed(I)+' pA，'+(s.scan?'双级可调支点':'单级偏转')+'，'+(s.stage?'可倾转':'仅平移')+'。'+(max>1?'本次重点检查'+ideals[terms.indexOf(max)]+'。':'')
 },{rotate:true,limit:'虚拟选型使用假设系数。噪声用独立计数趋势，排除在宽度合成之外。其他限制项折算为等效尺度。理想极限用于思想实验，不代表仪器可以绕过衍射、采样或统计规律。'});
 const unknown=[
  ['地形与材料','换收集方向','方向反转后，坡面明暗换边，平面产额图保持。'],
  ['晃动来源','检查独立台面记录','同一相对运动可由束偏转或台面振动产生。独立记录提供新的证据。'],
  ['椭圆颗粒','跨过焦面','真实椭圆方向保持，二重像散模拟的主轴转过直角。'],
  ['孔洞与拉脱','查看制样前记录','原有孔在制样前可见。颗粒拉脱的位置原先有实体。'],
  ['元素来自哪里','查看截面','表面成分与下层基底可贡献相近的平面信号。'],
  ['真假条纹','提高采样率','欠采样时产生的粗纹在独立密采样中消失。'],
  ['裂纹与损伤','查照射历史','原始裂纹在首帧已经出现，束致裂纹随照射形成。']
 ];
 register('mystery','两张相同的图',52,'用一条额外证据区分两种可能解释。',[
  ['case','未知样品',unknown.map(r=>r[0])],['reveal','观察',['只看首帧','追加证据','揭示解释']]
 ],(g,q)=>{
  const boxes=g.split(.5),k=q.case;
  for(let j=0;j<2;j++){
    const extra=q.reveal>0,different=extra&&j===1;
    const [x,y,w,h]=g.panel(boxes[j],j?'模拟 · 样品乙':'模拟 · 样品甲',extra?unknown[k][1]:'同一个观测量');
    const canvas=q.memo('mystery'+j,[k,extra],()=>pixels(176,140,(i,m)=>{
     const u=i-88,v=m-70,r=Math.hypot(u,v);
     const grain=.012*Math.sin(i*m);
     let z=.4;
     if(k===0)z=.48+.36*(extra&&!different?-1:1)*u/19*Math.exp(-sq(r/33));
     if(k===1)z=extra?(Math.abs(v-(different?25*Math.sin(i/15):0))<2?.85:.13):(Math.sin((i+8*Math.sin(m*.18))*.16)>0?.78:.21);
     if(k===2)z=.15+.7*Math.exp(-sq(u/(different?16:32))-sq(v/(different?32:16)));
     if(k===3)z=r<23?(different?.85:.11):.53;
     if(k===4)z=extra?(Math.abs(u)<35&&Math.abs(v-(different?25:-25))<16?.8:.21):(r<35?.8:.21);
     if(k===5)z=.55+.34*Math.cos(tau*i*(different?19:3)/176);
     if(k===6)z=!different&&Math.abs(u-10*Math.sin(m*.09)-4*Math.sin(m*.41))<2?.04:.61;
     return z+grain
    }));
    g.image([x,y,w,h],canvas);
  }
  return q.reveal===0?'两幅首帧逐像素相同。先在下方写出预测，再选择追加证据。':q.reveal===1?'已追加「'+unknown[k][1]+'」。还有什么无法断定？':unknown[k][2]
 },{limit:'人为构造的等价观测，不对应实测样品。每题只允许两种候选机制，揭示答案说明如何进一步验证。',note:true});
})();
