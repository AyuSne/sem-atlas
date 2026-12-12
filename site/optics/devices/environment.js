'use strict';
const RoomField=(()=>{
 const {def,PI,tau,deg,clamp,sq,fix,steps,seq,cos,sin,sqrt,max,min,abs,hypot,add,mul,sub,unit,polar,on,offset,spot,part,rms,disk,exp,log,gauss,mean,lerp,random}=Lab;
 function disturbance(s){
   const effective=part(s,'screen')?1-s.shield/100:1;
   const src=part(s,'source')*s.B*(1-s.loss)*sq(10/s.distance);
   const residual=effective*src;
   const correction=part(s,'coils')*s.cc*.01;
   const amp=abs(residual)*hypot(1-correction*cos(s.phase*deg),correction*sin(s.phase*deg));
   const L=.021;
   const rigidity=sqrt(s.energy*1000*(1021997.9+s.energy*1000))/299792458;
   // 场以 µT 输入、位移以 µm 输出，两个 10⁻⁶ 相消。
   const deflect=L*L/(2*rigidity);
   const field=t=>residual*(sin(tau*t*s.freq)-correction*sin(tau*t*s.freq+s.phase*deg));
   const influence=t=>deflect*field(t);
   const shift=t=>s.vibration*part(s,'base')*sin(tau*t*s.mechanical+.6);
   return {amp,field,influence,shift,deflect,src}
 }
 def('environment',{
   span:47,pitch:.31,yaw:-.31,plane:4,shape:['device','distance'],
   parts:[['microscope','电镜镜筒'],['base','振动平台'],['source','外部干扰源'],['screen','磁屏蔽筒'],['coils','主动补偿线圈']],
   params:[['device','干扰装置',['变压器','电机','交流电缆','磁性物体','振动台']],['B','基准磁感应强度',0,25,4,.25,'µT'],['freq','磁场频率',1,150,50,1,'Hz'],['distance','源距',8,16,12,.25,'mm'],
     ['vibration','机械振幅',0,4,.38,.02,'µm'],['mechanical','机械频率',1,180,28,1,'Hz'],['energy','加速电压',3,30,15,.5,'kV'],['line','每行用时',.1,12,1,.1,'ms'],['shield','磁屏蔽衰减',0,99,26,1,'%'],['cc','主动补偿比例',0,150,20,1,'%'],['phase','补偿相差',-180,180,0,5,'°'],['cursor','取样行',1,256,43]],
   presets:[['只留磁扰',{vibration:0,device:0,B:5,cc:0}],['只留振动',{B:0,vibration:.85,device:4}],['理想补偿',{cc:100,phase:0}]],
   build(g,s){
     g.part('microscope',[0,0,-5],()=>{
       g.lens(-7.94,4.4,4.42,1.06);
       g.lens(3.3,4.75,4.3,1.13);
       Steering.steering(g,-2.26,3.13);
       g.ring(-12.11,1,2.89,3.12,'steel');g.rod([0,0,-14.51],[0,0,-11],.44,'gold')
     });
     g.part('base',[0,0,4],()=>{
       g.box([0,0,13.34],[14.55,11.37,1.36],'steel',.2);
       for(const x of [-5.74,5.74])for(const y of [-4.1,4.1]){
         g.rod([x,y,13.7],[x,y,16.6],.89,'dark');
         for(let j=0;j<6;j++)g.torus(14.3+j*.35,.99,.12,'rubber',false,x,y)
       }
       g.local([0,0,0],null,(g,n)=>{n.name='table';g.move(n,()=>{});g.plate(10.28,4.5);g.ring(11.57,1.35,3.24,1.96,'dark',false)})
     });
     g.part('screen',[0,-4.22,0],()=>{
       g.ring(-1,5.08,5.26,25.82,'dark');g.ring(-1,5.57,5.73,25.76,'steel');
       for(const z of [-13.76,11.79])g.torus(z,5.41,.32,'bright')
     });
     g.part('coils',[4,0,0],()=>{
       for(const i of [-1,1])g.local([0,7.77*i,0],[0,1,0],g=>{
         for(let k=0;k<4;k++)g.torus(0,13.81+k*.29,.13,'copper',false);
         for(const a of [0,PI/2,PI,1.5*PI])g.box(polar(14.16,a,0),[1,1,.59],'ceramic',.12)
       })
     });
     g.part('source',[-3,0,0],()=>g.local([-s.distance,0,0],null,g=>{
        if(s.device===0){
         for(const i of [-1,1]){
           g.box([0,0,i*4.3],[6.36,4.3,1.63],'dark',.17);
           g.local([i*1.72,0,0],null,g=>{g.rod([0,0,-3.7],[0,0,3.7],1.08,'steel');g.stack(0,1.5,1.16,6.84,16,2,false)})
         }
        }else if(s.device===1){
          g.local([0,0,0],[0,1,0],g=>{
           g.ring(0,2.22,3.14,7.61,'steel');g.stack(0,2.12,1.11,6,11,4);
           g.rod([0,0,-5.36],[0,0,5.36],.62,'bright');
           g.local([0,0,5.39],null,(g,o)=>{for(let j=0;j<3;j++){
             const a=tau*j/3;g.box(polar(1.5,a,0),[3,.99,.33],'enamel',.14).rotation.z=a
           }g.move(o,(o,t)=>o.rotation.z=t*tau*3)})
          })
        }else if(s.device===2){
          for(let j=0;j<3;j++)g.tube(steps(-12,12,70,t=>[.77*sin(t*.41+j*2.09),.77*cos(t*.41+j*2.09),t]),.41,['red','enamel','wire'][j])
        }else if(s.device===3){
          g.box([0,0,-2.81],[3.66,4.15,5.61],'red',.2);g.box([0,0,2.81],[3.66,4.15,5.61],'enamel',.2)
        }else{
          g.ring(7.92,0,3.17,5.2,'dark');g.stack(7.98,2.65,1.32,4.46);
          g.rod([0,0,3.9],[0,0,5.49],1.34,'bright');
          g.box([0,0,3.74],[6.55,5.9,.65],'steel',.18)
        }
     }))
   },
   run(m,s){
     const q={...s,B:s.device===4?0:s.B,freq:s.device===3?0:s.freq};
     const {amp,field,influence,shift,deflect,src}=disturbance(q);
     const L=s.line/1000,total=256*L,cursor=(s.cursor-.5)/256;
     const wave=t=>s.device===3?src*(on(s,'screen')?1-s.shield/100:1)*(1-part(s,'coils')*s.cc/100):field(t);
     const dx=t=>wave(t)*deflect,dy=t=>shift(t),rel=t=>dx(t)-dy(t);
     const marker=cursor*total;
     m.field=([x,y,z])=>({B:[0,.001*wave(marker)*(s.distance/hypot(max(.5,x+s.distance),y,z*.22))**2,0]});
     m.metric('游标残余场',wave(marker),'µT',3);
     m.metric('电子偏移',dx(marker),'µm',3);m.metric('机械位移',dy(marker),'µm',3);
     m.metric('磁扰每周行数',q.freq&&q.B?1/(q.freq*L):'无周期场','行');m.metric('机械每周行数',1/(s.mechanical*L),'行');
     m.metric('磁偏转峰值',(s.device===3?abs(wave(0)):amp)*deflect,'µm',3);
     if(m.fast)return;
     const scale=s.magnify?.36:.001;
     if(on(s,'microscope'))for(let i=0;i<53;i++){
       const a=tau*i/53,t=i/53*total;
       const path=steps(-11,10,53,(z,f)=>add(polar(.55*sin(PI*f*3)*(1-f),a,z),[offset(s,z)[0]+dx(t)*sq(f)*scale,0,0]));
       m.ray(path,'electrons',on(s,'base')?'台面':'出射',{alpha:.27})
     }
     if(q.B&&on(s,'source'))for(let i=-3;i<=3;i++)m.line(steps(-10,10,34,y=>[.032*y*y-s.distance*.62,y,i*2+1.24*sin(y*.25)]),'B',{arrows:2});
     m.chart('一帧内的位置 · µm',[['束偏转',steps(0,total,512,dx)],['台面',steps(0,total,512,dy)]],'0 → '+fix(total*1000,1)+' ms',null,cursor);
     m.chart('相对位移 · µm',[['束偏转 − 台移',steps(0,total,512,rel)]],'逐行采样',null,cursor);
     m.image('受扰动的直边',(x,y)=>{
       const t=(Math.floor((y+1)*127.99)+.42*(x+1))*L;
       const a=x*8+rel(t);
       return on(s,'base')&&on(s,'microscope')?.1+.75*Number(Math.cos(a*1.36)>0):0
     },1,256);
     m.animate=(rig,t)=>{const table=rig.root.getObjectByName('table');if(table)table.position.x=dy(t*total)*scale};
     m.dynamic=t=>[fix(wave(t*total),2)+' µT','相对位移 '+fix(rel(t*total),3)+' µm'];
     m.label(['变压器','电机','交流电缆','磁性物体','振动台'][s.device],[-s.distance,0,s.device===4?5:0],-1,'source');
     m.label('主动补偿线圈',[13.87,7.71,0],1,'coils');m.label('双层磁屏蔽',[5.31,0,-9.43],1,'screen');m.label('隔振支座',[-4,3,14.51],-1,'base');
     m.explain='用 21 mm 有效长度与磁刚度估计横场偏转，源距衰减与屏蔽比例为教学假设。各交流源可配置为相同幅值，磁性物体取静态场。教学模式将微米扰动放大 360 倍，图像按逐行时序重采样。'
   }
 });
 return {disturbance}
})();
