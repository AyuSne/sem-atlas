'use strict';
const Steering=(()=>{
 const {def,PI,tau,deg,clamp,sq,fix,steps,seq,cos,sin,sqrt,max,min,abs,hypot,add,mul,sub,unit,polar,on,offset,spot,part,rms,disk,exp,log,gauss,mean}=Lab;
 function saddle(g,z,R,height,xy=0,color='wire',layers=5){
  const phi=xy?0:PI*.5;
  for(const side of [0,PI]){
    for(let j=0;j<layers;j++){
      const w=.684-j*.057,h=height*(.5-j*.043);
      const point=(v,t)=>polar(R,phi+side+v,z+t);
      const path=[...steps(-w,w,16,v=>point(v,-h)),point(w+.04,-h*.81),point(w+.04,h*.81),...steps(w,-w,16,v=>point(v,h)),point(-w-.04,h*.81),point(-w-.04,-h*.81),point(-w,-h)];
      g.tube(path,min(R*.032,height*.022),color,7)
    }
  }
 }
 function steering(g,z,R,cut=g.cut){
   g.ring(z,R*.77,R*.86,R*.68,'ceramic',cut);
   for(const d of [-1,1]){
     g.ring(z+d*R*.43,R*.73,R*1.06,R*.12,'steel',cut);g.torus(z+d*R*.42,R*1.05,R*.03,'bright',cut)
   }
   saddle(g,z,R,R*.78,0);saddle(g,z,R*.98,R*.78,1,'enamel')
 }
 function steeringField(m,z,x,y,w=1.3){
   const l=hypot(x,y);
   if(!l)return;
   for(let j=-1;j<=1;j++){
     const p=mul([x,y,0],1.3*j/l);
     m.line(steps(-3.35,3.35,16,t=>add(p,[-t*y/l,t*x/l,z+w*.08*j])),'B',{arrows:1})
   }
 }
 def('axis',{
  span:32,plane:3,shape:['ax','ay','aperture'],parts:[['up','上偏转器'],['down','下偏转器'],['hole','对中光阑'],['lens','物镜'],['target','参考样品']],
  params:[['shiftX','束移 X',-1.8,1.8,.75,.05,'mm'],['shiftY','束移 Y',-1.8,1.8,.2,.05,'mm'],['tx','束倾 X',-95,95,10,1,'mrad'],['ty','束倾 Y',-95,95,0,1,'mrad'],
    ['ax','光阑 X',-1.6,1.6,.15,.05,'mm'],['ay','光阑 Y',-1.6,1.6,0,.05,'mm'],['aperture','孔半径',.4,2,1.15,.05,'mm'],['power','物镜焦度',.04,.24,.125,.005,'mm⁻¹'],['wobble','调焦摆幅',0,45,22,1,'%'],['freq','摆动频率',.2,4,1,.1,'Hz'],['drift','单向漂移',0,.2,.02,.005,'mm/s']],
  presets:[['理想对中',{shiftX:0,shiftY:0,tx:0,ty:0,ax:0,ay:0,drift:0}],['平行偏移',{shiftX:.84,shiftY:0,tx:0,ty:0,drift:0}],['束倾',{shiftX:0,shiftY:0,tx:76,ty:-30}],['复合偏移',{shiftX:.56,shiftY:-.33,tx:41,ty:-24,ax:.58}]],
  build(g,s){
    for(const [id,z] of [['up',-9],['down',-4.5]])g.part(id,[0,0,z*.42],()=>steering(g,z,3.3));
    g.part('hole',[2.2,0,-1],()=>g.flange(-.8,s.aperture,3.7,.32,'gold'));
    const plate=g.parts.find(p=>p.key==='hole');if(plate)plate.node.position.set(s.ax,s.ay,0);
    g.part('lens',[0,0,2],()=>g.local(offset(s,4),null,g=>g.lens(4,6.5,5.61,2.2)));
    g.part('target',[0,0,4],()=>{g.plate(12.22,4.28);const o=g.ball([0,0,11.75],.185,'gold');o.name='wobbler';g.move(o,()=>{})})
  },
  run(m,s){
    const delta=[s.shiftX,s.shiftY],alpha=[s.tx/1000,s.ty/1000],u=mul(delta,part(s,'up')/4.5),v=add(u,mul(sub(alpha,mul(delta,1/4.5)),part(s,'down')));
    const shift=mul(u,4.5),hole=[s.ax,s.ay],axis=offset(s,4);
    const lens=part(s,'lens')*s.power*sq(1-s.loss);
    const after=z=>add(shift,mul(v,z+4.5));
    const focus=t=>lens*(1+s.wobble*.01*sin(tau*t*s.freq*3));
    const accepted=[];
    const end=(pt,t)=>[0,1].map(i=>pt[i]+8*(v[i]-focus(t)*(pt[i]-axis[i]))+(i===0?s.drift*3*t:0));
    for(const [a,b] of disk(120,.56)){
      const init=[a,b],at=z=>[...add(init,after(z)),z],p=at(-.8);
      const blocked=on(s,'hole')&&hypot(p[0]-hole[0],p[1]-hole[1])>s.aperture;
      const line=[[a,b,-13.8],[a,b,-9],at(-4.5),p];
      if(!blocked){const q=at(4);accepted.push(q);line.push(q,[...end(q,0),12])}
      m.ray(line,blocked?'stopped':'electrons',blocked?'孔缘截获':on(s,'target')?'样品':'出射',{alpha:.29})
    }
    const C=[0,1].map(i=>mean(accepted.map(p=>p[i])));
    const center=t=>accepted.length?end(C,t):[0,0];
    const trajectory=steps(0,1,181,center);
    m.field=p=>{
     const b=Lab.solenoid(sub(p,axis),4,1.1,280*sqrt(lens));
     return {B:add(b,[-13*(u[1]*gauss(p[2]+9)+(v[1]-u[1])*gauss(p[2]+4.5)),13*(u[0]*gauss(p[2]+9)+(v[0]-u[0])*gauss(p[2]+4.5)),0])}
    };
    m.metric('束心往返振幅',accepted.length?hypot(C[0]-axis[0],C[1]-axis[1])*8*lens*s.wobble/100:0,'mm',3);
    m.metric('透过比例',accepted.length/1.2,'%',1);m.metric('束倾角',Math.atan(hypot(...v))/deg,'°',2);
    if(m.fast)return;
    m.line([[0,0,-14],[0,0,13]],'ideal',{alpha:1});m.line(trajectory.map(p=>[...p,11.87]),'return',{alpha:1});
    steeringField(m,-9,...u);steeringField(m,-4.5,...sub(v,u));
    m.chart('束心运动 · mm',[['X',trajectory.map(p=>p[0])],['Y',trajectory.map(p=>p[1])]],'0 → 3 s');
    m.points=trajectory;m.pointTitle='连续调焦 · 束心俯视轨迹';
    m.image('参考颗粒位置',(x,y)=>accepted.length&&on(s,'target')?Lab.phantom(x-center(.25)[0],y-center(.25)[1]):0);
    m.dynamic=t=>[fix(focus(t),3)+' mm⁻¹',accepted.length?'X '+fix(center(t)[0])+' · Y '+fix(center(t)[1])+' mm':'光阑截束'];
    m.sampleAt=0;
    m.drive=t=>{
      for(const {path,dest} of m.tracks)if(dest!=='孔缘截获')path[path.length-1]=[...end(path.at(-2),t),12]
    };
    m.animate=(rig,t)=>{
     const marker=rig.parts.find(p=>p.key==='target')?.node.getObjectByName('wobbler');
     if(marker)marker.position.set(...center(t),11.75)
    };
    m.label('上偏转器',[-2,1,-9],-1,'up');m.label('下偏转器',[2,1,-4.5],1,'down');m.label('光阑',[-2+s.ax,s.ay,-.8],-1,'hole');m.label('物镜',[4.55,0,4],1,'lens');
    m.label('参考点',t=>[...center(t),12],-1,'target','beam');
    m.explain='两级薄偏转，叠加物镜焦度的正弦变化与线性漂移。金束随调焦移动，青线是三秒内束心轨迹。测量与单电子追踪取初始焦度。截束时质心只统计通过的射线。'
  }
 });
 def('rock',{
  span:32,plane:3.5,shape:['gap','hole','gateZ'],parts:[['top','上偏转线圈'],['bottom','下偏转线圈'],['stop','限压孔'],['screen','落点屏']],
  params:[['mode','偏转方式',['独立调节','平行束移','孔心支点','定点摆动'],2],['topAngle','上级偏转',-220,220,124,2,'mrad'],['ratio','下级与上级之比',-3,.5,-1.4,.01,'',s=>!s.mode],['gap','线圈间距',3.7,7.7,5.5,.1,'mm'],['gateZ','光阑位置 Z',1,7,3.5,.1,'mm'],['hole','孔半径',.05,2,.52,.01,'mm'],['az','扫描方位',0,180,12,1,'°']],
  build(g,s){
    g.part('top',[0,0,-3.5],()=>steering(g,-2-s.gap,3.23));
    g.part('bottom',[0,0,-1.5],()=>steering(g,-2,3.23));
    g.part('stop',[3,0,1.8],()=>g.local(offset(s,s.gateZ),null,g=>g.flange(s.gateZ,s.hole,4.13,.53,'gold')));
    g.part('screen',[0,0,3],()=>g.plate(11.25,5.8))
  },
  run(m,s){
    const z0=-2-s.gap,z1=-2;
    const ratio=[s.ratio,-1,-1-s.gap/(s.gateZ-z1),-1-s.gap/(11-z1)][s.mode];
    const a=s.topAngle*.001*part(s,'top'),b=s.topAngle*.001*ratio*part(s,'bottom')*(1-s.loss),theta=s.az*deg;
    const x=(z,t)=>(a*max(z-z0,0)+b*max(z+2,0))*t;
    const p=(z,t)=>polar(x(z,t),theta,z);
    const pivot=abs(a+b)<1e-10?null:z1-s.gap*a/(a+b);
    const edge=x(11,1),center=offset(s,s.gateZ);
    m.metric('支点 Z',pivot??'平行或未偏转','mm');m.metric('单侧束移',edge,'mm',3);
    m.metric('入射倾角',Math.atan(a+b)/deg,'°');m.metric('下级偏转',1000*b,'mrad',1);
    m.field=([x,y,z])=>({B:polar(14*(a*gauss(z-z0)+b*gauss(z-z1)),theta+PI/2,0)});
    const ends=[];
    for(let i=-16;i<=16;i++){
      const t=i/16,q=p(s.gateZ,t),path=[[0,0,-13.9],[0,0,z0],p(z1,t),q];
      const stopped=on(s,'stop')&&hypot(q[0]-center[0],q[1]-center[1])>s.hole;
      if(!stopped){path.push(p(11,t));ends.push(path.at(-1))}
      m.ray(path,stopped?'stopped':i===16?'signal':'electrons',stopped?'孔缘':'通过',{alpha:i===16?1:.52})
    }
    m.metric('通过主光线',ends.length,'条',0);
    if(m.fast)return;
    m.points=ends;
    if(a)steeringField(m,z0,a*cos(theta),a*sin(theta));
    if(b)steeringField(m,z1,b*cos(theta),b*sin(theta));
    m.line([[0,0,-14],[0,0,12]],'axis');
    if(pivot!=null&&abs(pivot)<14){m.line(Lab.ring(.28,pivot),'return');m.label(pivot<z1?'虚支点':'支点',[0,0,pivot],-1,'','B')}
    m.chart('扫描边界 · mm',[['正向',steps(-13,11,121,z=>x(z,1))],['反向',steps(-13,11,121,z=>x(z,-1))]],'−13 → +11 mm');
    const blur=abs(x(s.gateZ,1))*.13;
    m.image('视场边缘',(u,v)=>on(s,'screen')&&ends.length?mean([-1,0,1].map(t=>Lab.phantom(u+blur*t*sq(u),v+.13*t*blur))):0);
    m.label('上级线圈',[-2,1,z0],-1,'top');m.label('下级线圈',[2,1,z1],1,'bottom');m.label('限压孔',[2.92,0,s.gateZ],1,'stop');m.label('落点屏',[2,0,11],1,'screen');
    m.explain='两级理想薄偏转器，主光线按近轴折线传播。支点指下级出射直线的交点。屏上小图以偏离孔心的距离示意离轴扩展。'
  }
 });
 return {saddle,steering,steeringField}
})();
