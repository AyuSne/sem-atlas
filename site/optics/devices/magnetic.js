'use strict';
const Magnet=(()=>{
 const {def,PI,tau,deg,clamp,sq,fix,steps,seq,cos,sin,sqrt,max,min,abs,hypot,add,mul,sub,unit,polar,on,offset,spot,part,rms,disk}=Lab;
 // 有限个圆电流环。长度用 mm，输出 mT，0.1 为 μ₀/(4π) 的单位换算。
 function windField(R,centers,I,segments=28){
  const unitCircle=Float64Array.from(seq(segments,i=>cos(tau*i/segments)));
  return ([x,y,z])=>{
   const rho=hypot(x,y),r=max(.00001,rho);
   let a=0,b=0;
   for(const h of centers){
     const d=z-h;
     if(rho<1e-6){b+=R/(R*R+d*d)**1.5*segments;continue}
     const value=rho*rho+R*R+d*d;
     for(let i=0;i<segments;i++){
       const c=unitCircle[i],r2=max(.003,value-2*rho*R*c);
       const f=1/(r2*sqrt(r2));
       a+=d*c*f;b+=(R-rho*c)*f
     }
   }
   const k=.1*I*R*tau/segments;
   return [a*k*x/r,a*k*y/r,b*k]
  }
 }
 function winding(g,R,z,h,n,wire,key='wire'){
    const pts=steps(0,n,36*n+1,(a,t)=>polar(R,a*tau+PI/2,z+h*(t-.5)));
    g.tube(pts,wire,key);
    for(const side of [-1,1]){
      const z0=z+h*.5*side;
      g.tube([[0,R,z0],[side*wire*3,R+.15,z0],[side*R*.51,R+.6,z0+side*.18],[side*R*.85,R+.6,z0+side*.18]],wire,key);
      g.rod([side*.78*R,R+.6,z0+side*.18],[side*.98*R,R+.6,z0+side*.18],wire*1.6,'gold')
    }
 }
 function fieldLines(m,fn,seeds,type='B',step=.16,n=120){
   if(m.fast)return;
   for(const start of seeds){
     const march=sign=>{
       const arr=[];let p=start;
       for(let i=0;i<n;i++){
         const a=fn(p);if(hypot(...a)<1e-9)break;
         const mid=add(p,mul(unit(a),step*sign*.5));
         p=add(p,mul(unit(fn(mid)),step*sign));
         if(hypot(...sub(p,m.center))>m.span*.48)break;
         arr.push(p)
       }
       return arr
     };
     m.line(march(-1).reverse().concat([start],march(1)),type,{arrows:2})
   }
 }
 def('loop',{
   span:25,parts:[['winding','铜绕组'],['former','绝缘骨架'],['supply','电源接线']],
   params:[['current','线圈电流',-10,10,5,.1,'A'],['turns','匝数',1,20,12],['radius','半径',2,7,5,.1,'mm'],['pitch','匝间距',.3,.85,.62,.01,'mm'],['index','突出观察的一匝',1,20,6]],
   shape:['turns','radius','pitch','index'],time:'电流方向',plane:0,
   build(g,s){
     const R=s.radius,h=s.pitch*s.turns;
     g.part('former',[0,0,3],()=>{
       g.ring(0,R-.52,R-.31,h,'ceramic');
       for(const d of [-1,1]){
         g.flange(d*(h/2+.34),R-.6,R+.72,.5,'ceramic');
         g.torus(d*(h/2+.20),R+.72,.06,'dark')
       }
     });
     g.part('winding',[-3,0,0],()=>{
       winding(g,R,0,h,s.turns,min(.24,s.pitch*.43));
       g.torus(s.pitch*(min(s.index,s.turns)-.5-s.turns/2),R,min(.25,s.pitch*.46),'gold',false)
     });
     g.part('supply',[0,1.6,0],()=>{
       for(const d of [-1,1])g.box([d*.96*R,R+.6,d*(h/2+.19)],[.53,.75,.73],d<0?'red':'ink',.08)
     })
   },
   run(m,s){
     const R=s.radius,h=s.pitch*s.turns,z=seq(s.turns,i=>s.pitch*(i+.5-s.turns/2));
     const i=min(s.turns,s.index)-1,I=s.current*part(s,'supply')*part(s,'winding')*(1-s.loss);
     const field=windField(R,z,I),single=windField(R,[z[i]],I);
     const B=p=>field(sub(p,offset(s,p[2])));
     m.field=p=>({B:B(p)});
     const val=B([0,0,0])[2];
     m.metric('中心轴向场',val,'mT',3);m.metric('第 '+(i+1)+' 匝贡献',single([0,0,0])[2],'mT',3);
     m.metric('导线长度',s.turns*hypot(R*tau,s.pitch),'mm',1);
     if(m.fast)return;
     const axis=q=>field(q);
     fieldLines(m,axis,seq(5,i=>[R*(.42+.132*i),0,0]),'B',.17,145);
     const base=m.flux.splice(0);
     for(const entry of base)for(let a=0;a<4;a++)m.line(entry.path.map(([x,y,z])=>add(polar(x,a*PI/2,z),offset(s,z))),'B',{arrows:2});
     if(on(s,'winding')){
       const points=steps(0,s.turns,60*s.turns+1,(a,t)=>polar(R,a*tau+PI/2,h*(t-.5)));
       m.ray(I>0?points.reverse():points,'electrons',I?'导线中':'静止',{stationary:!I,copies:16})
     }
     m.chart('轴上磁场 · mT',[['所有匝',steps(-10,10,121,a=>B([0,0,a])[2])],['选中匝',steps(-10,10,121,a=>single([0,0,a])[2]),'beam']],'−10 mm → +10 mm');
     m.image('轴向磁场剖面',(x,y)=>.48+Math.atan(B([x*8,0,y*8])[2]*2)/PI);
     m.label('漆包铜线',[R,0,0],1,'winding');m.label('绝缘骨架',[-R,0,-h/2-.3],-1,'former');m.label('引线端子',[R*.94,R+.6,h/2+.2],1,'supply');
     m.explain='金点表示负电荷的运动方向。圆环积分忽略引线，单匝序号最多取当前总匝数。'
   }
 });
 function shape(kind){
   if(!kind)return seq(3,j=>seq(20,i=>polar([.28,.64,1.14][j],i*tau/20,0))).flat();
   const vertices=[[],[[0,-1],[.88,.58],[-.88,.58],[0,-1]],[[-.82,-.82],[.82,-.82],[.82,.82],[-.82,.82],[-.82,-.82]],[[-1,0],[1,0],null,[0,-1],[0,1]],[[-.48,1],[-.48,-1],[.79,-1],null,[-.48,-.12],[.48,-.12]]][kind];
   const pts=[];
   for(let i=1;i<vertices.length;i++)if(vertices[i-1]&&vertices[i])pts.push(...seq(kind===3?31:18,(_,t)=>[...Lab.mix(vertices[i-1],vertices[i],t),0]));
   return pts
 }
 const roundTrace=new Map();
 function trace(r,I,V){
   const k=[r.toFixed(8),I.toFixed(6),V].join(':');
   if(!roundTrace.has(k)){
    if(roundTrace.size>=440)roundTrace.delete(roundTrace.keys().next().value);
    roundTrace.set(k,optics.trace(r,I,V))
   }
   return roundTrace.get(k)
 }
 def('round',{
  span:34,pitch:.35,plane:6,time:'电子飞行',
  parts:[['core','磁轭和极靴'],['wire','励磁绕组'],['tube','束管'],['screen','观察屏']],
  params:[['amps','励磁电流',-3,3,2,.05,'A'],['kv','加速电压',5,30,15,.5,'kV'],['shape','入射图案',['同心圆','三角形','正方形','十字','字母 F'],4],['rad','束半径系数',.25,1.25,1,.05,'×'],['z','观察屏位置',1,14,6,.1,'mm']],
  shape:['z'],
  build(g,s){
    g.part('core',[0,0,-3.5],()=>g.lens(0,10,11.2,1.6,2.44,.10,false));
    g.part('wire',[0,0,4.6],()=>g.stack(0,8.46,4.29,7.16,20,12));
    g.part('tube',[0,0,-6.8],()=>{
       g.ring(0,1.48,1.56,14.1,'ceramic');g.torus(-7,1.55,.1,'gold')
    });
    g.part('screen',[0,0,3.1],()=>{
       g.ring(s.z,1.42,1.59,.093,'chip',false);g.ring(s.z,0,1.42,.03,'glass',false)
    })
  },
  run(m,s){
    const I=part(s,'wire')*(1-s.loss)*s.amps;
    const V=s.kv,ideal=on(s,'core');
    const simple=windField(6.36,seq(20,i=>(i-9.5)*.36),I*12,20);
    const B=p=>{
      const q=sub(p,offset(s,p[2]));
      if(!ideal)return simple(q);
      return hypot(q[0],q[1])>8.1||abs(q[2])>15?null:mul(optics.fieldAt(...q),1000*I)
    };
    m.field=p=>({B:B(p)});
    const a=ideal?I:I*.20;
    const t=trace(.28,a,V);
    m.metric('轴上磁场',B([0,0,0])[2],'mT',1);
    m.metric('近轴焦点',t.focus??'量程外','mm',2);
    const at=(p,z)=>{
      for(let i=1;i<p.length;i++)if(p[i][2]>=z)return Lab.mix(p[i-1],p[i],(z-p[i-1][2])/(p[i][2]-p[i-1][2]));
    };
    const q=at(t.points,s.z);m.metric('标记射线方位',q?Math.atan2(q[1],q[0])/deg:'已拦截','°',2);
    if(m.fast)return;
    const screen=[],pts=shape(s.shape);
    for(const p of pts){
      const [x,y]=sub(mul(p,s.rad),offset(s,-14.5)),r=hypot(x,y),ang=Math.atan2(y,x);
      const tr=trace(r,a,V),path=[];
      let stopped=false;
      for(const [x,y,z] of tr.points){
        const pt=[x*cos(ang)-y*sin(ang)+s.dx+s.tilt*.001*z,x*sin(ang)+y*cos(ang)+s.dy,z];
        path.push(pt);
        if(on(s,'tube')&&abs(z)<7&&hypot(pt[0],pt[1])>1.48){stopped=true;break}
      }
      const hit=at(path,s.z);if(hit&&on(s,'screen'))screen.push(hit);
      m.ray(path,'electrons',stopped||tr.intercepted?'拦截':'出射',{times:path.map((_,i)=>i*.08*1e9/Lab.speed(1000*V)),speed:Lab.speed(1000*V),alpha:.56})
    }
    m.metric('观察屏均方根半径',screen.length?rms(screen):'无截面','mm',3);
    if(ideal&&I){
      for(let j=0;j<LENS.paths.length;j+=max(1,Math.ceil(LENS.paths.length/9))){
        for(const angle of [0,PI,.52*PI,1.5*PI]){
         const l=LENS.paths[j].map(([r,z])=>add(polar(r,angle,z),offset(s,z)));
         m.line(I<0?l.reverse():l,'B',{arrows:2})
        }
      }
    }else if(I)fieldLines(m,B,seq(12,i=>polar(3+(i%3)*.8,i*tau/12,0)));
    m.chart('轴上磁场 · mT',[['Bz',steps(-15,15,151,z=>B([0,0,z])?.[2]??null)]],'−15 mm → +15 mm',null,(s.z+15)/30);
    m.points=screen;m.pointTitle='屏上图案';
    spot(m,screen,.6);
    m.label('励磁绕组',[6,1,1],1,'wire');m.label('上极靴',[-2.4,.2,-1.65],-1,'core');m.label('磁轭',[-9.2,0,-4.9],-1,'core');
    m.label('观察屏',[1.52,0,s.z],1,'screen','B');m.label('入射束',[.55,0,-12],1,'','beam');
    if(t.focus)m.label('近轴焦点',[0,0,t.focus],1,'','beam');
    m.explain='磁场表仅覆盖半径 8.1 mm 以内、轴向 ±15 mm 的区域。以半径 0.28 mm 标记近轴射线，方位角在观察屏处测量。'+(ideal?'剖切不改变完整磁路。':'移除磁芯后用圆环积分读场，轨迹按标称励磁的 20% 等效示意。')
  }
 });
 return {windField,winding,fieldLines,shape,trace}
})();
