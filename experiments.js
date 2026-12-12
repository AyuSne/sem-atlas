'use strict';
const experiments={
 focus:['方向与焦面','滑过两条焦线，观察右边微球的拖影方向。',[['焦面位置',-4,4,-2,.1,''],['两重像散',0,3,2,.1,'']],'同一合成样品和束流。左右、上下两个主轴分别使用 |离焦 ± 像散| 展宽，叠加底噪和固有探针宽度。左图是放大的等效探针分布，右侧用两次方窗近似模糊。',22],
 force:['运动与磁力','转动电子的速度，哪一刻磁力会消失？',[['速度与纸面向右方向夹角',0,180,50,1,'°'],['磁感应强度',1,100,40,1,' mT']],'速度为 10⁷ m/s，磁场水平。橙色为速度，青色为磁场。⊙ 表示力指向纸外，⊗ 表示指向纸内。瞬时力大小为 evB sin θ。',7,['磁场向右','磁场向左']],
 field:['磁场与近轴聚焦','调节电流，比较强磁区与远处的焦点。',[['相对励磁电流',0,150,100,1,'%'],['加速电压',5,30,15,1,' kV']],'轴对称薄透镜，15 kV、100% 时取相对焦距 1。未饱和且非相对论近似下焦度正比于电流平方除以加速电压。轨迹画的是侧视包络，三维实验另有旋转过程。',18],
 electronics:['信号转换','扫过一条窄脉冲，看看电路如何拖尾。',[['响应时间',.1,8,2,.1,' 像素周期'],['增益',.5,3,1,.1,'×']],'青色为原始信号，橙色为一阶低通响应加增益后在满量程截断的输出。纵轴是相对幅度。拖尾程度取决于响应时间与采样周期之比。',35],
 pivot:['双级偏转支点','只改变第二次偏转，寻找束路交点。',[['一级偏转角',-60,60,40,1,' mrad']],'一级与二级线圈相距 10 mm，选定支点在二级下方 5 mm。采用小角度直线传输，二级补偿为 −3 倍一级角度，忽略物镜场和实际像差。横向位移放大显示。',25,['单级','双级']],
 maps:['通道配准','两处信号来自同一个缺陷吗？',[['横向偏移',-24,24,11,1,' px'],['纵向偏移',-24,24,-6,1,' px']],'合成两种通道的特征点。先让圆形地标对齐，再检查方形保留点。保留点有 3 px 的局部偏差，显示只用平移校正的局限。',59],
 volume:['连续切片','哪些层决定了孔道能否连通？',[['截面序号',1,9,5,1,''],['抽取步长',1,4,1,1,' 层']],'九层合成截面，只有第 5 层存在横向连接。始终从第一层起按步长抽取。右图显示所选层，左图表示采样计划。插值无法证明缺失层的真实结构。',58],
 grain:['晶体取向与成分','相同的材料，转动样品会改变灰度吗？',[['试样转角',0,180,5,1,'°']],'三块同成分、取向各异的合成晶粒。余弦响应只演示取向敏感性。取向着色对应指定参考方向，这里不是实测 EBSD 标定色。',54,['取向衬度','仅成分','取向着色']],
 scale:['尺度与取样','把采样格变密，能分开两条线吗？',[['横向采样',12,256,64,4,' 格'],['模糊半宽',1,24,5,1,' nm']],'横向视野 256 nm。两条理想细线相距 20 nm，读数取两个高斯峰的叠加，半宽参数为标准差。每个方格只测一次，图下曲线表示采样前的强度。',2],
 accelerate:['电势与速度','升高阳极电势会改变什么？',[['电势差',1,30,10,1,' kV']],'电子从静止出发，忽略初始能量。相对论动能 K = (γ − 1)mc²，静能约 511 keV。虚线表示粒子按相同时间间隔到达的位置。',5],
 emit:['热电子发射','同样的温度，换一种材料会怎样？',[['温度',1500,3000,2400,10,' K'],['功函数',2.5,5,4.5,.1,' eV']],'理想热发射 J = 120 T² exp(−Φ/kT)，纵轴取常用对数。忽略空间电荷和表面变化。发射密度不等于样品束流。',13],
 tunnel:['表面势垒','让电子穿过更薄的一堵墙。',[['表面电场',1,6,3,.1,' V/nm'],['功函数',2.5,5,4.5,.1,' eV']],'均匀电场下的三角势垒，忽略镜像力。阴影表示费米能电子在经典图像中难以越过的区域。概率还取决于势垒形状。',15],
 aperture:['光阑与景深','把探针收得更细，会损失什么？',[['会聚半角',1,20,6,.5,' mrad'],['偏离焦面',0,2,.5,.1,' µm']],'15 keV，假设波长 0.01 nm、球差系数 5 mm。三条曲线为衍射 0.61λ/α、球差 Csα³/2、含离焦 2α|Δz| 的平方和开方。忽略色差和有限源像。',20],
 raster:['从读数到图像','同一个灰度值，也能有不同来历。',[['扫描进度',1,63,32,1,' / 63'],['混入邻格',0,50,40,5,'%']],'九列七行。亮格 80、暗格 20。空间混合由左右各承担一半权重，时间滞后只混入前一格。每行边界重复最近格。',4,['空间混合','时间滞后']],
 dose:['电子注量','横纵点数翻倍，照射量会怎样变？',[['横纵点数',256,4096,2048,256,''],['束流',10,300,100,10,' pA']],'正方形视野 10.24 µm。每点平均入射数为 It/e，再除以每点面积得到平均注量。忽略回扫。总时间相同也可能有不同的荷电历史。',28,['每点 1 µs','整帧 4.194 s']],
 scatter:['样品里的散射','放大入射点，观察电子在材料里走多远。',[['着陆能量',3,20,10,1,' keV'],['入射轨迹',1,140,55,1,' 条']],'用简化随机游走演示散射。范围沿用 Kanaya–Okayama 经验射程的能量与材料趋势。轨迹、返回比例和几何外形只供理解，射程与信号逃逸深度是不同的量。',29,['碳','硅','金']],
 signal:['信号与反差','相同的样品，改变收集方式。',[['着陆能量',1,25,10,1,' keV']],'固定样品、视场和显示映射。侧面收集强调迎侧，镜筒内收集增强边缘，背散射强调相对产额。这里使用虚拟电镜的合成模型。',33,channels],
 split:['左右探测器','同一幅图，可以来自两块不同的样品。',[],'左图为均质凸起，右图为平坦的产额渐变。刻意令左探头读数完全相同。平均抑制方向项，作差突出方向项。实际成分、坡度和晶向仍可能混合。',34,['左探头','右探头','平均','左右差']],
 spectrum:['重叠的谱峰','一个隆起的峰里可能藏着几条谱线？',[['能量分辨宽度',10,160,90,2,' eV'],['第二峰高度',0,100,65,5,'%']],'两条等宽高斯谱线的合成，峰位取 S Kα 2.308 keV 与 Pb Mα 2.346 keV，宽度取半高全宽。未计背景和计数噪声。',53],
 noise:['计数与噪声','为什么加四倍计数，信噪比只翻一倍？',[['平均检测事件',10,2000,100,10,''],['显示增益',.5,3,1,.1,'×']],'两块相差 6% 的均匀区域。独立泊松计数取高斯近似，右侧使用指定计数，左侧为四分之一计数。增益也会放大已有起伏，达到白色上限后会丢失细节。',36],
 vacuum:['真空中的旅程','沿着同一段路，数一数碰撞。',[['压力指数',-6,2,-2,.25,'']],'300 K、分子直径 0.37 nm 的硬球气体模型，λ = kT/(√2 πd²P)。每行模拟一段 1 m 分子行程，点代表碰撞，最多显示 150 次。电子的散射截面需要另外计算。',37],
 tilt:['倾斜与投影','为什么同一条线，倾转后看起来更短？',[['倾转角',0,75,40,1,'°']],'10 µm 线段沿最大倾斜方向，正交投影长度为 L cos θ。真实样品还有起伏、扫描畸变和遮挡。',39],
 charge:['荷电与时间','给样品留一点放电的时间。',[['回访间隔',1,100,12,1,' ms'],['泄漏时间常数',3,200,60,1,' ms']],'每次照射加入单位净电荷，两次之间按指数衰减。忽略空间分布、击穿和产额反馈。净电荷的符号与注入、逸出和导走的电荷有关。',49],
 motion:['谁在晃动','同一条直边，两种运动原因。',[['行周期',.1,1.5,.5,.1,' ms'],['振幅',0,12,7,1,' px']],'50 Hz 正弦干扰，近似忽略行内变化。束偏转与样品反向振动产生相同的相对落点。两者同向同幅时，额外偏移抵消。仅凭波纹无法给设备定因。',51,['束偏转','台反向动','同向同幅']],
 width:['一条线的两种宽度','把边界定义在不同灰度，线宽会怎样变？',[['判边阈值',30,78,50,1,'%']],'模型线宽 100 nm。背散射用平滑台阶，二次电子叠加边缘亮峰。以各自峰值为基准，从两侧向内找第一次过阈值的位置。图中趋势取决于模型。',55],
 survey:['视场与抽样','挑选最好看的视场，会怎样影响统计？',[['选取视场数',1,36,6,1,' 个']],'每格为等面积视场，亮度代表合成第二相面积占比。均匀分散的顺序预先固定，亮区优先则根据结果选择。两种方法最终都覆盖全体。',56,['预排顺序','亮区优先']]
};
function renderExperiment(canvas,id,v,mode){
 const d=Math.min(devicePixelRatio,2),W=canvas.clientWidth,H=canvas.clientHeight;
 if(!W||!H)return '';
 if(canvas.width!==Math.round(W*d)||canvas.height!==Math.round(H*d)){canvas.width=W*d;canvas.height=H*d}
 const c=canvas.getContext('2d'),A='#62e4ca',B='#ffc06e',C='#d4e4f1',G='#4f687a',rng=randomSource(297);
 const [a,b]=v;
 c.setTransform(d,0,0,d,0,0);c.fillStyle='#102130';c.fillRect(0,0,W,H);c.lineWidth=1.6;
 const line=(x,y,u,w,col=G)=>{c.strokeStyle=col;c.beginPath();c.moveTo(x,y);c.lineTo(u,w);c.stroke()};
 const label=(x,y,t,col=C,align='center')=>{c.fillStyle=col;c.font='12px system-ui';c.textAlign=align;c.fillText(t,x,y)};
 const rect=(x,y,w,h,col)=>{c.fillStyle=col;c.fillRect(x,y,w,h)};
 const dot=(x,y,r,col)=>{c.fillStyle=col;c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fill()};
 const gray=t=>{const n=clamp(Math.round(255*t),0,255);return 'rgb('+n+','+n+','+n+')'};
 const graph=(fn,col,from=20,to=W-20,base=H-36,height=H-74)=>{
  c.beginPath();for(let j=0;j<=300;j++){const x=j/300;c.lineTo(from+(to-from)*x,base-height*clamp(fn(x),0,1))}
  c.strokeStyle=col;c.stroke();
 };
 const axes=(left,right,top)=>{
  line(20,32,20,H-34);line(20,H-34,W-20,H-34);
  label(18,H-12,left,C,'left');label(W-18,H-12,right,C,'right');label(18,20,top,C,'left');
 };
 if(id==='scale'){
   const peak=x=>Math.exp(-.5*((x-118)/b)**2)+Math.exp(-.5*((x-138)/b)**2);
   const max=Math.max(...Array.from({length:257},(_,i)=>peak(i)));
   for(let i=0;i<a;i++)rect(i*W/a,0,W/a+.3,H*.48,gray(.08+.87*peak((i+.5)*256/a)/max));
   graph(x=>peak(256*x)/max,A,0,W,H-32,H*.3);
   label(W/2,H-10,'实际间隔 20 nm');
   return '每格 '+(256/a).toFixed(2)+' nm。峰能否分开还取决于模糊和采样相位。';
 }
 if(id==='accelerate'){
   const gamma=1+a/511,ratio=Math.sqrt(1-gamma**-2);
   rect(18,H*.2,5,.6*H,B);rect(W-23,H*.2,5,.6*H,A);
   label(20,28,'阴极',B,'left');label(W-20,28,'阳极',A,'right');
   for(let i=1;i<=12;i++)dot(23+(W-46)*(i/12)**2,H*.5,3,B);
   line(28,H*.7,W-28,H*.7,G);line(28,H*.7,28+(W-56)*ratio/.35,H*.7,A);
   label(W*.5,H-20,'末速 / 光速　'+(ratio*100).toFixed(1)+'%');
   return '加速后动能约 '+a+' keV。亮点用匀加速近似示意位置，末速按相对论计算。';
 }
 if(id==='emit'){
   const J=t=>120*t*t*Math.exp(-b/(8.61733e-5*t));
   const curve=x=>(Math.log10(J(1500+1500*x))+10)/17;
   axes('1500 K','3000 K','log₁₀ J　−10 至 7');graph(curve,B);
   const u=(a-1500)/1500;dot(20+u*(W-40),H-36-curve(u)*(H-74),5,A);
   return '理想发射电流密度约 '+J(a).toExponential(2)+' A/cm²。比较同一温度下的两种功函数。';
 }
 if(id==='tunnel'){
   const x=20+(W-40)*b/(5*a),y=H-36-(H-74)*b/5;
   axes('表面','5 nm','势垒　0 至 5 eV');
   c.fillStyle='#ffc06e30';c.beginPath();c.moveTo(20,H-36);c.lineTo(20,y);c.lineTo(x,H-36);c.fill();
   line(20,y,x,H-36,B);line(20,H-36,x,H-36,A);
   return '简化势垒宽度约 '+(b/a).toFixed(2)+' nm。强电场使真空一侧的势能曲线变陡。';
 }
 if(id==='aperture'){
   const values=x=>[6.1/x,.0025*x**3,2*b*x];
   const f=t=>Math.hypot(...values(1+19*t));
   axes('1 mrad','20 mrad','探针展宽　0 至 25 nm');
   graph(x=>values(1+19*x)[0]/25,B);graph(x=>values(1+19*x)[1]/25,A);graph(x=>f(x)/25,C);
   const u=(a-1)/19;line(20+u*(W-40),34,20+u*(W-40),H-34,G);
   return `橙色衍射 ${values(a)[0].toFixed(2)} nm，青色球差 ${values(a)[1].toFixed(2)} nm，含离焦合计 ${f(u).toFixed(2)} nm。超出 25 nm 的部分截顶。`;
 }
 if(id==='raster'){
   const k=Math.min((W-36)/18,(H-45)/7),origin=(W-18*k-18)/2;
   const src=(x,y)=>y>0&&y<6&&[2,3,5,6].includes(x)?80:20;
   let last;
   for(let j=0;j<63;j++){
    const x=j%9,y=j/9|0,px=x*k+origin,py=18+y*k;
    const mix=mode?src(x-1,y):.5*(src(x-1,y)+src(x+1,y));
    const result=src(x,y)*(1-b/100)+mix*b/100;
    rect(px,py,k-1,k-1,gray(src(x,y)/100));rect(px+9*k+18,py,k-1,k-1,j<a?gray(result/100):'#233847');
    if(j===a-1){last=result;c.strokeStyle=B;for(const shift of [0,9*k+18])c.strokeRect(px+shift,py,k-1,k-1)}
   }
   label(W*.25,H-10,'局部响应');label(W*.75,H-10,'写入像素');
   return `第 ${(a-1)%9+1} 列第 ${Math.ceil(a/9)} 行写入 ${last.toFixed(1)}。试着比较第 32 格和第 33 格。`;
 }
 if(id==='dose'){
   const t=mode?4194304/a**2:1,N=b*t/.1602176634,p=10240/a;
   const count=a/128;
   for(let y=0;y<count;y++)for(let x=0;x<count;x++){
    const r=Math.min((H-44)/count/2.6,1.2*Math.sqrt(N/50));
    dot(W/2+(x+.5-count/2)*(H-44)/count,6+(y+.5)*(H-44)/count,r,A)
   }
   label(W/2,H-13,'每格代表 128 × 128 个采样点');
   return `平均每点 ${N.toFixed(1)} 个入射电子，约 ${(N/p**2).toFixed(2)} e⁻/nm²。正扫 ${(a*a*t/1e6).toFixed(3)} s。`;
 }
 if(id==='scatter'){
   const [mass,z,density]=[[12,6,2.2],[28.09,14,2.33],[197,79,19.3]][mode];
   const R=.0276*mass*a**1.67/(density*z**.89);
   const L=Math.min(W*.75,H-65)*R/4.8;
   rect(0,46,W,H-46,'#274153');line(0,46,W,46,G);line(W/2,5,W/2,46,B);
   c.lineWidth=1;
   for(let j=0;j<b;j++){
    let x=W/2,y=46,r=0;
    c.beginPath();c.moveTo(x,y);
    for(let k=0;k<42;k++){
      r+=(rng()-.5)*1.42;
      const ds=L/42*(.6+.8*rng());y+=Math.cos(r)*ds;x+=Math.sin(r)*ds;
      c.lineTo(x,y);if(y<46)break;
    }
    c.strokeStyle=y<46?'#ffca7fcc':'#63ead589';c.stroke();
   }
   label(12,30,'入射',B,'left');label(W-12,30,'返回',B,'right');
   return '经验射程约 '+R.toFixed(3)+' µm。改变轨迹数可观察许多电子如何共同形成一个区域。';
 }
 if(id==='signal'){
   const img=scanFrame({...instrumentDefault,sample:1,channel:mode,kv:a,dwell:4,zoom:1.6},340,190);
   const aux=document.createElement('canvas');aux.width=340;aux.height=190;aux.getContext('2d').putImageData(img.image,0,0);
   const f=Math.min(W/340,H/190);c.drawImage(aux,(W-340*f)/2,(H-190*f)/2,340*f,190*f);
   return channels[mode]+' · 同一抛光合金模型，视场宽 15 µm。比较晶粒内部与边界的灰度。';
 }
 if(id==='split'){
   const side=Math.min(H-48,(W-30)/2);
   for(let k=0;k<2;k++){
    const x=(k+.5)*W/2;
    const rad=side*.31;
    rect(x-side/2,10,side,side,gray(.5));
    for(let j=-rad;j<rad;j++)for(let i=-rad;i<rad;i++){
      const u=i/rad,R=1-u*u-(j/rad)**2;if(R<=0)continue;
      const delta=-1.5*u*R*R;
      rect(x+i,10+side/2+j,1.35,1.35,gray(.5+delta*(k?[1,1,1,0]:[1,-1,0,1])[mode]));
    }
    label(x,side+32,k?'平面 · 产额渐变':'凸起 · 均匀材质');
   }
   return ['两张图相同。下一步选右探头，看看哪一边会翻转。','只有凸起的亮暗换边。','方向性的起伏反差被抵消。','中灰代表零。这里只留下了方向差。'][mode];
 }
 if(id==='spectrum'){
   const f=(u,x)=>Math.exp(-.5*((2200+260*u-x)/(a/2.355))**2)/2;
   axes('2.20 keV','2.46 keV','相对强度');
   graph(u=>f(u,2308),B);graph(u=>f(u,2346)*b/100,A);graph(u=>f(u,2308)+f(u,2346)*b/100,C);
   return '两线间距 38 eV。观察白色合成曲线，单峰的外观能排除第二种元素吗？';
 }
 if(id==='noise'){
  for(let i=0;i<2;i++){
   const n=i?a:a/4;
   for(let x=0;x<W/2-12;x+=3)for(let y=0;y<H-40;y+=3){
     const t=(y>H/2-20?.53:.5)+(rng()+rng()+rng()-1.5)/Math.sqrt(n);
     rect(6+x+i*W/2,y+6,3,3,gray(t*b));
   }
   label((.25+i*.5)*W,H-11,n+' 个事件');
  }
  return '右侧理想相对统计噪声约 '+(100/Math.sqrt(a)).toFixed(1)+'%。试着只加增益，看分界线能否更可靠。';
 }
 if(id==='vacuum'){
   const p=10**a,L=.00681/p;
   for(let j=0;j<6;j++){
    const y=(j+1)*H/7;line(15,y,W-15,y);
    let x=0;
    for(let k=0;k<150;k++){x-=Math.log(1-rng())*L;if(x>1)break;dot(15+(W-30)*x,y,2,B)}
   }
   return `压力 ${p.toExponential(2)} Pa，分子平均自由程约 ${L.toExponential(2)} m。`;
 }
 if(id==='tilt'){
  const L=Math.min(W*.64,H*.72),x=(W-L)/2,y=H-45,q=x+L*Math.cos(a*Math.PI/180),v=y-L*Math.sin(a*Math.PI/180);
  line(x,y,q,v,B);line(q,v,q,H-28,G);line(x,H-28,q,H-28,A);dot(q,v,4,B);
  label((q+x)/2,H-9,(10*Math.cos(a*Math.PI/180)).toFixed(2)+' µm');
  return '橙线长 10 µm。青线是俯视时测得的投影，恢复长度还需知道倾角和方向。';
 }
 if(id==='charge'){
   let m=0;axes('起点','20 次回访','净电荷　0 至 20 相对单位');
   for(let j=0;j<20;j++){const x=20+j*(W-40)/20,y=H-36-m*(H-74)/20;
     m++;const peak=H-36-m*(H-74)/20;line(x,y,x,peak,B);
     m*=Math.exp(-a/b);line(x,peak,x+(W-40)/20,H-36-m*(H-74)/20,A)
   }
   return '20 次间隔后残留约 '+m.toFixed(2)+' 单位。相同的净注入量，间隔较长时有更多时间泄放。';
 }
 if(id==='motion'){
  for(let y=0;y<160;y++){
   const dx=mode===2?0:b*Math.sin(2*Math.PI*50*a*y/1000);
   for(let j=0;j<6;j++)rect((j+.3)*W/6-dx,y*H/160,W/17,H/160+.25,C);
  }
  return mode===2?'相对位移为零。两者都在动，图里的线依然笔直。':'每周期约 '+(20/a).toFixed(1)+' 行。保持行周期不变，切换运动来源。';
 }
 if(id==='width'){
  const results=[];
  for(let m=0;m<2;m++){
   const signal=x=>{
     const q=Math.abs(x)-50,k=1/(1+Math.exp(q/3));
     return m?k:.64*k+.65*Math.exp(-q*q/72);
   };
   const max=Math.max(...Array.from({length:1001},(_,i)=>signal(i/10)));
   let l=40,h=100;
   for(let k=0;k<26;k++){const x=(h+l)/2;if(signal(x)>max*a/100)l=x;else h=x}
   results.push(l+h);
   const y=m*H/2;
   label(14,y+17,m?'背散射  BSE':'二次电子  SE',C,'left');
   label(W-14,y+17,(l+h).toFixed(1)+' nm',C,'right');
   for(let x=0;x<W;x++)rect(x,y+27,1.1,24,gray(.12+.81*signal((x/W-.5)*200)/max));
   graph(t=>signal((t-.5)*200)/max,m?A:B,0,W,y+H/2-9,H/2-69);
   for(const s of [-1,1]){
    const x=W*(.5+s*(h+l)/400);
    line(x,y+26,x,y+H/2-9-(H/2-69)*a/100,m?A:B);
   }
  }
  return '同一条线，两个读数相差 '+Math.abs(results[0]-results[1]).toFixed(1)+' nm。改变的是判边规则。';
 }
 if(id==='survey'){
   const fields=Array.from({length:36},(_,i)=>({i,p:.08+rng()**3*.71}));
   const order=fields.slice().sort((a,b)=>mode?b.p-a.p:(a.i*13%36)-(b.i*13%36));
   const R=Math.min(H-20,W-20)/6;
   let total=0,sum=0;
   order.forEach(({p,i},k)=>{
     const x=(W-6*R)/2+i%6*R,y=(H-6*R)/2+Math.floor(i/6)*R;
     rect(x,y,R-3,R-3,gray(p));total+=p;
     if(k<a){sum+=p;c.strokeStyle=A;c.strokeRect(x,y,R-3,R-3)}
   });
   return '选中区域平均 '+(100*sum/a).toFixed(1)+'%，全部区域平均 '+(total*100/36).toFixed(1)+'%。';
 }

 if(id==='focus'){
   const s={...instrumentDefault,focus:a,stigma:b,current:300,dwell:5,zoom:3};
   const im=scanFrame(s,230,230);
   const r=Math.min(W*.45,H-40);
   const aux=document.createElement('canvas');aux.width=aux.height=230;aux.getContext('2d').putImageData(im.image,0,0);
   c.drawImage(aux,W*.75-r/2,(H-r)/2-10,r,r);
   for(let i=16;i>0;i--){
     c.beginPath();c.ellipse(.25*W,H/2-10,r*im.stats.r1*i/192,r*im.stats.r2*i/192,0,0,2*Math.PI);
     c.fillStyle='#62e4ca28';c.fill()
   }
   label(W*.25,H-10,'探针 · 放大示意');label(W*.75,H-10,'微球图像');
   return !b?'两轴等宽。调焦到 0 对比最小束斑。':!a?'中间截面呈圆形。把像散调到 0，看看它还能否变小。':a>0?'横向展宽更大。越过中心，看长轴是否换向。':'纵向展宽更大。越过中心，看长轴是否换向。';
 }
 if(id==='force'){
   const angle=a*Math.PI/180,L=Math.min(W*.32,H*.36),x=W*.5,y=H*.57;
   const arrow=(t,s,col)=>{const u=x+s*Math.cos(t),v=y-s*Math.sin(t);line(x,y,u,v,col);for(const j of [-.48,.48])line(u,v,u-10*Math.cos(t+j),v+10*Math.sin(t+j),col)};
   arrow(mode?Math.PI:0,L+10,A);arrow(angle,L,B);
   const f=1.602*b*.001*Math.sin(angle);
   dot(x,y,10+f*80,C);dot(x,y,8+f*80,'#102130');
   if(f>1e-8){if(mode){line(x-5,y-5,x+5,y+5,C);line(x+5,y-5,x-5,y+5,C)}else dot(x,y,3,C)}
   label(W/2,23,'电子速度与水平磁场');label(W*.5,H-14,f<1e-8?'磁力为零':mode?'磁力向纸内':'磁力向纸外');
   return '磁力约 '+f.toFixed(4)+' pN。磁场反向，力的大小保持不变。';
 }
 if(id==='field'){
   const k=(a/100)**2*15/b;
   rect(.25*W,.14*H,.05*W,.72*H,'#486370');line(0,H/2,W,H/2,G);
   for(let i=-3;i<=3;i++){
     const dy=H*.082*i;
     line(.04*W,H/2+dy,.275*W,H/2+dy,B);
     line(.275*W,H/2+dy,.95*W,H/2+dy*(1-1.5*k),B);
   }
   label(.275*W,19,'透镜');if(k>2/3)dot(W*(.275+.45/k),H/2,4,A);
   return k?'相对焦距约 '+(1/k).toFixed(2)+'。焦点落到画面外时，试试增大励磁。':'没有聚焦，平行束仍平行。';
 }
 if(id==='electronics'){
   axes('起点','60 个采样周期','信号 · 满量程 1');
   const step=i=>i>=12&&i<25?.65:i>=39&&i<42?.9:0;
   let x=0;
   const vals=Array.from({length:61},(_,i)=>x+=(step(i)-x)*(1-Math.exp(-1/a)));
   graph(u=>step(u*60),A);graph(u=>b*vals[Math.floor(u*60)],B);
   return '窄脉冲输出峰值为满量程的 '+Math.round(Math.min(1,Math.max(...vals.slice(39))*b)*100)+'%。'+(Math.max(...vals)*b>1?'部分信号被截断。':'缩短响应时间可减少跨像素混合。');
 }
 if(id==='pivot'){
   const x=W/2,dy=(H-35)/5.5,y=17;
   for(const q of [0,2])for(const s of [-1,1])rect(x+s*W*.12-W*.04,y+q*dy-8,W*.08,16,q&&!mode?G:A);
   line(x,y,x,H-18,G);line(x-W*.25,y+3*dy,x+W*.25,y+3*dy,G);
   for(const n of [-60,-30,30,60,a]){
     const d=W*.09*n/60,col=n===a?B:'#89aac399';
     line(x,y,x+d,y+2*dy,col);line(x+d,y+2*dy,x+d*(mode?-2:2.5),y+5*dy,col);
   }
   dot(x,y+3*dy,4,A);label(x,H-7,'样品平面');
   return '支点处的横向偏移为 '+(mode?0:a*15)+' µm。开启二级补偿后观察不同轨迹。';
 }
 if(id==='maps'){
    for(const [x,y,r] of [[.23,.33,11],[.66,.29,12],[.35,.66,15],[.72,.68,8]]){
      for(const s of [0,1]){
        const px=x*W+(a+(r===8?3:0))*s,py=y*H+s*b;
        c.strokeStyle=s?B:A;
        if(r===8)c.strokeRect(px-8,py-8,16,16);
        else {c.beginPath();c.arc(px,py,r,0,2*Math.PI);c.stroke()}
      }
    }
    label(W/2,H-10,'圆形地标　·　方形检查点');
    return '圆形误差 '+Math.hypot(a,b).toFixed(1)+' px，方形误差 '+Math.hypot(a+3,b).toFixed(1)+' px。';
 }
 if(id==='volume'){
   for(let i=1;i<=9;i++){
     const y=H*.09+i*H*.076;
     rect(.08*W,y,W*.28,6,(i-1)%b===0?A:G);if(i===a)dot(.05*W,y+3,4,B);
   }
   const r=Math.min(W*.09,H*.16);
   dot(W*.58,H*.45,r,A);dot(W*.85,H*.45,r,A);
   if(a===5)rect(W*.58,H*.45-4,W*.27,8,A);
   label(W*.22,H-12,'青色为抽取层');label(W*.72,H-12,'真实第 '+a+' 层');
   return 4%b===0?'采到了第 5 层的连接。只比较首尾两层仍会漏掉它。':'跳过了第 5 层。只看保留的截面会以为两孔互不连通。';
 }
 if(id==='grain'){
   for(let i=0;i<3;i++){
     const g=(a+60*i)%180;
     rect(W/3*i,0,W/3+.3,H-34,mode===2?'hsl('+g*2+' 55% 60%)':gray(mode?.5:.52+.25*Math.cos(g*Math.PI/90)));
     label(W*(i+.5)/3,H-11,g+'°');
   }
   return '三块成分相同。比较不同模式，再决定单张灰度图能否证明成分不同。';
 }
}
