'use strict';
const Pumps=(()=>{
 const {def,PI,tau,deg,clamp,sq,fix,steps,seq,cos,sin,sqrt,max,min,abs,hypot,add,mul,sub,unit,polar,on,offset,spot,part,rms,disk,exp,log,gauss,mean,lerp,random}=Lab;
 function port(g,p,dir,R=1.55,L=3.5){
   g.local(p,dir,g=>{
    g.ring(L/2,R*.71,R,L,'steel',false);
    g.flange(L,R*.71,R*1.42,.36,'bright',false);
    g.torus(L*.84,R,.086,'dark',false);g.torus(.31,R,.1,'bright',false)
   })
 }
 function vaneReach(a,e,R=6.97){return sqrt(R*R-sq(e*sin(a)))-e*cos(a)}
 function chamber(a,s){
    const count=24,h=tau/(count*s.vanes),e=s.ecc;
    let area=0;
    for(let j=0;j<count;j++)area+=.5*h*max(0,sq(vaneReach(a+(j+.5)*h,e))-sq(4.75));
    return area*5.46
 }
 def('rotary',{
   span:30,pitch:1.04,yaw:-.34,time:'转子相位',duration:8,plane:0,shape:['vanes','ecc','rpm','pressure','valve'],
   parts:[['body','泵壳与密封'],['rotor','偏心转子'],['vanes','滑动旋片'],['in','进气口'],['out','排气阀'],['motor','传动轴']],
   params:[['ecc','偏心距',.1,2.18,2.12,.02,'mm'],['vanes','旋片数',[ '两片','三片','四片'],0],['rpm','转速',0,3000,1450,50,'rpm'],['phase','取样相位',0,360,146,1,'°'],['pressure','入口压强',.1,20,4,.1,'kPa'],['valve','排气阈值',1,90,12,1,'kPa']],
   build(g,s){
     const n=s.vanes+2,e=s.ecc;
     g.part('body',[0,0,5],()=>{
       g.ring(0,7,8.23,5.62,'steel',false);
       g.flange(2.93,1.2,8.67,.47,'dark',false);
       g.flange(-3,7.01,8.67,.37,'bright',false);g.torus(-3.28,7.34,.15,'rubber',false);
       if(!g.cut)g.ring(-3.45,1,7.12,.28,'dark',false);
       for(const i of [-1,1])g.box([0,i*7.56,3.52],[14,1.63,.74],'dark',.21)
     });
     g.part('rotor',[0,0,-3],()=>{
       g.local([e,0,0],null,(g,node)=>{
         g.ring(0,.91,4.73,5.3,'dark',false);
         for(const R of [1.51,4.31,4.66])g.torus(-2.68,R,.066,'bright',false);
         g.bolts(-2.66,2.92,8,.22,false);
         for(let j=0;j<n;j++){
           const a=tau*j/n;const b=g.box(polar(3.24,a,-2.67),[3.13,.53,.12],'black',.03);
           b.rotation.z=a
         }
         g.move(node,(obj,t)=>obj.rotation.z=tau*t)
       })
     });
     g.part('vanes',[0,0,-5.11],()=>{
       for(let i=0;i<n;i++)g.local([e,0,0],null,(g,node)=>{
         const b=g.box([0,0,0],[1,.29,5.4],'gold'),edge=g.box([0,0,0],[.124,.35,5.52],'copper');
         g.move(node,(obj,t)=>{
           const a=tau*(t+i/n),L=vaneReach(a,e);
           obj.rotation.z=a;
           b.position.x=(L+3.64)*.5;b.scale.x=L-3.64;edge.position.x=L
         })
       })
     });
     g.part('motor',[0,0,7],()=>{
       g.rod([e,0,-3.6],[e,0,7.2],.91,'steel');
       g.ring(6.3,.81,3.34,4.77,'dark',false,e,0);
       for(let j=0;j<7;j++)g.ring(4.54+j*.61,3.25,3.68,.23,'bright',false,e,0)
     });
     for(const [j,k] of ['in','out'].entries()){
       const a=j?-.75:.75;
       g.part(k,[3,j?-3:3,0],()=>{
         port(g,polar(7.65,a,0),polar(1,a,0));
         if(j)g.local(polar(8.53,a,0),polar(1,a,0),(g,node)=>{
           g.ring(0,0,1.16,.11,'copper',false);
           g.move(node,(o,t)=>{o.position.copy(Machine.V(polar(8.53+.46*clamp((s.pressure*chamber(PI-PI/n,{...s,vanes:n})/chamber(tau*t,{...s,vanes:n})-s.valve)/s.valve) ,a,0)))})
         })
       })
     }
   },
   run(m,s){
     const n=s.vanes+2,config={...s,vanes:n},e=s.ecc;
     const volume=t=>chamber(t*tau,config);
     const V=steps(0,1,181,volume),lo=min(...V),hi=max(...V),moving=part(s,'rotor')*part(s,'vanes')*part(s,'motor')*s.rpm;
     const P=t=>moving?s.pressure*hi/max(.001,volume(t)):s.pressure;
     const speed=(hi-lo)*moving*n/60/1000*part(s,'in')*part(s,'out')*part(s,'body')*(1-s.loss);
     const phase=s.phase/360;
     m.metric('几何排量',speed,'cm³/s',2);
     m.metric('取样腔容积',volume(phase),'mm³',1);
     m.metric('封闭压强估计',P(phase),'kPa',2);
     m.metric('容积比',hi/lo,'×',2);
     m.metric('每转时间',moving?60000/s.rpm:'停止','ms',2);
     m.field=([x,y,z])=>{
       const r=hypot(x-e,y),a=Math.atan2(y,x-e)/tau;
       const cell=phase+Math.floor((a-phase)*n)/n;
       return {P:abs(z)>2.77||r<4.75||hypot(x,y)>7?null:1000*P(cell)}
     };
     m.phase=t=>moving?t:s.phase/360;
     if(m.fast)return;
     const rng=random(87);
     for(let j=0;j<56&&on(s,'in');j++){
       const q=rng(),u=.09+.76*rng(),z=4.4*(rng()-.5);
       const path=steps(0,1,92,t=>{
         const a=lerp(.57,5.65,t),r=lerp(4.84,vaneReach(a,e),clamp(q+.14*sin(t*23+j)));
         return add([e,0,0],polar(r,a,z+.26*sin(t*18+j)))
       });
       path.unshift(polar(11,.75,z*.28),polar(7.75,.75,z*.25));
       const out=speed>0&&max(...V)/min(...V)*s.pressure>=s.valve;
       if(out)path.push(polar(7.53,-.75,z*.24),polar(11.4,-.75,z*.27));
       m.ray(path,'gas',out?'排出示例':'泵腔内',{name:'分子',stationary:!moving,phase:u,alpha:.105})
     }
     for(let j=0;j<n;j++)m.line(steps(0,1,55,t=>{const a=tau*(phase+(j+t)/n);return add([e,0,-2.85],polar(vaneReach(a,e)-.12,a,0))}),j?'ideal':'return',{arrows:1});
     m.chart('一周容积 · mm³',[['标记腔',V]],'0° → 360°',null,phase);
     m.chart('封闭压缩 · kPa',[['等温估计',steps(0,1,181,P)],['阈值',[s.valve,s.valve]]],'0° → 360°',null,phase);
     m.image('取样时各腔压强',(x,y)=>{const p=m.field([x*7,y*7,0]).P;return p==null?.08:clamp(.12+.86*p/(s.pressure*hi/lo))},1);
     m.dynamic=t=>[fix(volume(m.phase(t)),1)+' mm³',fix(P(m.phase(t)),2)+' kPa · '+(moving&&P(t)>s.valve?'满足示例阈值':'标记腔')];
     m.label('入口',polar(10.11,.75,0),1,'in','B');m.label('排气阀',polar(10.2,-.75,0),1,'out');
     m.label('偏心轴',[e,0,-3.31],-1,'motor');m.label('滑动旋片',t=>add([e,0,0],polar(vaneReach(m.phase(t)*tau,e)-.35,m.phase(t)*tau,-2.74)),-1,'vanes','beam');
     m.label('定子',[-7.75,.2,-2.86],-1,'body');
     m.timing='慢放一周，真实时长按转速换算。';
     m.explain='按偏心圆的射线交点计算旋片伸出长度，积分扇区容积。封闭压强假定在最大容积封气并等温压缩。取样相位固定曲线游标，动画显示一周几何过程。分子路径为流向示意。'
   }
 });
 function blades(g,z,index,angle,moving,n,R){
   g.local([0,0,z],null,(g,node)=>{
     const sign=moving?1:-1;
     if(moving)g.ring(0,.82,2.23,.52,'dark',false);
     else g.ring(0,R-.22,R+.31,.51,'steel',g.cut);
     for(let j=0;j<n;j++){
       const a=tau*j/n+.1*index;
       if(g.cut&&!moving&&sin(a)>.67)continue;
       const r=(R+2.11)*.5;
       const blade=g.box(polar(r,a,0),[R-2.16,1.34,.108],moving?'bright':'copper',.024);
       blade.rotation.order='ZXY';blade.rotation.z=a;blade.rotation.x=sign*angle
     }
     if(moving)g.move(node,(o,t)=>o.rotation.z=t*tau)
   })
 }
 def('turbo',{
   span:31,pitch:.42,yaw:-.25,plane:0,time:'叶轮转角',
   parts:[['body','圆筒与进气法兰'],['rotor','转子叶片'],['fixed','定子叶片'],['shaft','转轴与轴承'],['out','前级排气口']],
   params:[['rpm','转速',0,90000,60000,1000,'rpm'],['gas','气体',['氢气','氮气','氩气'],1],['alpha','叶片倾角',0,65,29,1,'°'],['pairs','动静叶级数',1,6,4],['temp','气体温度',200,600,300,5,'K']],
   shape:['pairs','alpha'],
   build(g,s){
     const half=s.pairs*1.41;
     g.part('body',[2.66,-3.88,0],()=>{
       g.ring(.22,6.51,7.27,half*2+2.43,'dark');g.flange(-half-1.21,5.94,8.2,.68,'steel');g.flange(half+1.24,2.42,7.86,.66);
       for(let i=-1;i<=1;i++)g.torus(i*half*.71,7.33,.072,'bright')
     });
     for(const [j,k] of ['rotor','fixed'].entries())g.part(k,[0,0,j?3.66:-3.66],()=>{
       for(let i=0;i<s.pairs;i++)blades(g,-half+i*2.82+j*1.41+.62,i,s.alpha*deg,!j,18,6.03)
     });
     g.part('shaft',[0,0,-5],()=>{
       g.rod([0,0,-half-1.34],[0,0,half+3.55],1.06,'steel');
       for(const d of [-1,1])g.ring(d*(half+.72),.74,1.92,.68,'gold',false);
       g.stack(half+3.1,2.03,1.2,2.25,9,4)
     });
     g.part('out',[3,0,2],()=>port(g,[6.88,0,half+.24],[1,0,0],1.27,3.72))
   },
   run(m,s){
     const half=s.pairs*1.41;
     const v=sqrt(8*8.314462618*s.temp/(PI*[.002016,.028014,.039948][s.gas]));
     const tip=tau*.00603*s.rpm/60*part(s,'rotor')*part(s,'shaft')*(1-s.loss);
     const transfer=tip/v*sin(2*deg*s.alpha)*(on(s,'fixed')?1:.31)*part(s,'body');
     const ratio=exp(3.8*s.pairs*transfer),rng=random(223);
     m.field=([x,y,z])=>({P:.001*ratio**clamp((z+half)/2/half),N:clamp(hypot(x,y)/6.03)*tip/v});
     m.metric('叶尖速度',tip,'m/s',1);m.metric('平均热速率',v,'m/s',1);m.metric('相对压缩比',ratio,'×',3);
     m.phase=t=>tip?t:0;
     m.metric('单转时间',tip?60000/(s.rpm*(1-s.loss)):'停止','ms',3);
     if(m.fast)return;
     let pass=0;
     for(let i=0;i<74;i++){
       let a=tau*rng(),r=2.3+3.34*rng(),z=-half-2.96;
       const path=[polar(r,a,z)];
       let stage=0;
       for(let j=0;j<s.pairs*5&&stage>=0&&stage<s.pairs*2;j++){
         z=-half+stage*1.41+.62;
         a+=(rng()-.5)*.67;path.push(polar(r,a,z));
         a+=(stage%2?-.1:.21)+transfer*1.7+(rng()-.5)*.27;
         stage+=rng()<(stage%2?.79:.58+.36*Math.tanh(transfer*6))?1:-1;
         r=clamp(r+rng()-.5,2.42,5.84)
       }
       let dest='级间';
       if(stage>=2*s.pairs&&on(s,'out')){path.push(polar(r,a,half+.35),[6.55,0,half+.24],[10.55,0,half+.24]);pass++;dest='前级出口'}
       else if(stage<0){path.push(polar(r,a,-half-3.2));dest='返回入口'}
       m.ray(path,'gas',dest,{alpha:.19,name:'气体分子'})
     }
     m.metric('示例穿过',pass,'/ 74',0);
     for(let i=0;i<s.pairs;i++)m.line(steps(0,PI*1.7,45,t=>polar(6.19,t,-half+i*2.82+.62)),'B',{arrows:2});
     m.chart('沿级数的压缩趋势',[['相对压力',seq(s.pairs+1,(_,t)=>ratio**t)]],'吸气侧 → 排气侧');
     m.image('轴向压力分布',(x,y)=>.11+.78*clamp((y+1)*.5)**max(.12,log(ratio+1))*(abs(x)>.26&&abs(x)<.91));
     m.label('进气法兰',[-5.92,1,-half-1.11],-1,'body');m.label('动叶片',[4.04,0,-half+.62],1,'rotor');
     m.label('定叶片',[-5.37,.7,-half+2.03],-1,'fixed');m.label('轴承',[0,0,half+1.11],-1,'shaft');m.label('前级出口',[9.35,0,half+.24],1,'out');
     m.explain='按 6.03 mm 示意半径换算叶尖速度，用叶速与热速之比估计级间动量传递。压缩曲线为假设指数律，分子在动、静叶平面间随机转向，不预测抽速和抽空时间。'
   }
 });
 return {vaneReach,chamber,blades,port}
})();
