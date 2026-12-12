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
