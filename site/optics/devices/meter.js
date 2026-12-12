'use strict';
const Meter=(()=>{
 const {def,PI,tau,deg,clamp,sq,fix,steps,seq,cos,sin,sqrt,max,min,abs,hypot,add,mul,sub,unit,polar,on,offset,spot,part,rms,disk,exp,log,gauss,mean,lerp,random}=Lab;
 function vessel(g,top,bottom,R,hole){
   const h=bottom-top;
   if(h>.01){
     g.ring((top+bottom)/2,R-.52,R,h,'dark');g.ring((top+bottom)/2,R-.65,R-.5,h,'black');
     g.ring(top,hole,R+.32,.34,'steel');g.torus(top-.18,hole+.12,.075,'bright');
     g.bolts(top-.18,R-.17,8,.124);
     for(let i=0;i<4;i++)g.torus(top+(i+.65)*h/4,R,.05,'bright')
   }
   g.ring(bottom+.33,0,R,.64,'dark');
   g.ring(bottom-.03,0,R-.18,.15,'black',false);
   g.ring(bottom+.95,0,R+.63,.53,'ceramic');
   g.flange(bottom+1.39,1.19,R+.75,.46);
   g.rod([0,0,bottom+.36],[0,0,bottom+2.4],.24,'gold')
 }
 function electrometer(g,z){
   g.tube([[0,0,z],[0,0,z+1.18],[.75,0,z+2.1],[4.5,0,z+2.1],[6.64,0,z+1.5],[7,0,z]],.14,'copper');
   g.box([7.55,0,z-.61],[3.46,2.19,2.58],'steel',.16);
   g.box([7.55,1.13,z-.82],[3,.11,1.48],'black',.034);
   for(let i=-3;i<=3;i++)g.box([7.55+i*.35,1.21,z-.8],[.036,.03,.83-abs(i)*.1],'chip');
   for(const i of [-1,1])g.rod([7.55+i*.87,1,z+.25],[7.55+i*.87,1.28,z+.25],.18,i===1?'red':'dark')
 }
 def('cup',{
  span:27,pitch:.28,shape:['mode','depth','hole','aim'],
  parts:[['cup','收集杯与绝缘体'],['guard','抑制栅'],['meter','微电流计'],['beam','入射束']],
  params:[['mode','靶结构',['平面','浅腔','深腔'],2],['depth','深腔深度',3,10,7,.2,'mm',s=>s.mode===2],['hole','杯口半径',.3,3.5,1.32,.02,'mm',s=>s.mode>0],
     ['aim','落点 X',-3.5,3.5,0,.05,'mm'],['volts','抑制栅负偏压',0,100,8,1,'V'],['current','入射电流',10,1000,100,10,'pA'],['time','积分时间',.1,10,2,.1,'ms'],['yield','二次电子产额',0,1,.46,.02],['back','背散射率',0,.65,.24,.01]],
  build(g,s){
    const H=[0,1.4,s.depth][s.mode],top=-3;
    g.part('cup',[-2,0,0],()=>vessel(g,top,top+H,4,s.hole));
    g.part('guard',[0,0,-3],()=>Collectors.grid(g,top-1.1,3.9,8));
    g.part('meter',[3,0,2],()=>electrometer(g,top+H+2.24));
    g.part('beam',[0,0,-3.5],()=>g.ring(-10,.8,1.36,1.26,'gold',true,s.aim+s.dx,s.dy))
  },
  run(m,s){
    const H=[0,1.4,s.depth][s.mode],top=-3,bottom=top+H,volts=part(s,'guard')*s.volts;
    const N=260,det=part(s,'meter')*part(s,'cup'),I=s.current*part(s,'beam')*(1-s.loss);
    const rng=random(92);let count=0,sec=0,bse=0,rim=0;
    const starting=add([s.aim,0,-10],offset(s,-10));
    for(let i=0;i<N&&I;i++){
      const [u,v]=polar(sqrt(rng())*.18,i*2.4,0);
      const x=s.aim+s.dx+u+s.tilt*.007,y=s.dy+v;
      const hit=on(s,'cup')&&hypot(x,y)<=4,edge=hit&&H&&hypot(x,y)>s.hole;
      if(edge)rim++;
      const a=[x,y,hit?edge?top:bottom:bottom+2];
      m.ray([add(starting,[u,v,0]),a],'electrons',!hit?'未击中':edge?'杯缘':'收集面',{alpha:.11,radius:.0016});
      if(!hit)continue;
      count++;
      for(let j=0;j<2;j++){
        if(rng()>(j?s.back:s.yield))continue;
        const e=j?500+rng()*9000:2+35*rng()**3,t=cos(rng()*PI/2),theta=tau*rng(),dz=max(t,.001),vx=cos(theta)*sqrt(1-t*t),vy=sin(theta)*sqrt(1-t*t);
        const line=[a];let escaped=false;
        for(let k=1;k<94;k++){
           const dl=k*.18;const p=[x+dl*vx,y+dl*vy,a[2]-dz*dl];
           line.push(p);const r=hypot(p[0],p[1]);
           if(!edge&&H&&((p[2]>top&&r>=3.35)||(p[2]<=top&&r>s.hole)))break;
           if(p[2]<=top){
             if(e*dz*dz>volts){line.push(add(p,[vx*3,vy*3,-dz*3]));escaped=true;if(j)bse++;else sec++}
             else line.push(add(p,[vx*.55,vy*.55,-.55]),[p[0]+vx,p[1]+vy,a[2]]);
             break
           }
        }
        m.ray(line,j?'light':'secondary',escaped?j?'BSE 逸出':'SE 逸出':'再吸收',{alpha:.35,name:j?'背散射电子':'二次电子'})
      }
    }
    const net=(count-sec-bse)/N*I*det;
    m.metric('净电流读数',net,'pA',2);m.metric('积分电荷',net*s.time,'fC',3);
    m.metric('净收集电子估计',Math.round(net*s.time/.0001602176634),'个',0);
    m.metric('杯口边缘入射',rim,'条',0);m.metric('相对读数偏差',I?(net/I-1)*100:0,'%',2);
    m.field=p=>({V:-volts*gauss(p[2]-top+1.1,.68),E:[0,0,-volts*(p[2]-top+1.1)*gauss(p[2]-top+1.1,.68)/sq(.68)]});
    if(m.fast)return;
    if(volts)for(const a of seq(9,i=>i*tau/9))m.line([polar(2.47,a,top),polar(2.47,a,top-1.04)],'E',{arrows:1});
    m.chart('累积电荷 · fC',[['入射',steps(0,s.time,61,t=>I*t)],['实收',steps(0,s.time,61,t=>net*t)]],'0 → '+s.time+' ms');
    m.image('杯底可见的出口',(x,y)=>hypot(x,y)<1&&on(s,'cup')?(H?hypot(3.6*x-s.aim,3.6*y)<s.hole?.91:.12:.91):.03,1);
    m.label('入射束',starting,-1,'beam','beam');m.label('抑制栅',[2.87,0,top-1.14],1,'guard');
    m.label('收集面',[-1.3,0,bottom],-1,'cup');m.label('电流计',[7.5,1,bottom+1.41],1,'meter');
    m.explain='260 条等权入射路径，按指定产额抽样。绿线为 SE，蓝线为 BSE。按直线路径和栅网法向能量估计逃逸，未处理多次散射。读数取净吸收电子对应的正值。'
  }
 });
 function erf(x){
   const a=abs(x),t=1/(1+.3275911*a);
   return Math.sign(x)*(1-(((((1.061405429*t-1.453152027)*t)+1.421413741)*t-.284496736)*t+.254829592)*t*exp(-x*x))
 }
 function profile(s){
    const theta=(s.az-s.orientation)*deg;
    const amp=s.current*(1-s.loss)*part(s,'meter')*part(s,'cup');
    const sigma=hypot(s.fwhm*cos(theta),s.fwhm*s.ratio*sin(theta))/2.35482;
    const center=(s.dx*cos(s.az*deg)+s.dy*sin(s.az*deg))*2+s.tilt*.04;
    const W=max(8,5*sigma),dx=2*W/200,rng=random(94);
    const transmission=x=>on(s,'knife')?.5+.5*erf((x-center)/(sqrt(2)*sigma)):1;
    const values=steps(-W,W,201,(x,t)=>amp*clamp(transmission(x-s.drift*(t-.5))+s.noise*.01*Lab.gaussian(rng)));
    const deriv=values.map((_,j)=>(values[min(200,j+2)]-values[max(0,j-2)])/((min(200,j+2)-max(0,j-2))*dx));
    const peak=max(...deriv),half=peak*.5,i=deriv.indexOf(peak);
    let l=i,r=i;
    while(l>0&&deriv[l]>=half)l--;
    while(r<200&&deriv[r]>=half)r++;
    const cross=(x,y)=>x+(half-deriv[x])/(deriv[y]-deriv[x]||1)*(y-x);
    const measured=peak>1e-9&&l<i&&r>i?dx*(cross(r,r-1)-cross(l,l+1)):null;
    return {sigma,values,deriv,measured,truth:sigma*2.35482,W,dx,amp,center}
 }
 def('knife',{
   span:28,plane:-3.3,shape:['edge','az','fwhm','ratio','orientation'],
   parts:[['knife','直刃与滑台'],['cup','接收杯'],['meter','读出电路']],
   params:[['edge','刀口位置',-100,100,0,1,'%'],['fwhm','短轴半高宽',1,24,6,.5,'nm'],['ratio','像散轴比',1,4,1.7,.1,'×'],['az','扫描方位',0,180,0,1,'°'],['orientation','短轴方位',0,180,15,1,'°'],['noise','采样噪声',0,3,0,.05,'%'],['drift','扫描全程漂移',-8,8,0,.2,'nm'],['current','入射电流',10,500,120,5,'pA']],
   presets:[['水平扫描',{az:0}],['正交扫描',{az:90}],['噪声与漂移',{noise:.9,drift:4}]],
   scaleNote:'教学模式将 ±5σ 束斑映射到 ±3.3 mm，便于对照纳米宽度和机械刀口。实体比例保留毫米台面，束斑在全景下接近一个点。',
   build(g,s){
     const t=s.az*deg,r=profile(s),scale=s.magnify?3.3:r.W*1e-6;
     g.part('knife',[0,0,-3.4],()=>g.local([0,0,-3.9],null,(g,o)=>{
       o.rotation.z=t;
       const X=s.edge/100*scale;
       g.box([X+3.22,0,.03],[5.99,7.55,.75],'steel',.066);
       const blade=g.box([X+.24,0,.16],[.64,7.58,.23],'bright',.022);blade.rotation.y=.48;
       g.box([X+6.25,0,.4],[1.32,8.3,1.52],'dark',.13);
       for(const d of [-1,1])g.rod([-6,d*4.3,.58],[10,d*4.3,.58],.18,'bright')
     }));
     g.part('cup',[0,0,2.8],()=>vessel(g,-1.65,3.5,4.26,3.56));
     g.part('meter',[3,0,1.6],()=>electrometer(g,5.6))
   },
   run(m,s){
     const {sigma,values,deriv,measured,truth,W,dx,amp,center}=profile(s);
     const x=s.edge/100*W,theta=s.az*deg,scale=s.magnify?3.3/W:1e-6;
     m.metric('测得半高宽',measured??'无法分辨','nm',3);
     m.metric('方向真值',truth,'nm',3);m.metric('宽度误差',measured==null?'无读数':100*(measured/truth-1),'%',2);
     m.metric('此处杯电流',values[s.edge+100],'pA');m.metric('单步位移',dx,'nm',3);
     const orient=s.orientation*deg,ca=cos(orient),sa=sin(orient);
     const density=(u,v)=>gauss(u*ca+v*sa,s.fwhm/2.35482)*gauss(v*ca-u*sa,s.fwhm*s.ratio/2.35482);
     m.field=([x,y,z])=>({I:density(x/scale-center,y/scale)});
     if(m.fast)return;
     const rng=random(123);
     for(let i=0;i<246;i++){
       const u=Lab.gaussian(rng)*s.fwhm/2.35482,v=Lab.gaussian(rng)*s.ratio*s.fwhm/2.35482;
       const p=(u*ca-v*sa)+center*cos(theta),q=(u*sa+v*ca)+center*sin(theta);
       const stop=on(s,'knife')&&p*cos(theta)+q*sin(theta)>x;
       m.ray([[p*scale,q*scale,-11],[p*scale,q*scale,stop?-3.95:3.36]],stop?'stopped':'electrons',stop?'刀口':on(s,'cup')?'杯底':'出射',{alpha:.31,radius:.0021})
     }
     for(let k=-2;k<=2;k++)m.line([polar(3.46,theta,-4.86+k*.11),polar(-3.46,theta,-4.86+k*.11)],'B',{arrows:1});
     const label='−'+fix(W,1)+' → +'+fix(W,1)+' nm',f=(1+s.edge/100)*.5;
     m.chart('杯电流 · pA',[['电流台阶',values]],label,null,f);
     m.chart('电流导数 · pA/nm',[['四点跨度差分',deriv],['理想高斯',steps(-W,W,201,u=>amp*gauss(u-center,sigma)/(sqrt(tau)*sigma))]],label,null,f);
     m.image('束斑与刀口',(u,v)=>{const a=density(u*W-center*cos(theta),v*W-center*sin(theta));return on(s,'knife')&&u*cos(theta)+v*sin(theta)>s.edge/100?[.15+a*.65,.14,.14]:a},1);
     m.label('刀口',polar(x*scale,theta,-3.9),1,'knife');m.label('接收杯',[-3.4,1,.35],-1,'cup');m.label('电流计',[7.1,0,5],1,'meter');m.label('电子束',[0,0,-9],-1,'','beam');
     m.explain='按椭圆高斯沿扫描方向投影，201 点累积电流与中心差分求宽度。红色表示阻挡。轨迹为抽样示意，曲线用解析积分并叠加漂移和噪声。'
   }
 });
 return {profile,vessel,electrometer}
})();
