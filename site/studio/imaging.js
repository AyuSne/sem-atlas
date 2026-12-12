'use strict';
const imageLab=(()=>{
 const {T,B,G,C,M,P,R,sq,fixed,pixels,tau,rad}=Studio;
 register('transfer','从点扩散到混叠',2,'看单点怎样摊开，再看细条纹如何消失或变成粗纹。',[
  ['what','对象',['变频条纹','两个点','细缝','方格']],['sigma','扩散标准差',.15,8,1.3,.05,' nm'],
  ['step','采样间距',.5,10,1,.25,' nm'],['shape','探针',['圆形','椭圆','单侧拖尾','双峰','宽底座']],['zoom','数字放大',1,4,1,.25,'×'],
  ['mode','观察',['成像结果','传递函数','卷积过程']]
 ],(g,q)=>{
   const boxes=g.split(),width=256/q.zoom,N=Math.floor(width/q.step),L=256;
   const kernel=q.memo('kernel',[q.sigma,q.shape],()=>{
     const a=[],rng=randomSource(42);
     for(let i=0;i<180;i++){
       const r=q.sigma*Math.sqrt(-2*Math.log(Math.max(.0001,rng()))),theta=rng()*tau;
       const X=r*Math.cos(theta),Y=r*Math.sin(theta);
       const scale=q.shape===4&&i%5===0?4:1;
       a.push([q.shape===1?X*3:q.shape===2?X+sq(Y)/q.sigma:q.shape===3?X+(i%2?-2:2)*q.sigma:X*scale,Y*scale])
     }
     return a
   });
   function src(x,y){
     if(!q.what)return .5+.47*Math.sin(tau*(x*.025+.0011*x*x));
     if(q.what===1)return .08+.92*Math.exp(-.5*(sq((Math.abs(x-128)-7)/1.6)+sq((y-64)/1.6)));
     if(q.what===2)return Math.abs(x-128)<3?.07:.86;
     return (((x+512)/6|0)+((y+512)/6|0))%2?.8:.17
   }
   const offset=(L-width)/2;
   const transfer=f=>Math.hypot(...[Math.cos,Math.sin].map(trig=>kernel.reduce((a,p)=>a+trig(tau*f*p[0]),0)/kernel.length));
   const convolve=(u,v)=>{
     let sum=0,used=0;
     for(let k=0;k<kernel.length;k++){
       const dx=u+kernel[k][0],dy=v+kernel[k][1];
       if(q.what===1&&(Math.abs(dy-64)>8||Math.abs(dx-128)>15))continue;
       sum+=src(dx,dy);used++
     }
     return (sum+.08*(kernel.length-used))/kernel.length
   };
   const [x,y,w,h]=g.panel(boxes[0],q.mode===2?'逐点加权 · 输入':'理想响应','视野宽 '+fixed(width)+' nm');
   const ideal=q.memo('ideal',[q.zoom,q.what],()=>pixels(520,260,(i,j)=>src(offset+i*width/520,offset/2+j*width/520)));
   const [u,v,a,b]=g.image([x,y,w,h*.65],ideal);
   const target=u+q.t*a;
   for(const [dx,dy] of kernel)g.dot(target+dx*a/width,v+b/2+dy*a/width,1.25,B+'ab');
   g.graph([x,y+h*.72,w,h*.26],t=>src(offset+t*width,64),M,1.2,360);
   g.line(x+q.t*w,y+h*.68,x+q.t*w,y+h,B);
   if(q.mode===1){
     const axis=g.axes(boxes[1],'MTF · 横向反差传递','0 到 0.6 周期 / nm · 橙线为采样上限');
     g.graph(axis,t=>transfer(t*.6),T);
     const fx=.5/q.step;
     if(fx<=.6)g.line(axis[0]+fx*axis[2]/.6,axis[1],axis[0]+fx*axis[2]/.6,axis[1]+axis[3],B);
     return '奈奎斯特频率 '+fixed(fx,3)+' 周期/nm。在 0.1 周期/nm 处的相对反差 '+fixed(transfer(.1),2)+'。'
   }
   const res=q.memo('blur',[q.zoom,q.sigma,q.step,q.shape,q.what],()=>{
    const nx=Math.min(q.what===1||q.what===3?127:512,N),ny=q.what===0||q.what===2?1:Math.min(61,Math.ceil(N/2));
    const row=Array.from({length:nx},(_,i)=>convolve(offset+(Math.floor(i*N/nx)+.5)*q.step,64));
    const img=pixels(nx,ny,(i,j)=>ny===1?row[i]:convolve(offset+(Math.floor(i*N/nx)+.5)*q.step,offset/2+(Math.floor(j*N/2/ny)+.5)*q.step));
    return {row,img}
   });
   const area=g.panel(boxes[1],'模拟采样 · '+N+' 列','青线为经过模糊及采样的中心剖面');
   const [l,m,W,H]=area;
   g.c.imageSmoothingEnabled=false;
   g.image([l,m,W,H*.65],res.img,false);
   g.graph([l,m+H*.72,W,H*.26],t=>res.row[Math.round(t*(res.row.length-1))],T,1.3,res.row.length-1);
   if(q.mode===2)g.rect(l+W*q.t,m,W*(1-q.t),H,'#0f2132eb');
   return '当前横向坐标 '+fixed(offset+width*q.t)+' nm。局部加权结果 '+fixed(convolve(offset+width*q.t,64),3)+'。图像和剖面独立适配显示宽度。';
 },{time:'扫描',start:.47,limit:'以固定的 180 个探针样本近似卷积，MTF 取其横向傅里叶变换的模。二维图最多预览 127 × 61 个位置，单行最多 512 个，曲线显示中心行，数字放大只截取中央视野。'});
 register('electronics2','从电压到数字灰度',35,'观察信号带宽、量化台阶和直方图截断。',[
  knob.dwell,['response','响应时间',.05,8,1.5,.05,' µs'],['gain','增益',.5,4,1.2,.05,'×'],['offset','灰度偏置',-.5,.5,0,.02],
  ['depth','转换位数',['3 bit','8 bit','12 bit','16 bit'],1],['reverse','扫描方向',['向右','向左']]
 ],(g,s)=>{
  const boxes=g.split(.56),n=160,max=2**[3,8,12,16][s.depth]-1;
  const ideal=[],analog=[],digital=[],hist=new Uint16Array(40);
  let v=.1,saturated=0;
  for(let j=0;j<n;j++){
    const i=s.reverse?n-1-j:j,d=i>42&&i<103?.66+.16*Math.sin(i*.53):i>119&&i<127?.92:.1;
    ideal[i]=d;v+=(d-v)*(1-Math.exp(-s.dwell/s.response));
    const a=analog[i]=v*s.gain+s.offset;
    digital[i]=Math.round(max*clamp(a,0,1))/max;
    if(a>=1||a<=0)saturated++;
    hist[Math.min(39,Math.floor(40*digital[i]))]++
  }
  const axis=g.axes(boxes[0],'探测与量化 · 0 到满量程','灰色输入，橙色模拟电压，青色数字量');
  for(const [i,arr] of [ideal,analog,digital].entries())g.graph(axis,(_,k)=>arr[k],[M,B,T][i],i===2?2:1,n-1);
  const [x,y,w,h]=g.panel(boxes[1],'灰度与直方图','暗　　　　　　　　　　　 亮');
  digital.forEach((v,i)=>g.rect(x+w*i/n,y,w/n+.3,h*.37,Studio.color(v)));
  const peak=Math.max(...hist);
  hist.forEach((n,i)=>g.rect(x+w*i/40,y+h-h*.54*n/peak,w/40*.84,h*.54*n/peak,T));
  return `160 个位置中有 ${saturated} 个达到或超过上下限。当前 0–${max}，最亮一组有 ${hist[39]} 个点。${saturated?'调回增益，再看亮区细节。':''}`
 },{limit:'一阶指数响应后加增益和偏置，再量化、截断。直方图合并成 40 个区间。屏幕使用 8 位预览，右上限分组也包括接近饱和的值。'});
 register('frames','帧平均、配准与频谱',48,'固定总驻留，比较慢扫、多帧和位移补偿。',[
  ['mode','多帧处理',['直接平均','帧间配准','频谱']],['frames','快帧数',2,12,5],
  ['drift','整段漂移',0,20,8,1,' px'],['freq','振动频率',1,140,50,1,' Hz'],['vib','振幅',0,8,2,.5,' px'],['noise','统计起伏',0,.18,.05,.01],
  ['duration','总时长',.1,1,.5,.1,' s']
 ],(g,s)=>{
   const boxes=g.split(.5),W=160,H=160,k=s.frames,now=Math.min(k,Math.floor(s.t*k)+1);
   const shift=t=>s.drift*t+s.vib*Math.sin(t*tau*s.freq*s.duration);
   const val=x=>.12+.7/(1+Math.exp(2*(Math.abs(x%54-27)-11)));
   const rng=randomSource(8424);
   const noise=()=>2*(rng()+rng()+rng()-1.5)*s.noise;
   const cfg=[s.drift,s.vib,s.freq,s.duration,s.noise];
   const one=s.memo('slow',cfg,()=>pixels(W,H,(x,y)=>val(x+shift(y/H))+noise()));
   const many=s.memo('fast',[...cfg,s.mode,k,now],()=>{
     const offsets=Array.from({length:H},(_,y)=>Array.from({length:now},(_,j)=>shift((j+y/H)/k)-(s.mode===1?s.drift*(j+.5)/k:0)));
     const line=Array.from({length:W+65},(_,i)=>val(i-20));
     const rng2=randomSource(1782);
     return pixels(W,H,(x,y)=>{
       let sum=0;
       for(let j=0;j<now;j++){
        const d=x+offsets[y][j],i=Math.floor(d),f=d-i;
        sum+=(1-f)*line[i+20]+f*line[i+21]+(rng2()+rng2()+rng2()-1.5)*2*s.noise*Math.sqrt(k);
       }
       return sum/now
     })
   });
   g.image(g.panel(boxes[0],'模拟 · 单慢帧','行周期 '+fixed(s.duration*1000/H,2)+' ms'),one);
   if(s.mode!==2){
    g.image(g.panel(boxes[1],s.mode?'模拟 · 帧间配准后平均':'模拟 · 直接平均','已叠加 '+now+' / '+k+' 帧'),many);
   }else{
    const spec=g.axes(boxes[1],'行位移频谱 · 像素','0–'+fixed(H/(2*s.duration),0)+' Hz · 去掉线性漂移');
    const accum=Array.from({length:H/2+1},(_,n)=>Math.hypot(...[Math.sin,Math.cos].map(f=>{
     let sum=0;for(let j=0;j<H;j++)sum+=f(tau*j*n/H)*(shift(j/H)-s.drift*j/H);return sum*2/H
    })));
    g.graph(spec,(_,i)=>accum[i]/8,T,1.6,H/2);
   }
   return `单帧每周期约 ${fixed(H/(s.freq*s.duration))} 行，快帧约 ${fixed(k*H/(s.freq*s.duration))} 行。${s.freq>H/(2*s.duration)?'单帧行采样可能混叠。':'帧间平移校正仍保留帧内形变。'}`
 },{time:'叠帧',start:1,limit:'假设同一行同时读出。配准仅抵消已知的各帧中点漂移，频谱对行位移作离散傅里叶变换。总时长相同时令快帧起伏按帧数平方根增加，未计回扫。'});
 const N=64;
 const rng=randomSource(713);
 const noiseTex=Float32Array.from({length:N*N},()=>2*(rng()+rng()+rng()-1.5));
 const stripesTex=Float32Array.from({length:N*N},(_,i)=>.15*Math.sin(.79*Math.floor(i/N)));
 const chargeTex=Float32Array.from({length:N*N},(_,i)=>Math.exp(-(sq(i%N-20)+sq(Math.floor(i/N)-40))/80));
 function defocused(kind,focus){
   const a=new Float32Array(N*N),tmp=a.slice();
   for(let i=0;i<a.length;i++){
     const x=i%N,y=i/N|0;
     const d=kind===0?Math.min(Math.abs(x-28),Math.abs(x-36)):kind===1?Math.abs(y%18-9):kind===2?99:Math.abs(Math.hypot(x-32,y-30)-16);
     a[i]=.18+.64*Math.exp(-.5*sq(d/1.22))
   }
   for(let k=0;k<2;k++){boxPass(a,tmp,N,N,Math.abs(focus),1);boxPass(a,tmp,N,N,Math.abs(focus),N)}
   return a
 }
 function target(s,focus){
   const radius=Math.abs(focus);
   const template=s.memo('base'+radius,[s.kind],()=>defocused(s.kind,radius));
   const a=new Float32Array(N*N),tmp=new Float32Array(N*N);
   for(let i=0;i<a.length;i++)a[i]=clamp(template[i]+s.noise*noiseTex[i]+s.stripes*stripesTex[i]+s.charge*chargeTex[i],0,1);
   const enhanced=a.slice();
   boxPass(enhanced,tmp,N,N,1,1);boxPass(enhanced,tmp,N,N,1,N);
   for(let i=0;i<a.length;i++)enhanced[i]=clamp(a[i]+(a[i]-enhanced[i])*s.sharp,0,1);
   return {a,enhanced}
 }
 const names=['拉普拉斯方差','梯度能量','Tenengrad','Brenner','高频能量','灰度熵','边缘响应','平坦区信噪比','方向性'];
 function score(a){
   let lap=0,m=0,grad=0,sobel=0,bren=0,hi=0,edges=0,dx=0,dy=0,sn=0,sn2=0,n=0;
   const bins=Array(64).fill(0);
   for(let y=1;y<N-2;y++)for(let x=1;x<N-2;x++){
     const i=x+y*N,u=a[i],L=a[i-1]+a[i+1]+a[i+N]+a[i-N]-4*u;
     lap+=L*L;m+=L;
     const X=a[i+1]-u,Y=a[i+N]-u;
     const gx=a[i-N+1]+2*a[i+1]+a[i+N+1]-a[i-N-1]-2*a[i-1]-a[i+N-1];
     const gy=a[i+N-1]+2*a[i+N]+a[i+N+1]-a[i-N-1]-2*a[i-N]-a[i-N+1];
     dx+=X*X;dy+=Y*Y;grad+=X*X+Y*Y;sobel+=gx*gx+gy*gy;
     bren+=sq(a[i+2]-u)+sq(a[i+2*N]-u);
     edges+=Math.sqrt(X*X+Y*Y);
     hi+=sq(u-a[i+1]+a[i+N+1]-a[i+N])+sq(u+a[i+2]-2*a[i+1])+sq(u+a[i+2*N]-2*a[i+N]);
     if(x<11&&y<11){sn+=u;sn2+=u*u}
     bins[Math.min(63,Math.floor(u*64))]++;n++
   }
   const entropy=-bins.reduce((v,c)=>c?v+c/n*Math.log2(c/n):v,0);
   return [Math.max(0,lap/n-sq(m/n)),grad/n,sobel/n,bren/n,hi/n,entropy,edges/n,sn/100/Math.sqrt(Math.max(1e-8,sn2/100-sq(sn/100))),Math.abs(dx-dy)/(dx+dy+1e-8)]
 }
 register('metrics','清晰度算法擂台',60,'让噪声、锐化和纹理挑战九种清晰度读数。',[
   ['metric','评价指标',names],['kind','结构',['相邻细线','单向纹理','空白','圆环']],knob.focus,
   ['noise','随机噪声',0,.4,.04,.01],['sharp','锐化倍数',0,4,.5,.1],['stripes','周期条纹',0,1,0,.1],['charge','局部亮斑',0,1,0,.1]
 ],(g,s)=>{
   const boxes=g.split(),data=target(s,s.focus),[x,y,w,h]=g.panel(boxes[0],'模拟 · 原始与锐化','中间一行 · 灰色原始，青色锐化');
   for(const [i,a] of [data.a,data.enhanced].entries()){
     g.image([x+i*w/2,y,w/2-3,h*.65],pixels(N,N,(_,y,j)=>a[j]));
     g.graph([x,y+.7*h,w,.29*h],(_,k)=>a[32*N+k],i?T:M,1.2,N-1);
   }
   const positive=s.memo('scores',[s.kind,s.noise,s.stripes,s.charge,s.sharp],()=>Array.from({length:21},(_,i)=>{
     const pair=target(s,i/4);
     return [score(pair.enhanced),score(pair.a)]
   }));
   const profile=positive.slice(1).reverse().concat(positive);
   const val=score(data.enhanced)[s.metric],max=Math.max(1e-9,val,...profile.flatMap(v=>v.map(t=>t[s.metric])));
   const p=g.axes(boxes[1],names[s.metric],'离焦 −5 到 +5 · 各指标独立归一');
   for(const i of [1,0])g.graph(p,(_,k)=>profile[k][i][s.metric]/max,i?M:T,1.6,40);
   g.dot(p[0]+p[2]*(s.focus+5)/10,p[1]+p[3]*(1-val/max),4,B);
   return `${names[s.metric]}　原始 ${fixed(score(data.a)[s.metric],4)} → 锐化 ${fixed(val,4)}。注意高分是否真的保留了两线之间的暗谷。`
 },{limit:'对同一 64² 场景做 41 档扫焦。梯度用前向差分，Tenengrad 用 Sobel 平方和，Brenner 用两点差，高频用二阶差分能量，熵用 64 箱，边缘取平均梯度模，方向性取两轴能量差比。左上角 10² 区域估计信噪比，标准差下限 0.0001。'});
 return {target,score}
})();
