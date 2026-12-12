'use strict';
(()=>{
 const {def,PI,tau,deg,clamp,sq,fix,steps,seq,cos,sin,sqrt,max,min,abs,hypot,add,mul,sub,unit,polar,on,offset,spot,part,rms,disk,exp,log,gauss,mean,lerp,random}=Lab;
 const colors=['chip','enamel','gold','violet','sensor','steel','amber','copper'];
 const names=['全部求和','右减左','前减后','高仰角','低仰角','逐区显示'];
 function segments(s){
   const n=[1,2,4,8][s.kind],mid=(s.inner+s.outer)/2;
   return seq(n,i=>{
    const a=s.kind===1?i?mid:s.inner:s.inner,b=s.kind===1?i?s.outer:mid:s.outer;
    const start=n<4?0:tau*(i-.5)/n,end=n<4?tau:tau*(i+.5)/n;
    return {i,a,b,start,end,t:(start+end)/2}
   })
 }
 def('annular',{
   span:29,plane:0,pitch:-.47,yaw:.14,shape:['inner','outer','distance','kind','tiltFace','az'],
   parts:[['sensor','分段硅片'],['case','环形支架'],['sample','双相样品'],['cable','读出引线']],
   params:[['kind','硅片结构',['单环','内外双环','四象限','八扇区'],2],['inner','通孔半径',.55,2.45,1.35,.05,'mm'],['outer','外缘半径',3,6.8,5.9,.1,'mm'],['distance','接收高度',2,10,5.5,.1,'mm'],['tiltFace','局部坡度',-55,55,28,1,'°'],['az','坡面方位',-180,180,0,5,'°'],['yield','材料产额差',0,.7,.32,.01],['output','组合方式',names,0],['response','右路灵敏度',.5,1.5,1,.05,'×']],
   presets:[['坡向右',{kind:2,tiltFace:32,az:0}],['坡向左',{kind:2,tiltFace:-32,az:0}],['相减',{kind:2,output:1}]],
   build(g,s){
     const Z=4-s.distance,c=offset(s,Z);
     g.part('case',[0,0,-3.1],()=>g.local(c,null,g=>{
       g.flange(Z-.42,s.outer+.04,s.outer+1.29,.97);
       g.ring(Z-.55,s.inner-.2,s.inner,.94,'bright',false);
       g.ring(Z-.65,s.inner,s.outer,.31,'dark',g.cut?1.77:0);
       g.box([s.outer+2,0,Z-.46],[2.91,2.17,1.11],'steel',.12)
     }));
     g.part('sensor',[0,0,2.22],()=>g.local(c,null,g=>{
       for(const {i,a,b,start,end,t} of segments(s)){
         const inner=a+.056,outer=b-.036,delta=s.kind<2?.002:.016;
         const shape=new THREE.Shape();
         shape.absarc(0,0,outer,start+delta,end-delta,false);shape.absarc(0,0,inner,end-delta,start+delta,true);shape.closePath();
         g.mesh('sector'+[i,a,b,start,end],()=>new THREE.ExtrudeGeometry(shape,{depth:.34,bevelSize:.027,bevelThickness:.025,bevelSegments:2,curveSegments:48}),colors[i],[0,0,Z-.32]);
         for(const f of [.91,.96]){
           const R=lerp(a,b,f);
           g.tube(steps(start+delta+.012,end-delta-.012,35,u=>polar(R,u,Z+.05)),.019,'gold',5)
         }
         g.ball(polar((a+b)*.5,t,Z+.08),.11,'gold')
       }
     }));
     g.part('sample',[0,0,4],()=>{
       g.plate(5.4,4.53);
       g.local([0,0,4],[cos(s.az*deg)*sin(s.tiltFace*deg),sin(s.az*deg)*sin(s.tiltFace*deg),cos(s.tiltFace*deg)],g=>{
        for(const d of [-1,1])g.box([0,d*1.01,.15],[3.9,1.99,.31],d>0?'dark':'bright',.05)
       })
     });
     g.part('cable',[3.2,0,0],()=>{
       for(const {i,t} of segments(s)){
        const p=polar(s.outer,t,Z-.42),j=i*.105;
        g.tube([p,[p[0],p[1],Z-1-j],[s.outer-1,1.2-j,Z-1.35-j],[s.outer+1,.62-j,Z-1.28],[10.5,.58-j,Z-.6]],.05,'wire')
       }
     })
   },
   run(m,s){
     const Z=4-s.distance,shift=offset(s,Z),A=s.tiltFace*deg,T=s.az*deg,dx=cos(T),dy=sin(T);
     const parts=segments(s),bins=parts.map(()=>0),n=360;
     const enable=on(s,'sensor')&&on(s,'sample');
     const proj=(phi,a)=>max(0,cos(A)*cos(a)+sin(A)*sin(a)*cos(phi-T));
     const gain=i=>on(s,'cable')&&on(s,'sensor')?(1-s.loss)*(parts.length>2&&cos(parts[i].t)>.6?s.response:1):0;
     if(on(s,'sample'))Collectors.primary(m,0,0,4,-11.6);
     let missed=0,hi=0,lo=0;
     const hits=[];
     for(let i=0;i<n&&on(s,'sample');i++){
       const phi=i*2.399963,w=(i+.5)/n,a=Math.acos(1-w);
       const r=s.distance*Math.tan(a);
       const [u,v]=polar(r,phi,0),x=u-shift[0],y=v-shift[1],t=(Math.atan2(y,x)+tau)%tau;
       const R=hypot(x,y);
       const j=s.kind===1?+(R>(s.inner+s.outer)/2):Math.floor(t/tau*bins.length+.5)%bins.length;
       if(!enable||R<s.inner||R>s.outer||proj(phi,a)<.001){missed++;continue}
       const val=gain(j)*proj(phi,a);
       bins[j]+=val;if(R<(s.inner+s.outer)/2)hi+=val;else lo+=val;
       hits.push([x,y]);m.ray([[0,0,4],[u,v,Z]],'secondary','区 '+(j+1),{alpha:.4})
     }
     for(let j=0;j<12;j++){
       const t=j*tau/12;
       m.line([[0,0,4],polar(s.inner,t,Z)],'ideal');m.line([[0,0,4],polar(s.outer,t,Z)],'B',{alpha:.29})
     }
     const sum=bins.reduce((a,b)=>a+b,0),X=parts.reduce((q,p)=>q+bins[p.i]*cos(p.t),0),Y=parts.reduce((q,p)=>q+bins[p.i]*sin(p.t),0);
     m.counts['未接收']=missed;
     m.field=([x,y,z])=>({I:enable?proj(Math.atan2(y,x),Math.atan2(hypot(x,y),abs(4-z)))*s.distance**2/(sq(x)+sq(y)+sq(4-z)+.1):0});
     m.metric('加权总量',sum,'',1);m.metric('方向差 X',parts.length>2?X:0,'',2);m.metric('方向差 Y',parts.length>2?Y:0,'',2);
     m.metric('内侧 / 外侧',fix(hi,1)+' / '+fix(lo,1));
     if(m.fast)return;
     m.chart('分区相对读数',[['各通道',bins]],'1 → '+bins.length,[0,max(1,...bins)*1.06]);
     const view=(x,y,j)=>{
       const u=x-.11*cos(7*y),v=y-.13*sin(x);
       const phase=.5+(y>0?.5:-.5)*s.yield;
       const form=1.82*(u*dx+v*dy)*gauss(u*dx+v*dy,.28)*sin(A);
       const geom=clamp((s.outer/hypot(s.outer,s.distance)-s.inner/hypot(s.inner,s.distance))*1.45);
       if(!enable||!on(s,'cable')||!sum)return 0;
       if(j!=null)return phase*geom*gain(j)*(1+form*cos(parts[j].t-T));
       if(s.output===1||s.output===2)return .5+(parts.length>2?.86*form*(s.output===1?dx:dy):0)+(s.output===1&&parts.length>2?(s.response-1)*.23:0);
       return geom*(phase+(s.output===3?.05:s.output===4?.64:.08)*form)*(1-s.loss)
     };
     m.image(names[s.output],(x,y)=>view(x,y));m.points=hits;
     for(const j of bins.keys())m.image('分区 '+(j+1)+' · '+fix(bins[j],1),(x,y)=>view(x,y,j));
     m.label('中心通孔',[s.inner,0,Z],-1,'case');m.label('硅片',[s.outer*.72,0,Z],1,'sensor');m.label('引线',[9.4,.22,Z-.7],1,'cable');
     m.label('坡面',[-1,0,4],-1,'sample');
     m.explain='按出射半球等立体角取 360 个方向，余弦加权后得到相对量。落点按内外半径分开计数。左右和前后方向差要求分段读出。分图用同一合成表面估计方向与材料反差。'
   }
 });
})();
