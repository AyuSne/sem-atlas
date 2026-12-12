'use strict';
const Response=(()=>{
 const {def,PI,tau,deg,clamp,sq,fix,steps,seq,cos,sin,sqrt,max,min,abs,hypot,add,mul,sub,unit,polar,on,offset,spot,part,rms,disk,exp,log,gauss,mean,lerp,random}=Lab;
 const windows=[.12,1.2,18,180];
 function model(s){
   const tmax=windows[s.period],L=s.L*.001,R=s.R,command=s.command*part(s,'source')*part(s,'coil'),I0=s.startI*part(s,'source')*part(s,'coil');
   const tau1=L/R,tau2=s.eddy/1000,therm=part(s,'cooler')?.85:.25;
   const branch=Math.sign(I0-command);
   const sat=s.sat*(1-s.loss)*part(s,'core');
   const equilibrium=i=>sat*Math.tanh(i*93/max(sat,1e-6))*(1+.01*s.memory*branch);
   const field0=equilibrium(I0),alpha=.0039;
   const voltage=command*R;
   const rows=[];
   const N=4800,dt=tmax/N;
   let temp=0,B=field0,current=I0;
   for(let j=0;j<=N;j++){
     const time=j*dt,cmd=command*(1+.01*s.ripple*sin(tau*s.freq*time));
     if(j){
       const Rt=R*(1+alpha*temp);
       const steady=cmd*R/Rt;
       current=steady+(current-steady)*exp(-dt*Rt/L);
       B+=(equilibrium(current)-B)*(tau2?1-exp(-dt/tau2):1);
       temp+=((current*current*Rt)/therm-temp)*(1-exp(-dt*therm/s.mass))
     }
     const focus=7.4*sq(145/max(.01,abs(B)))+temp*s.thermal*.001;
     const drift=s.drift*temp*.001;
     if(j%10===0)rows.push({cmd,current,B,temp,focus,drift,time})
   }
   return {rows,tmax,tau1,voltage,at:t=>rows[clamp(Math.round(t*480),0,480)]}
 }
 def('response',{
   span:34,pitch:.28,plane:4,time:'阶跃响应',duration:14,
   parts:[['source','供电单元'],['coil','励磁绕组'],['core','极靴与磁轭'],['cooler','冷却管路'],['target','扫描靶']],
   params:[['startI','初始电流',0,3,.8,.05,'A'],['command','目标电流',0,3,2,.05,'A'],['period','观察窗口',['120 ms','1.2 s','18 s','180 s'],0],
    ['cursor','曲线游标',0,100,37,1,'%'],['L','电感',1,160,42,1,'mH'],['R','线圈电阻',1,15,4,.25,'Ω'],['eddy','涡流时常',0,80,16,1,'ms'],
    ['memory','磁滞分支差异',0,10,2,.5,'%'],['sat','饱和磁场',100,480,270,10,'mT'],['ripple','纹波幅值',0,8,.5,.1,'%'],['freq','纹波频率',5,150,50,5,'Hz'],
    ['mass','等效热容',5,150,30,5,'J/K'],['thermal','焦点温度系数',0,15,3,.1,'µm/K'],['drift','横向温漂系数',0,2,.36,.02,'µm/K']],
   presets:[['从下方接近',{startI:1,command:2}],['从上方接近',{startI:3,command:2}],['观察温漂',{period:3,cursor:98,ripple:0}]],
   shape:[],
   build(g,s){
     g.part('source',[-4,0,0],()=>{
       g.box([-10.83,0,-1.61],[4.3,3.6,6.22],'dark',.28);
       g.box([-10.83,1.88,-2.45],[3.47,.26,2.66],'black',.19);
       for(let i=0;i<6;i++)g.box([-12.11+i*.5,2.05,-2.16],[.15,.06,.6+.41*sin(i)],'chip',.026);
       for(const d of [-1,1]){
         g.rod([-10.8+d,1.61,.24],[-10.8+d,2.6,.24],.33,d===1?'red':'ink');
         g.tube([[-10.8+d,2.59,.24],[-10.11+d,3.56,.12],[-8.72,3.53,d*1.5],[-5,0,d*1.65]],.13,d===1?'red':'rubber')
       }
     });
     g.part('core',[0,0,-3],()=>g.lens(0,7.91,8.25,1.5,2.45,.09,false));
     g.part('coil',[0,0,3.55],()=>g.stack(0,6.72,3.46,5.2,14,8));
     g.part('cooler',[4,0,1],()=>{
       for(const d of [-1,1]){
         const a=steps(.96,tau-.96,90,t=>polar(8.18,PI/2+t,d*2.62));
         g.tube(a,.26,'chip');const p=a[0];
         g.tube([p,add(p,[0,2,0]),add(p,[2.62,2.61,d*1.3])],.26,'enamel')
       }
     });
     g.part('target',[0,0,4],()=>{
       g.plate(7.7,5.2);
       const o=g.torus(0,1.85,.082,'gold',false);o.name='waist';g.move(o,()=>{});
       const p=g.ball([0,0,7.46],.16,'red');p.name='shift';g.move(p,()=>{})
     })
   },
   run(m,s){
     const {rows,tmax,tau1,voltage,at}=model(s),q=at(s.cursor/100);
     m.sampleAt=s.cursor/100;
     m.field=p=>({B:Lab.solenoid(sub(p,offset(s,p[2])),0,1.55,q.B),T:293.15+q.temp*gauss(hypot(p[0],p[1])-5.1,2.43)*gauss(p[2],4.42)});
     m.metric('电流时间常数',tau1*1000,'ms');m.metric('名义驱动电压',voltage,'V');m.metric('游标电流',q.current,'A',3);
     m.metric('游标磁场',q.B,'mT');m.metric('相对温升',q.temp,'K',3);m.metric('焦点',q.B?q.focus:'无聚焦','mm');
     m.metric('横向漂移',q.drift*1000,'µm',4);
     if(m.fast)return;
     for(const [x,y] of disk(60,1.25)){
       const z=min(q.focus,14);
       m.ray([[x,y,-13],[x,y,0],[x*(1-z/q.focus),y*(1-z/q.focus),z],[x*(1-14/q.focus),y*(1-14/q.focus),14]],'electrons','参考面',{alpha:.38})
     }
     if(q.B)Magnet.fieldLines(m,p=>m.field(p).B,seq(16,i=>polar(1+i%3,i*tau/16,0)));
     const label=tmax<1?'0 → '+fix(tmax*1000,0)+' ms':'0 → '+tmax+' s';
     const chart=(title,items)=>m.chart(title,items.map(([name,key])=>[name,rows.map(r=>key==='focus'&&r.focus>80?null:r[key])]),label,null,s.cursor/100);
     chart('指令与实际电流 · A',[['指令','cmd'],['线圈电流','current']]);chart('磁路响应 · mT',[['轴上场','B']]);chart('焦点位置 · mm',[['计算窗 0–80 mm','focus']]);chart('绕组温升 · K',[['温升','temp']]);
     m.image('等待过程的边缘',(x,y)=>{
       const r=at(.5+.5*y),d=clamp(abs(7.5-r.focus)*.045,.003,.7);
       return on(s,'target')?.5+.38*Math.tanh((x-r.drift*60)/d):0
     });
     m.dynamic=t=>{const v=at(t);return [fix(t*tmax,tmax<1?4:2)+' s · '+fix(v.B,1)+' mT',fix(v.current,3)+' A · '+fix(v.temp,2)+' K 温升']};
     m.drive=t=>{
       const frame=at(t),Z=min(14,frame.focus);
       for(const {path} of m.tracks){
          const [x,y]=path[0];
          path[2]=[x*(1-Z/frame.focus),y*(1-Z/frame.focus),Z];
          path[3]=[x*(1-14/frame.focus),y*(1-14/frame.focus),14]
       }
     };
     m.animate=(g,t)=>{
       const row=at(t),ring=g.root.getObjectByName('waist'),point=g.root.getObjectByName('shift');
       if(ring){ring.position.z=min(14,row.focus);ring.visible=row.focus<14}
       if(point)point.position.x=row.drift*(s.magnify?150:1)
     };
     m.label('电流驱动',[-10.45,0,-1.87],-1,'source');m.label('冷却管',[6.47,-3,-2.5],1,'cooler');
     m.label('绕组',[4.33,1.8,1.02],1,'coil');m.label('靶面',[3.1,0,7.46],1,'target');
     m.explain='阶跃电压驱动串联 RL，考虑铜电阻温度系数，磁场以双曲正切、分支系数与涡流一阶滞后表示。焦距按场强平方反比。金环与束路跟随播放。追踪、截面和测场固定在曲线游标处。长窗口抽样不足以还原高频纹波。'
   }
 });
 return {model}
})();
