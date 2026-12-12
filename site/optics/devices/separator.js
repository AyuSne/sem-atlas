'use strict';
(()=>{
 const {def,PI,tau,deg,clamp,sq,fix,steps,seq,cos,sin,sqrt,max,min,abs,hypot,add,mul,sub,unit,polar,on,offset,spot,part,rms,disk,exp,log,gauss,mean,lerp,speed}=Lab;
 const {boris,addTrack}=Charged;
 function cup(g){
   g.ring(0,1.18,1.44,2.25,'steel');g.torus(-1.13,1.33,.1,'bright',false);
   Collectors.grid(g,-1.1,1.15,11);g.ring(.34,0,1.11,.22,'chip',false);
   g.ring(1.13,0,1.66,.49,'dark');g.bolts(1.42,1.32,8,.12,false);
   g.rod([0,0,1.34],[0,0,3.26],.39,'gold');g.ring(2.17,.34,.61,1.54,'ceramic',false)
 }
 def('wien',{
   span:29,pitch:.29,yaw:-.18,plane:-3,
   parts:[['magnet','横向磁极与线圈'],['plates','偏转电极'],['aperture','出射孔'],['detector','侧收集器'],['target','样品']],
   params:[['kv','入射动能',1,30,10,.5,'keV'],['secondary','返回动能',60,3000,320,10,'eV'],['balanced','电场控制',['手动','按入射速度配平'],1],['E','横向电场',-280,280,60,1,'V/mm',s=>!s.balanced],
    ['B','横向磁场',-3,3,1.5,.05,'mT'],['enableE','电场',['关闭','开启'],1],['enableB','磁场',['关闭','开启'],1],['angle','返回倾角',-20,20,6,1,'°']],
   presets:[['配平入射',{balanced:1,enableE:1,enableB:1}],['仅电场',{enableB:0,enableE:1}],['仅磁场',{enableE:0,enableB:1}]],
   shape:[],
   build(g,s){
    g.part('magnet',[0,-3.8,0],()=>{
      for(const d of (g.cut?[-1]:[-1,1]))g.local([0,d*3.55,0],[0,d,0],g=>{
        g.ring(2.22,0,1.2,4.43,'steel',false);
        g.ring(.28,0,2.02,.62,'bright',false);
        g.stack(2.28,2.41,1.28,2.62,12,5,d===1?g.cut:false);
        g.flange(4.11,.66,2.77,.78,'dark')
      });
      g.box([3.71,g.cut?-3.92:0,5.77],[1.2,g.cut?9.3:17.15,1],'dark',.11);
      for(const i of (g.cut?[-1]:[-1,1]))g.box([0,i*8.02,2.47],[6.28,.92,6.8],'steel',.08)
    });
    g.part('plates',[3,0,0],()=>Apertures.plates(g,0,2.75,6,3.7));
    g.part('aperture',[0,0,-3],()=>g.flange(-7.4,.88,3.12,.45));
    g.part('detector',[-3,0,0],()=>g.local([-5.15,0,-5.74],[-1,0,-.37],cup));
    g.part('target',[0,0,2.92],()=>g.plate(10.23,4.41))
   },
   run(m,s){
     const v=speed(s.kv*1000);
     const B0=s.B*(1-s.loss),B=B0*part(s,'magnet')*s.enableB;
     const E=(s.balanced?v*B0/1e6:s.E)*s.enableE*part(s,'plates');
     const envelope=z=>.5*(Math.tanh((z+3)*5)-Math.tanh((z-3)*5));
     m.field=p=>{
       const f=envelope(p[2]);
       return {E:[E*f,0,0],B:[0,B*f,0],V:-E*f*p[0]}
     };
     const impact=(p,prev,u)=>abs(p[0])>2.51&&abs(p[2])<2.99&&on(s,'plates')?'电极':abs(p[1])>3.52&&abs(p[2])<2.1&&on(s,'magnet')?'磁极':null;
     const result=[];
     for(const dir of [1,-1]){
       for(const [j,[x,y]] of [[0,0],...disk(m.fast?0:21,.33)].entries()){
         const ev=dir>0?s.kv*1000:s.secondary;
         const start=dir>0?[x+s.dx,y+s.dy,-12]:[x,y,10];
         const theta=dir===1?s.tilt*.001:s.angle*deg;
         const tr=boris(start,[sin(theta),0,dir*cos(theta)],ev,m.field,(p,q,u)=>{
           const plate=impact(p,q,u);if(plate)return plate;
           if(on(s,'aperture')&&abs(p[2]+7.4)<.22&&hypot(p[0],p[1])>.88&&hypot(p[0],p[1])<3.12)return '孔缘';
           if(dir<0&&on(s,'detector')&&p[0]<-4&&abs(p[2]+5.3)<1.28&&abs(p[1])<1.23)return '侧探头';
           if(p[2]>=10&&dir>0)return on(s,'target')?'样品':'出射';
           if(p[2]<-12.08||hypot(...p)>14)return '离窗'
         },{step:.095,n:386});
         if(!j)result.push(tr);
         addTrack(m,tr,dir>0?'electrons':'return',dir>0?'入射电子':'返回电子',{alpha:j?.27:1})
       }
     }
     const left=.0001602176634;
     m.metric('入射横向合力',left*(v*B/1e6-E),'pN',5);
     m.metric('电场力 X',-left*E,'pN',4);m.metric('入射磁力 X',left*v*B/1e6,'pN',4);
     m.metric('返回横向合力',-left*(E+speed(s.secondary)*cos(s.angle*deg)*B/1e6),'pN',4);
     m.metric('横向电场',E,'V/mm',2);m.metric('下行末端偏移',result[0].path.at(-1)[0],'mm',3);
     if(m.fast)return;
     for(let j=-2;j<=2;j++){
       if(E)m.line([[-2.44*Math.sign(E),0,j],[2.44*Math.sign(E),0,j]],'E',{arrows:1});
       if(B)m.line([[j*.87,-3.5*Math.sign(B),0],[j*.87,3.5*Math.sign(B),0]],'B',{arrows:1})
     }
     for(const [z,a] of [[.45,v],[-.45,-speed(s.secondary)]]){
       const k=clamp((a*B/1e6-E)/87,-2.2,2.2);
       if(abs(k)>.001)m.line([[0,0,z],[k,0,z]],'positive',{arrows:1,alpha:1})
     }
     m.chart('沿各自行程的横移 · mm',result.map((tr,i)=>[i?'返回':'入射',tr.path.map(p=>p[0])]),'起点 → 各自终点');
     const score=m.counts['侧探头']||0;
     m.image('侧向分离后的信号',(x,y)=>Lab.phantom(x,y)*score/22);
     m.label('偏转电极',[2.6,0,-1.47],1,'plates');m.label('磁极',[0,-4.1,1.51],1,'magnet');m.label('侧收集器',[-5.2,0,-5.72],-1,'detector');
     m.label('入口孔',[1.3,0,-7.4],1,'aperture');m.label('返回电子',[0,0,7.62],-1,'target','B');
     m.explain='入射沿 +Z，电场沿 X，磁场沿 Y。剖开时隐藏前磁极。采用同形轴向包络与相对论动量积分。力表按两束在场中心的名义轴向速度计算。红箭头为横向合力，返回束由样品侧独立注入。'
   }
 });
 def('ttl',{
  span:29,pitch:.21,plane:-1.1,shape:['bore','bias','collector'],
  parts:[['obj','浸没物镜'],['extract','抽取电极'],['ring','接收环'],['target','样品']],
  params:[['B','轴向场强',0,135,21,1,'mT'],['bias','抽取电压',0,400,110,5,'V'],['energy','二次电子动能',1,80,12,1,'eV'],['theta','标记出射角',0,80,44,1,'°'],['bore','物镜孔半径',.6,3,1.9,.1,'mm'],['collector','收集环内半径',.1,1.4,.35,.05,'mm']],
  build(g,s){
    g.part('obj',[0,0,-1],()=>g.lens(-.3,7.3,6.7,s.bore,2.21));
    g.part('extract',[0,0,2.4],()=>{g.flange(4.25,2.77,5.54,.41,'gold');g.torus(4.55,2.91,.124,'gold')});
    g.part('ring',[0,0,-4],()=>{g.ring(-7.31,s.collector,3.09,.25,'sensor',false);g.flange(-7.64,3.04,4.66,.77);g.torus(-7.31,1.83,.04,'gold',false)});
    g.part('target',[0,0,4],()=>Collectors.source(g,0,0,9.1,4))
  },
  run(m,s){
    const bias=s.bias*part(s,'extract'),B0=s.B*(1-s.loss)*part(s,'obj');
    const pot=([x,y,z])=>bias*clamp((9-z)/4.75);
    m.field=p=>({B:Charged.axisField(p,s,1.6,7.3,B0),V:pot(p),E:Lab.potentialField(pot,p)});
    let captured=0;
    if(on(s,'target'))Collectors.primary(m,0,0,9,-12.5);
    const trace=angle=>{
      const a=angle*deg;
      return boris([0,0,8.96],[sin(a),0,-cos(a)],s.energy,m.field,p=>{
        const R=hypot(p[0],p[1]);
        if(p[2]<-7.17)return on(s,'ring')&&R>s.collector&&R<3.09?'进入收集环':'未命中';
        if(abs(p[2]+.3)<3.4&&R>s.bore&&on(s,'obj'))return '物镜孔壁';
        if(abs(p[2]-4.25)<.21&&R>2.77&&on(s,'extract'))return '电极截获';
        if(p[2]>9||R>10)return '返回样品侧'
      },{step:.12,n:800,limit:.32})
    };
    const r=trace(s.theta);if(on(s,'target'))addTrack(m,r,'signal','标记电子',{alpha:1});
    const angles=seq(39,i=>i*2);
    const distribution=angles.map(a=>{
       const t=trace(a);
       if(on(s,'target')){
        addTrack(m,t,'secondary','二次电子',{alpha:.55});if(t.end==='进入收集环')captured++
       }
       return t.end==='进入收集环'?1:0
    });
    m.metric('被收集的角度样本',captured,'/ 39',0);m.metric('标记电子末半径',hypot(...r.path.at(-1).slice(0,2)),'mm',3);
    m.metric('标记电子末能量',r.energy.at(-1),'eV',2);m.metric('标记电子去向',on(s,'target')?r.end:'无样品');
    if(m.fast)return;
    if(B0)Magnet.fieldLines(m,p=>m.field(p).B,seq(10,i=>polar(1.5,i*tau/10,0)),'B',.22,72);
    if(bias)for(let i=0;i<8;i++){const a=i*tau/8;m.line([polar(2.68,a,4.47),polar(2.68,a,8.8)],'E',{arrows:1})}
    m.chart('极角接收窗口',[['是否命中',distribution]],'0 → 76° · 每 2° 一条',[0,1],s.theta/80);
    m.image('镜筒内信号',(x,y)=>Lab.phantom(x,y)*sqrt(captured/39));
    m.label('收集环',[-2,0,-7.5],-1,'ring');m.label('物镜',[-4.7,0,-1],-1,'obj');m.label('抽取电极',[3.1,0,4.25],1,'extract');
    m.label('入射与返回',[0,0,8.96],1,'target','B');
    m.explain='青线为不同极角的电子，紫线为单独标记。取同一方位的 39 个极角样本，命中比例不等于全立体角收集效率。抽取场近似为平行板，物镜按近轴场展开。'
  }
 });
})();
