'use strict';
const Mechanics=(()=>{
 const {def,PI,tau,deg,clamp,sq,fix,steps,seq,cos,sin,sqrt,max,min,abs,hypot,add,mul,sub,unit,polar,on,offset,spot,part,rms,disk,exp,log,gauss,mean,lerp,random}=Lab;
 const axes=[['x','台面 X',-4,4,0,.1,'mm'],['y','台面 Y',-4,4,0,.1,'mm'],['z','共心高度差',-2.5,2.5,1,.1,'mm'],['rot','旋转 R',-180,180,15,1,'°'],['tiltFace','倾转 T',-65,65,30,1,'°']];
 const axisNames=axes.map(p=>p[0]);
 const stageParts=[['base','正交导轨'],['cradle','弧形倾转座'],['holder','多孔样品座'],['stub','样品托与试样']];
 function geometry(s){
   const T=(s.tiltFace*part(s,'cradle')+s.tilt*.001/deg)*deg,R=part(s,'holder')*s.rot*deg;
   const C=[s.x*part(s,'base')+s.dx,s.y*part(s,'base')+s.dy,4],h=s.z;
   const rotate=([u,v,z])=>[u*cos(R)-v*sin(R),u*sin(R)+v*cos(R),z];
   const tilt=([x,y,z])=>[x,y*cos(T)-z*sin(T),y*sin(T)+z*cos(T)];
   const map=(x,y,z=0)=>add(C,tilt(rotate([x,y,z-h])));
   const toLocal=([x,y])=>{
     const a=x-C[0],b=(y-C[1]-h*sin(T))/cos(T);
     return [a*cos(R)+b*sin(R),-a*sin(R)+b*cos(R)]
   };
   const zAt=(x,y)=>C[2]+(y-C[1])*Math.tan(T)-h/cos(T);
   return {map,rotate,tilt,C,h,toLocal,zAt,T,R}
 }
 function rail(g,z,y,w){
   g.box([0,y,z],[w,.64,.95],'steel',.12);
   g.box([0,y,z-.53],[w+.11,.27,.17],'bright',.032);
   for(let i=-3;i<=3;i++)g.rod([i*w/8,y,z-.55],[i*w/8,y,z-.69],.083,'dark',6)
 }
 function table(g,s,notch=false){
    const {C,h,R,T}=geometry(s),r=6.03;
    g.part('base',[0,0,4.5],()=>{
      g.flange(14.1,2,10.8,1.04,'steel',false);
      for(const d of [-1,1])rail(g,12.92,d*4.6,16.74);
      g.box([C[0],0,12.07],[13.4,11.54,.9],'dark',.18);
      for(const i of [-1,1]){
        g.rod([C[0]+i*4.47,-6.7,11.17],[C[0]+i*4.47,6.7,11.17],.31,'bright');
        g.box([C[0]+i*4.47,C[1],11.21],[1.28,5.1,.91],'steel',.09);
        g.local([C[0]+i*4.47,-6.71,11.21],[0,-1,0],g=>g.ring(.44,0,.68,1.2,'black',false))
      }
      g.box([C[0],C[1],10.34],[13.2,9.5,.91],'steel',.12);
      g.rod([-9,0,13.16],[8.8,0,13.16],.22,'gold');
      for(let j=0;j<32;j++)g.local([-7+j*.44,0,13.16],[1,0,0],g=>g.torus(0,.264,.044,'wire',false))
    });
    g.part('cradle',[1.4,0,2.55],()=>{
      for(const d of [-1,1]){
        g.box(add(C,[7.21*d,0,3.18]),[1.23,3.72,6.12],'dark',.21);
        g.local(add(C,[d*7,0,0]),[d,0,0],g=>{
          g.ring(.37,0,2.11,1.73,'steel',false);g.ring(1.2,.78,1.7,.29,'bright',false);
          g.ring(1.42,0,.78,.41,'gold',false);g.bolts(1.37,1.38,7,.128,false)
        });
        const arc=steps(-1.26,1.26,47,t=>add(C,[6.43*d,5.08*sin(t),5.08*cos(t)]));
        g.tube(arc,.29,'bright');
        for(let j=-5;j<=5;j++)g.ball(add(C,[6.31*d,5.06*sin(j*.22),5.06*cos(j*.22)]),.15,'black')
      }
      g.local(C,null,(g,n)=>{
        n.rotation.x=T;
        g.box([0,0,2.7-h],[13.92,2.7,.92],'bright',.16);
        g.ring(1.94-h,0,5.82,.92,'dark',false);
        for(const i of [-1,1])g.rod([i*6.68,0,0],[i*6.68,0,2.7-h],.41,'steel')
      })
    });
    for(const key of ['holder','stub'])g.part(key,[0,0,key==='holder'?-2.4:-5.2],()=>{
      g.local(C,null,(g,n)=>{
       n.rotation.x=T;
       g.local([0,0,-h],null,(g,n)=>{
        n.rotation.z=R;
        if(key==='holder'){
          g.ring(1.23,1.46,r,.77,'steel',false);g.torus(.89,r-.28,.109,'bright',false);
          g.torus(.87,2.07,.06,'dark',false);
          for(let i=0;i<6;i++){
           const [x,y]=polar(3.96,tau*i/6,0);
           g.ring(.75,1.12,1.46,.31,'bright',false,x,y);
           g.ring(.83,0,1.09,.13,'black',false,x,y);
           if(i===1||i===3||i===5){
             g.ring(.53,0,1.08,.52,'dark',false,x,y);
             g.ring(.21,0,.92,.22,i===1?'chip':'copper',false,x,y)
           }
           for(let j=0;j<4;j++)g.ball(polar(5.64,(i+j*.25)*tau/6,.74),.064,'dark')
          }
        }else{
          g.ring(.89,0,1.3,1.43,'bright',false);g.ring(.31,0,1.8,.4,'steel',false);
          if(notch){
            for(const d of [-1,1]){
              const w=(2-s.trench*.5);
              g.box([d*(s.trench*.5+w*.5),0,-s.depth/2],[w,3.44,s.depth+.03],d===1?'chip':'bright',.041)
            }
            g.box([0,0,.04],[s.trench,3.36,.08],'copper')
          }else{
           g.box([0,0,.055],[2.58,2.45,.11],'chip');
           for(let i=-3;i<=3;i++){
             g.box([i*.35,0,-.019],[.04,2.31,.03],'bright');g.box([0,i*.35,-.02],[2.28,.04,.03],'bright')
           }
           g.ball([0,0,-.039],.17,'gold')
          }
        }
       })
      })
    })
 }
 function objective(g,z){
   g.flange(z-3.66,1.3,6.43,.7);
   g.lens(z-2.48,5.96,4.26,1.12);
   g.lathe([[1.12,-1.03],[5.1,-1.02],[2.47,0],[1.12,0]],'bright',g.cut,[0,0,z])
 }
 def('goniometer',{
   span:41,pitch:.43,yaw:.46,plane:4,shape:[...axisNames,'wd'],
   parts:[...stageParts,['lens','物镜与束移线圈']],
   params:[['mode','观察',['共心倾转','投影视场','九格拼接','空间包络']],...axes,['sx','束移 X',-5,5,0,.05,'mm'],['sy','束移 Y',-5,5,0,.05,'mm'],['wd','物镜至倾转轴',3,12,7,.25,'mm'],['field','视野宽度',1,7,3,.1,'mm'],
     ['overlap','拼接重叠',0,55,20,1,'%',s=>s.mode===2],['error','单步误差',-.35,.35,.06,.01,'mm',s=>s.mode===2]],
   presets:[['共心',{x:0,y:0,z:0,sx:0,sy:0}],['台移居中',s=>({x:0,y:+(-s.z*sin(s.tiltFace*deg)).toFixed(3),sx:0,sy:0})],['束移居中',s=>({sx:s.x,sy:+(s.y+s.z*sin(s.tiltFace*deg)).toFixed(3)})]],
   build(g,s){
     table(g,s);
     g.part('lens',[0,0,-5],()=>objective(g,4-s.wd))
   },
   run(m,s){
    const {map,C,h,T,toLocal,zAt}=geometry(s),z0=4-s.wd,x=s.sx*part(s,'lens'),y=s.sy*part(s,'lens');
    const p=map(0,0),reach=hit=>hypot(...toLocal(hit))<=6.03&&on(s,'holder'),e=[x,y,zAt(x,y)];
    const gap=s.wd-h*cos(T)-6.03*abs(sin(T));
    const d=s.field*(1-s.overlap/100);
    m.metric('目标相对 X',p[0]-x,'mm');m.metric('目标相对 Y',p[1]-y,'mm');m.metric('光路工作距离',e[2]-z0,'mm');
    m.metric('平面包络余量',gap,'mm');m.metric('九格累计偏差',8*s.error,'mm');
    m.field=([u,v,z])=>({H:z-zAt(u,v),B:Lab.solenoid([u,v,z],z0-2.4,1.24,90*part(s,'lens')*(1-s.loss))});
    if(m.fast)return;
    m.line([add(C,[-10,0,0]),add(C,[10,0,0])],'B',{arrows:1});
    m.line([[0,0,-14],[0,0,11]],'axis');
    const path=(u,v)=>{const hit=[u,v,zAt(u,v)];return [[0,0,-13],[0,0,z0-2.36],hit]};
    const N=s.mode===2?9:1;
    for(let j=0;j<N;j++){
     const row=Math.floor(j/3),a=(j%3-1)*(row%2?-1:1),b=row-1;
     const x0=x+a*d+j*s.error,y0=y+b*d;
     const frame=[[-1,-1],[1,-1],[1,1],[-1,1],[-1,-1]].map(([u,v])=>[x0+u*s.field/2,y0+v*s.field/2,zAt(x0+u*s.field/2,y0+v*s.field/2)-.074]);
     m.line(frame,'return',{alpha:.96});
     for(const [u,v] of [...frame.slice(0,4),[x0,y0]]){
       m.ray(path(u,v),reach([u,v])?'electrons':'stopped',reach([u,v])?'台面':'视场外',{alpha:.8})
     }
     if(j<N-1){
       const k=j+1,R=Math.floor(k/3),a2=(k%3-1)*(R%2?-1:1);
       m.line([[x0,y0,zAt(x0,y0)],[x+a2*d+k*s.error,y+(R-1)*d,zAt(x+a2*d+k*s.error,y+(R-1)*d)]],'signal',{arrows:1})
     }
    }
    m.line(steps(-65,65,101,a=>add(C,[0,h*sin(a*deg),-h*cos(a*deg)])),'positive',{alpha:1});
    if(s.mode===3)for(let j=0;j<=15;j++){
      const a=T*j/15;
      m.line(steps(0,tau,80,t=>add(C,[6*cos(t),6*sin(t)*cos(a)+h*sin(a),6*sin(t)*sin(a)-h*cos(a)])),'positive',{alpha:.4})
    }
    m.chart('倾转与目标位置 · mm',[['相对 Y',steps(-65,65,101,a=>C[1]-y+h*sin(a*deg))],['最低余量',steps(-65,65,101,a=>s.wd-h*cos(a*deg)-6.03*abs(sin(a*deg)))]],'−65° → +65°',null,(s.tiltFace+65)/130);
    function texture(u,v){
      const [a,b]=toLocal([u,v]);
      if(hypot(a,b)>6||!on(s,'holder'))return .067;
      if(abs(a)<1.28&&abs(b)<1.22&&on(s,'stub'))return .22+.46*(abs(sin(a*PI/.35))<.21||abs(sin(b*PI/.35))<.21)+.41*gauss(hypot(a,b),.1);
      const t=Math.round(Math.atan2(b,a)*6/tau)*tau/6;
      return hypot(a-3.96*cos(t),b-3.96*sin(t))<1.16?.16:.58
    }
    m.image(s.mode===2?'九格蛇形拼接':'扫描视场',(u,v)=>{
      if(s.mode!==2)return texture(x+u*s.field*.5,y+v*s.field*.5);
      const row=clamp(Math.floor((v+1)*1.5),0,2),col=clamp(Math.floor((u+1)*1.5),0,2);
      const k=row*3+(row%2?2-col:col);
      return texture(x+u*1.5*d+k*s.error,y+v*1.5*d)
    },1);
    m.label('共心轴',add(C,[-7,0,0]),-1,'cradle','B');m.label('目标',p,1,'stub','beam');
    m.label('多孔台',map(4,0,1),1,'holder');m.label('正交导轨',[C[0]-3,-3,12.3],-1,'base');m.label('物镜',[-3,0,z0-1.7],-1,'lens');
    m.explain='台面先旋转后倾转，h 为目标高出倾转轴的距离。余量按半径 6.03 mm 圆盘与假想平面计算，只用于理解几何包络。拼接小图按理想步距裁边，逐格累积横向误差。'
   }
 });
 return {axes,axisNames,stageParts,table,geometry,objective}
})();
