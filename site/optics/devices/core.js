'use strict';
const Lab=(()=>{
 const D={},PI=Math.PI,tau=2*PI,deg=PI/180;
 const {min,max,hypot,sqrt,abs,cos,sin,exp,log,pow,atan2}=Math;
 const clamp=(x,lo=0,hi=1)=>max(lo,min(hi,x));
 const sq=x=>x*x,lerp=(x,y,t)=>x+t*(y-x);
 const seq=(n,f=i=>i)=>Array.from({length:n},(_,i)=>f(i,n>1?i/(n-1):0));
 const steps=(a,b,n,f)=>seq(n,(_,u)=>f(lerp(a,b,u),u));
 const fix=(v,n=2)=>!Number.isFinite(v)?'范围外':Math.abs(v)<1e-14?'0':Math.abs(v)>=1e6||Math.abs(v)<10**(-n)?v.toExponential(2):v.toFixed(n);
 const random=s=>()=>((s=(Math.imul(1664525,s)+1013904223)>>>0)/4294967296);
 const noise=(x,y,k=0)=>{const v=sin(18.219*x+31.77*y+k*15.8)*11123;return v-Math.floor(v)-.5};
 const gauss=(t,w=1)=>exp(-.5*sq(t/max(1e-10,w)));
 const gaussian=r=>sqrt(-2*log(max(1e-12,1-r())))*sin(tau*r());
 const norm=v=>hypot(...v);
 const add=(a,b)=>a.map((x,i)=>x+b[i]);
 const mul=(a,k)=>a.map(x=>x*k);
 const sub=(a,b)=>a.map((x,i)=>x-b[i]);
 const mix=(a,b,t)=>a.map((x,i)=>lerp(x,b[i],t));
 const unit=v=>mul(v,1/(norm(v)||1));
 const dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0);
 const cross=([a,b,c],[x,y,z])=>[b*z-c*y,c*x-a*z,a*y-b*x];
 const polar=(r,t,z)=>[r*cos(t),r*sin(t),z];
 const ring=(r,z,n=72)=>steps(0,tau,n+1,t=>polar(r,t,z));
 const interp=(path,t)=>{
   if(!path.length)return [0,0,0];
   if(path.length===1)return path[0];
   const p=clamp(t)*(path.length-1),i=min(path.length-2,Math.floor(p));
   return mix(path[i],path[i+1],p-i);
 };
 const mean=a=>a.reduce((s,v)=>s+v,0)/max(1,a.length);
 const disk=(n,r=1)=>seq(n,i=>polar(r*sqrt((i+.5)/n),2.3999632297*i,0));
 const rms=(a,k=2)=>sqrt(mean(a.map(p=>p.slice(0,k).reduce((v,x)=>v+x*x,0))));
 const speed=ev=>299792458*sqrt(max(0,1-(1+max(0,ev)/510999)**-2));
 const lambda=kV=>1.22643/sqrt(kV*1000*(1+kV/1022));
 // 光轴为 +z，屏幕向右为 +x，朝观察者为 +y。场分量为 V/mm 与 mT。
 function solenoid([x,y,z],z0,w,B){
   const p=(z-z0)/w,L=1/(1+p*p),f=B*p*L*L/w;
   return [x*f,y*f,B*L]
 }
 function potentialField(fn,p,h=.002){
   return [0,1,2].map(k=>{const a=p.slice(),b=p.slice();a[k]-=h;b[k]+=h;return (fn(a)-fn(b))/(2*h)})
 }
 function def(id,opt){
   if(D[id]||!equipment[id])throw Error('设备注册 '+id);
   const parts=opt.parts.map(([key,name])=>({key,name}));
   const params=opt.params.map(([key,label,lo,hi,value,step=1,unit='',visible])=>{
     if(Array.isArray(lo))return {key,label,items:lo,lo:0,hi:lo.length-1,value:hi??0,step:1,unit:'',visible:value};
     return {key,label,lo,hi,value,step,unit,visible}
   });
   const defaults=Object.fromEntries(params.map(p=>[p.key,p.value]));
   D[id]={span:26,yaw:.30,pitch:.29,plane:0,scale:1,duration:9,...equipment[id],...opt,params,parts,defaults}
 }
 const on=(s,id)=>!s.off?.includes(id);
 const offset=(s,z)=>[(s.dx||0)+(s.tilt||0)*.001*z,s.dy||0,0];
 const initial=spec=>({...spec.defaults,dx:0,dy:0,tilt:0,loss:0,off:[],magnify:1});
 class Result{
  constructor(spec,s,fast){
    this.spec=spec;this.s=s;this.fast=fast;this.tracks=[];this.flux=[];this.notes=[];this.values=[];this.counts={};
    this.span=spec.span;this.units='mm';this.center=[0,0,0];this.scale=spec.scale;
    this.field=null;this.fieldName={E:'电场',B:'磁场',V:'电势',P:'压强',N:'相对密度',I:'相对信号',H:'高度',T:'温度'};
    this.fieldUnit={E:'V/mm',B:'mT',V:'V',P:'Pa',N:'',I:'',H:'mm',T:'K'};
    this.time=spec.time||'传播进度';this.explain='';this.charts=[];this.images=[];
  }
  ray(path,type='electrons',dest='通过',opts={}){
    if(!path||path.length<2)return;
    if(dest)this.counts[dest]=(this.counts[dest]||0)+1;
    if(!this.fast)this.tracks.push({path,type,dest,...opts})
  }
  line(path,type='B',opts={}){
    if(!this.fast&&path.length>=2)this.flux.push({path,type,...opts})
  }
  label(name,point,side=1,key='',tint=''){
   if(!this.fast&&on(this.s,key))this.notes.push({name,point,side,key,tint})
  }
  metric(label,value,unit='',digits=2){
   this.values.push({label,value,unit,digits})
  }
  chart(title,series,xlabel='',range=null,mark=null){
   if(!this.fast)this.charts.push({title,series,xlabel,range,mark})
  }
  image(title,func,ratio=1.4){
   if(!this.fast)this.images.push({title,func,ratio})
  }
 }
 function solve(spec,s,fast=false){
   const m=new Result(spec,s,fast);
   spec.run(m,s);
   if(!m.nm&&(s.dx||s.dy||s.tilt)){
     const L=m.span*.4;
     m.line([[0,0,-L],[0,0,L]],'ideal',{alpha:.9});
     const a=offset(s,-L),b=offset(s,L);
     m.line([[a[0],a[1],-L],[b[0],b[1],L]],'positive',{alpha:1,arrows:2});
     m.metric('装配轴下端偏移',norm(b),'mm',3)
   }
   return m
 }
 function value(v){return typeof v.value==='number'?fix(v.value,v.digits)+(v.unit?' '+v.unit:''):v.value}
 const part=(s,key)=>on(s,key)?1:0;
 // 空间权重与亮度图均来自同一次轨迹计算的末端坐标。
 const phantom=(x,y,kind=0)=>{
   if(kind===1)return .09+.72*(.5+.5*sin(x*56))*(.74+.2*cos(y*11));
   if(kind===2)return .16+.7*Number(abs(x-.09*sin(9*y))<.26);
   const a=x*2.55,b=y*1.95,ix=Math.round(a),iy=Math.round(b);
   const u=a-ix-.09*noise(ix,iy),v=b-iy-.13*noise(ix,iy,3);
   const r=.34+.18*noise(ix,iy,8),d=hypot(u,v)/r;
   if(d>1)return .14+.035*cos(26*x+y*3);
   return .48+.32*sqrt(1-d*d)-.19*u/r-.2*v/r+.2*gauss(d-.94,.04);
 };
 function spot(m,pts,k=1,kind=0,title='探针卷积',level=1){
   if(m.fast)return;
   const center=[mean(pts.map(p=>p[0])),mean(pts.map(p=>p[1]))];
   const subset=pts.filter((_,i)=>i%max(1,Math.ceil(pts.length/24))===0);
   m.image(title,(x,y)=>{
     if(!subset.length)return 0;
     let v=0;for(const p of subset)v+=phantom(x+k*(p[0]-center[0]),y+k*(p[1]-center[1]),kind);
     return v/subset.length*level+.024*noise(x,y)
   });
 }
 function raysAt(m,a,z,kind=''){
  const out=[];
  for(const r of m.tracks){
   if(kind&&r.type!==kind)continue;
   for(let i=1;i<r.path.length;i++){
     const u=r.path[i-1],v=r.path[i];
     if((u[a]<z&&v[a]>=z)||(u[a]>z&&v[a]<=z)||(i===1&&u[a]===z&&v[a]!==z)){
       const pt=mix(u,v,(z-u[a])/(v[a]-u[a]));
       out.push({pt,type:r.type,source:r,index:i})
     }
   }
  }
  return out
 }
 return {D,PI,tau,deg,min,max,hypot,sqrt,abs,cos,sin,exp,log,pow,atan2,clamp,sq,lerp,seq,steps,fix,random,noise,gauss,gaussian,norm,add,mul,sub,mix,unit,dot,cross,polar,ring,interp,mean,disk,rms,speed,lambda,solenoid,potentialField,def,on,offset,initial,solve,value,part,phantom,spot,raysAt,Result}
})();
