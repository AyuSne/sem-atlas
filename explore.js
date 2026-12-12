'use strict';
const stops=[
 ['电子枪','电子从哪里来？','加热让钨丝中更多电子越过表面势垒。杯极约束发射范围，带孔阳极与阴极间的电场把电子加速。','gun',13,3.26],
 ['聚光镜','怎样把电子束变细？','线圈与极靴在中心孔里建立磁场。透镜改变电子的行进方向，把电子源的像缩小。光阑筛掉部分大角度电子。','lens',19,1.53],
 ['偏转线圈','电子束怎样找到下一格？','两组相互垂直的偏转磁场控制扫描方向。每扫完一行，电子束就回到下一行的起点。','scan',25,.15],
 ['物镜','为什么调焦能让细节出现？','改变励磁会改变电子会聚的位置。尽量让最小束斑落在样品面上，减少邻近结构的信号混合。','aberration',20,-1.03],
 ['样品台','电子打到样品后呢？','台面定位样品。电子在材料中散射，能激发二次电子和特征 X 射线。一部分入射电子还会返回表面。','scatter',29,-2.84],
 ['探测器','电子飞散了，图像怎么拼起来？','侧面的探测器收集信号。扫描时钟指定写入位置，读数决定灰度。一个像素能混入附近许多位置的信息。','signal',33,-2.05]
];
function explore(key){
 const start=Number(key||store.read('stop',0));
 let active=Number.isInteger(start)&&stops[start]?start:0,cut=true,playing=!reduced.matches;
 main.innerHTML=`<div class="explorer">
 <div class="expIntro"><h1>扫描电子显微镜</h1><p>跟随一束电子，从灯丝走到样品表面。点选剖面中的部件，看看它怎样参与成像。</p>
 <div class="row">${jump('#learn/'+(store.read('last',1)),store.read('last')?'继续学习':'开始第一课')}${jump('#scope','试用虚拟电镜','ghost','ScanLine')}</div></div>
 <div id="machine"><canvas tabindex="0" aria-label="三维扫描电镜剖面。拖动或用方向键旋转，加减键缩放，Home 复位。"></canvas>
 <div class="callouts">${stops.map(([name],i)=>`<button data-stop="${i}" class="option tag ${i%2?'right':'left'}">${name}</button>`).join('')}</div>
 <div class="sceneBar">${tool('flight','暂停电子','Pause')}<button id="cut" aria-pressed="true">${icon('Box')}剖面</button>${tool('less','缩小','Minus')}${tool('more','放大','Plus')}${tool('restore','恢复视角','RotateCcw')}</div></div>
 <div class="expInfo">
 <div class="between"><div class="row"><span id="stopNumber"></span><strong id="stopName"></strong></div><div class="row">${tool('previousStop','上一个部件','ChevronLeft')}${tool('nextStop','下一个部件','ChevronRight')}</div></div>
 <div id="infoText" aria-live="polite"><div id="stopCopy"></div><div class="row"><a id="stopLab">${icon("FlaskConical",17)}观察实验</a><a id="stopRead">${icon("BookOpen",17)}读懂原理</a></div></div></div></div>`;
 const root=$('#machine');
 let view;
 function refresh(i){
   active=(i+stops.length)%stops.length;
   store.set('stop',active);
   selectIn(root,'stop',active);
   const [name,q,answer,labId,lesson]=stops[active];
   $('#stopNumber').textContent=pad(active+1)+' / 06';
   $('#stopName').textContent=name;
   $('#stopLab').href='#lab/'+labId;
   $('#stopRead').href='#learn/'+lesson;
   const copy=$('#stopCopy');
   copy.innerHTML='<h2>'+q+'</h2><p>'+answer+'</p>';
   animate(copy,[{opacity:.82,transform:'translateY(3px)'},{opacity:1,transform:'none'}]);
   view?.focus(active);
 }
 choices(root,'stop',v=>refresh(+v));
 $('#previousStop').onclick=()=>refresh(active-1);
 $('#nextStop').onclick=()=>refresh(active+1);
 function togglePlay(){
  const name=playing?'暂停电子':'播放电子';
  $('#flight').innerHTML=icon(playing?'Pause':'Play');$('#flight').setAttribute('aria-label',name);$('#flight').title=name;
  view?.request();
 }
 $('#flight').onclick=()=>{playing=!playing;togglePlay()};
 $('#cut').onclick=()=>{cut=!cut;$('#cut').setAttribute('aria-pressed',cut);view?.section(cut)};
 $('#less').onclick=()=>view?.scale(.85);
 $('#more').onclick=()=>view?.scale(1.18);
 $('#restore').onclick=()=>view?.restore();
 listen(reduced,'change',()=>{if(reduced.matches){playing=false;togglePlay()}});
 const fallback=()=>{
   root.classList.add('flat');
   root.querySelector('canvas').hidden=true;
   root.insertAdjacentHTML('afterbegin','<img src="optics/previews/lens.png" alt="当前环境使用电磁透镜预览，仍可选择六个部件阅读">');
 };
 try{view=makeColumn(root,()=>playing,refresh)}catch{fallback()}
 togglePlay();refresh(active);
}
function makeColumn(root,isPlaying,pick){
 const T=THREE, canvas=$('canvas',root);
 const ren=new T.WebGLRenderer({canvas,alpha:true,antialias:true,powerPreference:'low-power'});
 const scene=new T.Scene(),camera=new T.OrthographicCamera(-5,5,5,-5,.1,80);
 const model=new T.Group(),shell=new T.Group();scene.add(model);model.add(shell);
 scene.add(new T.HemisphereLight(0xf3fbff,0x93abc4,1.56));
 function light(col,str,x,y,z){
   const l=new T.DirectionalLight(col,str);l.position.set(x,y,z);scene.add(l);
 }
 light(0xfff2da,2,-6,8,6);light(0xaccfff,2,5,3,-5);light(0xe3f9ff,.6,1,-2,5);
 const steel=0x97aab8,brushed=0xd4dbdf,dark=0x344959,black=0x1c303e,bronze=0xb6511e,copper=0xf19042,teal=0x078278;
 const mats=new Map();
 function mesh(geo,color,i,parent=model){
   if(!mats.has(color))mats.set(color,new T.MeshPhongMaterial({color,side:T.DoubleSide,specular:0x607382,shininess:41}));
   const m=new T.Mesh(geo,mats.get(color));parent.add(m);return m;
 }
 const tau=Math.PI*2;
 function lathe(points,color,i,full=false){
  const verts=points.map(([x,y])=>new T.Vector2(x,y));
  const closed=verts.concat(verts[0]);
  if(full)return mesh(new T.LatheGeometry(closed,64),color,i);
  const edge=1.05;
  mesh(new T.LatheGeometry(closed,74,edge,tau-2*edge),color,i);
  mesh(new T.LatheGeometry(closed,38,-edge,2*edge),color,i,shell);
  for(const sign of [1,-1]){
    const face=mesh(new T.ShapeGeometry(new T.Shape(verts)),color,i);
    face.rotation.y=sign*edge-Math.PI/2;
  }
 }
 function band(i,y,r,h,c,inner=r*.66,full=false){
  const d=h/2;
  lathe([[inner,y-d],[r,y-d],[r,y+d],[inner,y+d]],c,i,full);
 }
 function cylinder(i,x,y,z,r,h,color,rz=0){
  const m=mesh(new T.CylinderGeometry(r,r,h,32),color,i);m.position.set(x,y,z);m.rotation.z=rz;return m;
 }
 function flange(i,y,r){
  band(i,y,r,.145,brushed);
  band(i,y-.079,r-.03,.028,black);
  for(let k=0;k<12;k++){
    const a=k*tau/12;
    if(Math.cos(a)>.49)continue;
    cylinder(i,(r-.125)*Math.sin(a),y+.08,(r-.125)*Math.cos(a),.052,.065,dark);
  }
 }
 band(0,3.05,.80,1.3,steel,.66);
 band(0,3.93,.46,.41,brushed,.1);
 for(let j=0;j<4;j++)band(0,3.8+j*.105,.55,.07,steel,.2);
 flange(0,3.72,.94);flange(0,2.43,.97);
 for(const s of [-1,1]){
  cylinder(0,.24*s,3.55,0,.052,.39,bronze);
  cylinder(0,.13*s,3.19,0,.034,.405,copper,-s*.64);
 }
 lathe([[.14,2.91],[.42,2.91],[.42,3.38],[.35,3.38],[.35,3.01],[.14,2.96]],dark,0);
 band(0,2.62,.67,.1,brushed,.11);
 function lens(i,y,r,h){
   band(i,y,r,h,dark,r-.14);
   for(let j of [-1,1]){
    band(i,y+j*(h/2-.08),r-.12,.16,steel,.32);
    lathe([[.14,y+j*.065],[.31,y+j*.065],[.56,y+j*(h/2-.14)],[.16,y+j*(h/2-.14)]],brushed,i);
   }
   for(let k=0;k<10;k++){
    const q=(h-.36)/10;
    band(i,y+(k-4.5)*q,r-.18,q*.98,k%2?bronze:copper,.58);
   }
   for(let k=0;k<4;k++)band(i,y+(k-1.5)*.16,r+.035,.09,steel,r);
   flange(i,y+h/2,r+.13);flange(i,y-h/2,r+.13);
 }
 lens(1,1.54,1.04,1.49);
 band(2,.16,.84,1.17,steel,.72);
 for(let j=0;j<2;j++){
  band(2,.43-j*.52,.68,.4,black,.28);
  for(let k=0;k<4;k++)band(2,.31-j*.52+k*.079,.69,.045,copper,.375);
 }
 lens(3,-.97,1.26,1.23);
 lathe([[.16,-1.55],[1.22,-1.55],[.55,-2.12],[.17,-2.12]],steel,3);
 band(3,-2.13,.56,.08,black,.17);
 band(4,-2.85,2.17,2.43,steel,2.02);
 flange(4,-1.69,2.32);flange(4,-4,2.32);
 for(let j of [-1,1]){
  cylinder(4,2.2*j,-3.28,-.13,.49,.58,dark,Math.PI/2);
  cylinder(4,2.48*j,-3.28,-.13,.55,.13,brushed,Math.PI/2);
 }
 for(const [y,r,h,c] of [[-3.87,1.52,.3,dark],[-3.58,1.24,.27,steel],[-3.36,.82,.19,black],[-3.18,.43,.28,steel],[-3,.95,.12,brushed],[-2.92,.78,.06,teal]])
   cylinder(4,0,y,0,r,h,c);
 for(let j=0;j<6;j++){
   cylinder(5,1.25+j*.28,-2.45+j*.074,.14,[.25,.28,.29,.31,.3,.31][j],.285,[teal,dark,steel,brushed,dark,steel][j],-1.31);
 }
 // 合并固定结构，剖切外壳独立显示。
 for(const group of [model,shell]){
   const batch=new Map();
   for(const part of [...group.children]){
     if(!part.isMesh)continue;
     part.updateMatrix();const geo=part.geometry.index?part.geometry.toNonIndexed():part.geometry;
     geo.applyMatrix4(part.matrix);
     const key=part.material;
     if(!batch.has(key))batch.set(key,{xyz:[],normals:[]});
     const b=batch.get(key);
     for(const val of geo.attributes.position.array)b.xyz.push(val);
     for(const val of geo.attributes.normal.array)b.normals.push(val);
     group.remove(part);geo.dispose();part.geometry.dispose();
   }
   for(const [mat,b] of batch){
     const g=new T.BufferGeometry();
     g.setAttribute('position',new T.Float32BufferAttribute(b.xyz,3));g.setAttribute('normal',new T.Float32BufferAttribute(b.normals,3));
     group.add(new T.Mesh(g,mat));
   }
 }
 shell.visible=false;
 const beam=new T.Group();model.add(beam);
 function path(points,color,opacity){
   const geometry=new T.BufferGeometry().setFromPoints(points.map(p=>new T.Vector3(...p)));
   beam.add(new T.Line(geometry,new T.LineBasicMaterial({color,transparent:true,opacity})));
 }
 const stations=[[3.04,.041],[2.65,.026],[2.27,.11],[1.54,.13],[1.0,.055],[.81,.015],[-.1,.092],[-.97,.115],[-1.95,.069],[-2.89,0]];
 for(let k=0;k<24;k++){
   const x=Math.sin(k*tau/24),z=Math.cos(k*tau/24);
   path(stations.map(([y,r])=>[r*x,y,r*z]),0xffb742,.42);
 }
 for(let i=0;i<7;i++){
   const pts=[];
   for(let k=0;k<=30;k++){
    const t=k/30;pts.push([1.14*t,-2.89+.4*t+(.1+.12*i)*Math.sin(t*Math.PI),.13*t+.05*i*Math.sin(t*Math.PI)]);
   }
   path(pts,0x30ead1,.77);
 }
 const dots=new Float32Array(120*3),geo=new T.BufferGeometry();
 geo.setAttribute('position',new T.BufferAttribute(dots,3));
 const particles=new T.Points(geo,new T.PointsMaterial({color:0xfff1a1,size:2.6,sizeAttenuation:false}));
 particles.frustumCulled=false;beam.add(particles);
 const positionRing=new T.Mesh(new T.TorusGeometry(1,.012,8,90),new T.MeshBasicMaterial({color:0x08ac98}));
 positionRing.rotation.x=Math.PI/2;model.add(positionRing);
 const labels=$$('.tag',root);
 let yaw=-.32,pitch=.17,zoom=1,dest=3.26,current=dest,w=0,h=0,handle=0,clock=0,last=0,dirty=true,drag,focus=0;
 let visible=true;
 function request(){if(visible&&!handle&&!document.hidden&&!life.signal.aborted)handle=requestAnimationFrame(frame)}
 function resize(){
   w=canvas.clientWidth;h=canvas.clientHeight;if(!w||!h)return;
   ren.setPixelRatio(Math.min(devicePixelRatio,1.65));ren.setSize(w,h,false);
   dirty=true;request();
 }
 function frame(now){
   handle=0;
   if(!visible||!w||!h||document.hidden)return;
   const dt=Math.min(60,now-last);last=now;
   if(dirty){
    const half=Math.max(4.85,4.05*h/w)/zoom;
    camera.left=-half*w/h;camera.right=-camera.left;camera.top=half;camera.bottom=-half;
    camera.position.set(16*Math.sin(yaw)*Math.cos(pitch),16*Math.sin(pitch),16*Math.cos(yaw)*Math.cos(pitch));camera.lookAt(0,0,0);camera.updateProjectionMatrix();camera.updateMatrixWorld();
    const edgeY=[4,4];
    labels.forEach((el,i)=>{
     const p=new T.Vector3(i===5?1.84:0,stops[i][5],0).project(camera);
     const width=el.offsetWidth;
     const x=i%2?Math.min(w-width-4,w*.5+w*.255):Math.max(4,w*.5-w*.255-width);
     const spacing=el.offsetHeight+8;
     const y=clamp((.5-p.y/2)*h-el.offsetHeight/2,edgeY[i%2],h-spacing*(3-Math.floor(i/2)));
     edgeY[i%2]=y+spacing;
     el.style.transform=`translate(${x}px,${y}px)`;
     el.style.setProperty('--leader',Math.max(6,w*.255-[.68,.96,.7,1.15,.85,1.72][i]*h/half/2)+'px');
    });
    dirty=false;
   }
   if(isPlaying())clock+=dt*.0005;
   for(let j=0;j<120;j++){
    let y=3.04-((j/120+clock)%1)*5.93,k=1;
    while(k<stations.length-1&&stations[k][0]>y)k++;
    const [top,r]=stations[k-1],[bot,r2]=stations[k];
    const radius=(r+(r2-r)*(top-y)/(top-bot))*(.42+.57*(j%7)/6);
    dots[j*3]=Math.sin(j*5)*radius;dots[j*3+1]=y;dots[j*3+2]=Math.cos(j*5)*radius;
   }
   geo.attributes.position.needsUpdate=true;
   current=reduced.matches?dest:current+(dest-current)*(1-Math.exp(-dt/63));
   positionRing.position.y=current;
   positionRing.scale.setScalar([.91,1.23,.98,1.42,1.1,2.38][focus]);
   ren.render(scene,camera);
   if(isPlaying()||Math.abs(current-dest)>.003)request();
 }
 const scale=f=>{zoom=clamp(zoom*f,.72,1.48);dirty=true;request()};
 const restore=()=>{yaw=-.32;pitch=.17;zoom=1;dirty=true;request()};
 listen(canvas,'pointerdown',e=>{drag={x:e.clientX,y:e.clientY,yaw,pitch};canvas.setPointerCapture(e.pointerId)});
 listen(canvas,'pointermove',e=>{
  if(!drag)return;
  yaw=drag.yaw-(e.clientX-drag.x)*.008;pitch=clamp(drag.pitch+(e.clientY-drag.y)*.006,-.64,.69);dirty=true;request();
 });
 listen(canvas,'lostpointercapture',()=>drag=null);
 listen(canvas,'pointerup',e=>{
  if(!drag||Math.hypot(e.clientX-drag.x,e.clientY-drag.y)>6)return;
  const r=canvas.getBoundingClientRect(),u=(e.clientX-r.left)/w-.5,v=(e.clientY-r.top)/h;
  if(Math.abs(u)*w>h*.26)return;
  const y=(1-v*2)*camera.top/Math.cos(pitch);
  pick(y>2.37?0:y>.8?1:y>-.36?2:y>-1.94?3:u>0.07&&y>-2.85?5:4);
 });
 listen(canvas,'keydown',e=>{
  const acts={ArrowLeft:()=>yaw+=.15,ArrowRight:()=>yaw-=.15,ArrowUp:()=>pitch=clamp(pitch+.12,-.64,.69),ArrowDown:()=>pitch=clamp(pitch-.12,-.64,.69),Home:restore,'+':()=>scale(1.1),'-':()=>scale(.9)};
  if(Object.hasOwn(acts,e.key)){e.preventDefault();acts[e.key]();dirty=true;request()}
 });
 listen(canvas,'wheel',e=>{if(e.ctrlKey||document.activeElement===canvas){e.preventDefault();scale(Math.exp(-e.deltaY*.001))}},{passive:false});
 const visibility=new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;request()});
 visibility.observe(canvas);onEnd(()=>visibility.disconnect());
 listen(document,'visibilitychange',request);watch(canvas,resize);resize();
 onEnd(()=>{cancelAnimationFrame(handle);scene.traverse(o=>{o.geometry?.dispose();o.material?.dispose()});ren.dispose();ren.forceContextLoss()});
 return {request,scale,restore,section:v=>{shell.visible=!v;request()},focus:i=>{focus=i;dest=stops[i][5];request()}};
}
