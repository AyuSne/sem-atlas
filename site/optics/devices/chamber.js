'use strict';
(()=>{
 const {def,PI,tau,deg,clamp,sq,fix,steps,seq,cos,sin,sqrt,max,min,abs,hypot,add,mul,sub,unit,polar,on,offset,spot,part,rms,disk,exp,log,gauss,mean,lerp,random}=Lab;
 const {geometry,axisNames,table,objective}=Mechanics;
 const probes=[['et','侧置 ET'],['bse','环形 BSE'],['eds','能谱探头'],['ebsd','衍射屏'],['camera','观察相机']];
 function heads(s){
    return [[-10.7,-5,-2.6],[1.8,0,4-s.wd+1.36],[12.7,-4,-4.6],[14-s.insert,0,2],[-4.4,-11.7,-7]]
 }
 function chamberWall(g,R=17){
   g.ring(1,R-.83,R,28,'steel');
   for(const d of [-1,1])g.flange(1+d*13.55,R-1.6,R+.82,.92);
   for(let j=0;j<5;j++)g.torus(-8+4.5*j,R-.76,.075,'bright');
   for(const a of [0,PI,PI*1.5]){
      g.local(polar(R,a,-4.2),polar(1,a,0),g=>{
        g.ring(1.4,2,2.66,3.51,'steel',false);g.flange(3.1,2.12,3.23,.58,'bright',false);
        g.ring(3.26,.11,2,.06,'glass',false)
      })
   }
 }
 function instrumentHead(g,type,p){
    const [x,y,z]=p;
    if(type==='bse'){
      g.ring(z,.88,4.36,.27,'dark');
      for(const r of [1.6,2.4,3.2,4])g.torus(z+.23,r,.35,'sensor');
      g.box([5.38,0,z],[2.71,1.15,.56],'dark',.08);return
    }
    if(type==='ebsd'){
      g.box(p,[.16,7.46,7.2],'chip',.038);
      g.box([x+.79,y,z],[1.52,7.77,7.54],'black',.22);
      g.local([x+1.45,y,z],[1,0,0],g=>{g.ring(2.5,0,2.53,5.3,'dark',false);g.flange(4.1,1.8,3.12,.4,'steel',false);g.rod([0,0,4.32],[0,0,9.44],1.33,'dark')});return
    }
    g.local(p,unit(sub(p,[0,0,4])),g=>{
      const et=type==='et',R=et?2.41:type==='camera'?1.37:1.83;
      g.ring(2.66,0,R,5.28,et?'glass':'steel',false);
      if(et)Collectors.grid(g,-.28,R,10);
      else{
        g.ring(-.07,0,R*.85,.21,type==='camera'?'enamel':'chip',false);
        for(let j=0;j<5;j++)g.torus(j*.18,R,.092,'dark',false)
      }
      g.flange(.12,R*.8,R*1.23,.52,et?'gold':'bright',false);
      g.ring(5.85,0,R*1.24,2.24,'dark',false);g.bolts(6.78,R,6,.084,false)
    })
 }
 function visibility(s,geo,p,source,index){
   const target=on(s,probes[index][0]);
   if(!target||!on(s,'stub'))return {ok:false,stop:0,why:'缺部件'};
   const v=sub(p,source);
   // 在台面局部坐标中求光线与沟壁的首次交点。
   const a=Lab.dot(v,geo.tilt(geo.rotate([1,0,0]))),b=Lab.dot(v,geo.tilt(geo.rotate([0,1,0]))),h=-Lab.dot(v,geo.tilt([0,0,1]));
   const u=geo.toLocal(source),wall=abs(a)>1e-9?((a>0?1:-1)*s.trench*.5-u[0])/a:2;
   if(h<0)return {ok:false,stop:.01,why:'背向'};
   if(wall>=0&&wall<=1&&wall*h<s.depth&&abs(u[1]+b*wall)<1.72)return {ok:false,stop:wall,why:'沟壁'};
   if(index!==3&&on(s,'ebsd')&&v[0]>0){
     const d=(14-s.insert-source[0])/v[0];
     if(d>0&&d<1&&abs(source[1]+v[1]*d)<3.73&&abs(source[2]+v[2]*d-2)<3.6)return {ok:false,stop:d,why:'衍射屏'}
   }
   if(index!==1&&on(s,'bse')&&v[2]<0){
     const d=(5.36-s.wd-source[2])/v[2],r=hypot(source[0]+d*v[0],source[1]+d*v[1]);
     if(d>0&&d<1&&r>.88&&r<4.4)return {ok:false,stop:d,why:'BSE 环'}
   }
   return {ok:true,stop:1,why:'到达'}
 }
 def('chamber',{
  span:53,pitch:.33,yaw:-.26,plane:4,
  parts:[['shell','腔体与法兰'],['objective','物镜'],...probes,['rod','样品交换杆'],...Mechanics.stageParts],
  params:[['channel','追踪通道',probes.map(p=>p[1]),2],['depth','沟深',.1,3,.48,.02,'mm'],['trench','槽宽',.45,2.9,1.65,.05,'mm'],['beam','入射点横移',-95,95,0,1,'% 半槽宽'],['insert','衍射屏伸入',0,8,2,.1,'mm'],['wd','物镜至倾转轴',4,13,9,.25,'mm'],['exchange','交换杆伸入',0,8,2,.2,'mm'],...Mechanics.axes.map(p=>p[0]==='tiltFace'||p[0]==='z'?[...p.slice(0,4),0,...p.slice(5)]:p)],
  shape:[...axisNames,'depth','trench','insert','wd','exchange'],
  presets:[['浅沟',{depth:.12,tiltFace:0,insert:0}],['深沟',{depth:2.2,tiltFace:0}],['伸入衍射屏',{depth:.16,insert:7.9,channel:2}]],
  build(g,s){
    g.part('shell',[0,-5,0],()=>chamberWall(g));
    g.part('objective',[0,0,-7],()=>objective(g,4-s.wd));
    table(g,s,true);
    heads(s).forEach((p,i)=>g.part(probes[i][0],mul(unit(p),4),()=>instrumentHead(g,probes[i][0],p)));
    g.part('rod',[-5,0,1],()=>{
      g.rod([-22,3,5],[-14+s.exchange,3,5],.46,'bright');
      g.local([-19,3,5],[1,0,0],g=>g.flange(.16,.42,1.38,.54,'steel',false));
      for(const d of [-1,1])g.box([-13.5+s.exchange,3+d*.63,5],[2.55,.39,.34],'gold')
    })
  },
  run(m,s){
    const geo=geometry(s),p=geo.map(s.trench*s.beam/200,0),arr=heads(s),k=s.channel;
    const loc=arr[k],check=(hit,idx=k)=>visibility(s,geo,arr[idx],hit,idx);
    const source=(u,v)=>geo.map(u*s.trench*.497,v*1.68),v=check(p);
    const W=seq(45,(_,i)=>check(source(2*i-1,0)).ok?1:0);
    m.metric('沟底中央线可见率',100*mean(W),'%',1);
    m.metric('中心路径',v.why);m.metric('探头距离',hypot(...sub(loc,p)),'mm');
    m.metric('落点工作距离',p[2]-(4-s.wd),'mm',2);
    m.field=q=>({H:q[2]-geo.zAt(q[0],q[1]),B:Lab.solenoid(q,1.52-s.wd,2.44,120*part(s,'objective')*(1-s.loss))});
    if(m.fast)return;
    if(on(s,'stub'))m.ray([[0,0,-20],[0,0,3-s.wd],p],'electrons','样品',{copies:5});
    arr.forEach((dest,j)=>{
     const {ok,stop,why}=check(p,j);
     if(stop)m.ray([p,Lab.mix(p,dest,stop)],ok?j===k?'signal':'secondary':'stopped',why+' · '+probes[j][1],{alpha:1,copies:4,name:j===2?'X 射线':'示意信号'})
    });
    for(let j=0;j<12;j++){
      const d=add(loc,[0,sin(j*.53),cos(j*.53)]),t=visibility(s,geo,d,p,k);
      if(t.stop)m.line([p,Lab.mix(p,d,t.stop)],t.ok?'B':'positive',{arrows:1,alpha:.79})
    }
    m.chart('沟底可见性',[['通视 1 · 遮挡 0',W]],'左壁 → 右壁',[0,1]);
    m.image('沟底 · '+probes[k][1],(x,y)=>{const q=check(source(x,y));return q.ok?.59+.22*cos(x*9+y*2):.095});
    m.image('腔室相机视图',(x,y)=>{
      const [a,b]=geo.toLocal([x*10,y*8]);
      if(!on(s,'camera')||!on(s,'holder'))return 0;
      return hypot(a,b)>6?.09:abs(a)<2&&abs(b)<1.72?abs(a)<s.trench/2?.2:.86:.51
    });
    m.label('环形 BSE',arr[1],1,'bse');m.label('ET 收集栅',arr[0],-1,'et');m.label('EDS 探头',arr[2],1,'eds');m.label('EBSD 屏',arr[3],1,'ebsd');
    m.label('相机',arr[4],-1,'camera');m.label('交换杆',[-14+s.exchange,3,5],-1,'rod');m.label('样品槽',p,-1,'stub','beam');
    m.explain='紫色标记选中的接收方向，红线停在首个遮挡处。按沟槽局部坐标和理想探头轮廓做直线判定。电子轨迹未叠加收集电场，图像供几何比较。'
  }
 });
})();
