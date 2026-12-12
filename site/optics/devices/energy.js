'use strict';
(()=>{
 const {def,PI,tau,deg,clamp,sq,fix,steps,seq,cos,sin,sqrt,max,min,abs,hypot,add,mul,sub,unit,polar,on,offset,spot,part,rms,disk,exp,log,gauss,mean,lerp,random}=Lab;
 def('filter',{
   span:25,plane:-1,parts:[['source','出射面'],['entry','屏蔽网'],['barrier','阻滞栅'],['plate','阳极集电器']],
   params:[['bias','负偏压幅值',0,100,16,.5,'V'],['energy','标记电子动能',1,150,26,.5,'eV'],['theta','出射极角',0,52,7,1,'°'],['open','单栅透过率',30,100,87,1,'%'],['mix','低能分量占比',0,100,68,1,'%'],['current','输入电流',1,600,120,1,'pA']],
   shape:['open'],presets:[['全能段',{bias:0}],['滤掉低能端',{bias:40}],['只留高能尾部',{bias:90}]],
   build(g,s){
    g.part('source',[0,0,3],()=>Collectors.source(g,0,0,8,3.68));
    g.part('entry',[0,0,2],()=>{Collectors.grid(g,3.6,4.18,11);g.ring(3.84,4.73,5.4,.4,'steel')});
    g.part('barrier',[0,0,-2],()=>{
       Collectors.grid(g,-1,4.25,Math.round(12+(100-s.open)*.22));g.flange(-1.13,4.89,5.88,.53,'gold');
       g.rod([-5.3,0,-1],[-8.3,0,-1],.21,'red');
       for(let j=0;j<3;j++)g.local([-6.5-.39*j,0,-1],[1,0,0],g=>g.torus(0,.44,.13,'ceramic',false))
    });
    g.part('plate',[0,0,-5],()=>{
     g.flange(-6.75,4.5,6,.64);g.ring(-6.52,0,4.5,.32,'sensor',false);
     for(let i=0;i<4;i++){
       const [x,y]=polar(5.25,PI*.25+i*PI/2,0);
       g.rod([x,y,-6.8],[x,y,3.6],.12,'ceramic');
       for(const z of [-6.18,-1,3.47])g.ring(z,.11,.25,.46,'dark',false,x,y)
     }
     g.ring(-7.31,0,3.4,.61,'dark');g.ring(-8.08,0,1.3,1.44,'bright')
    })
   },
   run(m,s){
    const U=s.bias*part(s,'barrier')*(1-s.loss),a=s.theta*deg+s.tilt/1000;
    const field=z=>z>3.6||z< -6.5?0:z>-1?-U/4.6:(U+35*part(s,'plate'))/5.5;
    m.field=([x,y,z])=>({E:[0,0,field(z)],V:z>3.6?0:z>-1?-U*(3.6-z)/4.6:-U+(U+35*part(s,'plate'))*clamp((-1-z)/5.5)});
    const threshold=U/sq(cos(a)),rng=random(145),bins=Array(64).fill(0),after=bins.slice();
    let all=0,lows=0;
    const N=168;
    for(let i=-1;i<N&&on(s,'source');i++){
      const low=rng()*100<s.mix;
      const E=i<0?s.energy:low?clamp(-log(max(1e-9,rng()))*7,.24,45):45+80*rng();
      const index=min(63,Math.floor(E/2)),phi=i*2.4,d=E*sq(cos(a)),stop=d<=U&&U>0;
      const p=(r,z)=>add(polar(r,phi,z),[s.dx,s.dy,0]);
      const r0=4.4*Math.tan(a),end=stop?d/U:1,speed=sqrt(max(0,1-U/d));
      const r1=4.6*end*2*Math.tan(a)/(1+speed);
      const blocked=on(s,'entry')&&(rng()>s.open/100||abs(r0)>4.18);
      const path=[p(.12,8),p(r0,3.6)];
      let dest='网丝';
      if(!blocked){
       path.push(...steps(0,1,26,t=>p(r0+r1*t,3.6-4.6*end*t*(2-(1-speed)*t)/(1+speed))));
       if(stop){
         dest='折返';
         path.push(...steps(0,1,24,t=>p(r0+r1*(1+t),3.6-4.6*end*(1-t*t))))
       }else if(!on(s,'barrier')||rng()<s.open/100&&abs(r0+r1)<4.25){
         const exit=sqrt(max(.001,1+35*part(s,'plate')/d));
         const r2=11*Math.tan(a)/(speed+exit);
         path.push(...steps(0,1,30,t=>p(r0+r1+r2*t,-1-5.5*t*(2*speed+(exit-speed)*t)/(speed+exit))));
         dest=on(s,'plate')&&abs(r0+r1+r2)<4.5?'收集':'离窗'
       }
      }
      if(i>=0){bins[index]++;if(dest==='收集'){after[index]++;all++;if(low)lows++}}
      m.ray(path,i<0?'signal':stop?'stopped':'secondary',i<0?null:dest,{alpha:i<0?1:.34,name:i<0?'标记电子':'返回电子'})
    }
    m.metric('收集电流',s.current*all/N,'pA',2);m.metric('最低总动能',threshold,'eV',2);
    m.metric('标记法向动能',s.energy*sq(cos(a)),'eV');m.metric('低能计数',lows,'',0);
    if(m.fast)return;
    for(let i=0;i<9;i++)if(U)m.line([polar(3.46,tau*i/9,3.53),polar(3.46,tau*i/9,-.9)],'E',{arrows:1});
    m.chart('能谱 · 2 eV / 道',[['输入',bins],['收集',after]],'0 → 128 eV · 游标为阈值',null,threshold/128);
    m.chart('轴向电势 · V',[['电势',steps(8,-6.5,93,z=>m.field([0,0,z]).V)]],'样品 → 集电极');
    m.image('能量筛选',(x,y)=>clamp((lows*Lab.phantom(x,y)+(all-lows)*(.45+.27*Math.sign(x+.2*sin(y*7))))/N*2.5));
    m.label('出射面',[-1.8,0,8],-1,'source');m.label('入口屏蔽网',[3,.5,3.6],1,'entry');m.label('负偏压栅网',[-3,1,-1],-1,'barrier');m.label('集电极',[4.2,0,-6.8],1,'plate');
    m.explain='平行板下按法向动能判定。紫线是独立标记电子，统计另取 168 条固定种子样本，网丝截获按开口率抽样，阈值不保证一定到达收集面。'
   }
 });
 def('gaseous',{
   span:25,pitch:.28,plane:1,shape:['gap','pressure'],
   parts:[['mesh','正偏压收集环'],['gas','腔室气体'],['stage','绝缘样品'],['nose','限压孔']],
   params:[['pressure','气体压力',1,380,80,1,'Pa'],['volts','收集电压',0,600,380,5,'V'],['gap','放大间距',2,11,8,.25,'mm'],['electrons','种子电子',1,8,3],['yield','样品总电子产额',.2,1.5,.7,.05]],
   build(g,s){
     const z=6-s.gap;
     g.part('mesh',[0,0,-1],()=>{
       g.flange(z,.79,4.8,.5,'gold');
       for(let i=0;i<15;i++)g.torus(z+.37,.94+.245*i,.058,'bright',false);
       g.tube([[4.6,0,z],[5.9,0,z],[6.7,0,z+.8],[7.9,0,z+.8]],.14,'red')
     });
     g.part('nose',[0,0,-3.2],()=>{g.lathe([[.67,-10],[5.48,-10],[5.48,z-2.83],[1.2,z-1.2],[.67,z-1.2]],'steel');g.flange(-9.3,3.8,6.24,.59)});
     g.part('stage',[0,0,3.6],()=>{g.plate(6.63,4);g.box([0,0,6.16],[4.1,3.52,.32],'ceramic',.04)});
     g.part('gas',[2.4,0,0],()=>{
       const rng=random(58);
       for(let i=0;i<min(210,Math.ceil(s.pressure*.9));i++){
         const p=polar(4*sqrt(rng()),tau*rng(),z+rng()*s.gap);
         g.ball(p,.064,'glass');g.ball(add(p,[.085,.01,.02]),.051,'bright')
       }
     })
   },
   run(m,s){
     const rng=random(402),gap=s.gap,U=s.volts*(1-s.loss)*part(s,'mesh'),P=s.pressure*part(s,'gas'),V=U/gap;
     const alpha=p=>V?.018*p*exp(-.64*p/V):0;
     const coeff=alpha(P),gain=exp(coeff*gap),scatter=1-exp(-P*gap/3600);
     const z=6-gap;
     m.field=([x,y,h])=>({E:[.048*V*(x-s.dx),.048*V*(y-s.dy),h>z&&h<6?V:0],P});
     m.metric('理论气体增益',gain,'×',2);m.metric('初级电离系数',coeff,'mm⁻¹',3);
     m.metric('束裙示例',scatter*100,'%',1);
     m.metric('离子补偿前净电荷',100*(s.yield-1),'e',1);
     m.metric('离子补偿后示例',100*(s.yield-1)+s.electrons*(gain-1)*.24*part(s,'stage'),'e',1);
     if(m.fast)return;
     if(on(s,'stage'))Collectors.primary(m,0,0,6,-11.12);
     let cloud=on(s,'stage')?seq(s.electrons,()=>[s.dx+.26*rng(),s.dy+.28*rng(),6]):[];
     const counts=[cloud.length];let capped=false;
     for(let j=0;j<12;j++){
       const born=[],old=[];
       for(const p of cloud){
         const q=[p[0]+.14+gap*s.tilt/12000+(rng()-.5)*.49,p[1]+(rng()-.5)*.7,6-(j+1)*gap/12];
         if(rng()<min(1,exp(coeff*gap/12)-1)&&old.length+born.length<130){
           born.push(q);
           m.ray(steps(0,1,10,t=>[q[0]-.4*t,q[1],lerp(q[2],6,t)]),'positive','正离子回流',{name:'正离子',window:[.045*j+.05,.83+.16*rng()],alpha:.32})
         }
         old.push(q);
         m.ray([p,q],'secondary',j===11?(on(s,'mesh')?'电极面':'离窗'):null,{window:[j*.055,(j+1)*.055],name:'气体电子',alpha:.46})
       }
       if(old.length+born.length>130)capped=true;
       cloud=old.concat(born).slice(0,130);counts.push(cloud.length)
     }
     if(U)for(const a of seq(10,i=>i*tau/10))m.line([polar(3.4,a,z),polar(2.9,a,6)],'E',{arrows:1});
     m.chart('级联电子示例',[['逐段数量',counts]],'样品 → 收集环');
     m.chart('气压与理论增益',[['气体增益',steps(0,380,96,p=>exp(alpha(p*part(s,'gas'))*gap))]],'0 → 380 Pa',null,s.pressure/380);
     m.image('气体探测',(x,y)=>on(s,'mesh')&&on(s,'stage')?clamp(.12+.15*log(gain))*((1-scatter)*Lab.phantom(x,y)+.45*scatter):0);
     m.label('限压孔',[-1.3,0,z-1.4],-1,'nose');m.label('收集环',[3,1,z],1,'mesh');m.label('气体电离',[1,0,z+gap*.43],1,'gas','B');m.label('绝缘体',[-2.11,0,6],-1,'stage');
     m.explain='取假设的 Townsend 系数，理论增益为 exp(αd)。分支动画每段每粒至多一次电离，最多绘制 130 个并行电子。正离子以红色回流。补偿量用固定返回比例示意。'+(capped?'当前显示已限流。':'')
   }
 })
})();
