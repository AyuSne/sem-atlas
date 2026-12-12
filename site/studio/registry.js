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
