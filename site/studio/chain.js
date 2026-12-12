'use strict';
const pixelChain=(()=>{
 const {T,B,M,P,C,G,R,tau,fixed,pixels,sq}=Studio;
 let region;
 const W=96,H=64;
 function simulate(q){
   const base={...instrumentDefault,channel:q.channel,sample:q.sample,current:q.current,dwell:q.dwell,kv:q.energy,focus:q.focus,wd:q.wd,zoom:2,stigma:q.angleX,angle:q.angleY};
   const source=scanFrame(base,W,H,0);
   const optics=Math.hypot(.0025*q.aperture**3,2*q.aperture*q.spread/q.energy,24/Math.sqrt(q.energy)/q.aperture);
   const blur=Math.hypot(q.radius,optics/10);
   const local=Float32Array.from({length:W*H},(_,i)=>source.trace(i%W,Math.floor(i/W)).signal);
   const before=local.slice();
   for(let i=0;i<2;i++){
     const temp=new Float32Array(local.length);
     boxPass(local,temp,W,H,blur,1);boxPass(local,temp,W,H,blur,W)
   }
   const raw=new Float32Array(W*H),times=[],coords=[];
   const rng=randomSource(963);
   const rise=1-Math.exp(-q.dwell/Math.max(.001,q.lag));
   for(let y=0,n=0;y<H;y++){
    let last=0;
    for(let j=0;j<W;j++,n++){
      const x=q.reverse?W-j-1:j,idx=y*W+x;
      const beam=clamp(Math.round(x+q.osc*Math.sin(y*.38)),0,W-1);
      const count=q.current*q.dwell/.1602176634;
      const N=local[beam+W*y];
      const noise=(rng()+rng()+rng()-1.5)*2*Math.sqrt(Math.max(0,N)/(count*.23));
      const V=clamp(N+noise,0,1);
      last=j?last+rise*(V-last):V;
      raw[idx]=last;
      times.push([N,last,V]);coords.push([x,y,beam]);
    }
   }
   return {image:pixels(W,H,(x,y,i)=>raw[i]),times,coords,local,blur,before,rise}
 }
 function origin(frame,n){
   const {blur,coords,rise,times,before}=frame;
   const [x,y,cx]=coords[n],start=y*W,weights=[];
   let residual=1,exact=0;
   // 一阶滤波沿采样顺序回溯；每行的第一个读数单独初始化。
   for(let k=n;k>=start;k--){
     const share=k===start?residual:residual*rise;
     weights.push([k,share]);residual-=share;exact+=share*times[k][2]
   }
   const spatial=(index,size)=>{
     let out=new Float64Array(size);out[index]=1;
     const r=Math.floor(blur),extra=blur-r;
     for(let pass=0;pass<2&&blur>=.04;pass++){
       const temp=new Float64Array(size);
       for(let i=0;i<size;i++){
         if(!out[i])continue;
         for(let j=-r-1;j<=r+1;j++)temp[clamp(i+j,0,size-1)]+=out[i]*(Math.abs(j)>r?extra:1)/(1+2*blur);
       }
       out=temp
     }
     return out
   };
   const horizontal=spatial(cx,W),vertical=spatial(y,H);
   let signal=0;
   for(let k=0;k<H;k++)if(vertical[k])for(let j=0;j<W;j++)signal+=horizontal[j]*vertical[k]*before[k*W+j];
   return {x,y,cx,signal,exact,weights,horizontal,vertical}
 }
 function position(q){
   const x=q.reverse?W-q.px:q.px-1,idx=x+(q.py-1)*W;
   return q.level===3?Math.floor(q.t*(W*H-1)):q.level===2?(q.py-1)*W+Math.floor(q.t*(W-1)):idx
 }
 function display(g,q){
   const source=q.memo('frame',[q.wd,q.spread,q.aperture,q.channel,q.current,q.dwell,q.energy,q.focus,q.sample,q.angleX,q.angleY,q.radius,q.lag,q.reverse,q.osc],()=>simulate(q));
   const {image,times,coords,blur}=source;
   const n=position(q),[x,y,bx]=coords[n],fx=(x+.5)/W,fy=(y+.5)/H;
   const focus=q.level<=1;
   const phase=focus?q.t:(n%W)/W;
   const narrow=g.w<530&&!q.cover;
   const A=narrow?[9,9,g.w-18,g.h*.37]:[9,9,g.w*.423-10,g.h-18];
   const rest=narrow?[9,g.h*.37+17,g.w-18,g.h*.63-26]:[g.w*.423+9,9,g.w*.577-18,g.h-18];
   const frame=[rest[0],rest[1],rest[2],rest[3]*.695];
   const trace=[rest[0],rest[1]+frame[3]+7,rest[2],rest[3]-frame[3]-7];
   let extra='';
   if(q.inspect){
     const r=origin(source,n);
     const box=g.panel(A,q.inspect===1?'当前落点 · 空间权重':'沿扫描行 · 读出权重',A[3]>205?'橙色十字为写入位置':'');
     const pts=r.weights,weights=new Float64Array(W);
     for(const [k,wt] of pts)weights[coords[k][0]]=wt;
     const k=q.inspect===1?Math.max(...r.horizontal)*Math.max(...r.vertical):Math.max(...weights);
     const heat=pixels(W,H,(u,v)=>{
       const wt=q.inspect===1?r.horizontal[u]*r.vertical[v]:v===y?weights[u]:0;
       const z=Math.sqrt(wt/k),base=source.before[u+v*W]*.33;
       return [base+.09*z,base+.88*z,base+.71*z]
     });
     g.c.imageSmoothingEnabled=false;
     const [X,Y,a,b]=g.image(box,heat);g.cross(X+fx*a,Y+fy*b,6,B);
     g.c.imageSmoothingEnabled=true;
     extra=q.inspect===1?`附加方窗中落点所在格占 ${fixed(100*k,1)}%，加权信号 ${fixed(r.signal,3)}。`:
      `前序读数占 ${fixed(100*(1-pts[0][1]),1)}%，重算灰度 ${Math.round(255*r.exact)}。`;
   }else{
   const box=g.panel(A,focus?'单次入射与返回':'束路 · '+channels[q.channel],A[3]>210?'入射束  /  样品  /  返回信号':'');
   const v=g.view(box,q.yaw,q.pitch,4.4,5.55);
   g.clip(box,()=>{
     for(const [z,r] of [[-2.37,.42],[-1.89,.59],[-1.04,.81],[-.25,.74]]){
       v.band(r,z,.21,r*.54,'#7d96aa');v.band(r*.94,z+.22,.085,r*.56,'#c27b43');
     }
     v.box3(-1.36,-1.05,1.72,2.72,2.1,.26,'#355465');
     for(let j=0;j<9;j++)for(let i=0;i<6;i++){
       const u=(j-4)*.285,Y=(i-2.5)*.36;
       const [a,b]=v.pt(u,Y,1.69);
       g.dot(a,b,1.2,M)
     }
     const target=[(bx/W-.5)*2.4,(fy-.5)*1.8,1.7];
     const dest=q.channel===0?[1.64,-.25,.58]:[.45,.06,q.channel===1?-1.62:.45];
     if(q.channel===0)v.box3(1.33,-.68,.42,.68,.8,.4,'#18877d');
     else v.band(.87,dest[2],.11,.39,'#18877d');
     const beam=(t,dx=0,dy=0)=>{
       const r=Math.sin(Math.PI*t*3)*.22*(1-t)+blur*.015*t;
       return [target[0]*t**3+r*dx,target[1]*t**3+r*dy,-2.58+t*4.28]
     };
     const exit=(t,a=0)=>target.map((w,j)=>w+(dest[j]-w)*t+Math.sin(Math.PI*t)*(j===2?-.65:j===0?.32:a));
     for(let i=0;i<12;i++){
       g.path(v.curve(t=>beam(t,Math.cos(i*2.4),Math.sin(i*2.4)),36),B+'92',1);
       g.path(v.curve(t=>exit(t,.48*Math.sin(i*2.4)),22),T+'78',.85)
     }
     const arg=phase<.62?beam(phase/.62,.92,.2):exit((phase-.62)/.38,.32);
     const [u,l]=v.pt(...arg);g.ball(u,l,focus?5:3.5,phase<.62?B:T);
     const point=v.pt(...target);g.dot(point[0],point[1],3.5+blur,T,1);
   });
   }
   const canvas=g.panel(frame,'模拟 · '+(x+1)+' 列 '+(y+1)+' 行');
   const [u,l,w,h]=g.image(canvas,image);
   region=[u,l,w,h];
   if(q.level>=2||q.cover){
    g.rect(u,l+Math.ceil(fy*H)*h/H,w,h*(1-Math.ceil(fy*H)/H),'#0d1926f5');
    const rx=q.reverse?u:u+(x+1)*w/W;
    g.rect(rx,l+y*h/H,(q.reverse?x:W-1-x)*w/W,h/H,'#0d1926f5')
   }
   g.line(u,l+fy*h,u+w,l+fy*h,T+'ad');
   g.cross(u+fx*w,l+fy*h,5,B);
   if(q.osc)g.dot(u+(bx+.5)*w/W,l+fy*h,3,T);
   const brightness=times[n][1],norm=q.level===1?q.t:q.level===0?Number(q.t>.95):1;
   const plot=g.panel(trace,'信号 → 灰度 '+Math.round(255*norm*brightness));
   if(q.level===1){
     g.graph(plot,t=>t*brightness,B);
     g.dot(plot[0]+plot[2]*q.t,plot[1]+plot[3]*(1-norm*brightness),3,T)
   }else{
     for(let j=0;j<2;j++)g.graph(plot,t=>times[y*W+Math.round(t*(W-1))][j],j?T:B,1.35,96);
     const x0=plot[0]+(n%W)/(W-1)*plot[2];g.line(x0,plot[1],x0,plot[1]+plot[3],C)
   }
   const count=q.current*q.dwell/.1602176634;
   if(extra)return extra+'青色越亮权重越高。重算值对应驻留结束时的完整读数。';
   return q.level===0?`${phase<.62?'入射电子正穿过镜筒。':'返回信号正飞向探测器。'}单次事件只示意载体转换，灰度取整点期望值。`:
     q.level===1?`第 ${n+1} 个采样位置，平均入射 ${fixed(count*q.t,0)} 个电子。读数按驻留进度积分。`:
     `已写 ${n+1} / ${W*H}。指令列 ${x+1}，实际列 ${bx+1}。附加展宽 ${fixed(blur,2)} px。橙线为局部响应，青线含噪声与滞后。`;
 }
 register('journey','一幅图像的诞生',4,'从一个电子到一帧图像，放慢扫描看每一步。',[
  ['level','时间尺度',['单电子','单像素','一行','整帧'],3],['inspect','追溯',['镜筒轨迹','空间权重','读出历史']],knob.sample,knob.channel,
  ['px','选中列',1,96,46,1,'',s=>s.level<2],['py','选中行',1,64,29,1,'',s=>s.level<3],
  ['radius','附加探针半宽',0,4,.25,.05,' px'],['lag','响应时间',0,8,.4,.1,' µs'],knob.dwell,knob.energy,knob.current,knob.focus,
  ['angleX','像散 X',-3,3,0,.1],['angleY','像散 Y',-3,3,0,.1],knob.wd,knob.spread,knob.aperture,
  ['reverse','快扫方向',['向右','向左']],['osc','周期偏移',0,10,0,1,' px']
 ],display,{rotate:true,time:'回放',duration:14000,start:.69,hint:'点选图像可追到单像素。',touch:(x,y,s)=>{
   const [u,v,w,h]=region;if(x<u||x>=u+w||y<v||y>=v+h)return;
   return {level:1,inspect:s.inspect||1,px:1+Math.floor(W*(x-u)/w),py:1+Math.floor(H*(y-v)/h),t:1}
 },limit:'镜筒轨迹为放大示意。图像从虚拟电镜同一合成样品取 96 × 64 点，每行首点复位。为便于分辨，将近似球差、色差和衍射的合成宽度按每 10 nm 对应 1 显示像素放大，加到探针半宽。局部信号经方窗平均、近似计数噪声及一阶响应，再写入指令坐标。单电子和单像素分别拉长时间。空间权重按末级方窗反推，底图已包含探针和样品影响。时间权重包含探测器历史和噪声；两者都不代表实测单电子定位。'});
 return {simulate,position,origin};
})();
