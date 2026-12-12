'use strict';
(()=>{
 const {def,PI,tau,deg,clamp,sq,fix,steps,seq,cos,sin,sqrt,max,min,abs,hypot,add,mul,sub,unit,polar,on,offset,spot,part,rms,disk,exp,log,gauss,mean}=Lab;
 const S=scanOptics;
 const cache=new Map();
 function point(x,y,energy){
   const key=[x,y,energy].join(',');
   if(!cache.has(key)){
     if(cache.size>1600)cache.clear();
     cache.set(key,S.trace(x,y,energy))
   }
   return cache.get(key)
 }
 def('raster',{
   span:36,plane:4,time:'帧时钟',
   parts:[['X','X 轴马鞍线圈'],['Y','Y 轴马鞍线圈'],['form','陶瓷骨架'],['sample','扫描靶']],
   params:[['mode','驱动',['锯齿扫描','手动']],['amp','扫描幅值',.1,3,2.3,.1,'A',s=>!s.mode],
    ['ix','X 电流',-3,3,1.6,.1,'A',s=>s.mode],['iy','Y 电流',-3,3,.4,.1,'A',s=>s.mode],
    ['energy','束能',10,30,15,.5,'keV'],['fraction','帧内游标',0,100,32,.25,'%',s=>!s.mode],
    ['delay','放大器滞后',0,10,1,.25,'% 行周期']],
   shape:[],
   build(g,s){
     g.part('form',[0,0,-5],()=>{
       g.ring(0,5.9,6.26,10.9,'ceramic');for(const d of [-1,1])g.flange(d*5.61,5.52,7.6,.64,'dark')
     });
     for(let axis=0;axis<2;axis++)g.part(axis?'Y':'X',[axis?-3:3,axis?-2:2,axis?-2:2],()=>{
       for(const path of S.paths)for(let i=0;i<(s.magnify?2:5);i++){
          const k=1+.032*i;
          const a=path.map(([x,y,z])=>axis?[-y*k,x*k,z]:[x*k,y*k,z]);a.push(a[0]);
          g.tube(a,s.magnify?.109:.087,axis?'enamel':'wire',7)
       }
     });
     g.part('sample',[0,0,3.5],()=>{
       g.plate(15.25,7.43);
       const o=g.ball([0,0,14.94],.185,'wire');o.name='scanMark';g.move(o,()=>{})
     })
   },
   run(m,s){
    const drive=t=>{
      const u=S.drive(t,s.amp),d=S.drive((t+1-s.delay/(100*S.rows))%1,s.amp);
      const ix=part(s,'X')*(s.mode?s.ix:d.ix)*(1-s.loss),iy=part(s,'Y')*(s.mode?s.iy:u.iy);
      return {ix,iy,back:!s.mode&&u.back}
    };
    const cursor=s.fraction/100,now=drive(cursor),pt=point(now.ix,now.iy,s.energy);
    const pos=offset(s,S.sample);
    m.field=p=>{
      const [x,y,z]=sub(p,offset(s,p[2]));
      return {B:hypot(x,y)>5.5||abs(z)>15?null:mul(S.field(x,y,z,now.ix,now.iy,[0,0,0]),1000)}
    };
    m.metric('游标 X',pt.x+pos[0],'mm',3);m.metric('游标 Y',pt.y+pos[1],'mm',3);
    m.metric('偏转角',pt.angle,'mrad');m.metric('中心磁场',hypot(...m.field([0,0,0]).B),'mT');
    if(m.fast)return;
    const landing=t=>{const {ix,iy}=drive(t),r=point(ix,iy,s.energy);return add([r.x,r.y,S.sample],pos)};
    const trace=t=>{
      const {ix,iy,back}=drive(t),arr=new Float64Array(3*(S.intervals+1));
      S.trace(ix,iy,s.energy,arr);
      const path=seq(S.intervals+1,i=>[arr[3*i]+s.dx+s.tilt*arr[3*i+2]/1000,arr[3*i+1]+s.dy,arr[3*i+2]]);
      m.ray(path,back?'lost':'electrons',back?'回扫':'正扫',{alpha:t===cursor?1:.16,speed:Lab.speed(1000*s.energy)});
      return path.at(-1)
    };
    trace(cursor);
    const frame=steps(0,1,289,t=>drive(t));
    if(!s.mode){
      for(let j=0;j<12;j++){
        const edge=seq(5,i=>trace((j+i*S.sweep*.25)/12));
        m.line(edge,'return',{alpha:.93});
        m.line([edge.at(-1),landing((j+(1+S.sweep)*.5)/12),landing((j+1)/12)],'lost',{alpha:.33});
      }
    }
    Steering.steeringField(m,0,now.ix,now.iy);
    m.animate=(rig,t)=>{const o=rig.root.getObjectByName('scanMark');if(o){const p=landing(t);o.position.set(p[0],p[1],14.91)}};
    m.dynamic=t=>{const p=landing(t);return [s.mode?'手动偏转':drive(t).back?'回扫':'第 '+min(12,Math.floor(12*t)+1)+' 行',fix(p[0])+' × '+fix(p[1])+' mm']};
    m.chart('驱动波形 · A',[['快轴 X',frame.map(q=>q.ix)],['慢轴 Y',frame.map(q=>q.iy)]],'一帧 · 12 行',null,cursor);
    const radius=max(.1,hypot(...landing(.02).slice(0,2)));
    m.image('写入的视场',(x,y)=>on(s,'sample')?Lab.phantom(x*radius*.45*part(s,'X')+s.dx-s.delay*.04,y*radius*.45*part(s,'Y')+s.dy):0);
    m.label('X 快扫绕组',[0,-6.2,-3],-1,'X','beam');m.label('Y 慢扫绕组',[6.5,0,.5],1,'Y','B');
    m.label('线圈骨架',[-5.61,0,5.44],-1,'form');m.label('扫描落点',landing,1,'sample','beam');
    m.explain='马鞍线圈按有限直线段计算，孔内网格插值磁场，逐步积分电子方向。静态读数与磁场取帧内游标，播放时金色标记按行移动。外围线为采样轨迹。'
   }
 })
})();
