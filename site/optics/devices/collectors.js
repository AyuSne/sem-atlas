'use strict';
const Collectors=(()=>{
 const {def,PI,tau,deg,clamp,sq,fix,steps,seq,cos,sin,sqrt,max,min,abs,hypot,add,mul,sub,unit,polar,on,offset,spot,part,rms,disk,exp,log,gauss,mean,lerp,random}=Lab;
 function grid(g,z,r,n,cut=false){
   g.ring(z,r,r*1.15,.18,'gold',cut);
   for(let i=1;i<n;i++){
    const x=r*(i*2/n-1),b=sqrt(max(0,r*r-x*x));
    g.rod([x,-b,z],[x,b,z],.021,'bright',7);
    g.rod([-b,x,z],[b,x,z],.021,'bright',7)
   }
 }
 function source(g,x,y,z,R=2.3){
   g.local([x,y,z+.21],null,g=>g.plate(0,R));
   g.ball([x,y,z],.24,'bright')
 }
 function primary(m,x,y,z,start=z-8){
   m.ray([[x,y,start],[x,y,z]],'input','入射点',{copies:5,name:'入射电子'})
 }
 const stageX=(i,n)=>4+(i+.45)*9.4/n;
 def('scintillator',{
    span:38,yaw:-.21,pitch:.30,plane:0,time:'信号接力',duration:12,
    parts:[['specimen','样品与物镜'],['grid','收集栅网'],['flash','闪烁体'],['pipe','光导'],['cathode','光阴极'],['dynodes','倍增极'],['anode','阳极']],
    params:[['bias','栅网偏压',-80,350,200,5,'V'],['distance','收集距离',3,9,5,.25,'mm'],['voltage','闪烁体电压',1,14,10,.5,'kV'],['qe','光阴极量子效率',1,50,24,1,'%'],['stages','倍增级数',2,12,8],['gain','每级平均增益',1,6,3,.1,'×'],['e','初始动能',1,45,6,1,'eV']],
    shape:['distance','stages'],
    build(g,s){
      const x=-5.94-s.distance;
      g.part('specimen',[-3,0,3],()=>{source(g,x,0,3.7,2.28);g.local([x,0,-6],null,g=>g.lens(0,3.7,3.82,1.15))});
      g.local([0,0,0],[1,0,0],g=>{
        g.part('grid',[0,0,-2.5],()=>{grid(g,-6.1,2.22,13);g.ring(-5.31,2.22,2.4,1.54,'dark')});
        g.part('flash',[0,0,-1.22],()=>{g.flange(-4.33,1.76,2.61,.39);g.ring(-4.51,0,1.83,.22,'sensor',false);g.torus(-4.64,1.61,.08,'gold',false)});
        g.part('pipe',[0,-2.3,0],()=>{
          g.ring(-.65,0,1.71,7.13,'glass',false);
          for(let j=0;j<6;j++)g.torus(-3.94+j*1.24,1.7,.037,'bright',false)
        });
        g.part('cathode',[0,0,.98],()=>{g.ring(3.15,0,1.93,.16,'violet');g.flange(3.09,1.89,2.56,.53)});
        g.part('dynodes',[0,0,2.36],()=>{
          g.ring(8.67,2.05,2.29,10.58,'steel');g.ring(8.67,2.01,2.07,10.54,'glass',false);
          for(let j=0;j<s.stages;j++){
           const X=(j%2?1:-1)*1.12,Z=stageX(j,s.stages);
           const q=g.box([X,0,Z],[.21,2.37,7.33/s.stages],'gold',.053);q.rotation.y=X*.31;
           g.rod([X,0,Z],[X,-2.02,Z],.078,'bright');
           g.torus(Z,2.28,.041,'dark')
          }
        });
        g.part('anode',[0,0,4],()=>{
          g.ring(14.21,0,2.2,.38,'gold',false);g.flange(14.68,.32,2.77,.53);
          g.rod([0,0,14.2],[0,0,16.1],.18,'copper');
          for(let i=0;i<9;i++){const a=tau*i/9;g.rod(polar(1.48,a,14.84),polar(1.48,a,15.82),.088,'gold')}
        })
      })
    },
    run(m,s){
      const x=-5.94-s.distance,origin=[x,0,3.7],rng=random(193);
      const V=part(s,'grid')*s.bias,pull=clamp(.09+V/410-.016*(s.e-6)-.032*(s.distance-5),0,.91);
      const sh=offset(s,-6);
      if(on(s,'specimen'))primary(m,x,0,3.7,-11);
      let landed=0;
      if(on(s,'specimen'))for(let i=0;i<72;i++){
       const u=(rng()-.5)*7.6,v=(rng()-.5)*8.4;
       const y=u*(1-pull)+sh[1],z=v*(1-pull)+sh[0];
       const ok=hypot(y,z)<2.18&&V>-s.e;
       const target=[ok&&on(s,'flash')?-4.64:-6.1,y,z];
       const p=steps(0,1,36,t=>[lerp(x,target[0],t),y*t,lerp(3.7,z,t)-(.9+1.4*rng0(i))*sin(t*PI)]);
       if(ok&&on(s,'flash'))landed++;
       m.ray(p,'secondary',ok&&on(s,'flash')?'命中闪烁体':'未转光',{window:[0,.31],name:'二次电子',alpha:.34})
      }
      function rng0(i){return .5+.4*sin(i*2.4)}
      const photons=landed*s.voltage*13,photo=photons*part(s,'pipe')*part(s,'cathode')*.33*s.qe/100;
      const A=on(s,'dynodes')?s.gain**s.stages:0,signal=A*photo*part(s,'anode')*(1-s.loss);
      m.metric('收集比例',landed/72*100,'%',1);m.metric('平均光子数',photons,'',0);
      m.metric('平均初级光电子',photo,'',1);m.metric('倍增增益',A,'×',1);m.metric('输出电荷',signal*1.602176634e-7,'pC',4);
      const voltage=([x,y,z])=>V*(1+Math.tanh((x+7.1)/2))/2+s.voltage*1000*part(s,'flash')*(1+Math.tanh((x+5.25)*2))/2;
      m.field=p=>({E:Lab.potentialField(voltage,p),V:voltage(p)});
      if(m.fast)return;
      if(photons&&on(s,'pipe'))for(let i=0;i<14;i++){
       const yy=(rng()-.5)*1.2,a=.55+rng()*.68;
       m.ray(steps(0,1,51,t=>[lerp(-4.37,3.12,t),yy,a*2/PI*Math.asin(sin((i+9)*t+i))]),'light','光导末端',{window:[.31,.52],name:'光子',alpha:.77})
      }
      if(photo&&A){
       let a=[3.28,0,0];
       for(let j=0;j<=s.stages;j++){
         const b=j===s.stages?[14.01,0,0]:[stageX(j,s.stages),0,j%2?-1.04:1.04];
         for(let n=0;n<min(9,1+Math.floor((s.gain-1)*j));n++){
           const lateral=(rng()-.5)*1.91;
           const path=steps(0,1,18,t=>[lerp(a[0],b[0],t)+.26*sin(PI*t),lateral*sin(PI*t),lerp(a[2],b[2],t)]);
           m.ray(path,'signal',j===s.stages?on(s,'anode')?'阳极':'离窗':'第 '+(j+1)+' 级',{name:'光电子',window:[.52+.47*j/(s.stages+1),.52+.47*(j+1)/(s.stages+1)],alpha:.64})
         }
         a=b
       }
      }
      for(let j=-3;j<=3;j++)m.line([[-4.73,.5*j,0],[-6.01,.5*j,0]],'E',{arrows:1});
      m.chart('光电子数 · log₁₀(1 + N)',[['级联',seq(s.stages+1,j=>Math.log10(1+photo*(j?part(s,'dynodes'):1)*s.gain**j))]],'光阴极 → 第 '+s.stages+' 级');
      m.chart('归一化脉冲',[['输出',steps(0,1,151,t=>signal>0?gauss(t-.68,t<.68?.035:.12):0)]],'相对读出时间');
      m.image('侧置二次电子',(u,v)=>Lab.phantom(u,v)*min(1.25,Math.log10(1+signal)/5));
      m.dynamic=t=>[t<.31?'收集二次电子':t<.52?'闪烁与导光':t<.97?'倍增 · 第 '+min(s.stages,1+Math.floor((t-.52)/.47*(s.stages+1)))+' 级':'阳极读出',fix(signal*1.602176634e-7,3)+' pC'];
      m.timing='各阶段分别慢放，图上每条轨迹代表一组载体。';
      m.label('样品',origin,-1,'specimen');m.label('收集栅网',[-6.1,1,-1.8],-1,'grid');m.label('闪烁体',[-4.55,1.32,1.05],-1,'flash','B');
      m.label('光导',[0,0,-1.51],1,'pipe');m.label('光阴极',[3.22,0,1.51],1,'cathode');m.label('倍增极',[8,.2,-.84],1,'dynodes');m.label('阳极',[14.1,.81,.6],1,'anode');
      m.explain='青色二次电子、蓝色光子、紫色光电子。栅网采用角度收集近似，闪烁效率 13 光子/keV、光导传输率 33% 为例值。未计饱和，探针给出入口电势近似。'
    }
 });
 return {grid,source,primary}
})();
