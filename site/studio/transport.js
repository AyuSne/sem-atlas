'use strict';
const transportModel=(()=>{
 const {fixed,rad,tau,sq,B,P,C,R,M,G,T}=Studio;
 const materials=[['Al',26.98154,13,2.699],['Si',28.085,14,2.329],['C',12.01,6,2.2],['Cu',63.55,29,8.96],['Au',196.97,79,19.3]];
 const range=(E,i)=>.0276*materials[i][1]*E**1.67/(materials[i][3]*materials[i][2]**.889);
 const surface=(s,x,y)=>{
   const r=s.thickness/2000;
   switch(s.geometry){
     case 2:return x*x+y*y>=r*r?2*r:r-Math.sqrt(Math.max(0,r*r-x*x-y*y));
     case 3:return .12*Math.sin(x*18)*Math.cos(y*12);
     case 4:return Math.abs(x)<r?s.thickness/1000:0;
     case 5:return 0;
     default:return 0;
   }
 };
 function material(s,x,y,z){
   const h=s.thickness/1000;
   switch(s.geometry){
    case 0:return z<h?0:1;
    case 1:return x<0?0:1;
    case 2:return x*x+y*y+sq(z-h/2)<sq(h/2)?0:1;
    case 3:return 2;
    case 4:return 1;
    case 5:return x<0?3:4;
    case 6:return z<h*.3?0:z<h?3:1;
    case 7:return s.bulk;
    case 8:return 2;
   }
 }
 function simulate(s,count){
   const rng=randomSource(72301),X=s.beam/1000;
   const poreRadius=s.thickness/2000,poreZ=poreRadius+.035;
   let crossed=0;
   const paths=[],events=[[],[],[],[]];let silicon=0,returns=0,deposited=0,escaped=0;
   const h=surface(s,X,0),incl=s.incidence*rad;
   const hit=(kind,x,y,z,weight,exit,az,inc)=>{
     const collected=exit*(.25+.65*sq(Math.cos(.5*(az-s.direction*rad))))*(kind===3?.36:.84);
     events[kind].push({x,y,z,amount:weight,exit:exit*weight,collect:weight*collected,inc});
   };
   for(let j=0;j<count;j++){
     let x=X+(rng()-.5)*.004,y=(rng()-.5)*.004,z=surface(s,x,y)+1e-7,E=s.energy,pore=false;
     let u=Math.sin(incl),v=0,w=Math.cos(incl),si=false,back=false;
     const pts=[[x,y,z,E]];
     for(let k=0;k<72&&E>.05;k++){
       const m=material(s,x,y,z);
       if(m===1)si=true;
       const stepU=-Math.log(1-rng())*.021;
       const dE=Math.min(E,stepU*s.energy);
       const length=range(E,m)-range(E-dE,m);
       const depth=Math.max(0,z-surface(s,x,y));
       const loss=dE;
       if(depth<.05||k===0)hit(w>=0?0:1,x,y,z,loss,Math.exp(-depth/.004),tau*rng(),j);
       if(E>[1.56,1.84,.284,8.98,11.92][m])hit(3,x,y,z,loss,Math.exp(-depth/.7),tau*rng(),j);
       E-=dE;deposited+=dE;
       const x0=x,y0=y,z0=z;
       let distance=length;
       if(s.geometry===8){
         // 射线穿过球孔的弦长不计入固体内的能损步长。
         const proj=-(x*u+y*v+(z-poreZ)*w);
         const d=proj*proj-(sq(x)+sq(y)+sq(z-poreZ)-sq(poreRadius));
         if(proj>0&&d>0&&proj-Math.sqrt(d)<length){
           const half=Math.sqrt(d),entry=Math.max(0,proj-half),free=proj+half-entry;
           const energyAtEdge=E+dE*(1-entry/length);
           for(const a of [entry,entry+free])pts.push([x+u*a,y+v*a,z+w*a,energyAtEdge]);
           distance+=free;pore=true
         }
       }
       x+=u*distance;y+=v*distance;z+=w*distance;
       if(z<surface(s,x,y)){
         let l=0,r=1;
         for(let n=0;n<12;n++){
           const a=(l+r)/2;
           if(z0+(z-z0)*a<surface(s,x0+(x-x0)*a,y0+(y-y0)*a))r=a;else l=a;
         }
         x=x0+(x-x0)*r;y=y0+(y-y0)*r;z=surface(s,x,y);
         if(E>.05){
           back=true;returns++;
           hit(2,x,y,z,E/s.energy,1,Math.atan2(v,u),j);
           hit(1,x,y,z,.08*E/s.energy,1,tau*rng(),j);
         }
         pts.push([x,y,z,E]);escaped+=E;break;
       }
       if(material(s,x,y,z)===1)si=true;
       pts.push([x,y,z,E]);
       const Z=materials[m][2],kappa=.009*(Z/13)**.72*(s.energy/(E+.6))**.67;
       const r=rng(),co=1-2*kappa*r/(1-r+kappa);
       const sin=Math.sqrt(Math.max(0,1-co*co)),az=tau*rng(),p=sin*Math.cos(az),q=sin*Math.sin(az),mxy=Math.hypot(u,v);
       if(mxy<1e-8){u=p;v=q;w=Math.sign(w)*co}
       else [u,v,w]=[co*u+(p*u*w-q*v)/mxy,co*v+(p*v*w+q*u)/mxy,co*w-p*mxy];
       if(E<=.05||k===71){deposited+=E;E=0;pts.at(-1)[3]=0}
     }
     if(si)silicon++;
     if(pore)crossed++;
     paths.push({pts,back,si,pore})
   }
   return {paths,events,crossed,silicon,returns,h,X,deposited,escaped}
 }
 const common=[['geometry','样品',['铝膜 / 硅','铝硅界面','铝颗粒 / 硅','起伏碳表面','硅沟槽','铜金界面','铝铜硅三层','均匀块体','碳中球孔']],
 ['bulk','块体材料',materials.map(m=>m[0]),1,s=>s.geometry===7],knob.energy,
 ['thickness','膜厚或特征直径',20,1000,100,10,' nm',s=>[0,2,4,6,8].includes(s.geometry)],
 ['beam','入射点 X',-600,600,0,10,' nm'],['incidence','束倾角',-50,50,0,1,'°']];
 function set(s,n){return s.memo('mc',[n,s.energy,s.geometry,s.thickness,s.beam,s.incidence,s.direction,s.bulk],()=>simulate(s,n))}
 function show(g,s,data,box,layer=0){
   const {X,h,paths}=data;
   const r=Math.max(.08,range(s.energy,material(s,X,0,h+.001)),range(s.energy,1)*.28);
   const v=g.view(box,s.yaw,s.pitch,r*2.08,r*1.8),z0=h+r*.27;
   const pt=(x,y,z)=>v.pt(x-X,y,z-z0);
   g.clip(box,()=>{
    const extent=r*.73;
    for(let i=0;i<2;i++){
     for(let k=-6;k<=6;k++){
       const seg=[];
       for(let j=-25;j<=25;j++){
        const x=X+extent*(i?k/6:j/25),y=extent*(i?j/25:k/6);
        seg.push(pt(x,y,surface(s,x,y)))
       }
       g.path(seg,'#91b8d678',.75)
     }
    }
    if([0,2,6].includes(s.geometry))for(const factor of s.geometry===6?[.3,1]:[1]){
      const plane=s.thickness/1000*factor;
      g.path([[-1,-1],[1,-1],[1,1],[-1,1],[-1,-1]].map(([x,y])=>pt(X+x*extent,y*extent,plane)),P,1,'#6aaefa18');
    }
    if(s.geometry===8){
      const R=s.thickness/2000;
      for(const a of [0,.25,.5,.75])g.path(Array.from({length:65},(_,j)=>{
        const t=tau*j/64;
        return pt(R*Math.cos(a*Math.PI)*Math.sin(t),R*Math.sin(a*Math.PI)*Math.sin(t),R+.035+R*Math.cos(t))
      }),P+'be',1)
    }
    if(s.geometry===1||s.geometry===5)g.path([[-1,0],[1,0],[1,1],[-1,1]].map(([y,z])=>pt(0,y*extent,h+z*r)),P,.7,'#72aeff22');
    const p=pt(X,0,h);
    g.path([pt(X-Math.sin(s.incidence*rad)*r*.6,0,h-Math.cos(s.incidence*rad)*r*.6),p],B,2.5);
    const take=s.single?1:Math.min(paths.length,190);
    for(let i=take-1;i>=0;i--){
     const {pts,back,si}=paths[s.single?(s.ray??0):i];
     const end=1+Math.floor((pts.length-1)*s.t);
     const coords=pts.slice(0,end).map(([x,y,z])=>pt(x,y,z));
     if(layer===1){
       for(let j=1;j<end;j++)g.dot(coords[j][0],coords[j][1],Math.min(5,9*Math.sqrt((pts[j-1][3]-pts[j][3])/s.energy)),B+'50');
     }else{
       g.path(coords,i===0?C:back?B+'92':si?P+'59':T+'68',i===0?1.8:.84);
       if(i===0)g.dot(coords.at(-1)[0],coords.at(-1)[1],3,B)
     }
    }
    g.dot(p[0],p[1],4,B,1.6);
   });
   g.text(box[0]+5,box[1]+9,'跨度 '+fixed(box[2]/v.S,2)+' µm',M,'left',11);
 }
 register('transport','三维电子输运',29,'入射、偏转、能量损失与返回真空，共用一组轨迹。',[
  ...common,['count','入射轨迹数',10,1000,160,10,' 条'],['single','追踪',['电子群','单条轨迹']],['ray','轨迹编号',0,9,0,1,'',s=>s.single],['plot','绘制',['电子轨迹','沉积事件']]
 ],(g,q)=>{
  const data=set({...q,direction:0},q.count),boxes=g.split(.63);
  const box=g.panel(boxes[0],'材料剖面 · 蒙特卡洛','X = '+q.beam+' nm · '+(q.geometry===8?'蓝色球孔，孔内能量不变':'橙色返回，蓝色进入硅'));
  show(g,q,data,box,q.plot);
  const trace=data.paths[q.single?q.ray:0].pts,idx=Math.floor((trace.length-1)*q.t);
  const u=g.axes(boxes[1],'选中电子 · 剩余能量','按事件顺序　0 至 '+q.energy+' keV');
  g.graph(u,t=>trace[Math.round(t*(trace.length-1))][3]/q.energy,B,1.6);
  g.dot(u[0]+q.t*u[2],u[1]+u[3]*(1-trace[idx][3]/q.energy),4,T);
  const observed=q.geometry===8?data.crossed:data.silicon;
  const statistic=q.geometry===8?'穿过孔洞':'进入硅';
  return `${observed} / ${q.count} 条${statistic}（${fixed(observed/q.count*100)}%），${data.returns} 条返回。选中轨迹在事件 ${idx} 后剩余 ${fixed(trace[idx][3],2)} keV。${q.count>190?'绘制前 190 条，统计全部。':''}`
 },{time:'事件进度',start:1,rotate:true,limit:'简化三维蒙特卡洛，步长按能量损失与经验射程差估计，散射角采用屏蔽散射的近似分布，单步跨界按起点材料处理。仅用于比较趋势。坐标随射程缩放，颗粒按球内判定铝相，球下狭缝近似为硅。碳中孔顶深 35 nm，孔内直线飞行，不计能量损失。'});
 register('origin','像素的来源',30,'同一次入射，哪些位置最终贡献了信号？',[
  knob.view,['layer','观察阶段',['产生','逸出','收集'],2],...common,['direction','收集方位',-180,180,0,5,'°']
 ],(g,q)=>{
  const data=set(q,240),boxes=g.split(.52);
  const left=g.panel(boxes[0],'入射与散射','入射 X = '+q.beam+' nm · 第一条轨迹为白色');
  show(g,{...q,t:1,single:0},data,left);
  const [x,y,w,h]=g.panel(boxes[1],knob.view[2][q.view]+' · 来源俯视','十字为入射点 · 亮度按当前通道归一');
  const pts=data.events[q.view],field=['amount','exit','collect'][q.layer];
  const scale=Math.max(.003,range(q.energy,1)*(q.view===0?.003:.5));
  const sum=k=>pts.reduce((n,p)=>n+p[k],0);
  const total=sum(field),max=pts.reduce((v,p)=>Math.max(v,p[field]),0);
  let outside=0,rms=0;
  g.clip([x,y,w,h],()=>{
   for(const p of pts){
     if(!p[field])continue;
     const r=Math.hypot(p.x-data.X,p.y);
     rms+=sq(r)*p[field];
     if(Math.abs(p.x-data.X)>scale*w/Math.min(w,h)||Math.abs(p.y)>scale*h/Math.min(w,h))outside++;
     const f=Math.sqrt(p[field]/max);
     const u=x+w/2+(p.x-data.X)*Math.min(w,h)/2/scale,v=y+h/2+p.y*Math.min(w,h)/2/scale;
     g.c.globalAlpha=f*.8;
     g.dot(u,v,1.2+f*2,T)
   }
   g.c.globalAlpha=1;
   g.cross(x+w/2,y+h/2,9,B)
  });
  g.text(x+3,y+8,'短边 ±'+fixed(scale*1000,0)+' nm',M,'left',11);
  const phi=q.direction*rad;g.arrow(x+w-28,y+24,x+w-28+18*Math.cos(phi),y+24+18*Math.sin(phi),P);
  return total?`相对权重　产生 ${fixed(sum('amount'),2)} → 逸出 ${fixed(sum('exit'),2)} → 收集 ${fixed(sum('collect'),2)}。横向均方根半径 ${fixed(1000*Math.sqrt(rms/total))} nm。${outside?'统计含图外事件。':''}`:'本批没有可用事件。检查激发阈值、样品和能量。';
 },{rotate:true,limit:'SE1、SE2 按传播方向和出射事件分组，BSE 标在出射点，X 射线在阈值以上按能量沉积取权。深度衰减与方位接受率为教学权重，只比较同一通道。统计 240 条，绘制前 190 条。'});
 return {range,simulate,material}
})();
