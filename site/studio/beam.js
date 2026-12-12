'use strict';
(()=>{
const {C,T,B,M,R,G,P,rad,tau,sq,fixed}=Studio;
function ray(q,h,v){
 let u=h,angle=v,prev=0;
 const out=[];
 for(const [plane,k] of [[0,0],[2,q.c1],[5,q.c2],[6,0],[8,q.obj],[10,0]]){
   u+=(plane-prev)*angle;prev=plane;
   if(plane===6&&Math.abs(u)>q.gate)return {out:out.concat([[plane,u]]),blocked:true};
   out.push([plane,u]);angle-=k*u;
 }
 return {out,blocked:false}
}
function along(out,z){
 for(let j=1;j<out.length;j++){
  const [l,a]=out[j-1],[r,b]=out[j];
  if(z<=r)return a+(b-a)*(z-l)/(r-l)
 }
}
register('column','完整电子光路',9,'选一圈入射电子，从枪口追到最终束斑。',[
 ['c1','第一聚光镜',0,1.25,.9,.01],['c2','第二聚光镜',0,1.25,.42,.01],
 ['gate','光阑半径',0,1.3,.25,.01,' mm'],['obj','物镜焦度',0,1.5,.83,.01],
 ['group','追踪电子',['全部','内圈','中圈','外圈']],['current','入射电流',10,500,100,10,' pA'],['div','发散半角',40,300,220,5,' mrad'],['diam','有效源直径',0,80,18,2,' µm']
],(g,q)=>{
 const [left,right]=g.split(.56),z=q.t*10;
 const A=g.panel(left,'镜筒剖面','金色为外圈，红点为被挡轨迹');
 const [x,y,w,h]=A;
 const v=g.view(A,q.yaw,q.pitch,5.6,12.9);
 const point=(r,a,d)=>v.pt(r*Math.cos(a),r*Math.sin(a),d-5);
 const rays=q.memo('rays',[q.div,q.diam,q.c1,q.c2,q.gate,q.obj],()=>{
  const rng=randomSource(72);
  return Array.from({length:420},(_,i)=>{
   const r=Math.sqrt((i+.5)/420),a=i*2.399963;
   return {...ray(q,(rng()-.5)*q.diam/1000,r*q.div/1000),a,r,group:Math.floor(3*r)}
  })
 });
 const passed=rays.filter(r=>!r.blocked);
 const scale=Math.max(.02,...rays.map(o=>Math.abs(along(o.out,z)||0)));
 const [u,j,a,b]=g.panel(right,'横截面　z = '+fixed(z)+' mm','截面半径刻度 ±'+fixed(scale,2)+' mm');
 const cx=u+a/2,cy=j+b/2,D=Math.min(a,b)*.44;
 g.line(cx-D,cy,cx+D,cy);g.line(cx,cy-D,cx,cy+D);
 for(let k=1;k<=3;k++)g.dot(cx,cy,k*D/3,G,.65);
 g.clip(A,()=>{
  v.band(.89,-6.05,.44,.22,'#7d91a5');
  v.band(.47,-5.95,.4,.08,'#c68852');
  v.band(.97,-4.36,.18,.44,'#67878e');
  const labelY=[];
  for(const [d,title] of [[0,'枪口交叉点'],[2,'聚光镜 1'],[5,'聚光镜 2'],[6,'光阑'],[8,'物镜'],[10,'样品']]){
    const H=d-5;
    if(d!==0){v.band(d===10?1.6:d===6?Math.max(1.28,q.gate*1.9+.12):1.28,H,.2,d===10?0:d===6?q.gate*1.9:1,d===6?'#ba7859':'#668398');if(d!==6&&d!==10)v.band(1.23,H+.22,.18,1,'#be723f')}
    const [,yy]=v.pt(0,0,H);
    const step=Math.min(16,(h-14)/5);
    const Y=clamp(yy,(labelY.at(-1)??y+7-step)+step,y+h-7-step*(5-labelY.length));
    labelY.push(Y);
    g.text(x+3,Y,title,M,'left',11,Math.min(68,w*.27));
    if(Math.abs(Y-yy)>3)g.line(x+Math.min(68,w*.27)+6,Y,x+w*.38,yy,G,.8)
  }
  for(let i=0;i<rays.length;i+=7){
    const o=rays[i],col=[T,P,B][o.group],on=!q.group||o.group===q.group-1;
    const pts=o.out.map(([d,r])=>point(r*1.9,o.a,d));
    g.path(pts,col+(on?'9e':'15'),on?.95:.55);
    const r=along(o.out,z);
    if(r!=null&&on){const [px,py]=point(r*1.9,o.a,z);g.dot(px,py,1.85,col)}
    if(o.blocked){const [px,py]=pts.at(-1);g.dot(px,py,1.5,R)}
  }
  v.ring(1.55,z-5,T,1.5)
 });
 for(const o of rays){
   const r=along(o.out,z);
   if(r==null)continue;
   const col=[T,P,B][o.group];
   g.dot(cx+r*Math.cos(o.a)*D/scale,cy+r*Math.sin(o.a)*D/scale,1.45,col+(!q.group||q.group===o.group+1?'df':'22'))
 }
 const rms=Math.sqrt(passed.reduce((s,r)=>s+sq(r.out.at(-1)[1]),0)/Math.max(1,passed.length));
 return '420 条射线通过 '+passed.length+' 条，束流 '+fixed(q.current*passed.length/rays.length)+' pA。'+(passed.length?'样品面均方根半径 '+fixed(rms*1000,1)+' µm。':'没有电子到达样品。')+'截面沿轴移动，样品位置固定。'
},{rotate:true,time:'截面',pitch:.18,limit:'近轴薄透镜，焦度单位 mm⁻¹。沿轴坐标以交叉点为零，透镜示意环不截束，仅光阑截束。枪极为结构示意。光路横向放大，截面独立缩放。每条射线携带相同份额的入射电流。改变镜片焦度为零可观察缺少该片时的束路。'});
function emittance(pts){
 if(!pts.length)return 0;
 const mean=fn=>pts.reduce((s,p)=>s+fn(p),0)/pts.length;
 const x=mean(p=>p[0]),v=mean(p=>p[1]);
 return Math.sqrt(Math.max(0,mean(p=>sq(p[0]-x))*mean(p=>sq(p[1]-v))-sq(mean(p=>(p[0]-x)*(p[1]-v)))))
}
register('phase','相空间与亮度',16,'同一批点，为什么束腰更细，方向却更散？',[
 ['size','源半径',.1,.7,.3,.05,' mm'],['alpha','角度上限',10,140,80,5,' mrad'],['lens','透镜焦度',0,.6,.35,.01,' mm⁻¹'],knob.gate,knob.current
],(g,q)=>{
 const boxes=g.split(.5),pts=[],end=[],all=[];
 for(let i=0;i<900;i++){
   const r=Math.sqrt(i/900),h=r*Math.cos(i*2.4)*q.size,a=r*Math.sin(i*2.4)*q.alpha;
   const x=h+.004*a,v=a-q.lens*x*1000,p=[x+v*q.t*.006,v];
   pts.push([h,a]);all.push(p);if(Math.abs(x)<=q.gate)end.push(p)
 }
 const X=Math.max(1.2,...all.map(p=>Math.abs(p[0]))),Y=Math.max(260,...all.map(p=>Math.abs(p[1])));
 [pts,end].forEach((arr,k)=>{
   const [x,y,w,h]=g.panel(boxes[k],k?'透镜后 '+fixed(6*q.t)+' mm':'入射分布','位置 ±'+fixed(X)+' mm  ·  倾角 ±'+fixed(Y,0)+' mrad');
   g.line(x,y+h/2,x+w,y+h/2);g.line(x+w/2,y,x+w/2,y+h);
   for(const [u,v] of arr)g.dot(x+w/2+u*w*.47/X,y+h/2-v*h*.47/Y,1.4,k?T:B);
   g.text(x+w/2+6,y+7,'倾角',M,'left');g.text(x+w-3,y+h/2+12,'位置',M,'right');
 });
 return `发射度从 ${fixed(emittance(pts),2)} 到 ${fixed(emittance(end),2)} mm·mrad，透过 ${fixed(q.current*end.length/900)} pA。若保留全部点，出射发射度为 ${fixed(emittance(all),2)}。`
},{time:'传播',limit:'单方向相空间。固定能量下用协方差矩阵行列式的平方根估计几何均方根发射度。截束时只统计保留的射线。'});
register('stop','光阑、偏心与污染',19,'同时看透过孔的电子和它们落下的位置。',[
 knob.gate,['offset','孔心偏移',-.8,.8,0,.02,' mm'],['dirt','右侧遮挡',0,80,12,1,'%'],['charge','孔边电场',-1,1,.15,.05],knob.current
],(g,q)=>{
 const box=g.split(.5),frames=[g.panel(box[0],'孔前 · 俯视','青色通过，灰色被截获'),g.panel(box[1],'孔后 · 样品面','理想点位于十字中心')];
 const [x,y,w,h]=frames[0],D=Math.min(w,h)*.35,a=x+w/2,b=y+h/2;
 const [u,v,W,H]=frames[1],cx=u+W/2,cy=v+H/2;
 g.clip(frames[0],()=>{
  g.dot(a+q.offset*D,b,D*q.gate,B,1.6);
  for(let i=0;i<11;i++)if(q.dirt)g.dot(a+(q.offset+.95*q.gate)*D,b+q.gate*D*(i/10-.5),q.gate*D*q.dirt/100,'#a76247aa')
 });
 g.cross(cx,cy,10,M);let pass=0,sum=0;
 const rng=randomSource(725);
 for(let i=0;i<1800;i++){
   const r=Math.sqrt(rng()),X=r*Math.cos(i*2.4),Y=r*Math.sin(i*2.4),s=X-q.offset;
   const dist=Math.hypot(s-.95*q.gate,Math.max(0,Math.abs(Y)-.5*q.gate));
   const ok=Math.hypot(s,Y)<=q.gate&&dist>=q.dirt/100*q.gate;
   g.dot(a+X*D,b+Y*D,1.15,ok?T+'bd':'#849cad56');
   if(!ok)continue;
   const px=.45*X*r*r+q.charge*.8/(1+4*dist);
   g.dot(cx+px*D,cy+.45*Y*D*r*r,1.2,B+'aa');sum+=px;pass++
 }
 return `透过 ${pass} / 1800，约 ${fixed(q.current*pass/1800)} pA。${pass?'束心横向偏移 '+fixed(sum/pass,3)+' 相对单位。':'束流已被遮挡。'}`
},{limit:'孔前为均匀圆束，右侧颗粒形成局部几何遮挡。孔后图分开模拟三阶球差和随孔边距离变化的偏转，电场采用相对强度。'});
register('stigma','四极场与消像散',22,'两组相差 45° 的补偿场，共同改变焦线方向。',[
 knob.focus,['angleX','补偿 X',-3,3,-.5,.1],['angleY','补偿 Y',-3,3,.25,.05],
 ['axis','原始像散方向',0,180,22.5,2.5,'°'],['amp','原始幅度',0,3,2,.1],
 ['show','四极分量',['合成','仅 X','仅 Y']],['panel','观察',['样品束斑','双焦线','微球成像']]
],(g,q)=>{
 const boxes=g.split(.48),left=g.panel(boxes[0],'四极场 · 沿束轴看','箭头为补偿的等效横向力');
 const [x,y,w,h]=left,D=Math.min(w,h)*.37,cx=x+w/2,cy=y+h/2;
 const X=q.show===2?0:q.angleX,Y=q.show===1?0:q.angleY;
 const u=q.amp*Math.cos(2*q.axis*rad)+X,v=q.amp*Math.sin(2*q.axis*rad)+Y;
 const m=Math.hypot(u,v),theta=Math.atan2(v,u)/2;
 g.dot(cx,cy,D,G,1);
 for(let k=0;k<8;k++){
   const a=k*tau/8,b=cx+D*Math.cos(a),d=cy+D*Math.sin(a);
   g.ball(b,d,D*.125,k%2?B:T);
   g.text(cx+D*1.24*Math.cos(a),cy+D*1.24*Math.sin(a),k%2?'Y':'X',k%2?B:T)
 }
 for(let i=-4;i<=4;i++)for(let j=-4;j<=4;j++){
   if(i*i+j*j>17)continue;
   const dx=i*D/5,dy=j*D/5;
   if(!X&&!Y){g.dot(cx+dx,cy+dy,.85,G);continue}
   g.arrow(cx+dx,cy+dy,cx+dx-.082*(X*dx+Y*dy),cy+dy+.082*(X*dy-Y*dx),T,1)
 }
 const right=g.panel(boxes[1],['样品面 · 横截面','两条焦线 · 沿轴观察','同一组模拟微球'][q.panel],'两主轴最佳焦面相距 '+fixed(2*m,2));
 const [a,b,W,H]=right,s=Math.min(W,H)*.43/9;
 const f=q.focus;
 if(q.panel===1){
   const cy=b+H/2,scale=W/21,fold=z=>a+W/2+z*scale;
   for(const side of [1,-1]){
     const x=fold(side*m);
     g.line(x,b,x,b+H,side===1?B:T);
     for(let k=-5;k<=5;k++)g.line(a,cy+H*k*.075,a+W,cy-H*k*.075*(a+W-x)/(x-a),side===1?B+'a0':T+'a0');
   }
   g.line(fold(f),b,fold(f),b+H,C,2);
 }else if(q.panel===2){
   const im=scanFrame({...instrumentDefault,focus:f,stigma:u,angle:v,zoom:3.5,current:300,dwell:4},220,166);
   const buffer=document.createElement('canvas');buffer.width=220;buffer.height=166;buffer.getContext('2d').putImageData(im.image,0,0);
   g.image(right,buffer)
 }else{
 g.c.save();g.c.translate(a+W/2,b+H/2);g.c.rotate(theta);
 for(let i=0;i<900;i++){
  const r=Math.sqrt(i/900)*s;
  g.dot(Math.hypot(.35,f-m)*Math.cos(i*2.4)*r,Math.hypot(.35,f+m)*Math.sin(i*2.4)*r,1.12,B+'b0')
 }
 g.c.restore();
 }
 return `剩余像散 ${fixed(m,2)}。理想补偿 X = ${fixed(-q.amp*Math.cos(2*q.axis*rad),1)}，Y = ${fixed(-q.amp*Math.sin(2*q.axis*rad),1)}。在 ±${fixed(m,1)} 比较两条焦线。`
},{limit:'正交基的两重像散向量按双角相加，主方向取合成角的一半。场图表示等效横向作用，蓝绿和金色球是两组磁极位置，忽略镜筒旋转。'});
register('wobble','光轴对中与摆动',24,'焦点来回变化，跟踪同一颗粒的中心。',[
 ['decenter','束横向偏移',-2,2,.8,.1],['slope','束倾角',-2,2,.25,.05],['axis','光阑偏心',-2,2,0,.1],['swing','调焦幅度',0,2,1,.1],['drift','单向漂移',-1,1,0,.1]
],(g,q)=>{
 const boxes=g.split(),[x,y,w,h]=g.panel(boxes[0],'调焦中的参考颗粒','十字固定在理想落点');
 const t=q.t,k=q.decenter+.6*q.slope-q.axis,focus=t=>Math.sin(3*t*tau)*q.swing;
 const drift=t=>3*(t-.5)*q.drift+k*focus(t);
 const u=x+w/2+w*drift(t)/26,v=y+h/2;
 const grad=g.c.createRadialGradient(u,v,0,u,v,Math.min(w,h)*(.1+Math.abs(focus(t))*.12));
 grad.addColorStop(0,'#eef5ff');grad.addColorStop(1,'#e4faff00');g.dot(u,v,Math.min(w,h)*.36,grad);
 g.cross(x+w/2,v,13,T);
 const plot=g.axes(boxes[1],'连续三周期','橙色为调焦，青色为束心');
 g.graph(plot,t=>.5+.17*focus(t),B);g.graph(plot,t=>.5-.035*drift(t),T);
 g.line(plot[0]+plot[2]*t,plot[1],plot[0]+plot[2]*t,plot[1]+plot[3],C);
 return '调焦引起的往返振幅 '+fixed(Math.abs(k*q.swing),2)+'，当前相对位移 '+fixed(drift(t),2)+'。调整偏心使青色曲线不再随调焦起伏。';
},{time:'周期',limit:'一维几何对中示意，位移、倾角与传递系数均为相对值。多个偏差可互相抵消，单次摆动实验无法唯一定位误差源。'});
})();
