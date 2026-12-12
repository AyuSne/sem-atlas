'use strict';
const LensTrain=(()=>{
 const {def,PI,tau,deg,clamp,sq,fix,steps,seq,cos,sin,sqrt,max,min,abs,hypot,add,mul,sub,unit,polar,on,offset,spot,part,rms,disk,exp,log,gauss,mean,solenoid}=Lab;
 // 中央筒的平滑电势台阶。用轴向二阶导数展开近轴电势。
 function einzel(s){
   const A=s.bias*1000*part(s,'center')*(1-s.loss),width=s.gap;
   function voltage(z){
     const x=(z+2.65)/width,y=(z-2.65)/width,p=Math.tanh(x),q=Math.tanh(y);
     const a=1-p*p,b=1-q*q;
     return [A*.5*(p-q),A*.5*(a-b)/width,A*(b*q-a*p)/(width*width)]
   }
   const start=voltage(-11)[0];
   const pot=p=>{const [x,y,z]=sub(p,offset(s,p[2])),[U,,d2]=voltage(z);return U-.25*(x*x+y*y)*d2};
   const V=z=>max(1,1000*s.energy+voltage(z)[0]-start);
   const f=(z,x,a)=>{
     const [U,d1,d2]=voltage(z);
     return -(a*d1*.5+x*d2*.25)/max(1,U-start+1000*s.energy)
   };
   // 近轴方程同时积分一条平行射线与一条从中心斜出的基射线。
   const h=22/440,B=[1,0,0,1],basis=[];
   for(let i=0;i<=440;i++){
     const z=-11+i*h;basis.push([z,...B,V(z)]);
     for(let j=0;j<4;j+=2){
       const u=B[j],a=B[j+1],v=f(z,u,a),u2=u+h*a*.5,a2=a+h*v*.5,b=f(z+h/2,u2,a2);
       const u3=u+h*a2*.5,a3=a+h*b*.5,c=f(z+h/2,u3,a3),u4=u+h*a3,a4=a+h*c,d=f(z+h,u4,a4);
       B[j]+=h*(a+2*a2+2*a3+a4)/6;
       B[j+1]+=h*(v+2*b+2*c+d)/6
     }
   }
   return {pot,basis,V}
 }
 def('einzel',{
   span:26,plane:1,shape:['gap','hole'],parts:[['inlet','入口筒'],['center','中间电极'],['outlet','出口筒'],['support','陶瓷支架']],
   params:[['bias','中间电极电势',-3,15,9,.25,'kV'],['energy','入口动能',4,25,10,.5,'keV'],['gap','电极间隔',.55,1.8,1.1,.05,'mm'],['hole','通孔半径',1.4,3,2,.1,'mm'],['radius','入射半径',.1,1.8,1.1,.05,'mm']],
   build(g,s){
     for(const [j,key] of ['inlet','center','outlet'].entries()){
       const z=5.3*(j-1),h=5.3-s.gap,r=s.hole;
       g.part(key,[0,0,(j-1)*3.4],()=>g.local(j===1?offset(s,z):[0,0,0],[0,0,1],g=>{
          g.ring(z,r,4.65,h,j===1?'gold':'steel');g.flange(z,r+.2,5.46,.53,'dark');
          for(const d of [-1,1]){
            g.torus(z+d*(h/2-.05),r+.14,.112,'bright');
            g.ring(z+d*h*.41,4.61,4.72,.11,'black')
          }
          if(j===1)g.rod([-4.8,0,z],[-8.2,0,z],.31,'copper')
       }))
     }
     g.part('support',[0,-4,0],()=>{
       for(const a of [0,PI,1.5*PI]){
         const [x,y]=polar(5,a,0);
         g.rod([x,y,-6.35],[x,y,6.35],.19,'ceramic');
         for(const z of [-2.65,2.65])g.ring(z,.18,.42,3.02,'ceramic',false,x,y)
       }
     })
   },
   run(m,s){
     const {pot,basis,V}=einzel(s);
     const atten=.5*(part(s,'inlet')+part(s,'outlet'));
     if(atten<1){
       // 邻筒缺失时仅保留相邻电极的边缘透镜作用。
       const ext=einzel({...s,bias:s.bias*atten});basis.splice(0,basis.length,...ext.basis);m.field=p=>({V:ext.pot(p),E:Lab.potentialField(ext.pot,p)})
     }else m.field=p=>({V:pot(p),E:Lab.potentialField(pot,p)});
     const last=basis.at(-1),hits=[],incoming=offset(s,-11);
     for(const [x,y] of disk(52,s.radius)){
       const path=[];let hit=false;
       for(let n=0;n<basis.length;n+=4){
         const [z,a,,b]=basis[n];
         const p=add([(x-incoming[0])*a-s.tilt/1000*b,(y-incoming[1])*a,z],offset(s,z));
         path.push(p);
         const idx=Math.round(z/5.3)+1,key=['inlet','center','outlet'][idx];
         if(key&&on(s,key)&&abs(z-(idx-1)*5.3)<(5.3-s.gap)/2&&hypot(...sub(p,idx===1?offset(s,z):[0,0,0]).slice(0,2))>s.hole){hit=true;break}
       }
       if(!hit)hits.push(path.at(-1));m.ray(path,hit?'stopped':'electrons',hit?'电极截获':'出射')
     }
     m.metric('出射斜率',last[2]*s.radius*1000,'mrad',2);
     m.metric('中段动能',basis[220][5]/1000,'keV');m.metric('出口动能',last[5]/1000,'keV');
     m.metric('出口束半径 RMS',hits.length?rms(hits):'截获','mm',3);
     if(m.fast)return;
     for(const z of [-2.65,2.65])for(const a of seq(12,i=>i*tau/12)){
        const path=steps(-1.52,1.52,42,t=>polar(1.23+.38*sq(t),a,z+t*s.gap*.77));
        if(s.bias*z<0)path.reverse();if(abs(basis[220][5]-1000*s.energy)>.1)m.line(path,'E',{arrows:1})
     }
     m.chart('电子动能 · keV',[['近轴动能',basis.map(p=>p[5]/1000)]],'−11 → +11 mm');
     m.chart('径向位置 · mm',[['外束射线',basis.map(p=>p[1]*s.radius)]],'沿光轴');
     m.dynamic=t=>{const u=basis[Math.round(t*440)][5];return [fix(u/1000)+' keV',fix(Lab.speed(u)/1e6)+' ×10⁶ m/s']};
     m.points=hits;spot(m,hits,.34);
     m.label('入口筒',[-3,1,-5.3],-1,'inlet');m.label('偏置电极',[4,.3,0],1,'center','beam');m.label('出口筒',[-3,1,5.3],-1,'outlet');
     m.label('陶瓷支撑',[5,0,-2.6],1,'support');
     m.explain='用双曲正切台阶和近轴二阶展开，积分两条基射线。近轴外电势仅示弯曲趋势。缺一端筒时按一半偏置估计，缺两端时取消聚焦。'
   }
 });
 // 在各薄透镜的主平面更新斜率，孔径处按实际坐标筛选。
 function column(layers,beam,opts={}){
   const start=opts.start??-13,end=opts.end??13,paths=[],passed=[],history=[],centers=[],s=opts.state||{};
   const reference={x:0,a:1,z:start};
   for(const l of layers){
     const d=l.z-reference.z;
     reference.x+=d*reference.a;reference.z=l.z;
     if(l.k){
       const old=reference.a;
       reference.a-=l.k*reference.x;
       centers.push({name:l.name,z:abs(reference.a)>1e-9?l.z-reference.x/reference.a:null,mag:abs(reference.a)>1e-9?old/reference.a:null})
     }
     history.push({name:l.name,z:l.z,width:[],slopes:[]})
   }
   for(const [x0,y0,a0,b0] of beam){
     let x=x0,y=y0,a=a0,b=b0,z=start,blocked=null;
     const line=[[x,y,z]];
     for(const [j,l] of layers.entries()){
       x+=(l.z-z)*a;y+=(l.z-z)*b;z=l.z;
       const c=l.center||offset(s,z),U=x-c[0],V=y-c[1];
       line.push([x,y,z]);
       history[j].width.push(hypot(x,y));
       if(l.gate!=null&&hypot(U,V)>l.gate){blocked=l.name;break}
       const k=l.k||0;
       a-=k*U;b-=k*V;
       if(l.kick)[a,b]=l.kick(x,y,a,b);
       history[j].slopes.push(hypot(a,b))
     }
     if(!blocked){
       x+=a*(end-z);y+=b*(end-z);
       line.push([x,y,end]);passed.push([x,y,end])
     }
     paths.push({line,blocked})
   }
   return {centers,history,paths,passed}
 }
 function cone(count,width,alpha){
    const r=Lab.random(40);
    return disk(count,alpha).map(([u,v])=>{const R=sqrt(r())*width,t=tau*r();return [R*cos(t),R*sin(t),u,v]})
 }
 const stages=[['c1','C1',-8],['c2','C2',-2],['c3','C3',3],['obj','物镜',9]];
 def('cascade',{
  span:31,plane:6.5,shape:['gate'],parts:[...stages.map(([k,t])=>[k,t]),['stop','束流光阑'],['screen','样品']],
  params:[...stages.map(([k,name],i)=>[k,name+' 焦度',0,.95,[.51,.64,.74,.58][i],.01,'mm⁻¹']),
     ['gate','孔径半径',.01,1.4,.64,.01,'mm'],['radius','源半径',1,90,18,1,'µm'],['div','发散半角',10,350,275,5,'mrad'],['current','入射电流',10,1000,450,10,'pA']],
  build(g,s){
    for(const [id,name,z] of stages)g.part(id,[0,0,z*.38],()=>g.local(offset(s,z),[0,0,1],g=>g.lens(z,id==='obj'?5.8:4.75,3.34,1.6)));
    g.part('stop',[3,0,2],()=>g.flange(6.5,s.gate,3.62,.36,'gold'));
    g.part('screen',[0,0,5],()=>g.plate(13.2,4))
  },
  run(m,s){
    const layers=stages.map(([id,name,z])=>({name,z,k:s[id]*part(s,id)*sq(1-s.loss)}));
    layers.splice(3,0,{name:'光阑',z:6.5,center:[0,0],gate:on(s,'stop')?s.gate:null});
    const res=column(layers,cone(160,s.radius/1000,s.div/1000),{state:s});
    const {passed,history,centers,paths}=res;
    const B=p=>layers.reduce((b,l)=>add(b,solenoid(sub(p,offset(s,l.z)),l.z,.76,130*sqrt(l.k||0))),[0,0,0]);
    m.field=p=>({B:B(p)});
    m.metric('探针电流',passed.length*s.current/paths.length,'pA',1);
    m.metric('样品面 RMS 半径',passed.length?rms(passed)*1000:'无透射','µm',2);
    m.metric('孔前 RMS 半径',sqrt(mean(history[3].width.map(sq))),'mm',3);
    m.metric('出射 RMS 半角',sqrt(mean(history[4].slopes.map(sq)))*1000,'mrad',1);
    if(m.fast)return;
    for(const [j,c] of centers.entries()){
     m.metric(c.name+' 共轭位置',c.z??'无穷远','mm');
     m.metric(c.name+' 横向倍率',c.mag??'无穷远','×');
     if(c.z&&c.z>-13&&c.z<13)m.line(Lab.ring(.17,c.z),'ideal')
    }
    for(const [i,{line,blocked}] of paths.entries())m.ray(line,blocked?'stopped':'electrons',blocked?'光阑截获':on(s,'screen')?'到达样品':'继续传播',{alpha:.29});
    for(const {name,z,k} of layers)if(k)for(const a of [0,PI]){
     m.line(steps(0,tau,60,t=>polar((2.6+2.35*cos(t))*sqrt(k/.74),a,z+sin(t)*2.05)),'B',{arrows:2})
    }
    const width=steps(-13,13,113,z=>{
      const arr=[];
      for(const {line} of paths)for(let i=1;i<line.length;i++)if(line[i-1][2]<=z&&line[i][2]>=z){
        const [x,y]=Lab.mix(line[i-1],line[i],(z-line[i-1][2])/(line[i][2]-line[i-1][2]));arr.push(x*x+y*y);break
      }
      return arr.length?sqrt(mean(arr)):null
    });
    m.chart('束腰 · 均方根半径 mm',[['轴向包络',width]],'源面 → 样品');
    m.points=passed;spot(m,on(s,'screen')?passed:[],.8);
    for(const [key,name,z] of stages)m.label(name,[4.1,0,z],1,key);
    m.label('交叉斑',[0,0,-13],-1,'','beam');m.label('束流光阑',[-2.5,0,6.5],-1,'stop');m.label('样品',[-3,0,13],-1,'screen');
    m.explain='焦度独立的近轴薄透镜。每级像的位置以当前镜片后自由传播为准，负倍率表示翻转。仅光阑截束，灰环为轴上共轭。磁场强度按焦度平方根示意。'
  }
 });
 return {einzel,column,cone}
})();
