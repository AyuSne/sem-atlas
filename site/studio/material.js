'use strict';
(()=>{
 const {C,T,B,M,R,G,P,sq,tau,rad,fixed,pixels}=Studio;
 register('history','照射历史与时间回放',50,'从同一起点分出两条时间线，比较连续和间隔照射。',[
   ['effect','显示',['所有作用','只看荷电','只看污染','只看收缩']],knob.current,knob.dwell,
   ['interval','B 线回访间隔',0,120,65,5,' ms'],['leak','泄放时间常数',5,300,75,5,' ms'],
   ['yield','总电子逸出比',.2,1.6,.58,.02],['wait','结束后等待',0,600,0,10,' ms'],['breakdown','模拟放电',['关','开']]
 ],(g,q)=>{
   const n=Math.floor(q.t*32),charge=q.current*q.dwell/.1602176634/400;
   const doses=charge*n;
   const boxes=g.split(.5);
   const results=boxes.map((box,i)=>{
    let residual=0,flashes=0;
    const points=[0],dt=i?q.interval:0;
    for(let j=0;j<n;j++){
      residual=residual*Math.exp(-(3+dt)/q.leak)+charge*(q.yield-1);
      if(q.breakdown&&Math.abs(residual)>8){residual*=.03;flashes++}
      points.push(residual)
    }
    residual*=Math.exp(-q.wait/q.leak);
    const field=q.effect===0||q.effect===1?Math.tanh(residual/10):0;
    const coat=q.effect===0||q.effect===2?.49*(1-Math.exp(-doses/60)):0;
    const width=q.effect===0||q.effect===3?36-14*(1-Math.exp(-doses/80)):36;
    const [x,y,w,h]=g.panel(box,i?'模拟 B · 间隔 '+dt+' ms':'模拟 A · 连续照射','电荷 '+fixed(residual)+'  ·  放电 '+flashes+' 次');
    const sample=q.memo('history'+i,[field,coat,width],()=>pixels(175,112,(x,y)=>{
     const zone=x>24&&x<150&&y>14&&y<98;
     const u=Math.abs(x-87+(zone?field*6*Math.sin(y*.16):0));
     const line=1/(1+Math.exp((u-(zone?width:36)/2)/1.15));
     return (.34+.48*line)*(1-(zone?coat:0))+(zone?field*.24:0)+.015*Math.sin(x*y)
    }));
    const d=g.image([x,y,w,h*.72],sample);
    g.line(d[0]+5,d[1]+d[3]-7,d[0]+5+d[2]*40/175,d[1]+d[3]-7,C,2);
    const base=y+h*.86;
    g.line(x,base,x+w,base,G);
    if(n)g.graph([x,base-.13*h,w*n/32,h*.26],u=>.5+.46*Math.tanh(points[Math.round(u*n)]/10),i?T:B,1.65,n*3);
    return [width,coat,field]
   });
   return `回访 ${n}/32，平均注量均为 ${fixed(doses,2)} e⁻/nm²。框内胶线宽 ${fixed(results[0][0])} nm，沉积衰减 ${fixed(100*results[0][1],0)}%。白尺 40 nm。`
 },{time:'回访',start:.67,limit:'假定像素面积 400 nm²，显示图像按 1 nm/显示点插值。净荷电采用带符号的注入与指数泄放，色阶与边缘偏转为定性结果。放电阈值、沉积和收缩系数均为示意。'});
 register('preparation','制样改变了什么',42,'查看导电路径、镀层形状和抛光后的暗坑。',[
  ['feature','结构',['沟槽','纳米细丝','抛光颗粒']],['coat','膜厚',0,15,4,.5,' nm'],
  ['size','原始尺寸',10,80,30,1,' nm'],['contact','接地路径',['断开','连续'],1],
  ['defects','表面变化',['原样','颗粒拉脱','划痕','涂抹']],['material','膜的颗粒尺度',['细','粗']]
 ],(g,q)=>{
   const boxes=g.split(),[x,y,w,h]=g.panel(boxes[0],'制样剖面','金色为镀层，青色为导电路径');
   const d=Math.min(w/134,h/91),cx=x+w/2,cy=y+h*.43,base=cy+27*d;
   const r=q.size*d/2,t=q.coat*d;
   g.clip([x,y,w,h],()=>{
     g.rect(x,base,w,h*.12,'#5d7688',3);
     if(q.feature===1){
       g.dot(cx,cy,r+t,B);g.dot(cx,cy,r,'#537084');
       g.line(cx-r,cy,cx+r,cy,C);
     }else{
       g.rect(x,cy,w,base-cy,'#476883');g.rect(x,cy-t,w,t,B);
       g.rect(cx-r,cy-t,2*r,20*d+t,B);
       g.rect(cx-Math.max(0,r-t),cy-t,Math.max(0,2*(r-t)),20*d,'#102130');
       g.line(cx-r,cy+23*d,cx+r,cy+23*d,C)
     }
     const p=q.feature===1?cx+r+t:x+w-5;
     g.line(p,cy,p,base-(q.contact?0:10*d),q.contact?T:R,3);
     if(!q.contact)g.cross(p-4,base-6*d,5,R)
   });
   const box=g.panel(boxes[1],'表面观察','同一批颗粒 · 合成图');
   const img=q.memo('prep',[q.coat,q.contact,q.feature,q.size,q.defects,q.material],()=>{
    const rng=randomSource(145);
    const grains=Array.from({length:13},()=>[rng()*175,rng()*135,rng()*7+4]);
    return pixels(175,135,(a,b)=>{
      let value=.37;
      if(q.feature<2){
        const half=q.size/2+(q.feature===1?q.coat:-q.coat);
        if(Math.abs(a-87)<half)value=q.feature?.69:.17;
      }else for(const [i,[u,v,r]] of grains.entries())if(sq(a-u)+sq(b-v)<sq(r))value=q.defects===1&&i%3===0?.06:.77;
      if(q.defects===2&&Math.abs((a+b*.5)%35-20)<1.4)value=.09;
      if(q.defects===3&&b>68&&b<85)value=.6;
      const jump=q.material?4:1;
      const texture=Math.sin((a/jump|0)*5.94+(b/jump|0)*62.29);
      return value+texture*q.coat*.014+(!q.contact||!q.coat?.31*Math.sin(b*.05):0)
    })
   });
   g.image(box,img);
   return q.feature===2?(q.defects===1?'移除每三颗中的一颗。暗坑可能被误判为原始孔隙。':'切换表面变化，对照原有标志点。'):
    `理想${q.feature?'外径':'开口'}从 ${q.size} 变为 ${Math.max(0,q.size+(q.feature?2:-2)*q.coat)} nm。${q.contact&&q.coat?'存在连续导电路径。':'局部电荷可能难以导走。'}`
 },{limit:'两侧均匀等厚附着的几何上限。表面颗粒、划痕和亮度扰动为示意。开口闭合后，模型只报告剩余宽度为零。'});
 register('texture','坡面、沟槽与材料',44,'转动探测方向，区分遮挡、边缘和层间反差。',[
 ['slope','坡面高度',0,80,37,1,' nm'],['depth','槽深',0,135,55,5,' nm'],
 ['look','探测方向',['从左','从右','轴上']],['takeoff','出射仰角',5,85,28,1,'°'],
 ['mix','层间产额差',0,.6,.3,.02],['energy','着陆能量',3,20,8,1,' keV']
 ],(g,q)=>{
  const boxes=g.split(),box=g.panel(boxes[0],'表面剖面','橙线受阻 · 青线可达');
  const [x,y,w,h]=box;
  const dx=[-1,1,0][q.look],tan=Math.tan(q.takeoff*rad);
  const z=i=>q.slope*Math.exp(-sq((i-65)/26))-q.depth/(1+Math.exp((Math.abs(i-152)-16)/2));
  const py=i=>y+h*(.39-z(i)/250);
  const bright=[],blocked=[];
  for(let i=0;i<220;i++){
    let hidden=false;
    if(dx)for(let j=1;i+j*dx>=0&&i+j*dx<220;j++)if(z(i+j*dx)>z(i)+j*tan){hidden=true;break}
    blocked.push(hidden);
    const gradient=(z(i+1)-z(i-1))/2;
    bright.push((.36+.25*(1-1/Math.hypot(1,gradient))-.19*gradient/Math.hypot(1,gradient)*dx)*(hidden?.29:1))
  }
  g.path([[x,y+h],...bright.map((_,i)=>[x+i*w/220,py(i)]),[x+w,y+h]],M,1,'#426176');
  g.clip(box,()=>{
    for(let i=12;i<216;i+=12)g.line(x+i*w/220,py(i),x+(i+dx*150)*w/220,py(i)-(dx?tan*150:200)*h/250,blocked[i]?R:T,1.2);
  });
  const img=pixels(220,135,(i,j)=>bright[i]+q.mix*(j>72?.6:-.4)*(1-Math.exp(-12/q.energy)));
  g.image(g.panel(boxes[1],'模拟 · 同一视场','上、下两层的反差与方向独立'),img);
  return '220 个横向位置中有 '+blocked.filter(Boolean).length+' 处被遮挡。把槽深和坡高都设为零，再看材料反差。'
 },{limit:'剖面上逐点判断直线视线是否被表面截断。电子还会受收集场影响，不能把几何方向当作真实轨迹。信号取坡度与假设层间权重的组合。'});
 register('section','二维切面与三维孔道',58,'移动切面，观察直径变化和容易漏掉的连接。',[
 ['shape','对象',['球形颗粒','双孔与窄桥']],['every','层间步长',1,9,3],['threshold','分割阈值',0,100,40,1,'%']
 ],(g,s)=>{
  const boxes=g.split(),box=g.panel(boxes[0],'透明体 · 虚拟切片','青色为当前截面');
  const v=g.view(box,s.yaw,s.pitch,4.4,3.8);
  const layer=Math.round(s.t*20),z=layer/10-1,r=Math.sqrt(Math.max(0,1-z*z)),join=layer===10&&s.threshold<=62;
  if(!s.shape){
    for(let i=-9;i<10;i++)v.ring(Math.sqrt(1-sq(i/10)),i/10,B+'70',1);
    for(let i=0;i<7;i++)g.path(v.curve(t=>[Math.sin(t*tau)*Math.cos(i*.45),Math.sin(t*tau)*Math.sin(i*.45),Math.cos(t*tau)]),B+'66',.8);
  }else{
   for(const x of [-.79,.79])for(let i=-10;i<=10;i+=2)v.ring(.51,i/10,T+'ab',1,x);
   v.box3(-.79,-.11,-.05,1.58,.22,.1,'#cc9258')
  }
  v.poly([[-1.45,-1.25,z],[1.45,-1.25,z],[1.45,1.25,z],[-1.45,1.25,z]],T,'#64efcc22');
  if(!s.shape)v.ring(r,z,T,2);
  const [x,y,w,h]=g.panel(boxes[1],'第 '+(layer+1)+' 层 · 分割结果','底部刻度为保留层');
  const D=Math.min(w,h)*.31,cx=x+w/2,cy=y+h*.43;
  if(!s.shape)g.dot(cx,cy,r*D,C);
  else{
   for(const sign of [-1,1])g.dot(cx+sign*.82*D,cy,D*.46,C);
   if(join)g.rect(cx-.82*D,cy-.09*D,1.64*D,.18*D,C)
  }
  for(let i=0;i<=20;i++)g.rect(x+w*i/21,y+h-13,w/21-2,10,i===layer?B:i%s.every?G:T);
  return s.shape?`第 11 层存在窄桥。${10%s.every?'采样跳过该层。':s.threshold>62?'采样保留了它，阈值却去掉了连接。':'保留层中可以看到连接。'}`:
   `直径 2 µm 的球在本层截圆直径 ${fixed(2*r,3)} µm。离球心越远，截圆越小。`
 },{time:'切面',start:.5,rotate:true,limit:'21 层等距截面。窄桥只占中间一层，赋予 62% 相对强度。每隔指定层数取一次，从第一层开始。'});
})();
