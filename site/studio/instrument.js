'use strict';
(()=>{
 const {C,T,B,M,R,G,P,sq,tau,rad,fixed}=Studio;
 register('vacuumline','分区真空与电子束裙边',37,'沿气路查看各级泵，改变压力看哪些电子偏离束心。',[
 ['mode','剖视',['整机气路','前级机械泵','涡轮分子泵','离子泵']],
 ['pressure','样品室压力',1,150,40,1,' Pa'],['gaspath','气体路径',1,18,6,1,' mm'],['bore','限流孔倍率',.1,3,1,.1,'×'],knob.energy
 ],(g,s)=>{
   const [a,b]=g.split(.55),box=g.panel(a,['差分抽气','容积变化','叶片与动量','电离与捕获'][s.mode],'气路剖面 · 运动速度放慢');
   const [x,y,w,h]=box;
   const p2=s.pressure*s.bore**2/3e4,p1=p2*s.bore**2/1e4;
   const rng=randomSource(7);
   const gas=1-Math.exp(-s.pressure*s.gaspath/(80*s.energy));
   g.clip(box,()=>{
    if(!s.mode){
     const names=['电子源','镜筒','样品室'];
     for(let j=0;j<3;j++){
       const y0=y+j*h/3,W=w*.6,H=h*.29;
       g.rect(x,y0,W,H,'#314658',5);g.rect(x+3,y0+3,W-6,H-6,'#102132',4);
       for(let i=0;i<[1,7,Math.round(s.pressure/3)][j];i++){
         g.dot(x+8+((rng()+s.t*.26)%1)*(W-16),y0+8+((rng()+s.t*.3)%1)*(H-16),2,P+'80')
       }
       g.text(x+7,y0+H*.28,names[j],C,'left');
       g.text(x+7,y0+H*.72,[p1,p2,s.pressure][j].toExponential(1)+' Pa',T,'left',11);
       if(j<2)g.rect(x+W*.8-s.bore*2,y0+H-4,4*s.bore,h*.05+10,'#638399');
       g.line(x+W,y0+H/2,x+w*.72,y0+H/2,M,3);
       g.dot(x+W+w*.12*s.t,y0+H/2,3,B);
       g.rect(x+w*.72,y0+H*.2,w*.28,H*.6,'#32615f',5);
       g.text(x+w*.86,y0+H*.49,['离子泵','分子泵','前级泵'][j],C,'center',11,w*.25);
     }
     g.arrow(x+.86*w,y+.58*h,x+.86*w,y+.71*h,B);
    }else if(s.mode===1){
      const D=Math.min(w,h)*.43,cx=x+w/2,cy=y+h/2;
      g.dot(cx,cy,D,'#132636');g.dot(cx,cy,D,M,5);g.dot(cx-D*.22,cy,D*.67,'#526c7f');
      for(let j=0;j<3;j++){
        const t=(s.t+j/3)*tau,L=D*(.22*Math.cos(t)+Math.sqrt(1-.22**2*sq(Math.sin(t))));
        g.line(cx-D*.22,cy,cx-D*.22+L*Math.cos(t),cy+L*Math.sin(t),B,4);
        for(let i=0;i<17;i++){
          const a=t+.1+rng()*1.88,l=D*(.22*Math.cos(a)+Math.sqrt(1-.22**2*sq(Math.sin(a))));
          const r=(l-.67*D)*rng()+.67*D;g.dot(cx-D*.22+r*Math.cos(a),cy+r*Math.sin(a),1.7,T)
        }
      }
    }else if(s.mode===2){
     const v=g.view(box,s.yaw,s.pitch,3.6,4);
     for(let j=3;j>=0;j--){
       const z=j*.8-1.25;v.band(.38,z,.38,0,'#658398');
       for(let i=0;i<16;i++){
        const t=tau*(i/16+(j%2?0:s.t));
        const p=(r,d,h)=>[r*Math.cos(t+d),r*Math.sin(t+d),z+h];
        v.poly([p(.3,0,0),p(1.3,0,0),p(1.34,.28,.28),p(.35,.28,.28)],'#b4ccdd',j%2?'#365464':'#5a8996')
       }
     }
     for(let i=0;i<30;i++){
       const f=s.t+i*.1;
       const [u,vv]=v.pt(Math.sin(f*6),Math.cos(f*6),(f%1)*3.8-1.9);g.dot(u,vv,2,B)
     }
    }else{
     g.rect(x,y,w*.08,h,'#8095a8');g.rect(x+.92*w,y,w*.08,h,'#8095a8');
     for(let i=0;i<20;i++){
       const f=(s.t+i/20)%1;g.dot(x+w*(.5+.2*Math.sin(f*tau*4)),y+f*h,2,T);
       g.dot(x+w*(.5+(i%2?1:-1)*.42*f),y+rng()*h,2.6,B)
     }
     g.text(x+w/2,y+h*.5,'正离子移向阴极',C)
    }
   });
   const right=g.panel(b,'落点俯视 · 外围散射','点密度为示意，中心束斑放大');
   const [u,v,W,H]=right,D=Math.min(W,H)*.46;
   g.clip(right,()=>{
     for(let j=0;j<1100;j++){
       const wide=rng()<gas,r=D*Math.sqrt(-2*Math.log(rng()))*(wide?.075*s.gaspath**.66:.036);
       const t=tau*rng();g.dot(u+W/2+r*Math.cos(t),v+H/2+r*Math.sin(t),1.15,wide?B+'bc':T+'85')
     }
   });
   return '本例偏离核心的概率 '+fixed(100*gas)+'%。同样宽的中心斑，在不同气压下仍可有不同的外围贡献。'
 },{time:'气体运动',rotate:true,limit:'分区压强采用两个简化传输比。不同泵结构为工作原理分镜，分子泵由前级泵提供排气环境。裙边概率采用假设的指数衰减，忽略气体成分和真实泵速。'});
 register('stage','五轴样品台与拼接',39,'对齐同一颗金色标记，对比台移、束移和共心高度。',[
 ['task','任务',['共心与投影','视场拼接','空间包络']],['x','台面 X',-5,5,0,.05,' mm'],['y','台面 Y',-5,5,0,.05,' mm'],['z','目标高度差 Z',-3,3,1,.1,' mm'],
 ['tilt','倾转 T',-70,70,30,1,'°'],['rot','旋转 R',-180,180,20,1,'°'],
 ['shift','束移 Y',-4,4,0,.05,' mm'],['overlap','拼接重叠',0,50,22,1,'%',s=>s.task===1],['error','每步偏差',-.4,.4,.1,.05,' mm',s=>s.task===1],
 ['clearance','上方示意间距',1,12,6,.1,' mm',s=>s.task===2]
 ],(g,s)=>{
   const t=s.tilt*rad,r=s.rot*rad,ct=Math.cos(t),st=Math.sin(t),cr=Math.cos(r),sr=Math.sin(r);
   const map=(u,v,z=0)=>[u*cr-v*sr+s.x,(v*cr+u*sr)*ct+s.y-(s.z+z)*st,-(s.z+z)*ct-(v*cr+u*sr)*st];
   const target=map(0,0);
   const boxes=g.split(),box=g.panel(boxes[0],'机械坐标 · mm','金色为目标，青色为束轴');
   const v=g.view(box,s.yaw,s.pitch,23,19);
   const grid=Array.from({length:89},(_,i)=>[5*Math.cos(i*tau/88),5*Math.sin(i*tau/88)]);
   const dots=Array.from({length:96},(_,i)=>{
     const a=i*2.4,d=Math.sqrt(i/96)*4.8;return map(d*Math.cos(a),d*Math.sin(a))
   });
   const pitch=2.4*(1-s.overlap/100);
   const tile=Math.floor(s.t*8.999),gx=(tile%3-1)*(Math.floor(tile/3)%2?-1:1),gy=(Math.floor(tile/3)-1);
   g.clip(box,()=>{
    v.band(5.8,4.7,.88,0,'#5d7c91');
    v.box3(s.x*.5-4.4,-3.2,3.65,8.8,6.4,.69,'#577c95');
    v.box3(s.x-3.2,s.y-2.9,2.94,6.4,5.8,.66,'#7d9aab');
    v.band(1.4,1.9,1.06,0,'#456377',s.x,s.y);
    for(let i=0;i<88;i++){
      const p=grid[i],q=grid[i+1];
      const A=v.pt(...map(...p)),D=v.pt(...map(...q));
      if(A[0]>D[0])v.poly([map(...p),map(...q),map(...q,-.55),map(...p,-.55)],'#527186','#66889d')
    }
    g.path(grid.map(([u,z])=>v.pt(...map(u,z))),M,1.2,'#284c64');
    for(let j=-4;j<=4;j++){
      const L=Math.sqrt(25-j*j);
      v.line3(map(-L,j),map(L,j),'#a1bfd847');v.line3(map(j,-L),map(j,L),'#a1bfd847')
    }
    v.line3([-9,s.y,0],[9,s.y,0],B,1);
    v.band(2.25,-s.clearance-.6,.6,.65,'#7495aa');v.band(2.65,-s.clearance-1.15,.55,.69,'#57778c');
    v.line3([0,0,-s.clearance],[0,s.shift,0],T,2);
    const axes=[[1,0,0],[0,1,0],[0,0,-1]];
    for(const [k,axis] of axes.entries()){
      const a=v.pt(-6,-6,3),b=v.pt(...axis.map((n,i)=>[-6,-6,3][i]+n*2.4));
      g.arrow(...a.slice(0,2),...b.slice(0,2),[R,T,B][k]);g.text(b[0],b[1]-8,'XYZ'[k],C,'center',11);
    }
    for(const p of dots){const [x,y]=v.pt(...p);g.dot(x,y,1.4,C)}
    g.ball(...v.pt(...target).slice(0,2),5,B)
   });
   const [x,y,w,h]=g.panel(boxes[1],['扫描坐标','九格蛇形采样','倾转包络'][s.task],s.task===1?'橙色为当前视场，青色为理想位置':'倾转轴沿 X，Y 向上');
   const cx=x+w/2,cy=y+h/2,S=Math.min(w,h)/13;
   g.clip([x,y,w,h],()=>{
    g.line(x,cy,x+w,cy);g.line(cx,y,cx,y+h);
    for(const [u,v] of dots)g.dot(cx+u*S,cy-(v-s.shift)*S,2.3,M);
    g.cross(cx,cy,10,T);g.ball(cx+target[0]*S,cy-(target[1]-s.shift)*S,5,B);
    if(s.task===1)for(let k=0;k<=tile;k++){
      const X=(k%3-1)*(Math.floor(k/3)%2?-1:1),Y=(Math.floor(k/3)-1);
      for(const d of [0,1]){
        g.c.strokeStyle=d?B:T;g.c.strokeRect(cx+(X*pitch-1.2+s.error*k*d)*S,cy-(Y*pitch+1.2)*S,2.4*S,2.4*S)
      }
    }
    if(s.task===2){
      for(let i=0;i<=20;i++){const a=s.tilt*rad*i/20;g.line(cx-5*S*Math.cos(a),cy+(5*Math.sin(a)-s.z*Math.cos(a))*S,cx+5*S*Math.cos(a),cy-(5*Math.sin(a)+s.z*Math.cos(a))*S,T+'80')}
      g.line(x,cy-s.clearance*S,x+w,cy-s.clearance*S,R,2)
    }
   });
   const height=5*Math.abs(st)+s.z*ct;
   return s.task===2?'简化平面余量 '+fixed(s.clearance-height,2)+' mm。红线是虚拟上界，不可用于设备判断。':s.task===1?
   `第 ${tile+1} 格 · 指令中心 (${fixed(gx*pitch,2)}, ${fixed(gy*pitch,2)}) mm，累计横向误差 ${fixed(s.error*tile,2)} mm。`:
   `相对束心 X ${fixed(target[0],2)}，Y ${fixed(target[1]-s.shift,2)} mm。令 Z 为零，再转动样品。`
 },{rotate:true,time:'拼接',pitch:.92,limit:'刚体点先绕 Z 旋转，再绕 X 倾转，最后叠加台面平移。束移只改变视野坐标。包络只演示一个平面与圆盘的几何关系，忽略真实夹具和传感器。'});
})();
