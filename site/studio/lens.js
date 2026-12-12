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
