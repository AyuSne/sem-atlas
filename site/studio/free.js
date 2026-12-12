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
