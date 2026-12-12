'use strict';
const Charged=(()=>{
 const {def,PI,tau,deg,clamp,sq,fix,steps,seq,cos,sin,sqrt,max,min,abs,hypot,add,mul,sub,unit,polar,on,offset,spot,part,rms,disk,exp,log,gauss,mean,solenoid,norm,cross,lerp}=Lab;
 // Boris 推进。长度 mm，电场 V/mm，磁场 mT，动量归一到 mₑc。
 const rest=510998.95;
 function boris(point,dir,ev,fields,exit,{step=.10,n=600,limit=.17}={}){
   let p=point,u=mul(unit(dir),sqrt(ev/rest*(2+ev/rest))),clock=0;
   const path=[p],energy=[ev],times=[0];
   let end=null;
   for(let i=0;i<n;i++){
    const {E=[0,0,0],B=[0,0,0]}=fields(p);
    const u2=u[0]*u[0]+u[1]*u[1]+u[2]*u[2],gamma=sqrt(1+u2);
    const ds=min(step*gamma/max(1e-9,sqrt(u2)),limit*rest*gamma/(299.792458*hypot(B[0],B[1],B[2])+1e-10),sqrt(.25*step*rest/(hypot(E[0],E[1],E[2])+1e-10)));
    const k=-ds*.5/rest,ex=E[0]*k,ey=E[1]*k,ez=E[2]*k;
    const x=u[0]+ex,y=u[1]+ey,z=u[2]+ez;
    const f=k*299.792458/sqrt(1+x*x+y*y+z*z),a=B[0]*f,b=B[1]*f,c=B[2]*f;
    const tx=x+y*c-z*b,ty=y+z*a-x*c,tz=z+x*b-y*a;
    const h=2/(1+a*a+b*b+c*c);
    const nx=x+(ty*c-tz*b)*h+ex,ny=y+(tz*a-tx*c)*h+ey,nz=z+(tx*b-ty*a)*h+ez;
    const next=[nx,ny,nz],g=sqrt(1+nx*nx+ny*ny+nz*nz);
    const prev=p;
    p=[p[0]+(u[0]/gamma+nx/g)*ds*.5,p[1]+(u[1]/gamma+ny/g)*ds*.5,p[2]+(u[2]/gamma+nz/g)*ds*.5];
    u=next;clock+=ds/.299792458;
    path.push(p);energy.push(rest*(g-1));times.push(clock);
    end=exit(p,prev,u,energy.at(-1));
    if(end)break
   }
   return {path,energy,times,end:end||'停在计算窗',duration:clock}
 }
 function addTrack(m,tr,type,name,other={}){
   m.ray(tr.path,type,tr.end,{energy:tr.energy,times:tr.times,name,...other})
 }
 function axisField(p,s,z0,width,A){
   return solenoid([p[0]-s.dx-s.tilt*.001*p[2],p[1]-s.dy,p[2]],z0,width,A)
 }
 const kinds=['常规场外','半浸没','浸没磁场','镜筒内'];
 function poleData(s){
   const k=s.kind,z0=k===3?1:-3.8;
   const sample=k===3?1+(s.wd-6)*.12:z0+3+s.wd;
   const peak=[z0,z0+2.6,z0+4,z0][k],w=[1.23,2.25,3.6,1.83][k]*sqrt(s.gap/2.4);
   const A=78*s.amps*part(s,'lens')*part(s,'coil')*(1-s.loss)*sqrt(2.4/s.gap)*sqrt(1.9/s.bore)*(1.13-.18*s.cone);
   return {k,z0,sample,peak,w,A}
 }
 function poleBody(g,s){
   const {k,z0,sample}=poleData(s),c=s.cone;
   g.part('lens',[0,0,-3],()=>g.local(offset(s,z0),[s.tilt*.001,0,1],g=>{
     if(k===0||k===3)g.lens(z0,7.7,7.0,s.bore,s.gap,.095+c*.055,false);
     else{
       const z=z0;
       g.lathe([[s.bore,-4.3],[7.5,-4.3],[7.8,-4],[7.8,2.1],[6.68,2.6],[6.68,-3.2],[s.bore+1.08,-3.2],[s.bore+.62,1.3],[s.bore,.94]],'steel',g.cut,[0,0,z]);
       g.lathe([[s.bore+.78,1.55],[5.5,1.55],[7.8,1.34],[7.8,2.22],[s.bore+.8+c,3.85],[s.bore,3.98],[s.bore,3.48]],'dark',g.cut,[0,0,z]);
       g.ring(z+4,s.bore,s.bore+.7,.22,'bright');g.bolts(z-4.31,5.7,9,.19);
       g.flange(z-4.36,s.bore,8.14,.24)
     }
   }));
   g.part('coil',[3.5,0,0],()=>g.stack(z0+(k===1||k===2?-.7:0),6.43,max(s.bore+1.28,3.6),3.92,13,8));
   g.part('sample',[0,0,4.4],()=>g.plate(sample+.19,k===3?min(1.22,.63*s.bore):5,s.angle*deg));
   g.part('collector',[0,0,-4.5],()=>{g.flange(-10,.76,4.4,.81,'chip');g.torus(-9.6,2.45,.09,'gold',false)})
 }
 def('pole',{
   parts:[['lens','物镜极靴与磁轭'],['coil','励磁线圈'],['sample','倾转样品'],['collector','上方收集环']],
   params:[['kind','物镜布局',kinds,1],['amps','励磁电流',0,3,1.5,.05,'A'],['gap','极靴间隙',1.2,4.5,2.4,.1,'mm'],['bore','通孔半径',1.1,2.7,1.9,.1,'mm'],['cone','极靴锥度',0,1,.55,.05],['wd','工作距离示值',2,12,6,.25,'mm'],['angle','样品倾角',-45,45,0,1,'°'],['energy','入射能量',5,30,15,1,'keV'],['exit','出射动能',2,100,26,1,'eV']],
   span:32,plane:0,shape:['kind','wd','bore','gap','cone','angle'],build:poleBody,
   run(m,s){
    const {k,z0,sample,peak,w,A}=poleData(s);
    m.field=p=>({B:axisField(p,s,peak,w,A)});
    const bz=m.field([0,0,sample]).B[2],entrance=-13;
    m.metric('样品处轴向场',bz,'mT',1);m.metric('场峰位置',peak,'mm');
    m.metric('样品位置',sample,'mm');
    const inside=p=>p[2]>z0-3.5&&p[2]<z0+3.5&&on(s,'lens')&&hypot(...sub(p,offset(s,z0)).slice(0,2))>=s.bore;
    const e=[];
    const landing=p=>p[2]>=sample-p[1]*Math.tan(s.angle*deg);
    for(const [x,y] of disk(34,1.05)){
     const tr=boris([x,y,entrance],[0,0,1],s.energy*1000,m.field,p=>inside(p)?'孔缘':landing(p)?(on(s,'sample')?'入射到样品':'离开'):'',{step:.16});
     addTrack(m,tr,'electrons','入射电子');
     if(tr.end==='入射到样品')e.push(tr.path.at(-1));
    }
    m.metric('入射束 RMS 半径',e.length?rms(e):'无入射','mm',3);
    let accepted=0;
    if(e.length)for(let j=0;j<36;j++){
      const a=j*2.4,theta=(.12+.68*j/36);
      const p=[0,0,sample];
      const tr=boris(p,[sin(theta)*cos(a),sin(theta)*sin(a),-cos(theta)],s.exit,m.field,q=>{
       if(inside(q))return '孔缘';
       if(q[2]<=-9.65){
         const r=hypot(q[0],q[1]);return on(s,'collector')&&r>=.76&&r<=4.4?'上环收集':'逸出'
       }
       if(q[2]>sample+.02||hypot(...q)>15)return '离窗'
      },{step:.125,limit:.29,n:950});
      if(tr.end==='上环收集')accepted++;
      addTrack(m,tr,'secondary','返回电子',{alpha:.36})
    }
    m.metric('上环收集示例',accepted,'条',0);
    if(m.fast)return;
    Magnet.fieldLines(m,p=>m.field(p).B,seq(12,i=>polar(.42+(i%3)*.79,i*tau/12,peak)),'B',.24,78);
    m.chart('轴向磁场 · mT',[['Bz',steps(-14,14,141,z=>m.field([0,0,z]).B[2])]],'−14 → +14 mm · 游标为样品',null,(sample+14)/28);
    m.points=e;spot(m,e,.45);
    m.label('极靴',[-s.bore-.21,0,z0+1.2],-1,'lens');m.label('励磁绕组',[5,1,z0],1,'coil');
    m.label('样品',[0,0,sample],1,'sample','beam');m.label('收集环',[-2.4,0,-10],-1,'collector');
    m.explain='按极靴开口与布局设置轴上场，再用近轴径向展开推进带电粒子。场峰、磁路及镜筒内样品行程为代表性示意，倾转只影响入射截面。返回电子从样品中心起算，不代表探测效率。'
   }
 });
 def('retarding',{
   span:28,plane:4,shape:['wd','angle'],parts:[['obj','物镜'],['ground','接地电极'],['bias','偏压电极'],['sample','样品及绝缘座']],
   params:[['energy','镜筒能量',1,30,10,.5,'keV'],['biasKV','负偏压幅值',0,20,9,.5,'kV'],['wd','电极间距',2,10,6,.5,'mm'],['angle','样品倾角',-22,22,0,1,'°'],['amps','物镜励磁',0,2,1.1,.05,'A'],['out','出射初能',1,100,12,1,'eV']],
   presets:[['直接 1 keV',{energy:1,biasKV:0}],['10 降到 1 keV',{energy:10,biasKV:9}]],
   build(g,s){
     g.part('obj',[0,0,-4],()=>g.lens(-4.7,6.68,6.43,1.69));
     g.part('ground',[2.8,0,-1.4],()=>g.flange(0,1.92,5.72,.56,'bright'));
     g.part('bias',[-3.2,0,2],()=>{
       g.local([0,0,s.wd],[0,-sin(s.angle*deg),cos(s.angle*deg)],g=>{g.ring(.22,3.72,5.54,.54,'gold',false);g.ring(.64,3.62,5.4,.31,'ceramic',false)});
       g.tube([[-4,0,s.wd+.44],[-5.6,0,s.wd+.44],[-7.4,0,s.wd+1],[-7.4,0,s.wd+2]],.14,'red')
     });
     g.part('sample',[0,0,3],()=>g.plate(s.wd+.22,3.54,s.angle*deg))
   },
   run(m,s){
    const U=1000*s.biasKV*part(s,'bias')*part(s,'ground')*(1-s.loss);
    const A=s.amps*85*part(s,'obj'),tan=Math.tan(s.angle*deg),L=s.wd;
    const potential=([x,y,z])=>-U*clamp(z/max(1,L+y*tan));
    m.field=p=>{
       const gap=max(1,L+p[1]*tan),v=clamp(p[2]/gap);
       return {E:v>0&&v<1?[0,gap>1?-U*v*tan/gap:0,U/gap]:[0,0,0],V:-U*v,B:axisField(p,s,-4.7,1.68,A)}
    };
    const e0=s.energy*1000,E=e0-U,hit=[];
    m.metric('着陆能量',E>0?E/1000:'束流折返','keV');
    m.metric('镜筒速度',Lab.speed(e0)/1e6,'×10⁶ m/s');
    m.metric('表面场强',abs(U)/L,'V/mm');
    m.metric('返回末能量',E>0&&on(s,'sample')?(s.out+U)/1000:'无返回','keV',3);
    for(const [x,y] of disk(32,.62)){
      const tr=boris([x,y,-12],[0,0,1],e0,m.field,(p,q,u)=>{
        if(p[2]>=L+p[1]*tan&&E>0)return on(s,'sample')?'到达样品':'离开';
        if(p[2]>-.1&&u[2]<0&&E<=0)return '折返';
        if(p[2]<-12.1||hypot(...p)>16)return '出窗'
      },{step:.06,n:530});
      if(tr.end==='到达样品')hit.push(tr.path.at(-1));
      if(tr.end==='折返'){
         tr.path.push(...tr.path.slice(0,-1).reverse());
         tr.energy.push(...tr.energy.slice(0,-1).reverse());
         tr.times.push(...tr.times.slice(0,-1).reverse().map(t=>2*tr.duration-t))
       }
      addTrack(m,tr,'electrons','入射电子')
    }
    if(hit.length)for(let j=0;j<24;j++){
      const p=[0,0,L-.001],a=j*tau/24,r=.46+j*.04;
      const tr=boris(p,[cos(a)*r,sin(a)*r,-1],s.out,m.field,q=>q[2]<=-10?'进入镜筒':hypot(...q)>15?'离窗':null,{step:.12});
      addTrack(m,tr,'secondary','返回电子')
    }
    m.metric('样品面 RMS 半径',hit.length?rms(hit):'无照射','mm',3);
    if(m.fast)return;
    for(let j=0;j<12;j++){
      const [x,y]=polar(2.5,j*tau/12,0);
      if(U)m.line(steps(0,1,22,t=>[x,y-t*t*L*tan*.5,t*(L+y*tan)]),'E',{arrows:1})
    }
    m.chart('轴上动能 · keV',[['入射',steps(-11,L,128,z=>max(0,(e0+potential([0,0,z]))/1000))],['返回',steps(-11,L,128,z=>hit.length?(s.out+U+potential([0,0,z]))/1000:null)]],'镜筒 → 表面');
    m.label('接地环',[-4.1,.5,0],-1,'ground');m.label('物镜',[4.8,0,-4.9],1,'obj');
    m.label('绝缘样品座',[2.5,0,L+.26],1,'sample');m.label('负偏压',[-4.65,0,L+.35],-1,'bias','beam');
    m.points=hit;spot(m,hit,.72);
    m.explain='电极间用线性电势近似，场外忽略边缘场。着陆与返回动能取轴上电势差，轨迹数值积分。能量不足时显示回转位置，回程按对称路径示意。'
   }
 });
 return {boris,addTrack,axisField,poleData,poleBody}
})();
