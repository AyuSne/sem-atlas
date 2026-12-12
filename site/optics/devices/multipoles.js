'use strict';
const Poles=(()=>{
 const {def,PI,tau,deg,clamp,sq,fix,steps,seq,cos,sin,sqrt,max,min,abs,hypot,add,mul,sub,unit,polar,on,offset,spot,part,rms,disk,exp,log,gauss,mean}=Lab;
 function yoke(g,z,R,cut=g.cut){
   g.ring(z,R*.87,R,3.82,'steel',cut);
   for(const d of [-1,1]){g.flange(z+d*1.9,R*.82,R*1.04,.32,'dark',cut);g.torus(z+d*1.56,R,.073,'bright',cut)}
 }
 function poles(g,z,R,n,start=0,group=0,stride=1){
    for(let i=group;i<n;i+=stride){
      const a=start+i*tau/n,tip=R*.345,r=min(1.16,.29*R*PI*2/n);
      const color=stride===1?(i%2?'enamel':'wire'):group?'enamel':'wire';
      const axis=polar(1,a,0);
      g.local(polar(tip,a,z),axis,g=>{
        g.ring(.13,0,r*.67,.27,'bright',false);
        g.rod([0,0,.22],[0,0,r*.67],r*.67,'steel',32,r*.49);
        g.rod([0,0,r*.55],[0,0,R*.61],r*.5,'dark');
        for(const d of [.15,.49])g.ring(R*d,r*.46,r*.96,R*.034,'dark',false);
        for(let j=0;j<11;j++)g.torus(R*(.176+.028*j),r*.695,min(.013*R,.14*r),color,false);
        g.ring(R*.615,0,r*.73,.23,'black',false);g.ring(R*.643,0,r*.51,.16,'gold',false)
      })
    }
 }
 // 二维正规多极展开，n 为极对数。磁极沿方位 alpha 排列。
 function field(p,n,alpha,B0,r0,z=0){
   const [x,y,h]=p,a=Math.atan2(y,x);
   const b=B0*min(2.6,hypot(x,y)/r0)**(n-1)*gauss(h-z,1.18);
   return polar(b,n*alpha-(n-1)*a,0)
 }
 function arrows(m,fn,z,R,force=false){
   if(m.fast)return;
   const points=[];
   for(let j=-4;j<=4;j++)for(let i=-4;i<=4;i++){
    if(i*i+j*j>18)continue;
    const p=[i*R/4.2,j*R/4.2,z],f=fn(p);
    points.push([p,force?[f[1],-f[0],0]:f])
   }
   const mx=max(.00001,...points.map(([,v])=>hypot(...v)));
   for(const [p,v] of points)if(hypot(...v)>.001*mx){
     const step=mul(unit(v),R*.22*sqrt(hypot(...v)/mx));
     m.line([sub(p,mul(step,.5)),add(p,mul(step,.5))],force?'positive':'B',{arrows:1,alpha:.8})
   }
 }
 def('multipole',{
   span:25,plane:0,pitch:.74,shape:['n','alpha'],
   parts:[['array','多极绕组'],['yoke','回磁轭'],['sample','接收屏']],
   params:[['n','极数',['二极','四极','六极','八极','十极','十二极'],2],['alpha','磁极方位',0,90,0,1,'°'],['B0','参考场',-6,6,2,.1,'mT'],['radius','束半径',.3,2.3,1.84,.02,'mm'],['kv','束能',5,30,15,.5,'keV'],['what','箭头',['磁场','电子横向受力']]],
   build(g,s){
     g.part('yoke',[0,0,-3.4],()=>yoke(g,0,7.8));
     g.part('array',[0,0,2.8],()=>g.local(offset(s,0),[s.tilt/1000,0,1],g=>poles(g,0,7.8,2*(s.n+1),s.alpha*deg)));
     g.part('sample',[0,0,4],()=>g.plate(9.26,5.6))
   },
   run(m,s){
     const n=s.n+1,A=s.B0*part(s,'array')*(on(s,'yoke')?1:.28)*(1-s.loss);
     const B=p=>field(sub(p,offset(s,p[2])),n,s.alpha*deg,A,2);
     m.field=p=>({B:B(p)});
     const ends=[];
     for(const [i,[x,y]] of disk(88,s.radius).entries()){
       const tr=Charged.boris([x,y,-9],[0,0,1],s.kv*1000,m.field,p=>p[2]>=9?'出射':abs(p[2])<2&&hypot(p[0],p[1])>2.68?'磁极截获':hypot(...p)>11?'离窗':null,{step:.165,n:200});
       Charged.addTrack(m,tr,tr.end==='出射'?'electrons':'stopped','电子',{alpha:.32});
       if(tr.end==='出射')ends.push(tr.path.at(-1))
     }
     m.metric('参考场模',hypot(...B(add([2,0,0],offset(s,0)))),'mT',3);
     m.metric('半径加倍的场强比',A?2**s.n:'场为零','×',0);m.metric('落点 RMS',ends.length?rms(ends):'无落点','mm');
     if(m.fast)return;
     arrows(m,B,0,2.55,s.what);m.points=ends;
     m.chart('相对磁轴的横截面 · mT',[['磁场强度',steps(0,2.5,88,x=>hypot(...B(add([x,0,0],offset(s,0))))) ]],'半径 0 → 2.5 mm');
     spot(m,on(s,'sample')?ends:[],.12);
     m.label('回磁轭',[-6.8,-1,0],-1,'yoke');m.label(2*n+' 个磁极',polar(4.25,s.alpha*deg,0),1,'array');m.label('接收屏',[2.6,1,9],1,'sample');
     m.explain='孔内采用纯多极横场，轴向包络为高斯。外部按参考半径 2.6 倍截顶，未求解真实磁芯边界。箭头长度按平方根压缩。轨迹用相对论动量推进。'
   }
 });
 def('stigmator',{
   span:26,plane:7.3,pitch:.57,shape:[],
   parts:[['X','X 组四极磁铁'],['Y','Y 组四极磁铁'],['yoke','回磁轭'],['lens','物镜'],['screen','样品']],
   params:[['X','Stigma X',-3,3,-.5,.0001],['Y','Stigma Y',-3,3,.35,.0001],['focus','离焦',-3,3,0,.05,'mm'],['amp','原始像散幅值',0,3,2,.05],['alpha','原始主轴',0,180,22.5,.5,'°'],['what','场箭头',['磁场','电子横向受力'],1],['view','样品',['微球','细线','沟槽']]],
   presets:[['欠焦',{focus:-1.8}],['过焦',{focus:1.8}],['精确补偿',s=>({X:+(-s.amp*cos(2*s.alpha*deg)).toFixed(4),Y:+(-s.amp*sin(2*s.alpha*deg)).toFixed(4),focus:0})]],
   build(g,s){
     g.part('yoke',[0,0,-1],()=>yoke(g,-3,7.04));
     for(let j=0;j<2;j++)g.part(j?'Y':'X',[0,0,j?4:-4],()=>g.local(offset(s,-3),[s.tilt/1000,0,1],g=>poles(g,-3,7.04,8,PI*.25,j,2)));
     g.part('lens',[0,0,3],()=>g.lens(1.44,4.85,3.24,1.86));
     g.part('screen',[0,0,5],()=>g.plate(8.24,4.6))
   },
   run(m,s){
    const a=2*s.alpha*deg,mag=(on(s,'yoke')?1:.25)*(1-s.loss);
    const X=s.X*part(s,'X')*mag,Y=s.Y*part(s,'Y')*mag;
    const u=X+s.amp*cos(a),v=Y+s.amp*sin(a),R=hypot(u,v),theta=Math.atan2(v,u)/2;
    const B=p=>{
      const d=sub(p,offset(s,p[2]));
      return add(field(d,2,PI/4,X,2,-3),field(d,2,PI/2,Y,2,-3))
    };
    m.field=p=>({B:B(p)});
    const hits=[],first=[],second=[];
    const D=6.56,F=part(s,'lens');
    for(const [x,y] of disk(164,1.53)){
      const [dx,dy]=sub([x,y],offset(s,-3));
      const qx=(X*dx+Y*dy)*.022,qy=(Y*dx-X*dy)*.022;
      const endZ=8,tx=(1-F)*x+F*.129*(s.focus*x+u*dx+v*dy),ty=(1-F)*y+F*.129*(s.focus*y+v*dx-u*dy);
      const pole=[x+qx,y+qy,1.44],end=[tx,ty,endZ];hits.push(end);
      m.ray([[x,y,-10],[x,y,-3],pole,end],'electrons',on(s,'screen')?'样品':'出射',{alpha:.26});
      first.push(sq(tx*cos(theta)+ty*sin(theta)));second.push(sq(ty*cos(theta)-tx*sin(theta)))
    }
    m.metric('剩余像散',R,'',3);m.metric('主轴方位',R>.0005?theta/deg:'已补偿','°',1);
    m.metric('第一主轴 RMS',sqrt(mean(first)),'mm',3);m.metric('正交分量 RMS',sqrt(mean(second)),'mm',3);
    m.metric('样品面 RMS',rms(hits),'mm',3);
    if(m.fast)return;
    arrows(m,B,-3,2.35,s.what);
    for(const side of [-1,1]){
      const z=1.44+D/(1-.129*(s.focus+side*R));
      if(F&&z<12)m.line(Lab.ring(.56,z),side<0?'B':'signal',{alpha:1})
    }
    m.chart('扫焦 · 两主轴相对宽度',[['第一主轴',steps(-3,3,100,t=>abs(t+R))],['第二主轴',steps(-3,3,100,t=>abs(t-R))]],'欠焦 → 过焦',null,(s.focus+3)/6);
    m.points=hits;spot(m,on(s,'screen')?hits:[],.49,s.view,'焦面扫描图');
    m.label('X 组 · 铜色',polar(4.2,PI/4,-3),1,'X');m.label('Y 组 · 蓝色',[-4.2,0,-3],-1,'Y');
    m.label('物镜',[3.54,0,1.5],1,'lens');m.label('样品面',[-2.31,1,8],-1,'screen');
    m.explain='正交补偿按二倍角相加。线焦环由一阶主平面估计，形状按横向系数放大。确认补偿前，需同时检查两个焦面及透镜状态。'
   }
 });
 return {field,poles,yoke,arrows}
})();
