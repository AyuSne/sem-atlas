'use strict';
const Sources=(()=>{
 const {def,PI,tau,deg,clamp,sq,fix,steps,seq,cos,sin,sqrt,max,min,abs,hypot,add,mul,sub,unit,polar,on,offset,spot,part,rms,disk,exp,log,gauss}=Lab;
 const emitters=['钨丝','LaB₆','冷场钨尖','肖特基'];
 const KB=8.61733326e-5;
 const base=[4.5,2.7,4.5,2.8];
 function current(k,T,phi,F){
   const lowered=max(.01,phi-1.19998*sqrt(F));
   const therm=[60,29,60,60][k]*T*T*exp(-(k===3?lowered:phi)/(KB*T)); // A/cm²
   const field=F>0?1.5414e8*F*F/phi*exp(-6.83089*phi**1.5/F):0;
   return k===2?field:therm
 }
 function caseParts(g,k,s){
   const tip=s.magnify?.078:max(.00001,(s.radius||50)*1e-6),h=k<2?-5.35:-5;
   g.part('shell',[0,0,-5],()=>{
     g.ring(-.6,6.86,7.32,18.5,'steel');
     for(const z of [-9.3,-2,7.9])g.flange(z,6.64,7.8,.55);
     for(let i=0;i<5;i++)g.torus(-8+.85*i,7.28,.12,'ceramic');
     g.ring(-9.3,1.8,6.8,.75,'ceramic')
   });
   g.part('tip',[0,0,-3.2],()=>{
     g.local(offset(s,h),[s.tilt/1000,0,1],g=>{
       for(const j of [-1,1]){
        g.rod([j*1.5,0,-11.1],[j*1.5,0,-8.6],.46,'gold');
        g.ring(-8.9,.44,.77,1.6,'ceramic',false,j*1.5,0);
        g.tube([[j*1.5,0,-8.55],[j*1.42,0,-7.65],[j*.72,0,-6.84],[0,0,k===0?h:-6.34]],.135,k===2?'steel':'wire')
       }
       if(k){
         g.rod([0,0,-7.22],[0,0,-6.17],.35,k===1?'black':'steel',42);
         g.rod([0,0,-6.22],[0,0,h],k===1?.47:.16,k===1?'amber':'bright',36,tip);
         g.ball([0,0,h],tip,k===3?'gold':'bright');
         if(k===3)g.ring(-6.48,.32,.52,.39,'ceramic',false)
       }
     })
   });
   if(k!==2)g.part('shield',[2,0,-1.9],()=>{
     g.lathe([[.7,-5.02],[2.28,-5.42],[2.6,-8.13],[3.18,-8.13],[2.99,-4.84],[.78,-4.49],[.7,-4.6]],'dark');
     g.torus(-4.61,.81,.07,'bright');g.ring(-7.6,3.05,4,.4,'ceramic');
   });
   if(k>1)g.part('extract',[3,1,1.7],()=>{
     g.lathe([[.81,-2.6],[1.55,-2.6],[3.66,-1.2],[5.23,-1.2],[5.23,-.43],[3.1,-.43],[.81,-2.2]],'gold');
     g.ring(-.54,4.47,6.3,.9,'ceramic');g.torus(-2.64,.92,.074,'bright')
   });
   g.part('anode',[0,0,4.6],()=>{
     for(let j=0;j<3;j++){
       const z=1.16+j*1.68;
       g.ring(z,3.5-j*.57,5.5,.57,'steel');
       g.ring(z+.46,4.45,5.37,.36,'ceramic')
     }
     g.flange(5.74,1.73,5.9,.75,'dark');g.ring(6.38,1.68,2.26,1.47,'gold');
     g.torus(7.1,1.81,.1,'bright')
   })
 }
 function nano(g,k,s){
   if(s.zoom===1){
    const r=min(5.65,s.radius/100);
    g.part('tip',[0,0,-3],()=>{
      const p=[[0,-11],[min(6,r+2.4),-11],[r,-r]];
      for(let i=1;i<=24;i++)p.push([r*cos(i*PI/48),r*(sin(i*PI/48)-1)]);
      g.lathe(p,'steel',false);g.torus(-9.4,min(6,r+2.35),.11,'gold',false);
      if(k===3){
       g.ring(-7,r+.29,r+1.5,.75,'ceramic',false);
       g.ball([0,0,-r*.07],r*.1,'gold')
      }
    });
    if(k===3)g.part('shield',[3,0,0],()=>g.ring(-5.4,4.45,6.7,1.22,'steel'));
   }else g.part('tip',[0,0,-4],()=>{
     const rng=Lab.random(173);
     for(let i=-4;i<=4;i++)for(let j=-4;j<=4;j++)for(let z=0;z<4;z++){
       const a=z%2*.86,x=1.72*i+a,y=1.72*j+a;
       if(hypot(x,y)>7.2)continue;
       const h=-(z*1.28+.042*(x*x+y*y)),p=[x,y,h-.68];
       g.ball(p,s.magnify?.81:.676,k===3&&!z&&rng()>.57?'gold':z%2?'dark':'steel')
     }
   })
 }
 for(const [id,k0] of [['thermionic',0],['cold',2],['schottky',3]]){
  const hot=k0===0,cold=k0===2;
  def(id,{
    span:28,pitch:.22,plane:3,shape:['kind','zoom','radius'],
    parts:[['tip','阴极与发射体'],...(!cold?[['shield',hot?'韦内尔特杯':'抑制极']]:[]),...(!hot?[['extract','引出极']]:[]),['anode','加速阳极'],['shell','绝缘枪室']],
    params:[
      ...(hot?[['kind','阴极材料',emitters.slice(0,2)],['temp','阴极温度',1200,3100,2680,20,'K']]:
       [['zoom','观察尺度',['毫米 · 枪室','纳米 · 针尖','原子 · 晶格']],['radius','尖端曲率半径',20,600,cold?100:400,5,'nm'],['extractV','引出电压',0,6,cold?2.5:3.6,.1,'kV'],['temp','发射体温度',cold?250:1000,cold?420:2000,cold?300:1800,5,'K']]),
      ...(!cold?[['bias',hot?'杯极负偏压':'抑制极负偏压',0,600,hot?180:320,10,'V']]:[]),
      ['kv','总加速电压',6,30,15,.5,'kV'],['work','功函数修正',-.7,.7,0,.05,'eV']
    ],
    scaleNote:hot?'在标称几何中观察丝径和杯极。教学放大突出电子源横向分布。':'切换针尖或晶格可跨尺度观察。针尖图每格 100 nm，晶格图每格 0.18 nm。教学放大突出枪室中的针尖和原子。尺度图中的电极移到窗外。',
    error:'偏心量改变发射体相对孔口的位置，角度作用于发射方向。有效发射面积可偏离标称值。',lossTitle:'发射面积偏差',
    build(g,s){const k=hot?s.kind:k0;if(s.zoom)nano(g,k,s);else caseParts(g,k,s)},
    run(m,s){
      const k=hot?s.kind:k0,active=on(s,'tip'),phi=base[k]+s.work,T=s.temp;
      const ext=hot?0:s.extractV*part(s,'extract'),bias=(s.bias||0)*part(s,'shield');
      const F=hot?.0006:ext*1000/(5*s.radius);
      const J=current(k,T,phi,F)*Number(active);
      const area=[1.6e-7,5e-8,2.6e-11,1e-10][k]*(1-s.loss);
      const ua=J*area*1e6,energy=on(s,'anode')?s.kv:ext;
      const barrier=x=>phi-F*x-(hot?0:.36/max(.055,x));
      const peak=phi-(hot?0:1.19998*sqrt(F));
      m.metric('发射电流密度',J,'A/cm²',3);m.metric('发射估计',ua,'µA',3);
      if(!hot)m.metric('尖端局部场',F,'V/nm',3);
      m.metric('势垒峰值',peak,'eV',2);
      m.metric('名义出口速率',Lab.speed(energy*1000)/1e6,'×10⁶ m/s',2);
      m.metric('热能尺度',KB*T,'eV',4);
      const P=offset(s,-5);
      if(s.zoom){
        const nm=s.zoom===1?100:.18,R=s.radius/nm;
        m.nm=nm;
        const field=([x,y,z])=>{
          const a=[x,y,max(z,-.99*R)+R],d=max(R,hypot(...a));
          return {V:F*s.radius*(1-R/d),E:mul(unit(a),-F*sq(R/d))}
        };
        m.field=field;m.fieldUnit.E='V/nm';m.time='局部逸出';
        if(!m.fast){
         for(let i=0;i<22;i++){
          const t=tau*i/22;
          const line=steps(0,11,41,z=>polar((1+z/(R+1))*(s.zoom===2?3:R*.75),t,z));
          if(F)m.line(line.reverse(),'E',{arrows:1})
         }
         if(active&&J)for(const [x,y] of disk(90,s.zoom===2?3.9:min(2,R*.42))){
           m.ray(steps(0,12,42,z=>[x*(1+z/(R+.5)),y*(1+z/(R+.5)),z]),'electrons','逸出')
         }
         m.label(s.zoom===2?'晶格示意':'曲率半径 '+s.radius+' nm',[0,0,0],1,'tip');
         m.label('真空侧',[0,0,6],-1,'','beam')
        }
      }else{
        const step=(z,c,w)=>(1+Math.tanh((z-c)/w))*.5;
        const phiAxis=([x,y,z])=>{
          const r=hypot(x,y);
          const a=hot?0:ext*1000*step(z,-3.69,1.18+.027*r*r);
          return a+(energy-ext)*1000*step(z,hot?-.32:2.47,(hot?2.9:2)+.04*r*r)-bias*gauss(z+4.75,1.18)*(.16+.84*(1-gauss(r,1.1)))
        };
        m.field=p=>({V:phiAxis(p),E:Lab.potentialField(phiAxis,p)});
        let passed=0,count=0;
        const N=96;
        if(active&&J>0){
         for(const [x,y] of disk(N,1)){
           const r=hypot(x,y),ang=Math.atan2(y,x),side=!hot&&!cold&&r>.83;
           const baseR=hot?(k?.18:.28):s.radius*1e-6;
           const cone=hot?.185:.135;
           const a=side?.48:cone*r,b=hot?.054+bias*.00049:.054+.022*ext;
           const stopped=(side&&bias>45+150*(r-.82))||hot&&bias>440+130*r;
           const zStart=hot?-5.35:side?-5.71:-5;
           const path=[];let dest='';
           for(let j=0;j<=85;j++){
             const z=zStart+(11.7-zStart)*j/85,D=z-zStart;
             const rho=(side?.24:baseR*r)+a*D-b*r*max(0,z+(hot?2.2:2.65));
             const p=add(polar(rho,ang,z),add(P,[s.tilt*D/1000,0,0]));
             if(stopped&&D>.71){p[2]=zStart+.71-(D-.71);path.push(p);if(D>1.41){dest='回落';break}continue}
             path.push(p);
             const radial=hypot(p[0],p[1]);
             if(on(s,'shield')&&!cold&&z>-5&&z<-4.5&&radial>.7){dest='栅极';break}
             if(!hot&&on(s,'extract')&&z>=-2.6&&z<=-2.36&&radial>.81){dest='引出极';break}
             if(on(s,'anode')&&z>5.4&&z<7.12&&radial>1.68){dest='阳极';break}
           }
           if(!dest)passed++;
           count++;m.ray(path,dest?'stopped':'electrons',dest||'出射',{name:side?'侧面热电子':'电子'})
         }
        }
        m.metric('几何通过率',100*passed/max(1,count),'%',1);
        m.metric('出射电流示例',ua*passed/max(count,1),'µA',3);
        if(!m.fast){
          for(let i=0;i<15;i++){
           const t=i*tau/15;
           m.line(steps(7,-5,54,z=>polar((hot?1.7:1.16)*(.3+step(z,-3,1.9)),t,z)),'E',{arrows:2})
          }
          m.chart('轴上电势 · kV',[['相对阴极',steps(-6,10,120,z=>phiAxis([0,0,z])/1000)]],'−6 → +10 mm');
          m.label(emitters[k],add([0,0,hot?-5.35:-5],P),1,'tip','beam');
          if(!cold)m.label(hot?'韦内尔特杯':'抑制极',[-2.1,.4,-5.15],-1,'shield');
          if(!hot)m.label('引出极',[2,0,-1.94],1,'extract');
          m.label('加速阳极',[-3.34,0,5.74],-1,'anode');
          m.label('绝缘枪室',[5.75,3,-8.6],1,'shell')
        }
      }
      const bound=hot?1:clamp(phi/max(F,.01)*1.45,.5,8);
      m.chart('表面势垒 · eV',[['势垒',steps(.07,bound,110,barrier)],['费米能级',[0,0],'light']],'距表面 0.07 → '+fix(bound,2)+' nm');
      if(hot)m.chart('热发射 · log₁₀ J',[0,1].map(i=>[emitters[i],steps(1200,3100,89,u=>Math.log10(current(i,u,base[i]+s.work,0)))]),'1,200 → 3,100 K',null,(T-1200)/1900);
      if(cold)m.metric('势垒透射因子',F?exp(-6.83089*phi**1.5/F):0,'',3);
      m.image('发射角分布',(x,y)=>active&&J>0?clamp(.18+.055*log(1+J))*gauss(hypot(x-.2*s.dx,y-.2*s.dy),.28+.15*KB*T):0);
      m.explain=(cold?'采用三角势垒 Fowler–Nordheim 近似，侧图另画镜像势。':k===3?'热发射使用肖特基势垒降低近似，忽略热场过渡区的完整能谱。':'用 Richardson–Dushman 热发射近似，不计空间电荷限流。')+'发射面积、近场增强系数、压缩的枪室电势与射线包络为教学假设。角分布按对数亮度显示。'
    }
  })
 }
 return {emitters,base,current}
})();
