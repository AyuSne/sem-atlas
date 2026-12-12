'use strict';
const Apertures=(()=>{
 const {def,PI,tau,deg,clamp,sq,fix,steps,seq,cos,sin,sqrt,max,min,abs,hypot,add,mul,sub,unit,polar,on,offset,spot,part,rms,disk,exp,log,gauss,mean}=Lab;
 const radii=[.29,.58,.91,1.32],spacing=3.38;
 function strip(g,s){
   const T=THREE;
   const h=s.magnify?.21:.063,z=s.z;
   const centers=radii.map((r,i)=>[(i-s.hole)*spacing+s.x+s.dx,s.y+s.dy]);
   const c=centers[s.hole];
   g.part('slide',[0,0,-3],()=>{
      const x=centers[0][0]-1.87,y=c[1]-1.86,w=3*spacing+3.74;
      const shape=new T.Shape();
      shape.moveTo(x,y);shape.lineTo(x+w,y);shape.lineTo(x+w,y+3.72);shape.lineTo(x,y+3.72);shape.closePath();
      for(const [j,[a,b]] of centers.entries()){
        const p=new T.Path();p.absarc(a,b,radii[j],0,tau,true);shape.holes.push(p);
        g.torus(z-h*.48,radii[j]+.036,.03,'bright',false,a,b);
        for(let k=0;k<=j;k++)g.box([a+(k-j*.5)*.16,b+1.59,z-h*.54],[.081,.22,.018],'black')
      }
      g.mesh('plate'+[h,x,y,s.hole],()=>new T.ExtrudeGeometry(shape,{depth:h,curveSegments:36,bevelEnabled:false}),'gold',[0,0,z-h/2]);
      for(const i of [-1,1]){
        g.box([x+w/2,c[1]+i*1.99,z],[w+.4,.43,.39],'steel',.06);
        for(let k=0;k<4;k++)g.ring(z,.058,.108,.47,'dark',false,centers[k][0],c[1]+i*1.99)
      }
   });
   g.part('deposit',[1.5,0,-2],()=>{
    const r=radii[s.hole],d=r*s.dirt/100;
    if(on(s,'slide')&&d>.001)for(let i=-5;i<=5;i++)for(const f of [.54,.91]){
      const a=i*.142,R=r-d*.44;
      const b=g.ball([c[0]+R*cos(a),c[1]+R*sin(a),z-h/2],d*f*.62,i%2?'black':'rubber');
      b.scale.z*=.49
    }
   });
   g.part('frame',[0,2,.4],()=>{
     for(const k of [-1,1]){
       g.box([0,k*3.73,z+.18],[17.8,.88,.93],'dark',.09);
       g.box([0,k*3.51,z-.35],[18.1,.165,.092],'bright');
       for(const a of [-1,1])g.rod([a*7.92,k*3.73,z-.51],[a*7.92,k*3.73,z+.73],.24,'black',6)
     }
     for(const [i,axis] of [[0,[1,0,0]],[1,[0,-1,0]]])g.local(i?[0,-4.1,z]:[7,.2,z],axis,g=>{
       g.rod([0,0,0],[0,0,3.31],.41,'bright');
       g.ring(2.55,.41,.82,1.13,'steel',false);
       for(let j=0;j<24;j++){
         const a=tau*j/24;g.rod(polar(.82,a,2.08),polar(.82,a,3.08),.035,'dark',7)
       }
       for(let j=0;j<12;j++)g.torus(.11*j,.42,.036,'dark',false)
     });
   })
 }
 def('stopper',{
   span:26,plane:0,pitch:.58,yaw:.24,shape:['hole','x','y','z','dirt'],
   parts:[['slide','多孔薄片'],['frame','XY 微调座'],['deposit','孔缘沉积'],['det','观察平面']],
   params:[['hole','选用孔径',radii.map(r=>fix(r*2,2)+' mm'),2],['x','光阑 X',-1,1,0,.02,'mm'],['y','光阑 Y',-1,1,0,.02,'mm'],['z','轴向位置',-4,4,0,.1,'mm'],
     ['dirt','沉积宽度',0,80,23,1,'%'],['charge','局部荷电',-2,2,.4,.05,'V'],['current','入射电流',10,1000,210,10,'pA'],['energy','入射能量',1,30,10,1,'keV']],
   presets:[['洁净居中',{dirt:0,charge:0,x:0,y:0}],['右侧污染',{dirt:47,charge:1.1}]],
   build(g,s){
      strip(g,s);
      g.part('det',[0,0,3.5],()=>g.plate(9.25,3.46))
   },
   error:'偏心改变孔心，倾角改变入射位置。正偏差表示入射电流降低。',lossTitle:'入射束流偏差',
   run(m,s){
     const R=radii[s.hole],r=1.17+.076*s.z,plate=on(s,'slide'),x=s.x+s.dx,y=s.y+s.dy;
     const dirt=part(s,'deposit')*s.dirt/100,charge=plate?s.charge:0;
     const pot=([u,v,z])=>charge*gauss(u-x-R*.85,.36)*gauss(v-y,.77)*gauss(z-s.z,.51);
     const hits=[],caught=[],total=520,grid=new Float32Array(64*64);
     const b=s.current*(1-s.loss);
     for(const [j,[u,v]] of disk(total).entries()){
       const X=u*r+s.tilt*.001*(s.z+10),Y=v*r,d=X-x;
       const h=hypot(d,Y-y),side=abs(Math.atan2(Y-y,d))<.75;
       const blocked=plate&&h>R*(side?1-dirt:1);
       const path=[[u*.41,v*.41,-10],[X,Y,s.z]];
       if(blocked){
         caught.push([X,Y]);
         const i=clamp(Math.floor(32+X*17),0,63),l=clamp(Math.floor(32+Y*17),0,63);
         for(let a=-3;a<=3;a++)for(let b=-3;b<=3;b++)if(l+a>=0&&l+a<64&&i+b>=0&&i+b<64)grid[(l+a)*64+i+b]+=gauss(hypot(a,b),1.33)
       }else{
         const ecc=.32*sq(hypot(u,v));
         const field=Lab.potentialField(pot,path[1]);
         const K=.07*(9-s.z)/s.energy;
         const pt=[u*ecc-field[0]*K+s.tilt*.019,v*ecc-field[1]*K,9];
         hits.push(pt);path.push(pt)
       }
       m.ray(path,blocked?'stopped':'electrons',blocked?'薄片截获':on(s,'det')?'到达观察面':'透过',{alpha:blocked?.13:.28,radius:.00195})
     }
     const peak=max(.001,...grid);
     m.field=p=>({E:Lab.potentialField(pot,p),V:pot(p),I:(grid[clamp(Math.round(32+p[1]*17),0,63)*64+clamp(Math.round(32+p[0]*17),0,63)]/peak)*gauss(p[2]-s.z,.4)});
     m.metric('透过电流',b*hits.length/total,'pA',1);m.metric('截获比例',100*caught.length/total,'%',1);
     m.metric('束心偏移 X',mean(hits.map(p=>p[0])),'mm',3);m.metric('截获功率',b*s.energy*caught.length/total,'nW',2);
     if(m.fast)return;
     if(charge)Magnet.fieldLines(m,p=>m.field(p).E,seq(10,i=>add(polar(.46,tau*i/10,0),[x+.84*R,y,s.z])),'E',.036,21);
     for(const [u,v] of caught)m.line([[u,v,s.z-.06],[u,v,s.z-.20]],'positive',{alpha:.96});
     m.chart('穿孔前的径向累计量',[['全部',seq(48,(_,t)=>total*min(1,sq(t*1.85/r)))],['截获',seq(48,(_,t)=>caught.filter(([a,b])=>hypot(a,b)<t*1.85).length)]],'距束心 0 → 1.85 mm');
     m.image('光阑轰击热图',(u,v)=>{
       const d=grid[clamp(Math.floor((v+1)*32),0,63)*64+clamp(Math.floor((u+1)*32),0,63)]/peak;
       return [.05+d*1.9,.11+d*d*.81,.19-.12*d]
     },1);
     m.points=hits;spot(m,on(s,'det')?hits:[],.85);
     m.label('选中孔口',[x,y,s.z],1,'slide','beam');m.label('微调螺杆',[8.85,.22,s.z],1,'frame');
     m.label('入射束',[0,0,-8.45],-1,'','beam');m.label('观察面',[-2.15,0,9],-1,'det');
     if(dirt&&plate)m.label('沉积边缘',[x+R*(1-dirt),y,s.z],-1,'deposit');
     m.explain='多孔片为放大结构样件，孔径按图中标称值。颗粒遮挡按右侧扇区计算，附加电场用局部高斯电势近似。热图是拦截点相对密度，功率按入射动能全吸收估计。'
   }
 });
 function plates(g,z,x,h,w=2.45){
   for(const i of [-1,1]){
     g.box([i*x,0,z],[.48,w,h],i<0?'copper':'gold',.11);
     for(const d of [-1,1])g.rod([i*x,0,z+d*h*.35],[i*(x+.82),0,z+d*h*.35],.136,'bright');
     g.rod([i*(x+.82),0,z+h*.35],[i*(x+.82),0,z-h*.35],.13,'bright');
     g.rod([i*(x+.82),0,z],[i*(x+3.22),0,z],.16,'copper');
     g.local([i*(x+2.4),0,z],[1,0,0],g=>{g.ring(0,.15,.53,1.23,'ceramic',false);g.torus(.25,.55,.085,'dark',false)})
   }
 }
 def('blanker',{
   span:25,plane:3.3,shape:['gap','gate','length'],parts:[['deflect','静电偏转板'],['stop','截束光阑'],['sample','样品台']],
   params:[['state','电子源与记录',['正常采集','仅停记录','开启消隐','关闭发射','回扫时消隐'],2],['voltage','板间电压',0,360,180,5,'V'],['energy','束能',1,30,10,.5,'keV'],['gap','板间距',1,5,1.8,.1,'mm'],['length','板长',2,7,5,.25,'mm'],['gate','孔半径',.08,.65,.21,.01,'mm'],['rise','切换占行周期',.2,10,2,.2,'%'],['current','束流',1,500,80,1,'pA'],['line','行周期',.1,10,2,.1,'ms']],
   build(g,s){
     g.part('deflect',[2,0,-2.55],()=>plates(g,-3,s.gap/2+.24,s.length,3.75));
     g.part('stop',[0,0,2],()=>g.local(offset(s,3.3),null,g=>g.flange(3.3,s.gate,4.76,.42,'steel')));
     g.part('sample',[0,0,3],()=>g.plate(9.3,3.88))
   },
   run(m,s){
     const L=s.length,E=s.voltage/s.gap*(1-s.loss)*part(s,'deflect'),k=E/(2*s.energy*1000),start=-3-L/2;
     const drive=t=>s.state===4?clamp((min(t-.82,1-t))*100/s.rise):s.state===2?1:0;
     const dx=z=>{const x=max(0,z-start);return k*(x<=L?.5*x*x:L*(x-.5*L))};
     const pos=offset(s,3.3);
     const group=disk(90,.116),ok=(x,y,d)=>!on(s,'stop')||hypot(x+dx(3.3)*d-pos[0],y-pos[1])<s.gate;
     const hitPlate=(x,d)=>x+dx(start+L)*d>=s.gap/2;
     const passes=(x,y,d)=>!hitPlate(x,d)&&ok(x,y,d);
     const f=s.state===3?0:s.current;
     const transmission=d=>f*group.filter(([x,y])=>passes(x,y,d)).length/90;
     const wave=steps(0,1,161,t=>transmission(drive(t)));
     const q=mean(wave)*s.line;
     const d=s.state===4?1:drive(.5);
     m.field=([x,y,z])=>({E:[abs(z+3)<L/2&&abs(x)<s.gap/2?-E*d:0,0,0]});
     m.metric('平均透射电流',mean(wave),'pA',2);m.metric('每行照射电荷',on(s,'sample')?q:0,'fC',3);
     m.metric('光阑面偏移',dx(3.3)*d,'mm',3);m.metric('记录像素',s.state===1||!f?0:512,'点',0);
     if(m.fast)return;
     if(f)for(const [x,y] of group){
       const blocked=!passes(x,y,d);
       const stop=hitPlate(x,d)?start+sqrt(2*(s.gap/2-x)/(k*d)):blocked?3.3:9;
       m.ray(steps(-10,stop,90,z=>[x+d*dx(z),y,z]),blocked?'stopped':'electrons',hitPlate(x,d)?'偏转板':blocked?'光阑':'透过',{alpha:.37});
       if(s.state===4)m.line([[x,y,-10],[x,y,9]],'ideal')
     }
     if(E*d)for(let i=-2;i<=2;i++)m.line([[s.gap/2,0,-3+i*L/5],[-s.gap/2,0,-3+i*L/5]],'E',{arrows:1});
     m.chart('行周期 · 归一化',[['消隐驱动',steps(0,1,161,drive)],['透过率',wave.map(v=>v/s.current)],['记录门',steps(0,1,161,t=>s.state!==1&&t<.82&&f?1:0)]],'0 → '+s.line+' ms · 末段回扫',[0,1]);
     m.image('表面累计照射',(x,y)=>on(s,'sample')?Lab.phantom(x,y)*wave[Math.floor((x+1)*80)]/s.current:0);
     m.label('偏转板',[-s.gap/2,0,-3],-1,'deflect');m.label('截束孔',add([0,0,3.3],pos),1,'stop');
     m.label('样品',[2.5,0,9],1,'sample');
     m.dynamic=t=>[fix(wave[Math.round(t*160)],1)+' pA',t<.82?'正扫':'回扫'];
     m.explain='均匀横场小角近似，光阑位于固定高度。回扫模式显示满驱动路径和正扫参考线，波形按每行 161 点采样。只停止记录时照射仍会继续。'
   }
 });
 return {plates,strip}
})();
