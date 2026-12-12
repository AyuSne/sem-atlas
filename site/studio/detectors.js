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
