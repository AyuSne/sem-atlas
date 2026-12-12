'use strict';
(()=>{
 const {def,PI,tau,deg,clamp,sq,fix,steps,seq,cos,sin,sqrt,max,min,abs,hypot,add,mul,sub,unit,polar,on,offset,spot,part,rms,disk,exp,log,gauss,mean,lerp,random}=Lab;
 def('sdd',{
   span:22,pitch:.56,plane:-.34,time:'一次光子事件',duration:11,
   parts:[['window','入口窗与栅格'],['silicon','耗尽硅片'],['rings','漂移环'],['anode','中心阳极'],['board','前放与冷端']],
   params:[['keV','入射光子能量',.2,16,5.9,.01,'keV'],['r','入射位置',0,4.5,3.35,.05,'mm'],['field','径向场幅值',0,32,12,.5,'V/mm'],
     ['depth','吸收深度',1,99,58,1,'%'],['eff','收集效率',10,100,97,1,'%'],['cap','等效电容',20,250,90,5,'fF'],['width','能量半高宽',55,260,125,5,'eV'],['double','脉冲',['单光子','双光子重叠']]],
   presets:[['Al Kα₁',{keV:1.49}],['Fe Kα₁',{keV:6.41}],['Cu Kα₁',{keV:8.05}]],shape:[],
   scaleNote:'标称有效硅厚 0.45 mm，教学模式把深度放大 6 倍。窗和连线为可见性加厚。',
   build(g,s){
     const h=s.magnify?2.7:.45;
     g.part('window',[0,0,-4.1],()=>{
       g.flange(-h-.93,4.85,6.42,.57);
       g.ring(-h-.83,0,4.89,.045,'glass',false);
       for(let j=-4;j<=4;j++){
         const q=sqrt(4.8**2-j*j);
         g.rod([j,-q,-h-.94],[j,q,-h-.94],.048,'dark',6);
         g.rod([-q,j,-h-.94],[q,j,-h-.94],.048,'dark',6)
       }
     });
     g.part('silicon',[0,0,-1.88],()=>{
       g.ring(-h/2,0,4.86,h,'glass',false);g.ring(-h/2,4.86,5.53,h,'chip');
       g.ring(-h-.017,0,4.88,.026,'chip');g.torus(-h,4.65,.082,'gold');
       g.ring(-h/2,5.53,6.33,h+.24,'ceramic')
     });
     g.part('rings',[0,1,1.1],()=>{
       for(let j=0;j<15;j++){
        g.ring(.075,.37+j*.294,.52+j*.294,.072,j%3?'gold':'copper',false);
        g.ball([-.44-j*.294,0,.16],.052,'bright')
       }
       g.ring(.15,4.79,5.49,.32,'steel')
     });
     g.part('anode',[2.22,0,2.83],()=>{
       g.ring(.05,0,.27,.15,'gold',false);g.rod([0,0,.13],[0,0,1.65],.09,'wire');
       g.tube([[0,0,1.63],[.54,0,1.5],[1.73,.44,1.37],[2.22,.68,1.17]],.047,'gold')
     });
     g.part('board',[0,0,4.55],()=>{
       g.ring(2.02,.36,5.4,.45,'chip');g.box([2.31,.71,1.45],[1.54,1.23,.82],'ink',.08);
       for(let j=0;j<6;j++)for(const d of [-1,1])g.box([1.69+.238*j,.71+d*.73,1.78],[.098,.37,.13],'gold');
       g.ring(2.78,0,4.71,.78,'ceramic');
       for(let j=0;j<5;j++)g.ring(3.46+.38*j,0,4.9,.22,'copper')
     })
   },
   run(m,s){
     const E=s.keV*1000,h=s.magnify?2.7:.45,r=min(4.84,hypot(s.r+s.dx,s.dy)),z=h*(s.depth/100-1);
     const F=s.field*part(s,'rings')*(1-s.loss),T=part(s,'silicon');
     const n=T*E/3.6,q=n*s.eff*.01*(F||r<.27?1:0)*part(s,'anode'),charge=q*.0001602176634,volts=1000*charge/s.cap*part(s,'board');
     const ns=r/(.000135*max(.001,F)),peak=q&&volts?E*s.eff/100*(s.double?2:1):0;
     m.metric('平均电子空穴对',n,'对',0);m.metric('收集电荷',charge,'fC',4);
     m.metric('理想漂移时间',F?ns:'无径向场','ns',1);
     m.metric('阳极脉冲',volts*(s.double?2:1),'mV',3);m.metric('峰位示例',peak/1000,'keV',3);
     m.field=([x,y,Z])=>{
       const R=hypot(x,y),inChip=T&&Z<=0&&Z>=-h&&R<4.9;
       const b=inChip?F:0;
       return {E:[b*x/max(.03,R),b*y/max(.03,R),inChip?-(Z/h+.42)*36:0],V:inChip?-b*R+18*.45*sq(Z/h+.42):0}
     };
     if(m.fast)return;
     const p=[s.r+s.dx,s.dy,z];
     m.ray([[s.r+s.dx-8*s.tilt/1000,s.dy,-9.5],T?p:[p[0],p[1],4]],'light',T?'吸收':'穿过',{window:[0,.25],name:'X 射线光子'});
     if(T){
       const rng=random(64);
       for(let i=0;i<42;i++){
        const hit=i/42<s.eff/100&&q>0;
        const path=steps(0,1,48,t=>[lerp(p[0],hit?0:p[0]*.81,t)+.18*(rng()-.5)*sin(t*PI),p[1]*(1-t)+(rng()-.5)*.27*sin(PI*t),lerp(z,hit?0:-.42*h,t)-.21*h*sin(PI*t)]);
        m.ray(path,'secondary',hit?'收集':'损失',{window:[.26,.63+.08*rng()],name:'漂移电子'});
        if(i<17)m.ray([p,[p[0]+rng()-.5,p[1]+rng()-.5,-h]],'positive','背电极',{window:[.26,.4+.04*rng()],name:'空穴'})
       }
       if(volts)m.ray([[0,0,.07],[0,0,1.64],[2.22,.68,1.34]],'signal','前放',{window:[.73,.91],name:'读出信号'});
       if(F)for(let i=0;i<16;i++)m.line([polar(.32,tau*i/16,-h*.45),polar(4.6,tau*i/16,-h*.45)],'E',{arrows:2})
     }
     const maxE=max(10,2.16*s.keV),width=s.width/2.355;
     m.chart('前置放大器 · mV',[['成形信号',steps(0,1,151,t=>volts*(gauss(t-.53,.095)+(s.double?gauss(t-.57,.095):0)))]],'相对时间');
     m.chart('能谱 · 相对计数',[['记录峰',steps(0,maxE,512,t=>peak?gauss(t*1000-peak,width):0)]],'0 → '+fix(maxE,1)+' keV',[0,1.05],peak/(maxE*1000));
     m.image('一次事件的电荷云',(x,y)=>{
       const R=hypot(x,y);
       return R>.98?.08:.26+.08*cos(R*91)+.6*T*gauss(hypot(x-p[0]/5,y-p[1]/5),.071)
     },1);
     m.dynamic=t=>[t<.25?'X 射线光子':t<.36?'电子与空穴':t<.7?'向中央漂移':'脉冲读出',fix(t<.25?E/1000:volts,3)+(t<.25?' keV':' mV')];
     m.label('入射窗口',[-4.3,.4,-h-.94],-1,'window');m.label('吸收点',p,1,'silicon','beam');
     m.label('漂移环',[3.93,1,0],1,'rings');m.label('小阳极',[0,0,.08],-1,'anode');
     m.label('前置放大器',[2.13,.5,1.44],1,'board');m.label('冷端',[-4,0,4.2],-1,'board');
     m.explain='假设所选光子穿窗后完全吸收，3.6 eV 产生一对载流子。收集效率在这里按电荷损失处理。迁移率取 0.135 m²/(V·s)，忽略速度饱和。脉冲为整形示意，双光子峰按同时到达计算。'
   }
 });
 function normSet(s){
    const yaw=s.angle*deg,pitch=-s.tiltFace*deg+s.tilt/1000,roll=s.roll*deg;
    function orient([x,y,z]){
       const a=x*cos(yaw)-y*sin(yaw),b=x*sin(yaw)+y*cos(yaw),c=z*cos(pitch)-a*sin(pitch),d=z*sin(pitch)+a*cos(pitch);
       return [d,b*cos(roll)-c*sin(roll),b*sin(roll)+c*cos(roll)]
    }
    const basis=[[1,0,0],[0,1,0],[0,0,1],[1,1,0],[1,-1,0],[0,1,1],[0,1,-1],[1,0,1],[1,0,-1],[1,1,1],[1,-1,1],[1,1,-1],[-1,1,1]];
    return {normals:basis.map(n=>({n:unit(orient(n)),width:Lab.lambda(s.energy)*hypot(...n)/(2*s.pitch)})),orient}
 }
 def('ebsd',{
   span:34,yaw:-.39,pitch:.31,plane:0,shape:['distance','shift','height','angle','tiltFace','roll'],
   parts:[['crystal','倾斜晶体'],['screen','荧光屏'],['camera','相机与镜头'],['stand','探头支架']],
   params:[['angle','晶体转角',-90,90,16,1,'°'],['tiltFace','晶体倾角',0,80,68,1,'°'],['roll','面内转角',-90,90,6,1,'°'],['distance','屏距',7,18,12,.25,'mm'],['shift','屏中心横移',-3,3,0,.1,'mm'],['height','屏中心高度差',-3,3,1,.1,'mm'],['energy','着陆能量',5,30,20,.5,'keV'],['pitch','立方晶格常数',.25,.6,.36,.01,'nm'],['band','标记晶面',['100','010','001','110','1−10','011','01−1','101','10−1','111'],1]],
   build(g,s){
     const X=-6+s.distance;
     g.part('crystal',[-3,0,2],()=>{
       const {orient}=normSet(s);
       const q=orient([0,0,1]);
       g.local([-6,0,0],q,g=>{
        g.ring(1.12,0,4.5,1.57,'dark',false);
        g.ring(.42,0,4.38,.22,'bright',false);
        g.box([0,0,.16],[4.92,4.82,.29],'chip',.05)
       });
       for(let x=-2;x<=2;x++)for(let y=-2;y<=2;y++)for(let z=-2;z<=0;z++)g.ball(add([-6,0,0],orient([x*.71,y*.71,z*.71])),.15,z?'steel':'gold')
     });
     g.part('screen',[2,0,-3],()=>{
       g.box([X+.11,s.shift,s.height],[.24,11,10],'gas',.09);
       for(const i of [-1,1]){
        g.box([X+.14,s.shift+i*5.71,s.height],[.86,.47,10.86],'steel',.09);
        g.box([X+.14,s.shift,s.height+i*5.2],[.86,11.5,.49],'bright',.065)
       }
     });
     g.part('camera',[4,0,0],()=>g.local([X,s.shift,s.height],[1,0,0],g=>{
       g.ring(1.3,2.42,2.91,2.34,'black');g.torus(1.99,2.92,.14,'gold');
       g.ball([0,0,.9],2.3,'glass').scale.z=.39;
       g.box([0,0,3.8],[5.82,5.82,2.97],'dark',.23);
       for(let i=0;i<5;i++)g.ring(3.6+.37*i,2.98,3.33,.17,'steel');
       g.rod([0,0,5.4],[0,0,7],.75,'dark')
     }));
     g.part('stand',[0,-3,4],()=>{
       g.box([X+3,0,7.1],[2.85,2.7,6.42],'steel',.14);g.box([X+3,0,10.32],[6.33,6.15,.71],'dark',.21)
     })
   },
   run(m,s){
    const {normals}=normSet(s),sel=normals[s.band],n=sel.n;
    const point=[-6+s.dx,s.dy,0],X=-6+s.distance,L=X-point[0];
    const test=(y,z)=>[L,y+s.shift-point[1],z+s.height];
    const intensity=(y,z)=>{
      const u=unit(test(y,z));let base=.14;
      for(const {n,width} of normals){
        const d=abs(Lab.dot(n,u))/width;
        base+=.15*gauss(d,1)+.21*gauss(d-1,.22)
      }
      return base*part(s,'crystal')*part(s,'screen')*(1-s.loss)
    };
    m.field=([x,y,z])=>({I:intensity(y-s.shift,z-s.height)*gauss(x-X,.78)});
    m.metric('投影距离',L,'mm');m.metric('布拉格角',Math.asin(sel.width)/deg,'°',3);
    m.metric('屏面中心带宽近似',2*L*sel.width,'mm',3);
    m.metric('花样中心 X',(point[1]-s.shift+5.5)/11,'屏宽',3);m.metric('花样中心 Y',(5-s.height)/10,'屏高',3);
    if(m.fast)return;
    const points=[];
    const live=on(s,'crystal')&&on(s,'screen');
    if(on(s,'crystal'))Collectors.primary(m,point[0],point[1],0,-11.8);
    const cone=(q,j)=>{
      const {n,width}=q,U=unit(Lab.cross(n,abs(n[2])<.85?[0,0,1]:[0,1,0])),V=Lab.cross(n,U);
      for(const side of [-1,1]){
       let prev=null;
       for(let i=0;i<=384;i++){
         const a=i*tau/384;
         const d=add(mul(n,width*side),mul(add(mul(U,cos(a)),mul(V,sin(a))),sqrt(1-width*width)));
         if(d[0]<=.05){prev=null;continue}
         const p=add(point,mul(d,L/d[0]));
         if(abs(p[1]-s.shift)>5.45||abs(p[2]-s.height)>5){prev=null;continue}
         if(prev&&live)m.line([prev,p],j===s.band?'electrons':'B',{alpha:j===s.band?1:.62});
         if(!(i%4)&&j===s.band&&live){
           m.ray([point,p],'secondary','荧光屏',{window:[.24,.66]});points.push([p[1]-s.shift,p[2]-s.height])
         }
         prev=p
       }
      }
    };
    normals.forEach(cone);
    if(live&&on(s,'camera'))for(let j=0;j<points.length;j+=3){
      const [u,v]=points[j];m.ray([[X,u+s.shift,v+s.height],[X+1,s.shift,s.height],[X+3.2,s.shift-.29*u,s.height-.29*v]],'light','相机',{window:[.66,1]})
    }
    m.line([point,[X,s.dy,0]],'ideal',{arrows:1});
    m.chart('屏面水平线 · 相对强度',[['衍射带',steps(-5.5,5.5,190,y=>intensity(y,0))]],'−5.5 → +5.5 mm');
    m.image('相机花样',(u,v)=>{const y=u*5.5,z=v*5;
      const base=intensity(y,z)*part(s,'camera');
      if((abs(y+s.shift-s.dy)<.037||abs(z+s.height)<.037)&&hypot(y+s.shift-s.dy,z+s.height)<.49)return [.28,1,.71];
      return base
    },1.1);
    m.label('晶体',point,-1,'crystal');m.label('荧光屏',[X,s.shift-3,s.height-5],1,'screen');
    m.label('相机',[X+3,s.shift,s.height],1,'camera');m.label('花样中心',[X,s.dy,0],-1,'screen','B');
    m.explain=(points.length?'选中带为金色交线。':'当前所选带未与屏相交，可换晶面或转角。')+'用立方晶面和相对论波长求锥面投影，忽略结构因子与动力学散射。十字表示花样中心，角度由理想平屏计算。'
   }
 })
})();
