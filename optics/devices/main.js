'use strict';
const workbench=(()=>{
 const app={};
 const {clamp,fix,D}=Lab;
 const inFrame=parent!==window;
 if(inFrame)document.body.classList.add('framed');
 const memory=new Map();
 let playing=null,job=null,savedTimer,lastAction=null,wasReady=false,settled;
 const panel=createPanel(app);
 const save=()=>{
   if(!app.spec)return;
   const key='atlas.device.'+app.spec.id;
   const text=JSON.stringify(app.s);memory.set(key,text);
   try{localStorage.setItem(key,text)}catch{}
 };
 function restored(spec){
   const s=Lab.initial(spec),key='atlas.device.'+spec.id;
   try{
     const saved=JSON.parse(memory.get(key)??localStorage.getItem(key));
     if(!saved)return s;
     for(const {key,lo,hi} of spec.params)if(Number.isFinite(saved[key]))s[key]=clamp(saved[key],lo,hi);
     for(const [key,limit] of [['dx',1],['dy',1],['tilt',30],['loss',.25]])if(Number.isFinite(saved[key]))s[key]=clamp(saved[key],-limit,limit);
     if(saved.magnify===0)s.magnify=0;
     if(Array.isArray(saved.off))s.off=spec.parts.filter(p=>saved.off.includes(p.key)).map(p=>p.key)
   }catch{}
   return s
 }
 function theme(light){
   document.body.classList.toggle('light',light);icon($('#theme i'),light?'moon':'sun');app.stage?.load()
 }
 let light=location.search==='?light';
 if(!location.search)try{light=localStorage.getItem('atlas.theme')==='light'}catch{}
 theme(light);
 function notify(msg){
   $('#notice').textContent=msg;$('#notice').classList.add('show');
   clearTimeout(job);job=setTimeout(()=>$('#notice').classList.remove('show'),2150)
 }
 function manual(){
   const {spec,m}=app,q=manuals[spec.id];
   $('article').innerHTML=`<h3>${q.title}</h3><p>${q.text}</p><h4>观察实验</h4><ol>${q.steps.map(t=>'<li>'+t+'</li>').join('')}</ol><h4>怎样解释读数</h4><p>${q.scope}</p><p>${m.explain}</p>
   <h4>实验台操作</h4><p>鼠标拖动或方向键旋转。滚轮和双指缩放，按住 Shift 拖动可平移。Home 恢复视角，空格控制播放。结构页可拆装部件，追踪页可切换随行和第一视角。测量页可选截面、探针和等值面。对照页可保留一台参照机，也可扫描参数。</p>
   <p>光轴沿 +Z 向下，+X 向右，+Y 朝向观察者。电场用蓝色、磁场用青色，金色为入射电子。轨迹、计算图和剖面来自教学装置。切开外壳、展开与透明显示仅供观察。位置按场景标称尺寸给出，具体仪器结构、时间与定量性能需另行标定。</p>
   <h4>三维设备观察手册</h4><a href="equipment.html#${spec.id}" target="_blank" rel="noopener">阅读本节图文版 ↗</a><a href="../SEM-Atlas-equipment.pdf" download>下载设备卷 · 40 页 PDF</a>
   <h4>原始资料</h4>${q.sources.map(([name,url])=>'<a href="'+url+'" rel="noopener noreferrer" target="_blank">'+name+' ↗</a>').join('')}`;
   $('#manual').showModal();$('#manual').scrollTop=0
 }
 function record(key){
   if(key&&lastAction===key)return;
   app.previous=structuredClone(app.s);lastAction=key;$('#undoBtn').textContent='撤销'
 }
 function release(){lastAction=null;save()}
 function patch(change){
   record();Object.assign(app.s,change);release();refresh()
 }
 function undo(){
  if(!app.previous)return;
  [app.s,app.previous]=[app.previous,app.s];
  $('#undoBtn').textContent=$('#undoBtn').textContent==='重做'?'撤销':'重做';release();refresh()
 }
 function reset(){patch(Lab.initial(app.spec));notify('已恢复标称参数，支持撤销')}
 function pin(){
   app.ref=Lab.solve(app.spec,structuredClone(app.s));
   app.stage.load();panel.sync();notify('已固定左侧，调整右侧参数')
 }
 function swap(){
   if(!app.ref)return;
   record();const s=app.ref.s;
   app.ref=Lab.solve(app.spec,structuredClone(app.s));
   app.s=structuredClone(s);refresh()
 }
 function unpin(){app.ref=null;app.stage.load();panel.sync()}
 function clock(){
   const v=app.v;
   $('#time').value=Math.round(v.t*1000);panel.fill($('#time'));
   $('#phase').textContent=Math.round(100*v.t)+'%';
   if(v.play===playing)return;
   playing=v.play;icon($('#play i'),v.play?'pause':'play');
   $('#play').title=$('#play').ariaLabel=v.play?'暂停':'播放';$('#play').setAttribute('aria-pressed',v.play)
 }
 function capture(){
    const {spec,v,s}=app;
    app.m=Lab.solve(spec,structuredClone(s));const m=app.m;
    if(!Object.hasOwn(m.field(v.xyz),v.quantity))v.quantity=Object.keys(m.field(v.xyz))[0];
    v.track=clamp(v.track,0,Math.max(0,m.tracks.length-1));
    if(m.sampleAt!==undefined&&!v.single){v.t=m.sampleAt;v.play=false}
    if(!m.tracks.length){v.eye=0;v.single=false;$('#stage').classList.remove('onAxis')}
    app.stage.load();
    clearTimeout(settled);
    if(lastAction&&app.spec.params.some(p=>p.key===lastAction&&!p.items)){
      panel.live();
      settled=setTimeout(()=>{if(app.m===m){panel.sync();app.stage.request()}},115)
    }else panel.sync();
    clock();
    clearTimeout(savedTimer);savedTimer=setTimeout(save,170)
 }
 function refresh(){app.stage.queue(capture)}
 function open(id){
    const spec=D[id];
    if(!spec){notify('该设备尚未载入');return}
    clearTimeout(settled);save();clearTimeout(job);$('#notice').classList.remove('show');app.stage.reset();
    app.spec=spec;app.previous=null;app.ref=null;lastAction=null;
    app.s=restored(spec);app.m=Lab.solve(spec,structuredClone(app.s));
    const m=app.m;
    app.v={yaw:spec.yaw,pitch:spec.pitch,zoom:1,t:m.sampleAt??spec.start??.37,pan:[0,0,0],
     explode:0,opacity:1,cut:true,clip:false,cutAz:0,cutEl:0,cutAt:0,spin:false,
     xyz:m.center.slice(),axis:2,plane:spec.plane,probe:false,slice:false,iso:false,level:.32,hover:false,
     quantity:Object.keys(m.field(m.center))[0],single:false,force:true,track:0,eye:0,beam:true,field:true,notes:true,rate:1,play:false};
    document.title=spec.title+' · SEM Atlas';
    $('#title').textContent=spec.title;$('#subtitle').textContent=spec.en;$('#speed').textContent='1×';
    deviceMenu(id,open);
    if(location.hash!=='#'+id)history.replaceState(null,'','#'+id);
    panel.mount();app.stage.load();panel.sync();
    app.stage.face('iso');clock();window.scrollTo(0,0);app.stage.resize();
    if(!motion.matches)$('#title').animate([{opacity:.77},{opacity:1}],{duration:165});
    if(inFrame){
     const announce=()=>parent.postMessage({atlas:'optics',mode:equipmentRoute(id)},'*');
     if(wasReady)announce();else requestAnimationFrame(()=>requestAnimationFrame(announce));
     wasReady=true
    }
 }
 function frame(){
   const {m,v}=app;
   const f=v.single&&Survey.follow(m,v.track,v.t);
   const a=$('#readingBox b'),b=$('#readingBox span');
   let A='',B='';
   if(f){
      A=(f.r.name||({electrons:'电子',input:'入射电子',signal:'信号',secondary:'二次电子',return:'返回电子',light:'光子',positive:'正离子',gas:'气体分子',neutral:'中性粒子',stopped:'拦截电子',lost:'逸出粒子'}[f.r.type]||'载体'))+' '+(v.track+1);
      B='Z '+fix(f.u[2]*(m.nm||1),3)+(m.nm?' nm':' mm')+' · '+(f.r.dest||'追踪中');
      panel.flight()
   }else if(v.probe){
      const q=m.field(v.xyz);
      A=(m.fieldName[v.quantity]||v.quantity)+' '+fix(Survey.scalar(q[v.quantity]),3)+' '+(m.fieldUnit[v.quantity]||'');
      B=v.xyz.map(x=>fix(x*(m.nm||1),2)).join(' · ')+(m.nm?' nm':' mm')
   }else if(m.dynamic){
     [A,B]=m.dynamic(m.drive&&(v.slice||v.iso)?m.sampleAt:v.t)
   }else{
     const first=m.values[0];A=first?first.label+' '+Lab.value(first):'';B=v.explode?'分解示意 · 光路保留装配位置':m.time
   }
   if(a.textContent!==A)a.textContent=A;
   if(b.textContent!==B)b.textContent=B
 }
 app.stage=scopeStage(app);
 Object.assign(app,{open,refresh,frame,pin,unpin,swap,clock,record,release,undo,patch,reset,selectTab:panel.selectTab,syncView:panel.syncView});
 for(const b of $$('button[aria-label]'))b.title=b.ariaLabel;
 for(const b of $$('[data-face]'))b.onclick=()=>app.stage.face(b.dataset.face);
 $('#play').onclick=()=>{const v=app.v;if(!v.play&&v.t>=1)v.t=0;v.play=!v.play;clock();app.stage.request()};
 $('#time').oninput=e=>{app.v.play=false;app.v.t=e.target.value/1000;clock();app.stage.request()};
 $('#spin').onclick=()=>{const v=app.v;v.spin=!v.spin;v.eye=0;panel.syncView();app.stage.face('')};
 $('#speed').onclick=()=>{
    const options=[.05,.1,.25,.5,1,2,4],v=app.v;v.rate=options[(options.indexOf(v.rate)+1)%options.length];$('#speed').textContent=v.rate+'×'
 };
 $('#home').onclick=()=>app.stage.face('iso');
 $('#in').onclick=()=>app.stage.zoom(1.3);$('#out').onclick=()=>app.stage.zoom(1/1.3);
 $('#expand').onclick=()=>{
   const flag=document.body.classList.toggle('focus');
   icon($('#expand i'),flag?'shrink':'expand');$('#expand').ariaLabel=$('#expand').title=flag?'退出专注模式':'专注模式';
   app.stage.resize()
 };
 $('#guide').onclick=$('#readMore').onclick=manual;
 $('#close').onclick=()=>$('#manual').close();
 $('body').onkeydown=e=>{if(e.key==='Escape'&&!$('dialog[open]')&&document.body.classList.contains('focus'))$('#expand').click()};
 $('#theme').onclick=()=>{theme(!document.body.classList.contains('light'));panel.sync()};
 window.addEventListener('message',e=>{if(e.source===parent&&typeof e.data?.atlasLight==='boolean'){theme(e.data.atlasLight);panel.sync()}});
 window.addEventListener('pagehide',save);
 motion.onchange=()=>{if(motion.matches){app.v.play=false;app.v.spin=false;clock();panel.syncView()}};
 open(Object.hasOwn(D,location.hash.slice(1))?location.hash.slice(1):'round');
 return app
})();
