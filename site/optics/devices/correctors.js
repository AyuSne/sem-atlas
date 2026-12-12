'use strict';
(()=>{
 const {def,PI,tau,deg,clamp,sq,fix,steps,seq,cos,sin,sqrt,max,min,abs,hypot,add,mul,sub,unit,polar,on,offset,spot,part,rms,disk,exp,log,gauss,mean}=Lab;
 const labels=['球差','色差','离轴像散','彗差','场曲','畸变'];
 function errorModel(s,u,v,e,x=s.x,y=s.y){
    const A=s.level*.01*(1-s.loss)*part(s,'lens'),a=s.angle;
    const r=sq(u)+sq(v),h=x*x+y*y,d=x*u+y*v;
    const f=s.focus*.25;
    const [dx,dy]=[
     [-a*a*a*r*u,-a*a*a*r*v],
     [e*a*u,e*a*v],
     [a*(h*u-2*x*d),a*(h*v-2*y*d)],
     [a*a*(2*u*d+x*(r-1)),a*a*(2*v*d+y*(r-1))],
     [-a*h*u,-a*h*v],[x*h,y*h]
    ][s.kind];
    const q=on(s,'lens')?f:1;
    return [u*a*q+dx*A*.63,v*a*q+dy*A*.63]
 }
 def('errors',{
    span:28,plane:9,pitch:.24,shape:['angle'],
    parts:[['lens','物镜'],['ap','圆形孔径'],['sample','标样']],
    params:[['kind','像差',labels],['level','像差系数',-100,100,75,1,'%'],['angle','相对孔径',.15,1,.89,.01],['focus','焦面位置',-3,3,0,.05,'mm'],['x','视场 X',-1,1,.65,.05],['y','视场 Y',-1,1,0,.05]],
    presets:[['理想物镜',{level:0,focus:0}],['中心',{x:0,y:0}],['边缘',{x:.9,y:.3}]],
    build(g,s){
      g.part('lens',[0,0,-2],()=>g.lens(-2.8,7.27,6.12,2.68));
      g.part('ap',[0,0,-4],()=>g.flange(-7,2.57*s.angle,4.96,.34,'gold'));
      g.part('sample',[0,0,4],()=>g.plate(10.2,6.74))
    },
    run(m,s){
      const q={...s,angle:on(s,'ap')?s.angle:1};
      const pts=[],delta=[],aperture=disk(105);
      const center=offset(s,-2.8);
      const goal=[s.x*2.7,s.y*2.7,10];
      for(const [i,[u,v]] of aperture.entries()){
        const e=i%3-1;
        const start=[u*q.angle*2.55,v*q.angle*2.55,-12];
        const [x,y]=errorModel(q,u,v,e);
        const dx=x*1.7+center[0],dy=y*1.7+center[1];
        const target=add(goal,[dx,dy,0]);pts.push(target);delta.push([dx,dy,e]);
        m.ray([start,[start[0],start[1],-2.8],target],s.kind===1?['signal','electrons','secondary'][e+1]:'electrons',on(s,'sample')?'落在标样':'离开',{alpha:.38})
      }
      const centroid=[0,1].map(j=>mean(pts.map(p=>p[j])));
      const radius=sqrt(mean(pts.map(p=>sq(p[0]-centroid[0])+sq(p[1]-centroid[1]))));
      m.metric('束斑 RMS',radius,'mm',4);m.metric('质心偏移',hypot(centroid[0]-goal[0],centroid[1]-goal[1]),'mm',3);
      m.metric('子午边缘偏差',errorModel(q,1,0,1)[0],'',4);
      m.field=p=>({B:Lab.solenoid(sub(p,center),-2.8,1.18,160*part(s,'lens'))});
      if(m.fast)return;
      m.points=pts.map(([x,y])=>[x-goal[0],y-goal[1]]);m.pointTitle='相对指令位置的落点';
      for(const [x,y] of aperture.filter((_,j)=>j%12===0))m.line([[x*2.55*q.angle,y*2.55*q.angle,-2.8],goal],'ideal');
      m.chart('孔径扇形图 · 横向偏差',[['X',steps(-1,1,101,t=>errorModel(q,t,0,1)[0])],['Y',steps(-1,1,101,t=>errorModel(q,t,0,1)[1])]],'归一孔径 −1 → +1');
      const rays=aperture.filter((_,i)=>i%5===0);
      m.image('同一网格的扫描图',(x,y)=>{
        if(!on(s,'sample'))return 0;
        let v=0;
        for(let j=0;j<rays.length;j++){
          const p=rays[j],d=errorModel(q,p[0],p[1],j%3-1,x,y);
          const u=x+d[0]*.24+center[0]*.2,z=y+d[1]*.24+center[1]*.2;
          v+=.15+.73*gauss(min(abs(sin(u*13)),abs(sin(z*10))),.155);
        }
        return v/rays.length
      },1.45);
      m.label('圆瞳',[-3,0,-7],-1,'ap');m.label('物镜',[4,1,-2.8],1,'lens');
      m.label('指令位置',goal,-1,'sample');m.label('实际质心',[...centroid,10],1,'sample','beam');
      m.explain='六种模式分别使用三阶横向像差项，色差取三档能量。落点图对应单一视场，网格逐点扫描全视场。横向比例放大，场探针给出标称物镜近轴场。'
    }
 });
 def('hexapole',{
   span:36,pitch:.25,plane:-3,shape:['rotation','relay'],
   parts:[['first','第一六极器'],['L1','传递透镜一'],['L2','传递透镜二'],['second','第二六极器'],['objective','圆物镜'],['sample','样品']],
   params:[['K1','第一六极强度',0,1.7,1,.02],['K2','第二六极强度',0,1.7,.64,.02],['rotation','相对转角',-60,60,0,.5,'°'],['relay','传递倍率',.65,1.35,1,.01],['cs','物镜球差系数',0,2,1,.05,'mm'],['alpha','相对孔径',.1,1,.92,.01],['focus','相对焦移',-.4,.4,0,.01]],
   presets:[['仅物镜',{K1:0,K2:0}],['单六极',{K1:1,K2:0}],['共轭配对',{K1:1,K2:1,rotation:0,relay:1,cs:1,focus:0}]],
   build(g,s){
     for(const [key,z] of [['first',-10.5],['second',3.5]])g.part(key,[0,0,z<0?-4:2],()=>{
        Poles.yoke(g,z,5.6);Poles.poles(g,z,5.6,6,key==='first'?0:s.rotation*deg)
     });
     for(const [key,z] of [['L1',-7.2],['L2',-.2]])g.part(key,[0,0,z*.35],()=>g.lens(z,4.8,2.47,1.58));
     g.part('objective',[0,0,4],()=>g.lens(8.1,5.33,3.68,1.65));
     g.part('sample',[0,0,6],()=>g.plate(14.25,4))
   },
   run(m,s){
     const K1=part(s,'first')*s.K1,K2=part(s,'second')*s.K2*(1-s.loss);
     const theta=3*s.rotation*deg,relay=part(s,'L1')*part(s,'L2'),M=s.relay;
     const U=K1-K2*relay*M*M*cos(theta),V=-K2*relay*M*M*sin(theta);
     const Cs=part(s,'objective')*s.cs-.5*(K1*K1+K2*K2*relay*M**3);
     const off=offset(s,3.5);
     const B=p=>add(add(Poles.field(p,3,0,K1*4,2,-10.5),Poles.field(sub(p,off),3,theta/3,K2*4,2,3.5)),[['L1',-7.2],['L2',-.2],['objective',8.1]].reduce((q,[id,z])=>add(q,Lab.solenoid(p,z,.68,part(s,id)*120)),[0,0,0]));
     m.field=p=>({B:B(p)});
     const hits=[],middle=[];
     for(const [x,y] of disk(144,s.alpha)){
        const A=x*x-y*y,H=-2*x*y,r2=x*x+y*y;
        const p=[x+.46*K1*A,y+.46*K1*H,-7.2];middle.push(p);
        const q=[-x*M*relay+p[0]*(1-relay),-y*M*relay+p[1]*(1-relay),3.5];
        const dx=.55*(A*U-H*V)-Cs*r2*x*.52+s.focus*x+off[0]*K2*.33,dy=.55*(H*U+A*V)-Cs*r2*y*.52+s.focus*y+off[1]*K2*.33;
        const target=on(s,'objective')?[dx,dy,14]:[q[0]*2+dx,q[1]*2+dy,14];
        hits.push(target);
        m.ray([[x,y,-15.5],[x,y,-10.5],p,[q[0]-.46*K1*A,q[1]-.46*K1*H,-.2],q,[q[0]+dx*.19,q[1]+dy*.19,8.1],target],'electrons',on(s,'sample')?'到达样品':'出射',{alpha:.28})
     }
     m.metric('等效净球差',Cs,'mm',3);m.metric('三重像散系数',hypot(U,V),'',3);m.metric('末端 RMS',rms(hits),'mm',3);
     if(m.fast)return;
     for(const z of [-10.5,3.5])Poles.arrows(m,B,z,2);
     m.chart('相对角度与球差项',[['物镜',steps(0,1,81,r=>s.cs*part(s,'objective')*r**3)],['配对后',steps(0,1,81,r=>Cs*r**3)]],'轴线 → 边缘');
     m.points=hits;m.pointTitle='样品面 · 剩余像差';
     spot(m,on(s,'sample')?hits:[],.65,1,'细条纹');
     m.image('第一六极后的截面',(x,y)=>{
       const r=hypot(x,y),a=Math.atan2(y,x);
       return .08+.8*gauss(r-.53-.12*K1*cos(3*a),.045)
     },1);
     m.label('第一六极',[-4,0,-10.5],-1,'first');m.label('传递镜 1',[3,0,-7.2],1,'L1');m.label('传递镜 2',[3,0,-.2],1,'L2');
     m.label('第二六极',[-4,0,3.5],-1,'second');m.label('圆物镜',[3.9,0,8.1],1,'objective');m.label('样品',[-2.3,0,14],-1,'sample');
     m.explain='简化共轭传递，六极场二次项按三倍角相减，负球差按强度平方标度演示。单位强度对应每段 −0.5 mm，忽略高阶残差、衍射和色差。可在 Z = −7.2、3.5、14 mm 观察截面。'
   }
 })
})();
