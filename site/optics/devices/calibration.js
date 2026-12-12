'use strict';
(()=>{
 const {def,PI,tau,deg,clamp,sq,fix,steps,seq,cos,sin,sqrt,max,min,abs,hypot,add,mul,sub,unit,polar,on,offset,spot,part,rms,disk,exp,log,gauss,mean,lerp}=Lab;
 def('standard',{
   span:23,pitch:.76,plane:4,time:'扫描标样',
   parts:[['target','节距标准片'],['scale','参考游标'],['coil','偏转系统']],
   params:[['pitch','标称节距',200,2000,1000,50,'nm'],['axis','测量方向',['X 轴','Y 轴']],['steps','测量周期数',1,6,4],
     ['ratio','Y 扫描增益',.82,1.18,1.04,.01,'×'],['width','视场示值',8,20,12,.25,'µm'],['face','标样倾角',0,60,15,1,'°'],['error','终点定位误差',-4,4,.5,.1,'px'],['size','显示宽度',120,460,240,10,'mm']],
   scaleNote:'教学视图横向放大标样，1 µm 映射到 0.72 mm。实体比例下标样按标称节距居中，使用测量图观察微结构。',
   shape:['pitch','face','steps','axis'],
   build(g,s){
    const f=s.magnify?.72:.001,P=s.pitch*.001*f,T=s.face*deg+s.tilt*.001;
    g.part('coil',[0,0,-4],()=>Steering.steering(g,-5.6,3.56));
    g.part('target',[0,0,3],()=>g.local([0,0,4],[0,-sin(T),cos(T)],g=>{
       g.ring(.47,0,7.37,.8,'dark',false);g.torus(.12,7.18,.136,'bright',false);
       g.box([0,0,.055],[9.81,9.81,.112],'black',.048);
       for(let i=-min(30,Math.floor(5/(s.pitch*.00072)));i<=min(30,Math.floor(5/(s.pitch*.00072)));i++){
         for(let j=0;j<2;j++)g.box([j?i*P:0,j?0:i*P,-.022-j*.002],j?[P*.17,12.8*f,.023]:[12.8*f,P*.17,.022],j?'bright':'gold')
       }
    }));
    g.part('scale',[1,0,-2.1],()=>{
      for(const i of [-1,1]){
        const p=s.steps*P*.5*i;
        const t=s.axis?[0,p*cos(T),3.84+p*sin(T)]:[p,0,3.84];
        g.ball(t,.125,'red');g.rod(t,add(t,[0,0,-1.12]),.045,'wire')
      }
    })
   },
   run(m,s){
     const T=s.face*deg+s.tilt*.001,A=s.axis?cos(T):1,nom=s.width*1000/1024;
     const trueSize=nom*(s.axis?s.ratio:1)*(1+s.loss),project=s.pitch*A;
     const npx=s.steps*project/trueSize+s.error,cal=s.steps*s.pitch/npx,corrected=cal*A;
     const scale=s.magnify?.72:.001,active=part(s,'target')*part(s,'coil');
     const pos=(x,y)=>[x+.001*s.dx,(y*s.ratio+s.dy*.001)/cos(T)];
     const signal=(x,y)=>{
       const [a,b]=pos(x,y),P=s.pitch/1000;
       return active*(.15+.77*gauss(min(abs(sin(PI*a/P)),abs(sin(PI*b/P))),.23))
     };
     const span=s.width*.5*(1+s.loss);
     m.metric('标称像素间距',nom,'nm/px',3);
     m.metric('实测跨距',active?npx:'无图案','px',2);m.metric('未校倾斜',active?cal:'无测量','nm/px',3);
     m.metric('校倾后刻度',active?corrected:'无测量','nm/px',3);m.metric('刻度误差',active?(corrected/trueSize-1)*100:0,'%',3);
     m.metric('显示倍率',active?s.size*1e6/(corrected*1024):0,'×',0);
     m.field=([x,y,z])=>({I:signal(x/scale,y/scale)*gauss(z-4,.29),B:Lab.solenoid([x,y,z],-5.6,1.1,part(s,'coil')*32)});
     if(m.fast)return;
     const L=s.steps*s.pitch*.0005*scale;
     if(active)for(let i=0;i<55;i++){
       const v=L*(i/27-1);
       m.ray([[0,0,-10],[0,0,-5.6],s.axis?[0,v*A,4+v*sin(T)]:[v,0,4]],'electrons','入射',{alpha:.22})
     }
     if(on(s,'scale'))m.line(s.axis?[[0,-L*A,3.73-L*sin(T)],[0,L*A,3.73+L*sin(T)]]:[[-L,0,3.7],[L,0,3.7]],'positive',{alpha:1});
     m.chart('沿测量方向的强度',[['灰度',steps(-span,span,512,u=>s.axis?signal(s.pitch*.0005,u):signal(u,s.pitch*.0005))]],'−'+fix(span,2)+' → +'+fix(span,2)+' µm');
     m.image('节距标样',(x,y)=>{
       const a=s.axis?y:x,b=s.axis?x:y;
       if(active&&on(s,'scale')&&abs(abs(a)-npx/1024)<.009&&abs(b)<.66)return [1,.38,.16];
       return signal(x*span,y*span)
     },1);
     m.label('偏转器',[3,0,-5.4],1,'coil');m.label('标准片',[-4.3,0,4],-1,'target');m.label('标记跨距',[L,0,3.71],1,'scale','beam');
     m.explain='以 1024 × 1024 采样，红线跨过设定的完整周期。跨距可为亚像素，显示倍率同时依赖显示宽度。假定倾转轴沿 X，仅 Y 间距受余弦投影影响。'+(npx>1024?'标记跨距超出当前视场，请减小周期数或扩大视场。':'')
   }
 })
})();
