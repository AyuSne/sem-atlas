'use strict';
const Complete=(()=>{
 const {def,PI,tau,deg,clamp,sq,fix,steps,seq,cos,sin,sqrt,max,min,abs,hypot,add,mul,sub,unit,polar,on,offset,spot,part,rms,disk,exp,log,gauss,mean,lerp,random}=Lab;
 const elements=[
  ['gun','电子枪',-21,4],['align','枪对中线圈',-17,5],['c1','第一聚光镜',-13.3,5],['hole','束流光阑',-10.2,6],
  ['c2','第二聚光镜',-7.3,5],['stigma','消像散器',-3.1,7],['scan','偏转线圈',1.1,7],
  ['split','信号分离器',4,8],['objHole','物镜光阑',5.86,6],['obj','物镜磁路',9.3,3],['wire','物镜绕组',9.3,0],
  ['bse','BSE 收集环',13.12,9],['specimen','样品台',18,9],['et','ET 收集器',15.33,9],['eds','EDS 探头',15.66,9]
 ];
 const lensKeys=['c1','c2','obj'];
 const stages=['一段导线','单匝线圈','多匝绕组','闭合磁路','装入电子枪','聚光与对中','孔径与截束','消像散与扫描','分离器','样品与探测'];
 const controls=[
  ['source','电子源',Sources.emitters,3],['energy','着陆能量',3,30,15,.5,'keV'],['current','源端电流',10,1000,400,10,'pA'],
  ['c1','第一聚光镜',0,.82,.38,.01,'mm⁻¹'],['c2','第二聚光镜',0,.87,.36,.01,'mm⁻¹'],['gate','束流孔半径',.04,1.45,.64,.01,'mm'],
  ['obj','物镜焦度',0,.48,.16,.001,'mm⁻¹'],['ap','物镜孔半径',.05,2,1.28,.01,'mm'],
  ['stigma','消像散 X',-2,2,-.25,.05],['stigmaY','消像散 Y',-2,2,0,.05],
  ['alignX','束流对中 X',-1.2,1.2,0,.02,'mm'],['alignY','束流对中 Y',-1.2,1.2,0,.02,'mm'],
  ['channel','探测器',['侧置 ET','分段 BSE','镜筒内','EDS']],['pixel','当前列',1,96,48],['line','当前行',1,64,32],
  ['width','视野宽',4,42,24,.5,'µm'],['dwell','每点驻留',.1,6,1,.1,'µs'],['sample','样品',['颗粒','条纹','沟槽']],
  ...elements.filter(([k])=>!['wire'].includes(k)).map(([key,name,z])=>['z'+key,name+' 位置',z-(key==='specimen'?3:.65),z+(key==='specimen'?3:.65),z,.05,'mm'])
 ];
 const act=s=>({...s,off:[...new Set([...(s.off||[]),...elements.filter(([,,,stage])=>stage>s.stage).map(([id])=>id)])]});
 const position=(s,id)=>s['z'+(id==='wire'?'obj':id)];
 function build(g,s){
   const state=act(s),step=s.stage??9;
   function put(key,fn,dir=[0,0,0]){
     const z=position(s,key),local=step<=3&&['obj','wire'].includes(key)?0:z;
     if(on(state,key))g.part(key,add(dir,[0,0,z*.39]),()=>g.local([0,0,local],null,g=>fn(g)))
   }
   if(step<3){
      put('wire',g=>{
        if(step===0){
         g.rod([-6,0,0],[6,0,0],.26,'wire');
         for(const x of [-6,6])g.local([x,0,0],[1,0,0],g=>g.ring(0,0,.45,1.06,'gold',false))
        }else Magnet.winding(g,4.42,0,step===1?.05:5,step===1?1:13,.16)
      });return
   }
   put('obj',g=>g.lens(0,6.99,5.1,1.98,1.2,.14,false));
   put('wire',g=>g.stack(0,5.82,3.55,3.05,13,9),[0,0,4.2]);
   if(step===3)return;
   put('gun',g=>{
      g.ring(0,2.91,3.55,4.8,'steel');
      g.flange(-2.14,1.4,3.73,.65,'ceramic');
      for(const i of [-1,1]){
        g.rod([i,0,-3.68],[i,0,-1.54],.21,'gold');
        g.tube([[i,0,-1.68],[.72*i,0,-1.05],[0,0,s.source?-.81:.34]],.089,s.source===2?'steel':'wire')
      }
      if(s.source)g.rod([0,0,-1.24],[0,0,.44],s.source===1?.46:.25,s.source===3?'gold':'bright',23,.019);
      if(s.source!==2)g.ring(-.37,1.34,1.71,1.81,'dark');
      g.ring(1.15,.53,2.45,.29,'gold');g.ring(2.03,.84,2.82,.37,'bright')
   });
   put('align',g=>Steering.steering(g,0,2.53));
   for(const k of ['c1','c2'])put(k,g=>g.lens(0,5.37,4.03,1.64));
   for(const k of ['hole','objHole'])put(k,g=>{
      g.flange(0,k==='hole'?s.gate:s.ap,3.74,.33,'gold');
      g.rod([3.67,0,0],[7.21,0,0],.11,'bright');g.local([7,0,0],[1,0,0],g=>g.ring(0,.09,.69,1,'dark',false))
   },[2.92,0,0]);
   put('stigma',g=>{Poles.yoke(g,0,4.19);Poles.poles(g,0,4.19,8,PI*.25,0,2);Poles.poles(g,0,4.19,8,PI*.25,1,2)});
   put('scan',g=>Steering.steering(g,0,3.22));
   put('split',g=>{
      g.ring(0,2.81,3.32,1.84,'dark');
      for(const i of [-1,1])g.box([i*2.11,0,0],[.32,3.28,1.6],'gold',.07);
      g.rod([-2.44,0,0],[-5.08,0,-.74],.54,'chip')
   });
   put('bse',g=>{
      g.ring(0,1.1,4.36,.48,'chip');g.torus(-.26,3.26,.061,'gold');
      for(let i=0;i<4;i++)g.rod(polar(1.12,tau*i/4,-.28),polar(4.31,tau*i/4,-.28),.052,'dark')
   });
   put('specimen',g=>{
      g.plate(.22,6.61);g.ring(1.59,0,5,1.47,'dark',false);
      g.box([0,0,3.26],[13.44,9.7,1.83],'steel',.16);
      g.flange(4.81,2.04,8.66,1.15,'dark',false);
      for(const d of [-1,1])g.rod([-8,d*4.28,3.8],[8,d*4.28,3.8],.44,'bright')
   });
   put('et',g=>g.local([6.78,0,0],[1,0,-.4],g=>{
      Collectors.grid(g,0,1.36,9);g.ring(2.21,0,1.51,3.69,'glass',false);
      g.flange(3.97,.81,1.84,.52);g.ring(5.44,0,1.73,2.53,'dark',false)
   }),[4,0,0]);
   put('eds',g=>g.local([-7.51,0,0],[-1,0,-.45],g=>{
      g.ring(3.19,0,1.73,6.21,'steel',false);g.ring(.1,0,1.51,.38,'chip',false);
      g.flange(3.2,1.47,2.45,.37,'dark',false)
   }),[-4,0,0])
 }
 function early(m,s){
    const step=s.stage,amp=part(s,'wire')*s.coil*(1-s.loss),N=step===1?1:13;
    const field=Magnet.windField(4.42,seq(N,(_,t)=>step===1?0:5*(t-.5)),amp);
    const B=([x,y,z])=>{
      if(step===0)return mul([0,-z,y],.2*amp/max(.26**2,y*y+z*z));
      if(step===3&&on(s,'obj'))return Lab.solenoid([x,y,z],0,1.02,amp*65);
      return field([x,y,z])
    };
    m.field=p=>({B:B(p)});m.metric('标记点场强',hypot(...B(step===0?[0,1,0]:[0,0,0])),'mT',3);
    m.metric('绕组电流',amp,'A',2);
    if(m.fast)return;
    if(amp)Magnet.fieldLines(m,B,seq(13,i=>step===0?[0,1+.26*i,0]:polar(1.36+2.57*(i%4)/3,i*tau/13,0)),'B',.17,111);
    if(on(s,'wire'))m.ray(step===0?[[6,0,0],[-6,0,0]]:steps(N,0,N*35+1,(t,f)=>polar(4.42,t*tau+PI/2,step===1?0:2.5-5*f)),'electrons','导线',{copies:6,stationary:!amp});
    m.chart('磁场强度 · mT',[['轴上场',steps(-9,9,100,z=>hypot(...B([0,step===0?1:0,z]))) ]],'−9 → +9 mm');
    m.image('场强截面',(x,y)=>.15+.77*Math.tanh(hypot(...B([x*8,0,y*8]))));
    m.label(stages[step],step===0?[3,0,0]:[4.46,0,0],1,'wire');if(step===3)m.label('极靴',[-2,0,-.73],-1,'obj');
    m.explain='沿装配步骤继续。直线用长直导线近似，绕组用圆环积分。闭合磁路以假设轴向场等效表示。'
 }
 function run(m,raw){
   const s=act(raw),step=s.stage??9,z=k=>position(s,k);
   if(step<4){early(m,s);return}
   const k=key=>part(s,key)*(key==='obj'?part(s,'wire'):1)*s[key]*(1-s.loss)**2*15/s.energy;
   const start=z('gun')+.53,end=z('specimen'),p=offset(s,z('obj'));
   const align=[s.alignX*part(s,'align'),s.alignY*part(s,'align')];
   const scan=part(s,'scan');
   const tx=(s.pixel-48.5)*s.width/96/1000*scan,ty=(s.line-32.5)*s.width/96/1000*scan;
   const magnify=s.magnify?135:1,dist=(end-z('scan'))-k('obj')*(z('obj')-z('scan'))*(end-z('obj'));
   const kick=(d)=>d*magnify/(abs(dist)<.25?(dist<0?-.25:.25):dist);
   const layers=[
     {name:'对中',z:z('align'),kick:(x,y,a,b)=>[a+align[0]*.08,b+align[1]*.08]},
     {name:'第一聚光镜',z:z('c1'),k:k('c1')},
     {name:'束流光阑',z:z('hole'),gate:on(s,'hole')?s.gate:null},
     {name:'第二聚光镜',z:z('c2'),k:k('c2')},
     {name:'消像散',z:z('stigma'),kick:(x,y,a,b)=>{
       const X=(.25+part(s,'stigma')*s.stigma)*.003,Y=part(s,'stigma')*s.stigmaY*.003;
       return [a+X*x+Y*y,b+Y*x-X*y]
     }},
     {name:'物镜光阑',z:z('objHole'),gate:on(s,'objHole')?s.ap:null},
     {name:'物镜',z:z('obj'),k:k('obj')}
   ].sort((a,b)=>a.z-b.z);
   // 先在实体尺度筛选，再单独展开扫描主光线。放大不改变孔前透过电流。
   const rays=on(s,'gun')?LensTrain.cone(120,[.079,.041,.002,.006][s.source],[.221,.18,.117,.162][s.source]):[];
   const {paths,passed}=LensTrain.column(layers,rays,{start,end,state:s});
   const transfer=(Z,d)=>(max(0,Z-z('scan'))-k('obj')*(z('obj')-z('scan'))*max(0,Z-z('obj')))*kick(d);
   const u=mean(passed.map(p=>p[0])),v=mean(passed.map(p=>p[1]));
   const hits=passed.map(([x,y])=>[x-u,y-v]);
   const size=rms(hits);
   const current=s.current*passed.length/120;
   const det=['et','bse','split','eds'][s.channel],gain=part(s,det)*part(s,'specimen')*[.21,.17,.23,.028][s.channel];
   const count=current*gain*s.dwell/.1602176634;
   const land=[u+transfer(end,tx),v+transfer(end,ty),end];
   m.metric('探针电流',current,'pA',2);m.metric('束斑 RMS 半径',passed.length?size*1000:'无透射','µm',2);
   m.metric('每像素期望计数',count,'',1);m.metric('记录列 / 行',s.pixel+' / '+s.line);m.metric('扫描视场',s.width*scan,'µm');
   m.field=q=>{
     const B=lensKeys.reduce((b,key)=>add(b,Lab.solenoid(sub(q,offset(s,z(key))),z(key),key==='obj'?1.25:.93,176*sqrt(k(key)))),[0,0,0]);
     const Z=q[2],f=gauss(Z-z('scan'),1.02);
     return {B:add(B,[-2*f*ty,2*f*tx,0]),E:[0,0,-part(s,'gun')*s.energy*1000*gauss(Z-z('gun')-.6,.84)/2.105]}
   };
   if(m.fast)return;
   for(const {line,blocked} of paths){
      const pts=[];
      for(const [j,[x,y,h]] of line.entries()){
         if(j&&line[j-1][2]<z('scan')&&h>z('scan')){
           const prev=line[j-1];pts.push(Lab.mix(prev,line[j],(z('scan')-prev[2])/(h-prev[2])))
         }
         pts.push([x+transfer(h,tx),y+transfer(h,ty),h])
      }
      m.ray(pts,blocked?'stopped':'electrons',blocked|| (on(s,'specimen')?'照射样品':'继续传播'),{alpha:.28,window:[0,.66]})
   }
   if(passed.length&&gain){
      const target=[[6.78,0,z('et')],[3.1,0,z('bse')],[-4.4,0,z('split')-.74],[-7.51,0,z('eds')]][s.channel];
      for(let i=0;i<24;i++){
        const t=i*tau/24;
        const segments=steps(0,1,56,f=>{
          if(s.channel===2)return [lerp(land[0],0,f)-4.41*f**9+.41*cos(t+30*f),.41*sin(t+30*f),lerp(land[2],target[2],f)];
          if(s.channel===1)return Lab.mix(land,polar(1.5+i/10,t,target[2]),f);
          return add(Lab.mix(land,target,f),[0,.68*f*cos(t),(s.channel===0?-1.21*sin(PI*f):0)+.81*f*sin(t)])
        });
        m.ray(segments,s.channel===3?'light':'secondary',['ET','BSE','镜筒内','EDS'][s.channel],{window:[.66,1],name:s.channel===3?'X 射线':'返回电子'})
      }
   }
   for(const key of lensKeys)if(k(key))for(const a of [0,PI])m.line(steps(0,tau,56,t=>polar(3.1+2.46*cos(t),a,z(key)+1.7*sin(t))),'B',{arrows:2});
   m.chart('沿轴场 · mT',[['轴向分量',steps(-24,22,131,Z=>m.field([0,0,Z]).B[2])]],'电子枪 → 样品');
   const subset=hits.filter((_,i)=>i%max(1,Math.ceil(hits.length/16))===0);
   const samples=(x,y)=>{
      const a=Lab.phantom(x,y,s.sample);
      const chem=x>.08*sin(8*y);
      return [a,(chem?.72:.22)+a*.18,clamp(a*1.18+.06*sin(44*x)),chem?.74:.11][s.channel]
   };
   m.image('扫描图 · 96 × 64',(x,y)=>{
      if(!count||!subset.length)return .04;
      const i=clamp(Math.floor((x+1)*48),0,95),j=clamp(Math.floor((y+1)*32),0,63);
      if((i===s.pixel-1&&abs(j+1-s.line)<4)||(j===s.line-1&&abs(i+1-s.pixel)<4))return [1,.59,.16];
      let w=0;
      const tx=(i-47.5)/48*scan,ty=(j-31.5)/32*scan;
      for(const [u,v] of subset)w+=samples(tx*s.width/24+u*.9,ty*s.width/24+v*.9);
      return w/subset.length+Lab.noise(i,j)*.81/sqrt(max(.005,count))
   },1.5);
   m.points=hits;m.pointTitle='以束心为原点的末端截面';
   for(const [id,name] of elements){
     if(!on(s,id)||['wire','objHole','align'].includes(id))continue;
     const left=['gun','hole','stigma','split','bse','eds','specimen'].includes(id);
     const d={gun:2.4,hole:2,stigma:3.7,et:9.7,eds:9.9,bse:3.72,split:4.25,specimen:6.4}[id]??4.15;
     const anchor=id==='scan'?polar(3.22*.98,.32,z(id)-3.22*.39):[(left?-1:1)*d,0,z(id)];
     m.label(name,anchor,left?-1:1,id)
   }
   m.explain='用薄透镜和几何孔径传输。孔径统计取中心束；扫描偏转另以主光线叠加。模拟图按末端射线相对分布模糊合成样品，横向核与返回效率仅用于趋势比较。'+(!current?'当前无电子到达样品。':!gain?'所选通道缺少样品或探测器。':'')
 }
 for(const [j,id] of ['instrument','assembly'].entries()){
   const show=controls.map(p=>{const a=p.slice();if(j){
     const last=Array.isArray(a[2])?4:7;
     const element=elements.find(([k])=>'z'+k===p[0]);
     a[last]=s=>s.stage>=Math.max(4,element?.[3]||({c1:5,c2:5,gate:6,ap:6,alignX:5,alignY:5,stigma:7,stigmaY:7,channel:9,pixel:7,line:7,width:7,dwell:9,sample:9})[p[0]]||4);
   }return a});
   def(id,{
     span:58,plane:12,pitch:.21,arrangement:elements.map(([id])=>'z'+id),shape:['stage','source','gate','ap',...elements.map(([id])=>'z'+id)],
     parts:elements.map(([k,t])=>[k,t]),
     params:[...(j?[['stage','装配进度',stages,3],['coil','线圈电流',-3,3,1.8,.1,'A',s=>s.stage<4]]:[]),...show],
     presets:j?[['起点',{stage:0}],['磁透镜',{stage:3}],['完成装配',{stage:9}]]:[['行首',{pixel:1}],['行尾',{pixel:96}],['中心',{pixel:48,line:32}]],
     scaleNote:'教学模式把扫描主光线的横向位移放大 135 倍。透射、视场与采样位置独立按原值计量。',
     build,run(m,s){if(j&&s.stage<4)m.span=22;run(m,s)}
   })
 }
 return {elements,act,run,build,stages}
})();
