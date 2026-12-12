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

'use strict';
const Survey=(()=>{
 const {seq,min,max,clamp,hypot,sub,mul,add,norm,mix,unit}=Lab;
 const scalar=x=>Array.isArray(x)?norm(x):(x??null);
 function volume(model,key,n=17){
   const span=model.span*.80,side=n*n,step=span/(n-1);
   const grid=new Float64Array(n**3),coords=[],offset=model.center;
   let lo=Infinity,hi=-Infinity;
   for(let i=0;i<grid.length;i++){
     const p=add(offset,[i%n,Math.floor(i/n)%n,Math.floor(i/side)].map(k=>k*step-span/2));
     coords.push(p);
     const raw=scalar(model.field(p)[key]),value=Number.isFinite(raw)?raw:NaN;
     grid[i]=value;if(!Number.isFinite(value))continue;lo=min(lo,value);hi=max(hi,value)
   }
   return {lo,hi,grid,coords,n,side}
 }
 // 将每格分解为共用体对角线的六个四面体，按同一边线性插值得到等值面。
 function surface(vol,level){
  const {grid,coords,n,side}=vol;
  const offsets=[0,1,n+1,n,side,side+1,side+n+1,side+n];
  const tets=[[0,1,2,6],[0,2,3,6],[0,3,7,6],[0,7,4,6],[0,4,5,6],[0,5,1,6]];
  const points=[];
  for(let z=0;z<n-1;z++)for(let y=0;y<n-1;y++)for(let x=0;x<n-1;x++){
    const base=x+y*n+z*side;
    let hot=0;for(const d of offsets)if(grid[base+d]>level)hot++;
    if(!hot||hot===8)continue;
    const cut=(i,j)=>mix(coords[i],coords[j],(level-grid[i])/(grid[j]-grid[i]));
    for(const t of tets){
      if(t.some(v=>!Number.isFinite(grid[base+offsets[v]])))continue;
      const a=[],b=[];
      for(const v of t){const i=base+offsets[v];(grid[i]>level?a:b).push(i)}
      if(!a.length||!b.length)continue;
      if(a.length===2){
        const p=cut(a[0],b[0]),q=cut(a[0],b[1]),r=cut(a[1],b[0]),s=cut(a[1],b[1]);
        points.push(...p,...q,...r,...r,...q,...s)
      }else{
        const [o,tri]=a.length===1?[a[0],b]:[b[0],a];
        for(const v of tri)points.push(...cut(o,v))
      }
    }
  }
  return points
 }
 const sliceAxes=axis=>[[1,2],[0,2],[0,1]][axis];
 function section(m,axis,at,n=41){
   const [u,v]=sliceAxes(axis),range=m.span*.36,center=m.center;
   const plane=center[axis]+at,pts=Lab.raysAt(m,axis,plane);
   const hits=pts.map(t=>[t.pt[u]-center[u],t.pt[v]-center[v],t.type]);
   const field=seq(n,(_,j)=>seq(n,(_,i)=>{
      const p=center.slice();p[axis]=plane;
      p[u]+=(i-.5)*range*2;p[v]+=(j-.5)*range*2;
      return m.field(p)
   }));
   return {axis,plane,range,field,hits}
 }
 function follow(m,index,t){
   const r=m.tracks[clamp(index,0,m.tracks.length-1)];
   if(!r)return;
   const path=r.path,u=Lab.interp(path,t);
   let ahead=Lab.interp(path,min(1,t+.018)),dir=sub(ahead,u);
   if(norm(dir)<1e-9)dir=sub(u,Lab.interp(path,max(t-.018,0)));
   if(norm(dir)<1e-9)dir=[0,0,1];
   const fields=m.field(u),direction=unit(dir);
   const energy=r.energy?.[Math.round(clamp(t)*(r.energy.length-1))],speed=r.speed??(energy==null?null:Lab.speed(energy));
   const forces=[];
   if(speed!=null&&['electrons','secondary','return','signal','stopped'].includes(r.type)){
     // 电磁场分别为 V/mm 和 mT，力以 pN 显示。
     const e=mul(fields.E||[0,0,0],-1.602176634e-4);
     const b=mul(Lab.cross(direction,fields.B||[0,0,0]),-1.602176634e-10*speed);
     if(fields.E)forces.push(['电场力',e,'E']);
     if(fields.B)forces.push(['磁场力',b,'B']);
     if(forces.length===2)forces.push(['合力',add(e,b),'positive'])
   }
   return {r,u,dir:direction,fields,forces,speed,energy}
 }
 function scan(spec,s,key,metric){
    const label=Lab.solve(spec,s).values[metric]?.label;
    const p=spec.params.find(p=>p.key===key),length=Math.round((p.hi-p.lo)/p.step);
    return seq(min(length+1,33),(_,t)=>{
     const val=+(p.lo+Math.round(length*t)*p.step).toFixed(8);
     const patch={...s,[key]:val};
     let result=Lab.solve(spec,patch,true).values.find(a=>a.label===label);
     result??=Lab.solve(spec,patch).values.find(a=>a.label===label);
     return [val,result?.value??null]
    })
 }
 return {volume,surface,section,sliceAxes,follow,scan,scalar};
})();

'use strict';
// 以毫米建模。在根节点一次性把 +z 下游换到场景的竖直向下。
const Machine=(()=>{
 const T=THREE;
 const {PI,tau,deg,clamp,polar,sin,cos,seq,steps,max,min,norm,add,mul,unit,sub,on}=Lab;
 const palette={steel:'#8b9fb7',bright:'#c9dbe6',dark:'#475b72',black:'#263448',wire:'#ff9a48',copper:'#db6827',gold:'#ffc266',ceramic:'#f3ebd4',glass:'#74c8ed',chip:'#2b9589',enamel:'#448cd6',sensor:'#42bca6',amber:'#edac56',ink:'#192636',red:'#d25241',violet:'#8882d5',rubber:'#23313c',gas:'#b0d6db'};
 const Z=new T.Vector3(0,0,1),V=p=>new T.Vector3(...p);
 const finish=(key,clip)=>{
   const color=palette[key]||key;
   const mat=new T.MeshPhongMaterial({color,shininess:65,specular:0x526577,side:T.DoubleSide,clippingPlanes:clip});
   mat.userData.alpha=key==='glass'?.24:key==='gas'?.11:1;
   mat.onBeforeCompile=shader=>{
     shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
       vec3 refl=reflect(vec3(0.,0.,-1.),normal);
       float k=refl.x-.21*refl.y;
       float broad=.48*exp(-pow(abs((k+.13)*3.2),2.))+.36*exp(-pow(abs((k-.65)*4.3),2.));
       float strip=.53*exp(-pow(abs((k+.48)*15.),2.))+.45*exp(-pow(abs((k-.27)*11.),2.));
       float edge=pow(1.-abs(normal.z),3.);
       outgoingLight=outgoingLight*.83+diffuseColor.rgb*(broad+strip)*smoothstep(-.46,.38,refl.z)+vec3(.10,.13,.17)*edge;
       #include <opaque_fragment>`)
   };
   return mat
 };
 class Rig{
  constructor(m,cut,clip,previous){
   this.previous=previous;
   this.m=m;this.s=m.s;this.cut=cut;this.clip=clip;this.root=new T.Group();
   this.group=this.root;this.parts=[];this.materials=new Map();this.geos=new Map();this.movers=[];
   this.base=this.root;
  }
  part(key,delta,fn){
    if(!on(this.s,key))return;
    const old=this.group,node=new T.Group();node.name=key;
    old.add(node);this.parts.push({node,key,delta});this.group=node;
    fn(this);this.group=old
  }
  local(center,axis,fn){
    const old=this.group,node=new T.Group();old.add(node);
    node.position.copy(V(center));
    if(axis)node.quaternion.setFromUnitVectors(Z,V(axis).normalize());
    this.group=node;fn(this,node);this.group=old;return node
  }
  move(node,fn){this.movers.push({node,fn});return node}
  mesh(id,make,key,p=[0,0,0]){
   if(!this.materials.has(key)){
      this.materials.set(key,this.previous?.materials.get(key)||finish(key,this.clip));
      this.previous?.materials.delete(key)
   }
   if(!this.geos.has(id)){
      this.geos.set(id,this.previous?.geos.get(id)||make());
      this.previous?.geos.delete(id)
   }
   const mesh=new T.Mesh(this.geos.get(id),this.materials.get(key));
   mesh.position.copy(V(p));this.group.add(mesh);return mesh
  }
  box(p,size,key,bevel=0){
   const [w,h,d]=size,r=min(w*.44,h*.44,d*.44,bevel);
   if(!r){const b=this.mesh('box',()=>new T.BoxGeometry(),key,p);b.scale.set(...size);return b}
   return this.mesh('bevel'+[...size,r],()=>{
    const shape=new T.Shape();
    const a=.5*w-r,b=.5*h-r;
    shape.moveTo(-a,-b);shape.lineTo(a,-b);shape.lineTo(a,b);shape.lineTo(-a,b);shape.closePath();
    return new T.ExtrudeGeometry(shape,{depth:d-2*r,bevelSize:r,bevelThickness:r,bevelSegments:2}).translate(0,0,-d/2+r)
   },key,p)
  }
  ball(p,r,key){
    const a=this.mesh('ball',()=>new T.SphereGeometry(1,20,12),key,p);a.scale.setScalar(r);return a
  }
  rod(a,b,r,key,n=24,r2=r){
    const v=sub(b,a),l=norm(v)||1e-6;
    const m=this.mesh('rod'+[n,r2/r],()=>new T.CylinderGeometry(r2/r,1,1,n).rotateX(PI/2),key,mul(add(a,b),.5));
    m.scale.set(r,r,l);m.quaternion.setFromUnitVectors(Z,V(v).normalize());return m
  }
  tube(path,r,key,n=9){
    return this.mesh('tube'+r+','+n+','+path.join(','),()=>new T.TubeGeometry(new T.CatmullRomCurve3(path.map(V)),max(12,path.length*2),r,n,false),key)
  }
  // 车削径向截面。缺口朝向观察者，端面由截面三角化封闭。
  lathe(profile,key,cut=this.cut,center=[0,0,0],n=72){
    const gap=cut===true?1.09:cut||0,start=PI/2+gap,end=tau-2*gap;
    return this.mesh('lathe'+[gap,n,profile],()=>{
      const verts=[],normals=[],indices=[];
      function vertex(x,y,z,nx,ny,nz){verts.push(x,y,z);normals.push(nx,ny,nz)}
      for(let j=0;j<profile.length;j++){
        const [r,z]=profile[j],[r1,z1]=profile[(j+1)%profile.length];
        const dr=r1-r,dz=z1-z,L=Math.hypot(dr,dz);
        if(!L)continue;
        for(let i=0;i<=n;i++){
          const a=start+end*i/n,c=cos(a),s=sin(a),k=verts.length/3;
          vertex(c*r,s*r,z,c*dz/L,s*dz/L,-dr/L);
          vertex(c*r1,s*r1,z1,c*dz/L,s*dz/L,-dr/L);
          if(i<n)indices.push(k,k+2,k+1,k+2,k+3,k+1)
        }
      }
      if(gap){
        const faces=T.ShapeUtils.triangulateShape(profile.map(p=>new T.Vector2(...p)),[]);
        for(const a of [start,start+end])for(const f of faces){
          for(const i of f){
            const [r,z]=profile[i];indices.push(verts.length/3);
            vertex(cos(a)*r,sin(a)*r,z,sin(a),-cos(a),0)
          }
        }
      }
      const geo=new T.BufferGeometry();
      geo.setAttribute('position',new T.Float32BufferAttribute(verts,3));geo.setAttribute('normal',new T.Float32BufferAttribute(normals,3));geo.setIndex(indices);return geo
    },key,center)
  }
  ring(z,r,R,h,key,cut=this.cut,x=0,y=0){
    r=max(0,r);R=max(r+.0001,R);
    const b=min((R-r)*.22,h*.2,.055),H=h*.5;
    return this.lathe([[r+b,-H],[R-b,-H],[R,-H+b],[R,H-b],[R-b,H],[r+b,H],[r,H-b],[r,-H+b]],key,cut,[x,y,z])
  }
  torus(z,R,r,key,cut=this.cut,x=0,y=0){
    const gap=cut===true?1.09:cut||0;
    return this.mesh('torus'+[R,r,gap],()=>new T.TorusGeometry(R,r,10,80,tau-2*gap).rotateZ(PI/2+gap),key,[x,y,z])
  }
  bolts(z,R,n=8,r=.16,cut=this.cut){
    const gap=cut===true?1.09:cut||0;
    for(let i=0;i<n;i++){
      const a=PI/2+gap+(tau-2*gap)*(i+.5)/n;
      const p=polar(R,a,z);
      this.rod(add(p,[0,0,-r*.35]),add(p,[0,0,r*.35]),r,'dark',20);
      this.rod(add(p,[0,0,-r*.37]),add(p,[0,0,r*.37]),r*.57,'ink',6)
    }
  }
  flange(z,r,R,h,key='steel',cut=this.cut){
   this.ring(z,r,R,h,key,cut);
   this.ring(z-h*.51,r,R*.97,h*.1,'bright',cut);
   this.ring(z+h*.50,r,R*.98,h*.1,'dark',cut);
   this.torus(z-h*.11,R,.019*R,'bright',cut);
   this.bolts(z-h*.58,(R+r)*.5,9,min((R-r)*.16,.155),cut)
  }
  stack(z,R,r,h,n=10,rows=4,cut=this.cut){
   const wire=min(h/n,(R-r)/rows)*.455;
   this.ring(z,r,R,h,'copper',cut);
   for(let j=0;j<n;j++){
     const t=z+h*((j+.5)/n-.5);
     this.torus(t,R,wire,'wire',cut);
     if(cut){
       this.torus(t,r,wire,'wire',cut);
       const gap=cut===true?1.09:cut;
       for(const a of [PI/2+gap,PI/2-gap])for(let k=0;k<rows;k++){
         const p=polar(r+(R-r)*(k+.5)/rows,a,t);
         const dv=mul([-sin(a),cos(a),0],.024);
         this.rod(sub(p,dv),add(p,dv),wire,'black',12);
         this.rod(sub(p,mul(dv,1.04)),add(p,mul(dv,1.04)),wire*.84,'wire',12)
       }
     }
   }
  }
  lens(z,R,h,hole,gap=.22*h,cone=.18,coil=true){
   const h2=h/2,r=max(hole*1.09,.39*R),w=min(r+.08*R,.68*R);
   for(const sign of [-1,1]){
    const profile=[[hole,gap*.5],[hole*1.06,gap*.46],[r,gap*.5+cone*h],[r,h2*.74],[R*.96,h2*.74],[R,h2*.79],[R,h2*.97],[R*.97,h2],[hole*1.1,h2],[hole,h2*.96]];
    this.lathe(profile.map(([u,v])=>[u,sign*v]),'steel',this.cut,[0,0,z]);
    this.ring(z+sign*h2,hole*1.05,hole*1.55,h*.027,'bright');
    this.torus(z+sign*h2,.81*R,.007*R,'dark');
    this.bolts(z+sign*h2,.67*R,9,R*.029);
    this.ring(z+sign*h*.35,r*1.012,.91*R,h*.039,'black')
   }
   this.ring(z,R*.9,R*.983,h*.79,'dark');
   this.torus(z+h*.294,R*.985,h*.014,'bright');
   this.torus(z-h*.31,R*.985,h*.014,'bright');
   if(coil)this.stack(z,R*.835,w,h*.615,h>5?17:9,h>5?9:4)
  }
  plate(z,r,tilt=0){
    this.local([0,0,z],[0,-sin(tilt),cos(tilt)],g=>{
      g.ring(.32,0,r,.62,'dark',false);
      g.ring(.04,0,r*.99,.14,'bright',false);
      g.ring(-.06,0,r*.91,.12,'black',false);
      g.box([0,0,-.16],[1.15*r,.96*r,.11],'chip',.037);
      for(let i=-3;i<=3;i++)g.box([i*r*.144,0,-.222],[.037,r*.88,.016],'gold');
      for(let i=-3;i<=3;i++)g.box([0,i*r*.13,-.223],[1.04*r,.03,.016],'bright')
    })
  }
  // 标准部件中相同的网格合为实例。运动部件保留各自的局部变换。
  batch(){
    this.previous=null;
    this.root.updateMatrixWorld(true);
    const bases=[...this.parts.map(p=>p.node),...this.movers.map(p=>p.node),this.root],taken=new Set(bases);
    for(const b of bases){
      const map=new Map(),inv=b.matrixWorld.clone().invert();
      const walk=o=>{
        for(const c of o.children){
          if(taken.has(c))continue;
          if(c.isMesh){
            const k=c.geometry.id+'-'+c.material.id;
            if(!map.has(k))map.set(k,[]);
            map.get(k).push(c)
          }else walk(c)
        }
      };
      walk(b);
      for(const arr of map.values()){
        if(arr.length<2)continue;
        const m=new T.InstancedMesh(arr[0].geometry,arr[0].material,arr.length);
        arr.forEach((o,i)=>{m.setMatrixAt(i,new T.Matrix4().multiplyMatrices(inv,o.matrixWorld));o.removeFromParent()});
        b.add(m)
      }
    }
    for(const g of this.parts)g.origin=g.node.position.clone()
  }
  adjust(v,t){
    for(const {node,delta,origin} of this.parts)node.position.copy(origin).addScaledVector(V(delta),v.explode);
    for(const {node,fn} of this.movers)fn(node,t);
    for(const m of this.materials.values()){
      const a=v.opacity*m.userData.alpha;
      if(m.transparent!==(a<.99)){m.transparent=a<.99;m.depthWrite=!m.transparent;m.needsUpdate=true}
      m.opacity=a;m.visible=a>.001
    }
  }
  dispose(){
    this.root.traverse(o=>{if(o.isInstancedMesh)o.dispose()});
    for(const m of this.materials.values())m.dispose();
    for(const g of this.geos.values())g.dispose();
  }
 }
 return {Rig,V,palette}
})();

'use strict';
const Viewer=(()=>{
 const T=THREE,{V,Rig}=Machine;
 const {seq,sub,add,norm,unit,mul,cross,clamp,interp,tau,deg,min,max,sin,cos}=Lab;
 const magneticWidth=2*Math.max(...LENS.paths.map(line=>Math.max(...line.map(([radius])=>radius))));
 const inks={
   electrons:['#df7309','#ffb15a'],input:['#de6b12','#ffb864'],return:['#008e78','#3af0c7'],secondary:['#03886c','#48edb3'],
   light:['#126dde','#67c6ff'],signal:['#7946bf','#d29aff'],hit:['#aa6026','#ffbf64'],stopped:['#cf3030','#fb6664'],positive:['#be3a32','#ff8378'],
   E:['#396ed6','#6ab2ff'],B:['#068c80','#40dfc7'],gas:['#2776ad','#a6d6ed'],neutral:['#3576a1','#94d0f1'],lost:['#7b8695','#a5b5c5'],ideal:['#68798b','#a6b9cd'],axis:['#8291a2','#8fa3b5']
 };
 const color=(type,light)=>(inks[type]||inks.electrons)[light?0:1];
 function dispose(group){
   const mats=new Set(),geos=new Set();
   group.traverse(o=>{if(o.geometry)geos.add(o.geometry);if(o.material)mats.add(o.material);if(o.isInstancedMesh)o.dispose()});
   for(const g of geos)g.dispose();
   for(const m of mats)m.dispose();
   group.clear()
 }
 // 每类轨迹合成一次绘制。箭头尖端沿轨迹的局部切线。
 function paths(group,sets,light,span){
  const batch=new Map(),tips=new Map();
  for(const {path,type,alpha,arrows=0} of sets){
    const opacity=alpha??(type==='B'||type==='E'?.57:.49),key=type+'-'+opacity;
    if(!batch.has(key))batch.set(key,{v:[],opacity,type,segments:[]});
    const {v,segments}=batch.get(key);segments.push(path);
    for(let i=1;i<path.length;i++){const a=path[i-1],b=path[i];v.push(a[0],a[1],a[2],b[0],b[1],b[2])}
    if(arrows){
      if(!tips.has(type))tips.set(type,[]);
      for(let i=0;i<arrows;i++){
        const t=(i+.5)/arrows,p=interp(path,t);
        const d=unit(sub(interp(path,t+.006),interp(path,t-.006)));
        if(norm(d)>.9)tips.get(type).push([p,d])
      }
    }
  }
  for(const {v,type,opacity,segments} of batch.values()){
    const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(v,3));
    const l=new T.LineSegments(g,new T.LineBasicMaterial({color:color(type,light),transparent:true,opacity,depthWrite:false}));
    l.userData.strips=segments;l.renderOrder=2;group.add(l)
  }
  for(const [type,arr] of tips){
    const mesh=new T.InstancedMesh(new T.ConeGeometry(.0043*span,.013*span,9),new T.MeshBasicMaterial({color:color(type,light)}),arr.length);
    const obj=new T.Object3D();
    arr.forEach(([p,d],i)=>{obj.position.copy(V(p));obj.quaternion.setFromUnitVectors(V([0,1,0]),V(d));obj.updateMatrix();mesh.setMatrixAt(i,obj.matrix)});
    group.add(mesh)
  }
 }
 function markers(group,tracks,light,span){
   const dots=[];
   for(const [i,r] of tracks.entries()){
     const n=r.copies||1;
     for(let j=0;j<n;j++)dots.push({r,t:r.phase??((i*.618034+j/n)%1),i});
   }
   if(!dots.length)return ()=>{};
   const mesh=new T.InstancedMesh(new T.SphereGeometry(1,9,7),new T.MeshBasicMaterial(),dots.length);
   mesh.frustumCulled=false;mesh.renderOrder=5;group.add(mesh);
   const obj=new T.Object3D();
   const shades=new Map();
   for(const {r} of dots)if(!shades.has(r.type))shades.set(r.type,new T.Color(color(r.type,light)));
   dots.forEach(({r},j)=>mesh.setColorAt(j,shades.get(r.type)));
   return (t,index,single)=>{
    for(let j=0;j<dots.length;j++){
      const {r,t:phase,i}=dots[j];
      const local=single?t:r.stationary?phase:r.window?(t-r.window[0])/(r.window[1]-r.window[0]):(t*(r.speedFactor||1)+phase)%1;
      const p=interp(r.path,local);
      obj.position.set(...p);obj.scale.setScalar(local<0||local>1||single&&i!==index?0:span*(single?.0088:r.radius||.0033));
      obj.updateMatrix();mesh.setMatrixAt(j,obj.matrix)
    }
    mesh.instanceMatrix.needsUpdate=true
   }
 }
 function arrow(group,p,d,l,tint){
   if(norm(d)<1e-10)return;
   const a=new T.ArrowHelper(V(unit(d)),V(p),l,tint,l*.28,l*.118);
   a.line.material.depthTest=false;a.cone.material.depthTest=false;
   a.line.renderOrder=a.cone.renderOrder=6;group.add(a);
 }
 class Pane{
   constructor(){
    this.scene=new T.Scene();
    this.body=new T.Group();this.body.rotation.x=Math.PI/2;this.scene.add(this.body);
    this.layer={};this.clip=new T.Plane(V([0,0,1]),1e5);
    for(const k of ['field','beam','extra','probe','slice','skin','vectors']){const g=new T.Group();this.body.add(g);this.layer[k]=g}
    const light=new T.DirectionalLight(0xfff6e5,2.4);light.position.set(-9,14,20);
    const rim=new T.DirectionalLight(0xc8e5ff,1.16);rim.position.set(10,-5,-12);
    this.scene.add(new T.HemisphereLight(0xeaf6ff,0xa0b0cf,1.56),light,rim);
    this.ortho=new T.OrthographicCamera(-1,1,1,-1,.0001,10000);
    this.eye=new T.PerspectiveCamera(72,1,.0001,10000);
    this.key=null;this.orbit=null;
   }
   clear(){
    if(this.rig){this.body.remove(this.rig.root);this.rig.dispose();this.rig=null}
    for(const g of Object.values(this.layer))dispose(g);
    this.key=null;this.model=null;this.volume=null
   }
   load(m,v,light){
    const {s,spec}=m;
    const args=(spec.shape||spec.params.map(p=>p.key)).map(k=>s[k]);
    const key=JSON.stringify([spec.id,v.cut,s.off,s.dx,s.dy,s.tilt,s.magnify,args]);
    if(key!==this.key){
     const rig=new Rig(m,v.cut,[this.clip],this.rig);
     spec.build(rig,s,m);rig.batch();
     if(this.rig){this.body.remove(this.rig.root);this.rig.dispose()}
     this.rig=rig;
     this.body.add(rig.root);this.key=key;
    }
    const reflow=this.model!==m||this.light!==light;
    if(reflow){
     this.light=light;this.model=m;this.volume=null;
     this.fieldKey=this.trackKey=this.sliceKey=this.probeKey=this.isoKey=null;
     dispose(this.layer.field);paths(this.layer.field,m.flux,light,m.span);
    }
    this.update(v)
   }
   update(v){
    const m=this.model,light=this.light,span=m.span,L=this.layer;
    const n=[sin(v.cutAz*deg)*cos(v.cutEl*deg),cos(v.cutAz*deg)*cos(v.cutEl*deg),sin(v.cutEl*deg)];
    this.clip.normal.set(-n[0],n[2],-n[1]);
    this.clip.constant=v.clip?Lab.dot(n,m.center)+v.cutAt*span:1e5;
    this.index=clamp(v.track,0,max(m.tracks.length-1,0));
    const key=v.single?'single'+this.index:'all';
    if(this.trackKey!==key){
     dispose(L.beam);dispose(L.extra);
     paths(L.beam,v.single?m.tracks.slice(this.index,this.index+1).map(r=>({...r,alpha:1,arrows:2})):m.tracks,light,span);
     this.tick=markers(L.extra,m.tracks,light,span*(m.s.magnify?1:.29));
     this.trackKey=key
    }
    const sliceKey=[v.slice,v.plane,v.axis].join();
    if(sliceKey!==this.sliceKey){
      dispose(L.slice);
      if(v.slice){
       const size=span*.72,p=m.center.slice();p[v.axis]+=v.plane;
       const geo=new T.PlaneGeometry(size,size),mat=new T.MeshBasicMaterial({color:color('B',light),side:T.DoubleSide,transparent:true,opacity:.12,depthWrite:false});
       const mesh=new T.Mesh(geo,mat);mesh.position.copy(V(p));
       mesh.quaternion.setFromUnitVectors(V([0,0,1]),V([[1,0,0],[0,1,0],[0,0,1]][v.axis]));
       mesh.add(new T.LineSegments(new T.EdgesGeometry(geo),new T.LineBasicMaterial({color:color('B',light)})));L.slice.add(mesh);
       const hits=Lab.raysAt(m,v.axis,p[v.axis]);
       const points=new T.BufferGeometry().setFromPoints(hits.map(t=>V(t.pt)));
       const dots=new T.Points(points,new T.PointsMaterial({size:4,sizeAttenuation:false,color:color('electrons',light),depthTest:false}));
       dots.renderOrder=7;L.slice.add(dots)
      }
      this.sliceKey=sliceKey
    }
    const probeKey=[v.probe,...v.xyz].join();
    if(probeKey!==this.probeKey){
     dispose(L.probe);
     if(v.probe){
       const p=v.xyz,F=m.field(p);
       const line=[];
       for(let i=0;i<3;i++){
        const q=p.slice(),r=p.slice();q[i]-=.048*span;r[i]+=.048*span;line.push({path:[q,r],type:'axis',alpha:.96})
       }
       paths(L.probe,line,light,span);
       const mark=new T.Mesh(new T.SphereGeometry(.008*span,16,12),new T.MeshBasicMaterial({color:color('electrons',light),depthTest:false}));
       mark.position.set(...p);mark.renderOrder=8;L.probe.add(mark);
       for(const k of ['B','E'])if(F[k])arrow(L.probe,p,F[k],span*.14,color(k,light))
     }
     this.probeKey=probeKey
    }
    const isoKey=[v.iso,v.quantity,v.level].join();
    if(isoKey!==this.isoKey){
      dispose(L.skin);
      if(v.iso){
       if(!this.volume||this.attribute!==v.quantity){
         this.volume=Survey.volume(m,v.quantity,21);this.attribute=v.quantity
       }
       const {lo,hi}=this.volume;this.level=lo+(hi-lo)*v.level;
       const pos=Survey.surface(this.volume,this.level);
       if(pos.length){
        const geom=new T.BufferGeometry();geom.setAttribute('position',new T.Float32BufferAttribute(pos,3));geom.computeVertexNormals();
        const mat=new T.MeshPhongMaterial({color:color(v.quantity,light),opacity:.29,transparent:true,side:T.DoubleSide,depthWrite:false,clippingPlanes:[this.clip]});
        L.skin.add(new T.Mesh(geom,mat))
       }
      }
      this.isoKey=isoKey
    }
    L.field.visible=v.field;L.beam.visible=L.extra.visible=v.beam;
   }
   render(v,w,h){
     const m=this.model,span=m.span,t=v.t,view=this.ortho;
     const time=m.sampleAt??m.spec.start??.37;
     const dynamicT=v.single||v.slice||v.probe||v.iso?time:t;
     if(m.drive){
       m.drive(dynamicT);
       for(const line of this.layer.beam.children){
         const strips=line.userData.strips;if(!strips)continue;
         const a=line.geometry.getAttribute('position');let j=0;
         for(const path of strips)for(let i=1;i<path.length;i++){
           const p=path[i-1],q=path[i];
           a.setXYZ(j++,p[0],p[1],p[2]);a.setXYZ(j++,q[0],q[1],q[2])
         }
         a.needsUpdate=true;line.frustumCulled=false
       }
     }
     const flight=v.single&&Survey.follow(m,this.index,t);
     const vectors=this.layer.vectors;
     vectors.visible=!!flight&&v.eye!==2&&v.force;
     if(vectors.visible){
       const fields=[['速度方向',flight.dir,'electrons'],...flight.forces];
       const peak=max(1e-10,...flight.forces.map(q=>norm(q[1])));
       while(vectors.children.length<fields.length){
         const a=new T.ArrowHelper(V([0,1,0]),V([0,0,0]),1,0xffffff);
         a.line.material.depthTest=a.cone.material.depthTest=false;
         a.line.renderOrder=a.cone.renderOrder=10;vectors.add(a)
       }
       vectors.children.forEach((a,i)=>{
          const q=fields[i];a.visible=false;
          if(!q||norm(q[1])<1e-9||i&&norm(q[1])<peak*.002)return;
          a.visible=true;a.position.copy(V(flight.u));a.setDirection(V(unit(q[1])));
          a.setColor(new T.Color(color(q[2],this.light)));
          const k=(v.eye===1?.053:.116)*span*(i?sqrtRatio(q[1]):1);
          a.setLength(k,k*.3,k*.122);
       });
       function sqrtRatio(q){return Math.sqrt(norm(q)/peak)}
     }
     const phase=m.phase?m.phase(t):t;
     this.rig.adjust(v,phase);this.tick(t,this.index,v.single);
     this.layer.extra.visible=this.layer.beam.visible=v.beam&&!(flight&&v.eye===2);
     if(m.animate)m.animate(this.rig,m.drive?dynamicT:t);
     let camera=view;
     const point=p=>V([p[0],-p[2],p[1]]);
     const target=point(add(m.center,v.pan));
     if(flight&&v.eye===2){
       camera=this.eye;camera.aspect=w/h;camera.near=span*.0006;camera.far=span*6;
       camera.fov=clamp(72/Math.sqrt(v.zoom),28,106);
       const start=point(flight.u),dir=point(flight.dir);
       camera.position.copy(start);
       camera.up.set(0,0,-1);
       if(Math.abs(dir.z)>.95)camera.up.set(0,1,0);
       camera.lookAt(start.add(dir));
     }else{
       if(flight&&v.eye===1)target.copy(point(flight.u));
       const column=w<470&&h<510&&['assembly','instrument'].includes(m.spec.id)&&m.span>40,top=column?64:0,bottom=column?104:0;
       const available=column?h-top-bottom:h-min(172,h*.34);
       const center=column?(h+top-bottom)/2:h*.48;
       const fullWidth=m.spec.id==='round'?max(magneticWidth,span):span;
       const scale=max(fullWidth/max(1,w*.93),span/max(1,available))*(1+.25*v.explode)/v.zoom*(flight&&v.eye===1?.35:1);
       const ww=w*scale;
       Object.assign(view,{left:-ww/2,right:ww/2,top:center*scale,bottom:-(h-center)*scale,near:span*.001,far:span*10});
       view.position.set(sin(v.yaw)*cos(v.pitch),sin(v.pitch),cos(v.yaw)*cos(v.pitch)).multiplyScalar(span*3.4).add(target);
       view.lookAt(target)
     }
     camera.updateProjectionMatrix();camera.updateMatrixWorld(true);this.camera=camera;
     this.body.updateMatrixWorld(true);
     this.project=p=>{const q=point(p).project(camera);return [(q.x*.5+.5)*w,(.5-q.y*.5)*h,q.z]};
     return camera
   }
   pick(u,v,axis,at){
     const ray=new T.Raycaster();
     ray.setFromCamera(new T.Vector2(2*u-1,1-2*v),this.camera);
     const plane=new T.Plane(V([[1,0,0],[0,0,1],[0,-1,0]][axis]),-at);
     const p=ray.ray.intersectPlane(plane,new T.Vector3());
     if(p)return [p.x,p.z,-p.y]
   }
 }
 return {Pane,color}
})();

'use strict';
const Magnet=(()=>{
 const {def,PI,tau,deg,clamp,sq,fix,steps,seq,cos,sin,sqrt,max,min,abs,hypot,add,mul,sub,unit,polar,on,offset,spot,part,rms,disk}=Lab;
 // 有限个圆电流环。长度用 mm，输出 mT，0.1 为 μ₀/(4π) 的单位换算。
 function windField(R,centers,I,segments=28){
  const unitCircle=Float64Array.from(seq(segments,i=>cos(tau*i/segments)));
  return ([x,y,z])=>{
   const rho=hypot(x,y),r=max(.00001,rho);
   let a=0,b=0;
   for(const h of centers){
     const d=z-h;
     if(rho<1e-6){b+=R/(R*R+d*d)**1.5*segments;continue}
     const value=rho*rho+R*R+d*d;
     for(let i=0;i<segments;i++){
       const c=unitCircle[i],r2=max(.003,value-2*rho*R*c);
       const f=1/(r2*sqrt(r2));
       a+=d*c*f;b+=(R-rho*c)*f
     }
   }
   const k=.1*I*R*tau/segments;
   return [a*k*x/r,a*k*y/r,b*k]
  }
 }
 function winding(g,R,z,h,n,wire,key='wire'){
    const pts=steps(0,n,36*n+1,(a,t)=>polar(R,a*tau+PI/2,z+h*(t-.5)));
    g.tube(pts,wire,key);
    for(const side of [-1,1]){
      const z0=z+h*.5*side;
      g.tube([[0,R,z0],[side*wire*3,R+.15,z0],[side*R*.51,R+.6,z0+side*.18],[side*R*.85,R+.6,z0+side*.18]],wire,key);
      g.rod([side*.78*R,R+.6,z0+side*.18],[side*.98*R,R+.6,z0+side*.18],wire*1.6,'gold')
    }
 }
 function fieldLines(m,fn,seeds,type='B',step=.16,n=120){
   if(m.fast)return;
   for(const start of seeds){
     const march=sign=>{
       const arr=[];let p=start;
       for(let i=0;i<n;i++){
         const a=fn(p);if(hypot(...a)<1e-9)break;
         const mid=add(p,mul(unit(a),step*sign*.5));
         p=add(p,mul(unit(fn(mid)),step*sign));
         if(hypot(...sub(p,m.center))>m.span*.48)break;
         arr.push(p)
       }
       return arr
     };
     m.line(march(-1).reverse().concat([start],march(1)),type,{arrows:2})
   }
 }
 def('loop',{
   span:25,parts:[['winding','铜绕组'],['former','绝缘骨架'],['supply','电源接线']],
   params:[['current','线圈电流',-10,10,5,.1,'A'],['turns','匝数',1,20,12],['radius','半径',2,7,5,.1,'mm'],['pitch','匝间距',.3,.85,.62,.01,'mm'],['index','突出观察的一匝',1,20,6]],
   shape:['turns','radius','pitch','index'],time:'电流方向',plane:0,
   build(g,s){
     const R=s.radius,h=s.pitch*s.turns;
     g.part('former',[0,0,3],()=>{
       g.ring(0,R-.52,R-.31,h,'ceramic');
       for(const d of [-1,1]){
         g.flange(d*(h/2+.34),R-.6,R+.72,.5,'ceramic');
         g.torus(d*(h/2+.20),R+.72,.06,'dark')
       }
     });
     g.part('winding',[-3,0,0],()=>{
       winding(g,R,0,h,s.turns,min(.24,s.pitch*.43));
       g.torus(s.pitch*(min(s.index,s.turns)-.5-s.turns/2),R,min(.25,s.pitch*.46),'gold',false)
     });
     g.part('supply',[0,1.6,0],()=>{
       for(const d of [-1,1])g.box([d*.96*R,R+.6,d*(h/2+.19)],[.53,.75,.73],d<0?'red':'ink',.08)
     })
   },
   run(m,s){
     const R=s.radius,h=s.pitch*s.turns,z=seq(s.turns,i=>s.pitch*(i+.5-s.turns/2));
     const i=min(s.turns,s.index)-1,I=s.current*part(s,'supply')*part(s,'winding')*(1-s.loss);
     const field=windField(R,z,I),single=windField(R,[z[i]],I);
     const B=p=>field(sub(p,offset(s,p[2])));
     m.field=p=>({B:B(p)});
     const val=B([0,0,0])[2];
     m.metric('中心轴向场',val,'mT',3);m.metric('第 '+(i+1)+' 匝贡献',single([0,0,0])[2],'mT',3);
     m.metric('导线长度',s.turns*hypot(R*tau,s.pitch),'mm',1);
     if(m.fast)return;
     const axis=q=>field(q);
     fieldLines(m,axis,seq(5,i=>[R*(.42+.132*i),0,0]),'B',.17,145);
     const base=m.flux.splice(0);
     for(const entry of base)for(let a=0;a<4;a++)m.line(entry.path.map(([x,y,z])=>add(polar(x,a*PI/2,z),offset(s,z))),'B',{arrows:2});
     if(on(s,'winding')){
       const points=steps(0,s.turns,60*s.turns+1,(a,t)=>polar(R,a*tau+PI/2,h*(t-.5)));
       m.ray(I>0?points.reverse():points,'electrons',I?'导线中':'静止',{stationary:!I,copies:16})
     }
     m.chart('轴上磁场 · mT',[['所有匝',steps(-10,10,121,a=>B([0,0,a])[2])],['选中匝',steps(-10,10,121,a=>single([0,0,a])[2]),'beam']],'−10 mm → +10 mm');
     m.image('轴向磁场剖面',(x,y)=>.48+Math.atan(B([x*8,0,y*8])[2]*2)/PI);
     m.label('漆包铜线',[R,0,0],1,'winding');m.label('绝缘骨架',[-R,0,-h/2-.3],-1,'former');m.label('引线端子',[R*.94,R+.6,h/2+.2],1,'supply');
     m.explain='金点表示负电荷的运动方向。圆环积分忽略引线，单匝序号最多取当前总匝数。'
   }
 });
 function shape(kind){
   if(!kind)return seq(3,j=>seq(20,i=>polar([.28,.64,1.14][j],i*tau/20,0))).flat();
   const vertices=[[],[[0,-1],[.88,.58],[-.88,.58],[0,-1]],[[-.82,-.82],[.82,-.82],[.82,.82],[-.82,.82],[-.82,-.82]],[[-1,0],[1,0],null,[0,-1],[0,1]],[[-.48,1],[-.48,-1],[.79,-1],null,[-.48,-.12],[.48,-.12]]][kind];
   const pts=[];
   for(let i=1;i<vertices.length;i++)if(vertices[i-1]&&vertices[i])pts.push(...seq(kind===3?31:18,(_,t)=>[...Lab.mix(vertices[i-1],vertices[i],t),0]));
   return pts
 }
 const roundTrace=new Map();
 function trace(r,I,V){
   const k=[r.toFixed(8),I.toFixed(6),V].join(':');
   if(!roundTrace.has(k)){
    if(roundTrace.size>=440)roundTrace.delete(roundTrace.keys().next().value);
    roundTrace.set(k,optics.trace(r,I,V))
   }
   return roundTrace.get(k)
 }
 def('round',{
  span:34,pitch:.35,plane:6,time:'电子飞行',
  parts:[['core','磁轭和极靴'],['wire','励磁绕组'],['tube','束管'],['screen','观察屏']],
  params:[['amps','励磁电流',-3,3,2,.05,'A'],['kv','加速电压',5,30,15,.5,'kV'],['shape','入射图案',['同心圆','三角形','正方形','十字','字母 F'],4],['rad','束半径系数',.25,1.25,1,.05,'×'],['z','观察屏位置',1,14,6,.1,'mm']],
  shape:['z'],
  build(g,s){
    g.part('core',[0,0,-3.5],()=>g.lens(0,10,11.2,1.6,2.44,.10,false));
    g.part('wire',[0,0,4.6],()=>g.stack(0,8.46,4.29,7.16,20,12));
    g.part('tube',[0,0,-6.8],()=>{
       g.ring(0,1.48,1.56,14.1,'ceramic');g.torus(-7,1.55,.1,'gold')
    });
    g.part('screen',[0,0,3.1],()=>{
       g.ring(s.z,1.42,1.59,.093,'chip',false);g.ring(s.z,0,1.42,.03,'glass',false)
    })
  },
  run(m,s){
    const I=part(s,'wire')*(1-s.loss)*s.amps;
    const V=s.kv,ideal=on(s,'core');
    const simple=windField(6.36,seq(20,i=>(i-9.5)*.36),I*12,20);
    const B=p=>{
      const q=sub(p,offset(s,p[2]));
      if(!ideal)return simple(q);
      return hypot(q[0],q[1])>8.1||abs(q[2])>15?null:mul(optics.fieldAt(...q),1000*I)
    };
    m.field=p=>({B:B(p)});
    const a=ideal?I:I*.20;
    const t=trace(.28,a,V);
    m.metric('轴上磁场',B([0,0,0])[2],'mT',1);
    m.metric('近轴焦点',t.focus??'量程外','mm',2);
    const at=(p,z)=>{
      for(let i=1;i<p.length;i++)if(p[i][2]>=z)return Lab.mix(p[i-1],p[i],(z-p[i-1][2])/(p[i][2]-p[i-1][2]));
    };
    const q=at(t.points,s.z);m.metric('标记射线方位',q?Math.atan2(q[1],q[0])/deg:'已拦截','°',2);
    if(m.fast)return;
    const screen=[],pts=shape(s.shape);
    for(const p of pts){
      const [x,y]=sub(mul(p,s.rad),offset(s,-14.5)),r=hypot(x,y),ang=Math.atan2(y,x);
      const tr=trace(r,a,V),path=[];
      let stopped=false;
      for(const [x,y,z] of tr.points){
        const pt=[x*cos(ang)-y*sin(ang)+s.dx+s.tilt*.001*z,x*sin(ang)+y*cos(ang)+s.dy,z];
        path.push(pt);
        if(on(s,'tube')&&abs(z)<7&&hypot(pt[0],pt[1])>1.48){stopped=true;break}
      }
      const hit=at(path,s.z);if(hit&&on(s,'screen'))screen.push(hit);
      m.ray(path,'electrons',stopped||tr.intercepted?'拦截':'出射',{times:path.map((_,i)=>i*.08*1e9/Lab.speed(1000*V)),speed:Lab.speed(1000*V),alpha:.56})
    }
    m.metric('观察屏均方根半径',screen.length?rms(screen):'无截面','mm',3);
    if(ideal&&I){
      for(let j=0;j<LENS.paths.length;j+=max(1,Math.ceil(LENS.paths.length/9))){
        for(const angle of [0,PI,.52*PI,1.5*PI]){
         const l=LENS.paths[j].map(([r,z])=>add(polar(r,angle,z),offset(s,z)));
         m.line(I<0?l.reverse():l,'B',{arrows:2})
        }
      }
    }else if(I)fieldLines(m,B,seq(12,i=>polar(3+(i%3)*.8,i*tau/12,0)));
    m.chart('轴上磁场 · mT',[['Bz',steps(-15,15,151,z=>B([0,0,z])?.[2]??null)]],'−15 mm → +15 mm',null,(s.z+15)/30);
    m.points=screen;m.pointTitle='屏上图案';
    spot(m,screen,.6);
    m.label('励磁绕组',[6,1,1],1,'wire');m.label('上极靴',[-2.4,.2,-1.65],-1,'core');m.label('磁轭',[-9.2,0,-4.9],-1,'core');
    m.label('观察屏',[1.52,0,s.z],1,'screen','B');m.label('入射束',[.55,0,-12],1,'','beam');
    if(t.focus)m.label('近轴焦点',[0,0,t.focus],1,'','beam');
    m.explain='磁场表仅覆盖半径 8.1 mm 以内、轴向 ±15 mm 的区域。以半径 0.28 mm 标记近轴射线，方位角在观察屏处测量。'+(ideal?'剖切不改变完整磁路。':'移除磁芯后用圆环积分读场，轨迹按标称励磁的 20% 等效示意。')
  }
 });
 return {windField,winding,fieldLines,shape,trace}
})();

'use strict';
const Sources=(()=>{
 const {def,PI,tau,deg,clamp,sq,fix,steps,seq,cos,sin,sqrt,max,min,abs,hypot,add,mul,sub,unit,polar,on,offset,spot,part,rms,disk,exp,log,gauss}=Lab;
 const emitters=['钨丝','LaB₆','冷场钨尖','肖特基'];
 const KB=8.61733326e-5;
 const base=[4.5,2.7,4.5,2.8];
 function current(k,T,phi,F){
   const lowered=max(.01,phi-1.19998*sqrt(F));
   const therm=[60,29,60,60][k]*T*T*exp(-(k===3?lowered:phi)/(KB*T)); // A/cm²
   const field=F>0?1.5414e8*F*F/phi*exp(-6.83089*phi**1.5/F):0;
   return k===2?field:therm
 }
 function caseParts(g,k,s){
   const tip=s.magnify?.078:max(.00001,(s.radius||50)*1e-6),h=k<2?-5.35:-5;
   g.part('shell',[0,0,-5],()=>{
     g.ring(-.6,6.86,7.32,18.5,'steel');
     for(const z of [-9.3,-2,7.9])g.flange(z,6.64,7.8,.55);
     for(let i=0;i<5;i++)g.torus(-8+.85*i,7.28,.12,'ceramic');
     g.ring(-9.3,1.8,6.8,.75,'ceramic')
   });
   g.part('tip',[0,0,-3.2],()=>{
     g.local(offset(s,h),[s.tilt/1000,0,1],g=>{
       for(const j of [-1,1]){
        g.rod([j*1.5,0,-11.1],[j*1.5,0,-8.6],.46,'gold');
        g.ring(-8.9,.44,.77,1.6,'ceramic',false,j*1.5,0);
        g.tube([[j*1.5,0,-8.55],[j*1.42,0,-7.65],[j*.72,0,-6.84],[0,0,k===0?h:-6.34]],.135,k===2?'steel':'wire')
       }
       if(k){
         g.rod([0,0,-7.22],[0,0,-6.17],.35,k===1?'black':'steel',42);
         g.rod([0,0,-6.22],[0,0,h],k===1?.47:.16,k===1?'amber':'bright',36,tip);
         g.ball([0,0,h],tip,k===3?'gold':'bright');
         if(k===3)g.ring(-6.48,.32,.52,.39,'ceramic',false)
       }
     })
   });
   if(k!==2)g.part('shield',[2,0,-1.9],()=>{
     g.lathe([[.7,-5.02],[2.28,-5.42],[2.6,-8.13],[3.18,-8.13],[2.99,-4.84],[.78,-4.49],[.7,-4.6]],'dark');
     g.torus(-4.61,.81,.07,'bright');g.ring(-7.6,3.05,4,.4,'ceramic');
   });
   if(k>1)g.part('extract',[3,1,1.7],()=>{
     g.lathe([[.81,-2.6],[1.55,-2.6],[3.66,-1.2],[5.23,-1.2],[5.23,-.43],[3.1,-.43],[.81,-2.2]],'gold');
     g.ring(-.54,4.47,6.3,.9,'ceramic');g.torus(-2.64,.92,.074,'bright')
   });
   g.part('anode',[0,0,4.6],()=>{
     for(let j=0;j<3;j++){
       const z=1.16+j*1.68;
       g.ring(z,3.5-j*.57,5.5,.57,'steel');
       g.ring(z+.46,4.45,5.37,.36,'ceramic')
     }
     g.flange(5.74,1.73,5.9,.75,'dark');g.ring(6.38,1.68,2.26,1.47,'gold');
     g.torus(7.1,1.81,.1,'bright')
   })
 }
 function nano(g,k,s){
   if(s.zoom===1){
    const r=min(5.65,s.radius/100);
    g.part('tip',[0,0,-3],()=>{
      const p=[[0,-11],[min(6,r+2.4),-11],[r,-r]];
      for(let i=1;i<=24;i++)p.push([r*cos(i*PI/48),r*(sin(i*PI/48)-1)]);
      g.lathe(p,'steel',false);g.torus(-9.4,min(6,r+2.35),.11,'gold',false);
      if(k===3){
       g.ring(-7,r+.29,r+1.5,.75,'ceramic',false);
       g.ball([0,0,-r*.07],r*.1,'gold')
      }
    });
    if(k===3)g.part('shield',[3,0,0],()=>g.ring(-5.4,4.45,6.7,1.22,'steel'));
   }else g.part('tip',[0,0,-4],()=>{
     const rng=Lab.random(173);
     for(let i=-4;i<=4;i++)for(let j=-4;j<=4;j++)for(let z=0;z<4;z++){
       const a=z%2*.86,x=1.72*i+a,y=1.72*j+a;
       if(hypot(x,y)>7.2)continue;
       const h=-(z*1.28+.042*(x*x+y*y)),p=[x,y,h-.68];
       g.ball(p,s.magnify?.81:.676,k===3&&!z&&rng()>.57?'gold':z%2?'dark':'steel')
     }
   })
 }
 for(const [id,k0] of [['thermionic',0],['cold',2],['schottky',3]]){
  const hot=k0===0,cold=k0===2;
  def(id,{
    span:28,pitch:.22,plane:3,shape:['kind','zoom','radius'],
    parts:[['tip','阴极与发射体'],...(!cold?[['shield',hot?'韦内尔特杯':'抑制极']]:[]),...(!hot?[['extract','引出极']]:[]),['anode','加速阳极'],['shell','绝缘枪室']],
    params:[
      ...(hot?[['kind','阴极材料',emitters.slice(0,2)],['temp','阴极温度',1200,3100,2680,20,'K']]:
       [['zoom','观察尺度',['毫米 · 枪室','纳米 · 针尖','原子 · 晶格']],['radius','尖端曲率半径',20,600,cold?100:400,5,'nm'],['extractV','引出电压',0,6,cold?2.5:3.6,.1,'kV'],['temp','发射体温度',cold?250:1000,cold?420:2000,cold?300:1800,5,'K']]),
      ...(!cold?[['bias',hot?'杯极负偏压':'抑制极负偏压',0,600,hot?180:320,10,'V']]:[]),
      ['kv','总加速电压',6,30,15,.5,'kV'],['work','功函数修正',-.7,.7,0,.05,'eV']
    ],
    scaleNote:hot?'在标称几何中观察丝径和杯极。教学放大突出电子源横向分布。':'切换针尖或晶格可跨尺度观察。针尖图每格 100 nm，晶格图每格 0.18 nm。教学放大突出枪室中的针尖和原子。尺度图中的电极移到窗外。',
    error:'偏心量改变发射体相对孔口的位置，角度作用于发射方向。有效发射面积可偏离标称值。',lossTitle:'发射面积偏差',
    build(g,s){const k=hot?s.kind:k0;if(s.zoom)nano(g,k,s);else caseParts(g,k,s)},
    run(m,s){
      const k=hot?s.kind:k0,active=on(s,'tip'),phi=base[k]+s.work,T=s.temp;
      const ext=hot?0:s.extractV*part(s,'extract'),bias=(s.bias||0)*part(s,'shield');
      const F=hot?.0006:ext*1000/(5*s.radius);
      const J=current(k,T,phi,F)*Number(active);
      const area=[1.6e-7,5e-8,2.6e-11,1e-10][k]*(1-s.loss);
      const ua=J*area*1e6,energy=on(s,'anode')?s.kv:ext;
      const barrier=x=>phi-F*x-(hot?0:.36/max(.055,x));
      const peak=phi-(hot?0:1.19998*sqrt(F));
      m.metric('发射电流密度',J,'A/cm²',3);m.metric('发射估计',ua,'µA',3);
      if(!hot)m.metric('尖端局部场',F,'V/nm',3);
      m.metric('势垒峰值',peak,'eV',2);
      m.metric('名义出口速率',Lab.speed(energy*1000)/1e6,'×10⁶ m/s',2);
      m.metric('热能尺度',KB*T,'eV',4);
      const P=offset(s,-5);
      if(s.zoom){
        const nm=s.zoom===1?100:.18,R=s.radius/nm;
        m.nm=nm;
        const field=([x,y,z])=>{
          const a=[x,y,max(z,-.99*R)+R],d=max(R,hypot(...a));
          return {V:F*s.radius*(1-R/d),E:mul(unit(a),-F*sq(R/d))}
        };
        m.field=field;m.fieldUnit.E='V/nm';m.time='局部逸出';
        if(!m.fast){
         for(let i=0;i<22;i++){
          const t=tau*i/22;
          const line=steps(0,11,41,z=>polar((1+z/(R+1))*(s.zoom===2?3:R*.75),t,z));
          if(F)m.line(line.reverse(),'E',{arrows:1})
         }
         if(active&&J)for(const [x,y] of disk(90,s.zoom===2?3.9:min(2,R*.42))){
           m.ray(steps(0,12,42,z=>[x*(1+z/(R+.5)),y*(1+z/(R+.5)),z]),'electrons','逸出')
         }
         m.label(s.zoom===2?'晶格示意':'曲率半径 '+s.radius+' nm',[0,0,0],1,'tip');
         m.label('真空侧',[0,0,6],-1,'','beam')
        }
      }else{
        const step=(z,c,w)=>(1+Math.tanh((z-c)/w))*.5;
        const phiAxis=([x,y,z])=>{
          const r=hypot(x,y);
          const a=hot?0:ext*1000*step(z,-3.69,1.18+.027*r*r);
          return a+(energy-ext)*1000*step(z,hot?-.32:2.47,(hot?2.9:2)+.04*r*r)-bias*gauss(z+4.75,1.18)*(.16+.84*(1-gauss(r,1.1)))
        };
        m.field=p=>({V:phiAxis(p),E:Lab.potentialField(phiAxis,p)});
        let passed=0,count=0;
        const N=96;
        if(active&&J>0){
         for(const [x,y] of disk(N,1)){
           const r=hypot(x,y),ang=Math.atan2(y,x),side=!hot&&!cold&&r>.83;
           const baseR=hot?(k?.18:.28):s.radius*1e-6;
           const cone=hot?.185:.135;
           const a=side?.48:cone*r,b=hot?.054+bias*.00049:.054+.022*ext;
           const stopped=(side&&bias>45+150*(r-.82))||hot&&bias>440+130*r;
           const zStart=hot?-5.35:side?-5.71:-5;
           const path=[];let dest='';
           for(let j=0;j<=85;j++){
             const z=zStart+(11.7-zStart)*j/85,D=z-zStart;
             const rho=(side?.24:baseR*r)+a*D-b*r*max(0,z+(hot?2.2:2.65));
             const p=add(polar(rho,ang,z),add(P,[s.tilt*D/1000,0,0]));
             if(stopped&&D>.71){p[2]=zStart+.71-(D-.71);path.push(p);if(D>1.41){dest='回落';break}continue}
             path.push(p);
             const radial=hypot(p[0],p[1]);
             if(on(s,'shield')&&!cold&&z>-5&&z<-4.5&&radial>.7){dest='栅极';break}
             if(!hot&&on(s,'extract')&&z>=-2.6&&z<=-2.36&&radial>.81){dest='引出极';break}
             if(on(s,'anode')&&z>5.4&&z<7.12&&radial>1.68){dest='阳极';break}
           }
           if(!dest)passed++;
           count++;m.ray(path,dest?'stopped':'electrons',dest||'出射',{name:side?'侧面热电子':'电子'})
         }
        }
        m.metric('几何通过率',100*passed/max(1,count),'%',1);
        m.metric('出射电流示例',ua*passed/max(count,1),'µA',3);
        if(!m.fast){
          for(let i=0;i<15;i++){
           const t=i*tau/15;
           m.line(steps(7,-5,54,z=>polar((hot?1.7:1.16)*(.3+step(z,-3,1.9)),t,z)),'E',{arrows:2})
          }
          m.chart('轴上电势 · kV',[['相对阴极',steps(-6,10,120,z=>phiAxis([0,0,z])/1000)]],'−6 → +10 mm');
          m.label(emitters[k],add([0,0,hot?-5.35:-5],P),1,'tip','beam');
          if(!cold)m.label(hot?'韦内尔特杯':'抑制极',[-2.1,.4,-5.15],-1,'shield');
          if(!hot)m.label('引出极',[2,0,-1.94],1,'extract');
          m.label('加速阳极',[-3.34,0,5.74],-1,'anode');
          m.label('绝缘枪室',[5.75,3,-8.6],1,'shell')
        }
      }
      const bound=hot?1:clamp(phi/max(F,.01)*1.45,.5,8);
      m.chart('表面势垒 · eV',[['势垒',steps(.07,bound,110,barrier)],['费米能级',[0,0],'light']],'距表面 0.07 → '+fix(bound,2)+' nm');
      if(hot)m.chart('热发射 · log₁₀ J',[0,1].map(i=>[emitters[i],steps(1200,3100,89,u=>Math.log10(current(i,u,base[i]+s.work,0)))]),'1,200 → 3,100 K',null,(T-1200)/1900);
      if(cold)m.metric('势垒透射因子',F?exp(-6.83089*phi**1.5/F):0,'',3);
      m.image('发射角分布',(x,y)=>active&&J>0?clamp(.18+.055*log(1+J))*gauss(hypot(x-.2*s.dx,y-.2*s.dy),.28+.15*KB*T):0);
      m.explain=(cold?'采用三角势垒 Fowler–Nordheim 近似，侧图另画镜像势。':k===3?'热发射使用肖特基势垒降低近似，忽略热场过渡区的完整能谱。':'用 Richardson–Dushman 热发射近似，不计空间电荷限流。')+'发射面积、近场增强系数、压缩的枪室电势与射线包络为教学假设。角分布按对数亮度显示。'
    }
  })
 }
 return {emitters,base,current}
})();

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

'use strict';
const Charged=(()=>{
 const {def,PI,tau,deg,clamp,sq,fix,steps,seq,cos,sin,sqrt,max,min,abs,hypot,add,mul,sub,unit,polar,on,offset,spot,part,rms,disk,exp,log,gauss,mean,solenoid,norm,cross,lerp}=Lab;
 // Boris 推进。长度 mm，电场 V/mm，磁场 mT，动量归一到 mₑc。
 const rest=510998.95;
 function boris(point,dir,ev,fields,exit,{step=.10,n=600,limit=.17}={}){
   let p=point,u=mul(unit(dir),sqrt(ev/rest*(2+ev/rest))),clock=0;
   const path=[p],energy=[ev],times=[0];
   let end=null;
   for(let i=0;i<n;i++){
    const {E=[0,0,0],B=[0,0,0]}=fields(p);
    const u2=u[0]*u[0]+u[1]*u[1]+u[2]*u[2],gamma=sqrt(1+u2);
    const ds=min(step*gamma/max(1e-9,sqrt(u2)),limit*rest*gamma/(299.792458*hypot(B[0],B[1],B[2])+1e-10),sqrt(.25*step*rest/(hypot(E[0],E[1],E[2])+1e-10)));
    const k=-ds*.5/rest,ex=E[0]*k,ey=E[1]*k,ez=E[2]*k;
    const x=u[0]+ex,y=u[1]+ey,z=u[2]+ez;
    const f=k*299.792458/sqrt(1+x*x+y*y+z*z),a=B[0]*f,b=B[1]*f,c=B[2]*f;
    const tx=x+y*c-z*b,ty=y+z*a-x*c,tz=z+x*b-y*a;
    const h=2/(1+a*a+b*b+c*c);
    const nx=x+(ty*c-tz*b)*h+ex,ny=y+(tz*a-tx*c)*h+ey,nz=z+(tx*b-ty*a)*h+ez;
    const next=[nx,ny,nz],g=sqrt(1+nx*nx+ny*ny+nz*nz);
    const prev=p;
    p=[p[0]+(u[0]/gamma+nx/g)*ds*.5,p[1]+(u[1]/gamma+ny/g)*ds*.5,p[2]+(u[2]/gamma+nz/g)*ds*.5];
    u=next;clock+=ds/.299792458;
    path.push(p);energy.push(rest*(g-1));times.push(clock);
    end=exit(p,prev,u,energy.at(-1));
    if(end)break
   }
   return {path,energy,times,end:end||'停在计算窗',duration:clock}
 }
 function addTrack(m,tr,type,name,other={}){
   m.ray(tr.path,type,tr.end,{energy:tr.energy,times:tr.times,name,...other})
 }
 function axisField(p,s,z0,width,A){
   return solenoid([p[0]-s.dx-s.tilt*.001*p[2],p[1]-s.dy,p[2]],z0,width,A)
 }
 const kinds=['常规场外','半浸没','浸没磁场','镜筒内'];
 function poleData(s){
   const k=s.kind,z0=k===3?1:-3.8;
   const sample=k===3?1+(s.wd-6)*.12:z0+3+s.wd;
   const peak=[z0,z0+2.6,z0+4,z0][k],w=[1.23,2.25,3.6,1.83][k]*sqrt(s.gap/2.4);
   const A=78*s.amps*part(s,'lens')*part(s,'coil')*(1-s.loss)*sqrt(2.4/s.gap)*sqrt(1.9/s.bore)*(1.13-.18*s.cone);
   return {k,z0,sample,peak,w,A}
 }
 function poleBody(g,s){
   const {k,z0,sample}=poleData(s),c=s.cone;
   g.part('lens',[0,0,-3],()=>g.local(offset(s,z0),[s.tilt*.001,0,1],g=>{
     if(k===0||k===3)g.lens(z0,7.7,7.0,s.bore,s.gap,.095+c*.055,false);
     else{
       const z=z0;
       g.lathe([[s.bore,-4.3],[7.5,-4.3],[7.8,-4],[7.8,2.1],[6.68,2.6],[6.68,-3.2],[s.bore+1.08,-3.2],[s.bore+.62,1.3],[s.bore,.94]],'steel',g.cut,[0,0,z]);
       g.lathe([[s.bore+.78,1.55],[5.5,1.55],[7.8,1.34],[7.8,2.22],[s.bore+.8+c,3.85],[s.bore,3.98],[s.bore,3.48]],'dark',g.cut,[0,0,z]);
       g.ring(z+4,s.bore,s.bore+.7,.22,'bright');g.bolts(z-4.31,5.7,9,.19);
       g.flange(z-4.36,s.bore,8.14,.24)
     }
   }));
   g.part('coil',[3.5,0,0],()=>g.stack(z0+(k===1||k===2?-.7:0),6.43,max(s.bore+1.28,3.6),3.92,13,8));
   g.part('sample',[0,0,4.4],()=>g.plate(sample+.19,k===3?min(1.22,.63*s.bore):5,s.angle*deg));
   g.part('collector',[0,0,-4.5],()=>{g.flange(-10,.76,4.4,.81,'chip');g.torus(-9.6,2.45,.09,'gold',false)})
 }
 def('pole',{
   parts:[['lens','物镜极靴与磁轭'],['coil','励磁线圈'],['sample','倾转样品'],['collector','上方收集环']],
   params:[['kind','物镜布局',kinds,1],['amps','励磁电流',0,3,1.5,.05,'A'],['gap','极靴间隙',1.2,4.5,2.4,.1,'mm'],['bore','通孔半径',1.1,2.7,1.9,.1,'mm'],['cone','极靴锥度',0,1,.55,.05],['wd','工作距离示值',2,12,6,.25,'mm'],['angle','样品倾角',-45,45,0,1,'°'],['energy','入射能量',5,30,15,1,'keV'],['exit','出射动能',2,100,26,1,'eV']],
   span:32,plane:0,shape:['kind','wd','bore','gap','cone','angle'],build:poleBody,
   run(m,s){
    const {k,z0,sample,peak,w,A}=poleData(s);
    m.field=p=>({B:axisField(p,s,peak,w,A)});
    const bz=m.field([0,0,sample]).B[2],entrance=-13;
    m.metric('样品处轴向场',bz,'mT',1);m.metric('场峰位置',peak,'mm');
    m.metric('样品位置',sample,'mm');
    const inside=p=>p[2]>z0-3.5&&p[2]<z0+3.5&&on(s,'lens')&&hypot(...sub(p,offset(s,z0)).slice(0,2))>=s.bore;
    const e=[];
    const landing=p=>p[2]>=sample-p[1]*Math.tan(s.angle*deg);
    for(const [x,y] of disk(34,1.05)){
     const tr=boris([x,y,entrance],[0,0,1],s.energy*1000,m.field,p=>inside(p)?'孔缘':landing(p)?(on(s,'sample')?'入射到样品':'离开'):'',{step:.16});
     addTrack(m,tr,'electrons','入射电子');
     if(tr.end==='入射到样品')e.push(tr.path.at(-1));
    }
    m.metric('入射束 RMS 半径',e.length?rms(e):'无入射','mm',3);
    let accepted=0;
    if(e.length)for(let j=0;j<36;j++){
      const a=j*2.4,theta=(.12+.68*j/36);
      const p=[0,0,sample];
      const tr=boris(p,[sin(theta)*cos(a),sin(theta)*sin(a),-cos(theta)],s.exit,m.field,q=>{
       if(inside(q))return '孔缘';
       if(q[2]<=-9.65){
         const r=hypot(q[0],q[1]);return on(s,'collector')&&r>=.76&&r<=4.4?'上环收集':'逸出'
       }
       if(q[2]>sample+.02||hypot(...q)>15)return '离窗'
      },{step:.125,limit:.29,n:950});
      if(tr.end==='上环收集')accepted++;
      addTrack(m,tr,'secondary','返回电子',{alpha:.36})
    }
    m.metric('上环收集示例',accepted,'条',0);
    if(m.fast)return;
    Magnet.fieldLines(m,p=>m.field(p).B,seq(12,i=>polar(.42+(i%3)*.79,i*tau/12,peak)),'B',.24,78);
    m.chart('轴向磁场 · mT',[['Bz',steps(-14,14,141,z=>m.field([0,0,z]).B[2])]],'−14 → +14 mm · 游标为样品',null,(sample+14)/28);
    m.points=e;spot(m,e,.45);
    m.label('极靴',[-s.bore-.21,0,z0+1.2],-1,'lens');m.label('励磁绕组',[5,1,z0],1,'coil');
    m.label('样品',[0,0,sample],1,'sample','beam');m.label('收集环',[-2.4,0,-10],-1,'collector');
    m.explain='按极靴开口与布局设置轴上场，再用近轴径向展开推进带电粒子。场峰、磁路及镜筒内样品行程为代表性示意，倾转只影响入射截面。返回电子从样品中心起算，不代表探测效率。'
   }
 });
 def('retarding',{
   span:28,plane:4,shape:['wd','angle'],parts:[['obj','物镜'],['ground','接地电极'],['bias','偏压电极'],['sample','样品及绝缘座']],
   params:[['energy','镜筒能量',1,30,10,.5,'keV'],['biasKV','负偏压幅值',0,20,9,.5,'kV'],['wd','电极间距',2,10,6,.5,'mm'],['angle','样品倾角',-22,22,0,1,'°'],['amps','物镜励磁',0,2,1.1,.05,'A'],['out','出射初能',1,100,12,1,'eV']],
   presets:[['直接 1 keV',{energy:1,biasKV:0}],['10 降到 1 keV',{energy:10,biasKV:9}]],
   build(g,s){
     g.part('obj',[0,0,-4],()=>g.lens(-4.7,6.68,6.43,1.69));
     g.part('ground',[2.8,0,-1.4],()=>g.flange(0,1.92,5.72,.56,'bright'));
     g.part('bias',[-3.2,0,2],()=>{
       g.local([0,0,s.wd],[0,-sin(s.angle*deg),cos(s.angle*deg)],g=>{g.ring(.22,3.72,5.54,.54,'gold',false);g.ring(.64,3.62,5.4,.31,'ceramic',false)});
       g.tube([[-4,0,s.wd+.44],[-5.6,0,s.wd+.44],[-7.4,0,s.wd+1],[-7.4,0,s.wd+2]],.14,'red')
     });
     g.part('sample',[0,0,3],()=>g.plate(s.wd+.22,3.54,s.angle*deg))
   },
   run(m,s){
    const U=1000*s.biasKV*part(s,'bias')*part(s,'ground')*(1-s.loss);
    const A=s.amps*85*part(s,'obj'),tan=Math.tan(s.angle*deg),L=s.wd;
    const potential=([x,y,z])=>-U*clamp(z/max(1,L+y*tan));
    m.field=p=>{
       const gap=max(1,L+p[1]*tan),v=clamp(p[2]/gap);
       return {E:v>0&&v<1?[0,gap>1?-U*v*tan/gap:0,U/gap]:[0,0,0],V:-U*v,B:axisField(p,s,-4.7,1.68,A)}
    };
    const e0=s.energy*1000,E=e0-U,hit=[];
    m.metric('着陆能量',E>0?E/1000:'束流折返','keV');
    m.metric('镜筒速度',Lab.speed(e0)/1e6,'×10⁶ m/s');
    m.metric('表面场强',abs(U)/L,'V/mm');
    m.metric('返回末能量',E>0&&on(s,'sample')?(s.out+U)/1000:'无返回','keV',3);
    for(const [x,y] of disk(32,.62)){
      const tr=boris([x,y,-12],[0,0,1],e0,m.field,(p,q,u)=>{
        if(p[2]>=L+p[1]*tan&&E>0)return on(s,'sample')?'到达样品':'离开';
        if(p[2]>-.1&&u[2]<0&&E<=0)return '折返';
        if(p[2]<-12.1||hypot(...p)>16)return '出窗'
      },{step:.06,n:530});
      if(tr.end==='到达样品')hit.push(tr.path.at(-1));
      if(tr.end==='折返'){
         tr.path.push(...tr.path.slice(0,-1).reverse());
         tr.energy.push(...tr.energy.slice(0,-1).reverse());
         tr.times.push(...tr.times.slice(0,-1).reverse().map(t=>2*tr.duration-t))
       }
      addTrack(m,tr,'electrons','入射电子')
    }
    if(hit.length)for(let j=0;j<24;j++){
      const p=[0,0,L-.001],a=j*tau/24,r=.46+j*.04;
      const tr=boris(p,[cos(a)*r,sin(a)*r,-1],s.out,m.field,q=>q[2]<=-10?'进入镜筒':hypot(...q)>15?'离窗':null,{step:.12});
      addTrack(m,tr,'secondary','返回电子')
    }
    m.metric('样品面 RMS 半径',hit.length?rms(hit):'无照射','mm',3);
    if(m.fast)return;
    for(let j=0;j<12;j++){
      const [x,y]=polar(2.5,j*tau/12,0);
      if(U)m.line(steps(0,1,22,t=>[x,y-t*t*L*tan*.5,t*(L+y*tan)]),'E',{arrows:1})
    }
    m.chart('轴上动能 · keV',[['入射',steps(-11,L,128,z=>max(0,(e0+potential([0,0,z]))/1000))],['返回',steps(-11,L,128,z=>hit.length?(s.out+U+potential([0,0,z]))/1000:null)]],'镜筒 → 表面');
    m.label('接地环',[-4.1,.5,0],-1,'ground');m.label('物镜',[4.8,0,-4.9],1,'obj');
    m.label('绝缘样品座',[2.5,0,L+.26],1,'sample');m.label('负偏压',[-4.65,0,L+.35],-1,'bias','beam');
    m.points=hit;spot(m,hit,.72);
    m.explain='电极间用线性电势近似，场外忽略边缘场。着陆与返回动能取轴上电势差，轨迹数值积分。能量不足时显示回转位置，回程按对称路径示意。'
   }
 });
 return {boris,addTrack,axisField,poleData,poleBody}
})();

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

'use strict';
const Steering=(()=>{
 const {def,PI,tau,deg,clamp,sq,fix,steps,seq,cos,sin,sqrt,max,min,abs,hypot,add,mul,sub,unit,polar,on,offset,spot,part,rms,disk,exp,log,gauss,mean}=Lab;
 function saddle(g,z,R,height,xy=0,color='wire',layers=5){
  const phi=xy?0:PI*.5;
  for(const side of [0,PI]){
    for(let j=0;j<layers;j++){
      const w=.684-j*.057,h=height*(.5-j*.043);
      const point=(v,t)=>polar(R,phi+side+v,z+t);
      const path=[...steps(-w,w,16,v=>point(v,-h)),point(w+.04,-h*.81),point(w+.04,h*.81),...steps(w,-w,16,v=>point(v,h)),point(-w-.04,h*.81),point(-w-.04,-h*.81),point(-w,-h)];
      g.tube(path,min(R*.032,height*.022),color,7)
    }
  }
 }
 function steering(g,z,R,cut=g.cut){
   g.ring(z,R*.77,R*.86,R*.68,'ceramic',cut);
   for(const d of [-1,1]){
     g.ring(z+d*R*.43,R*.73,R*1.06,R*.12,'steel',cut);g.torus(z+d*R*.42,R*1.05,R*.03,'bright',cut)
   }
   saddle(g,z,R,R*.78,0);saddle(g,z,R*.98,R*.78,1,'enamel')
 }
 function steeringField(m,z,x,y,w=1.3){
   const l=hypot(x,y);
   if(!l)return;
   for(let j=-1;j<=1;j++){
     const p=mul([x,y,0],1.3*j/l);
     m.line(steps(-3.35,3.35,16,t=>add(p,[-t*y/l,t*x/l,z+w*.08*j])),'B',{arrows:1})
   }
 }
 def('axis',{
  span:32,plane:3,shape:['ax','ay','aperture'],parts:[['up','上偏转器'],['down','下偏转器'],['hole','对中光阑'],['lens','物镜'],['target','参考样品']],
  params:[['shiftX','束移 X',-1.8,1.8,.75,.05,'mm'],['shiftY','束移 Y',-1.8,1.8,.2,.05,'mm'],['tx','束倾 X',-95,95,10,1,'mrad'],['ty','束倾 Y',-95,95,0,1,'mrad'],
    ['ax','光阑 X',-1.6,1.6,.15,.05,'mm'],['ay','光阑 Y',-1.6,1.6,0,.05,'mm'],['aperture','孔半径',.4,2,1.15,.05,'mm'],['power','物镜焦度',.04,.24,.125,.005,'mm⁻¹'],['wobble','调焦摆幅',0,45,22,1,'%'],['freq','摆动频率',.2,4,1,.1,'Hz'],['drift','单向漂移',0,.2,.02,.005,'mm/s']],
  presets:[['理想对中',{shiftX:0,shiftY:0,tx:0,ty:0,ax:0,ay:0,drift:0}],['平行偏移',{shiftX:.84,shiftY:0,tx:0,ty:0,drift:0}],['束倾',{shiftX:0,shiftY:0,tx:76,ty:-30}],['复合偏移',{shiftX:.56,shiftY:-.33,tx:41,ty:-24,ax:.58}]],
  build(g,s){
    for(const [id,z] of [['up',-9],['down',-4.5]])g.part(id,[0,0,z*.42],()=>steering(g,z,3.3));
    g.part('hole',[2.2,0,-1],()=>g.flange(-.8,s.aperture,3.7,.32,'gold'));
    const plate=g.parts.find(p=>p.key==='hole');if(plate)plate.node.position.set(s.ax,s.ay,0);
    g.part('lens',[0,0,2],()=>g.local(offset(s,4),null,g=>g.lens(4,6.5,5.61,2.2)));
    g.part('target',[0,0,4],()=>{g.plate(12.22,4.28);const o=g.ball([0,0,11.75],.185,'gold');o.name='wobbler';g.move(o,()=>{})})
  },
  run(m,s){
    const delta=[s.shiftX,s.shiftY],alpha=[s.tx/1000,s.ty/1000],u=mul(delta,part(s,'up')/4.5),v=add(u,mul(sub(alpha,mul(delta,1/4.5)),part(s,'down')));
    const shift=mul(u,4.5),hole=[s.ax,s.ay],axis=offset(s,4);
    const lens=part(s,'lens')*s.power*sq(1-s.loss);
    const after=z=>add(shift,mul(v,z+4.5));
    const focus=t=>lens*(1+s.wobble*.01*sin(tau*t*s.freq*3));
    const accepted=[];
    const end=(pt,t)=>[0,1].map(i=>pt[i]+8*(v[i]-focus(t)*(pt[i]-axis[i]))+(i===0?s.drift*3*t:0));
    for(const [a,b] of disk(120,.56)){
      const init=[a,b],at=z=>[...add(init,after(z)),z],p=at(-.8);
      const blocked=on(s,'hole')&&hypot(p[0]-hole[0],p[1]-hole[1])>s.aperture;
      const line=[[a,b,-13.8],[a,b,-9],at(-4.5),p];
      if(!blocked){const q=at(4);accepted.push(q);line.push(q,[...end(q,0),12])}
      m.ray(line,blocked?'stopped':'electrons',blocked?'孔缘截获':on(s,'target')?'样品':'出射',{alpha:.29})
    }
    const C=[0,1].map(i=>mean(accepted.map(p=>p[i])));
    const center=t=>accepted.length?end(C,t):[0,0];
    const trajectory=steps(0,1,181,center);
    m.field=p=>{
     const b=Lab.solenoid(sub(p,axis),4,1.1,280*sqrt(lens));
     return {B:add(b,[-13*(u[1]*gauss(p[2]+9)+(v[1]-u[1])*gauss(p[2]+4.5)),13*(u[0]*gauss(p[2]+9)+(v[0]-u[0])*gauss(p[2]+4.5)),0])}
    };
    m.metric('束心往返振幅',accepted.length?hypot(C[0]-axis[0],C[1]-axis[1])*8*lens*s.wobble/100:0,'mm',3);
    m.metric('透过比例',accepted.length/1.2,'%',1);m.metric('束倾角',Math.atan(hypot(...v))/deg,'°',2);
    if(m.fast)return;
    m.line([[0,0,-14],[0,0,13]],'ideal',{alpha:1});m.line(trajectory.map(p=>[...p,11.87]),'return',{alpha:1});
    steeringField(m,-9,...u);steeringField(m,-4.5,...sub(v,u));
    m.chart('束心运动 · mm',[['X',trajectory.map(p=>p[0])],['Y',trajectory.map(p=>p[1])]],'0 → 3 s');
    m.points=trajectory;m.pointTitle='连续调焦 · 束心俯视轨迹';
    m.image('参考颗粒位置',(x,y)=>accepted.length&&on(s,'target')?Lab.phantom(x-center(.25)[0],y-center(.25)[1]):0);
    m.dynamic=t=>[fix(focus(t),3)+' mm⁻¹',accepted.length?'X '+fix(center(t)[0])+' · Y '+fix(center(t)[1])+' mm':'光阑截束'];
    m.sampleAt=0;
    m.drive=t=>{
      for(const {path,dest} of m.tracks)if(dest!=='孔缘截获')path[path.length-1]=[...end(path.at(-2),t),12]
    };
    m.animate=(rig,t)=>{
     const marker=rig.parts.find(p=>p.key==='target')?.node.getObjectByName('wobbler');
     if(marker)marker.position.set(...center(t),11.75)
    };
    m.label('上偏转器',[-2,1,-9],-1,'up');m.label('下偏转器',[2,1,-4.5],1,'down');m.label('光阑',[-2+s.ax,s.ay,-.8],-1,'hole');m.label('物镜',[4.55,0,4],1,'lens');
    m.label('参考点',t=>[...center(t),12],-1,'target','beam');
    m.explain='两级薄偏转，叠加物镜焦度的正弦变化与线性漂移。金束随调焦移动，青线是三秒内束心轨迹。测量与单电子追踪取初始焦度。截束时质心只统计通过的射线。'
  }
 });
 def('rock',{
  span:32,plane:3.5,shape:['gap','hole','gateZ'],parts:[['top','上偏转线圈'],['bottom','下偏转线圈'],['stop','限压孔'],['screen','落点屏']],
  params:[['mode','偏转方式',['独立调节','平行束移','孔心支点','定点摆动'],2],['topAngle','上级偏转',-220,220,124,2,'mrad'],['ratio','下级与上级之比',-3,.5,-1.4,.01,'',s=>!s.mode],['gap','线圈间距',3.7,7.7,5.5,.1,'mm'],['gateZ','光阑位置 Z',1,7,3.5,.1,'mm'],['hole','孔半径',.05,2,.52,.01,'mm'],['az','扫描方位',0,180,12,1,'°']],
  build(g,s){
    g.part('top',[0,0,-3.5],()=>steering(g,-2-s.gap,3.23));
    g.part('bottom',[0,0,-1.5],()=>steering(g,-2,3.23));
    g.part('stop',[3,0,1.8],()=>g.local(offset(s,s.gateZ),null,g=>g.flange(s.gateZ,s.hole,4.13,.53,'gold')));
    g.part('screen',[0,0,3],()=>g.plate(11.25,5.8))
  },
  run(m,s){
    const z0=-2-s.gap,z1=-2;
    const ratio=[s.ratio,-1,-1-s.gap/(s.gateZ-z1),-1-s.gap/(11-z1)][s.mode];
    const a=s.topAngle*.001*part(s,'top'),b=s.topAngle*.001*ratio*part(s,'bottom')*(1-s.loss),theta=s.az*deg;
    const x=(z,t)=>(a*max(z-z0,0)+b*max(z+2,0))*t;
    const p=(z,t)=>polar(x(z,t),theta,z);
    const pivot=abs(a+b)<1e-10?null:z1-s.gap*a/(a+b);
    const edge=x(11,1),center=offset(s,s.gateZ);
    m.metric('支点 Z',pivot??'平行或未偏转','mm');m.metric('单侧束移',edge,'mm',3);
    m.metric('入射倾角',Math.atan(a+b)/deg,'°');m.metric('下级偏转',1000*b,'mrad',1);
    m.field=([x,y,z])=>({B:polar(14*(a*gauss(z-z0)+b*gauss(z-z1)),theta+PI/2,0)});
    const ends=[];
    for(let i=-16;i<=16;i++){
      const t=i/16,q=p(s.gateZ,t),path=[[0,0,-13.9],[0,0,z0],p(z1,t),q];
      const stopped=on(s,'stop')&&hypot(q[0]-center[0],q[1]-center[1])>s.hole;
      if(!stopped){path.push(p(11,t));ends.push(path.at(-1))}
      m.ray(path,stopped?'stopped':i===16?'signal':'electrons',stopped?'孔缘':'通过',{alpha:i===16?1:.52})
    }
    m.metric('通过主光线',ends.length,'条',0);
    if(m.fast)return;
    m.points=ends;
    if(a)steeringField(m,z0,a*cos(theta),a*sin(theta));
    if(b)steeringField(m,z1,b*cos(theta),b*sin(theta));
    m.line([[0,0,-14],[0,0,12]],'axis');
    if(pivot!=null&&abs(pivot)<14){m.line(Lab.ring(.28,pivot),'return');m.label(pivot<z1?'虚支点':'支点',[0,0,pivot],-1,'','B')}
    m.chart('扫描边界 · mm',[['正向',steps(-13,11,121,z=>x(z,1))],['反向',steps(-13,11,121,z=>x(z,-1))]],'−13 → +11 mm');
    const blur=abs(x(s.gateZ,1))*.13;
    m.image('视场边缘',(u,v)=>on(s,'screen')&&ends.length?mean([-1,0,1].map(t=>Lab.phantom(u+blur*t*sq(u),v+.13*t*blur))):0);
    m.label('上级线圈',[-2,1,z0],-1,'top');m.label('下级线圈',[2,1,z1],1,'bottom');m.label('限压孔',[2.92,0,s.gateZ],1,'stop');m.label('落点屏',[2,0,11],1,'screen');
    m.explain='两级理想薄偏转器，主光线按近轴折线传播。支点指下级出射直线的交点。屏上小图以偏离孔心的距离示意离轴扩展。'
  }
 });
 return {saddle,steering,steeringField}
})();

'use strict';
(()=>{
 const {def,PI,tau,deg,clamp,sq,fix,steps,seq,cos,sin,sqrt,max,min,abs,hypot,add,mul,sub,unit,polar,on,offset,spot,part,rms,disk,exp,log,gauss,mean}=Lab;
 const S=scanOptics;
 const cache=new Map();
 function point(x,y,energy){
   const key=[x,y,energy].join(',');
   if(!cache.has(key)){
     if(cache.size>1600)cache.clear();
     cache.set(key,S.trace(x,y,energy))
   }
   return cache.get(key)
 }
 def('raster',{
   span:36,plane:4,time:'帧时钟',
   parts:[['X','X 轴马鞍线圈'],['Y','Y 轴马鞍线圈'],['form','陶瓷骨架'],['sample','扫描靶']],
   params:[['mode','驱动',['锯齿扫描','手动']],['amp','扫描幅值',.1,3,2.3,.1,'A',s=>!s.mode],
    ['ix','X 电流',-3,3,1.6,.1,'A',s=>s.mode],['iy','Y 电流',-3,3,.4,.1,'A',s=>s.mode],
    ['energy','束能',10,30,15,.5,'keV'],['fraction','帧内游标',0,100,32,.25,'%',s=>!s.mode],
    ['delay','放大器滞后',0,10,1,.25,'% 行周期']],
   shape:[],
   build(g,s){
     g.part('form',[0,0,-5],()=>{
       g.ring(0,5.9,6.26,10.9,'ceramic');for(const d of [-1,1])g.flange(d*5.61,5.52,7.6,.64,'dark')
     });
     for(let axis=0;axis<2;axis++)g.part(axis?'Y':'X',[axis?-3:3,axis?-2:2,axis?-2:2],()=>{
       for(const path of S.paths)for(let i=0;i<(s.magnify?2:5);i++){
          const k=1+.032*i;
          const a=path.map(([x,y,z])=>axis?[-y*k,x*k,z]:[x*k,y*k,z]);a.push(a[0]);
          g.tube(a,s.magnify?.109:.087,axis?'enamel':'wire',7)
       }
     });
     g.part('sample',[0,0,3.5],()=>{
       g.plate(15.25,7.43);
       const o=g.ball([0,0,14.94],.185,'wire');o.name='scanMark';g.move(o,()=>{})
     })
   },
   run(m,s){
    const drive=t=>{
      const u=S.drive(t,s.amp),d=S.drive((t+1-s.delay/(100*S.rows))%1,s.amp);
      const ix=part(s,'X')*(s.mode?s.ix:d.ix)*(1-s.loss),iy=part(s,'Y')*(s.mode?s.iy:u.iy);
      return {ix,iy,back:!s.mode&&u.back}
    };
    const cursor=s.fraction/100,now=drive(cursor),pt=point(now.ix,now.iy,s.energy);
    const pos=offset(s,S.sample);
    m.field=p=>{
      const [x,y,z]=sub(p,offset(s,p[2]));
      return {B:hypot(x,y)>5.5||abs(z)>15?null:mul(S.field(x,y,z,now.ix,now.iy,[0,0,0]),1000)}
    };
    m.metric('游标 X',pt.x+pos[0],'mm',3);m.metric('游标 Y',pt.y+pos[1],'mm',3);
    m.metric('偏转角',pt.angle,'mrad');m.metric('中心磁场',hypot(...m.field([0,0,0]).B),'mT');
    if(m.fast)return;
    const landing=t=>{const {ix,iy}=drive(t),r=point(ix,iy,s.energy);return add([r.x,r.y,S.sample],pos)};
    const trace=t=>{
      const {ix,iy,back}=drive(t),arr=new Float64Array(3*(S.intervals+1));
      S.trace(ix,iy,s.energy,arr);
      const path=seq(S.intervals+1,i=>[arr[3*i]+s.dx+s.tilt*arr[3*i+2]/1000,arr[3*i+1]+s.dy,arr[3*i+2]]);
      m.ray(path,back?'lost':'electrons',back?'回扫':'正扫',{alpha:t===cursor?1:.16,speed:Lab.speed(1000*s.energy)});
      return path.at(-1)
    };
    trace(cursor);
    const frame=steps(0,1,289,t=>drive(t));
    if(!s.mode){
      for(let j=0;j<12;j++){
        const edge=seq(5,i=>trace((j+i*S.sweep*.25)/12));
        m.line(edge,'return',{alpha:.93});
        m.line([edge.at(-1),landing((j+(1+S.sweep)*.5)/12),landing((j+1)/12)],'lost',{alpha:.33});
      }
    }
    Steering.steeringField(m,0,now.ix,now.iy);
    m.animate=(rig,t)=>{const o=rig.root.getObjectByName('scanMark');if(o){const p=landing(t);o.position.set(p[0],p[1],14.91)}};
    m.dynamic=t=>{const p=landing(t);return [s.mode?'手动偏转':drive(t).back?'回扫':'第 '+min(12,Math.floor(12*t)+1)+' 行',fix(p[0])+' × '+fix(p[1])+' mm']};
    m.chart('驱动波形 · A',[['快轴 X',frame.map(q=>q.ix)],['慢轴 Y',frame.map(q=>q.iy)]],'一帧 · 12 行',null,cursor);
    const radius=max(.1,hypot(...landing(.02).slice(0,2)));
    m.image('写入的视场',(x,y)=>on(s,'sample')?Lab.phantom(x*radius*.45*part(s,'X')+s.dx-s.delay*.04,y*radius*.45*part(s,'Y')+s.dy):0);
    m.label('X 快扫绕组',[0,-6.2,-3],-1,'X','beam');m.label('Y 慢扫绕组',[6.5,0,.5],1,'Y','B');
    m.label('线圈骨架',[-5.61,0,5.44],-1,'form');m.label('扫描落点',landing,1,'sample','beam');
    m.explain='马鞍线圈按有限直线段计算，孔内网格插值磁场，逐步积分电子方向。静态读数与磁场取帧内游标，播放时金色标记按行移动。外围线为采样轨迹。'
   }
 })
})();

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

'use strict';
(()=>{
 const {def,PI,tau,deg,clamp,sq,fix,steps,seq,cos,sin,sqrt,max,min,abs,hypot,add,mul,sub,unit,polar,on,offset,spot,part,rms,disk,exp,log,gauss,mean}=Lab;
 const labels=['球差','色差','离轴像散','彗差','场曲','畸变'];
 function errorModel(s,u,v,e,x=s.x,y=s.y){
    const A=s.level*.01*(1-s.loss)*part(s,'lens'),a=s.angle;
    const r=sq(u)+sq(v),h=x*x+y*y,d=x*u+y*v;
    const f=s.focus*.25;
    const [dx,dy]=[
     [-a*a*a*r*u,-a*a*a*r*v],
     [e*a*u,e*a*v],
     [a*(h*u-2*x*d),a*(h*v-2*y*d)],
     [a*a*(2*u*d+x*(r-1)),a*a*(2*v*d+y*(r-1))],
     [-a*h*u,-a*h*v],[x*h,y*h]
    ][s.kind];
    const q=on(s,'lens')?f:1;
    return [u*a*q+dx*A*.63,v*a*q+dy*A*.63]
 }
 def('errors',{
    span:28,plane:9,pitch:.24,shape:['angle'],
    parts:[['lens','物镜'],['ap','圆形孔径'],['sample','标样']],
    params:[['kind','像差',labels],['level','像差系数',-100,100,75,1,'%'],['angle','相对孔径',.15,1,.89,.01],['focus','焦面位置',-3,3,0,.05,'mm'],['x','视场 X',-1,1,.65,.05],['y','视场 Y',-1,1,0,.05]],
    presets:[['理想物镜',{level:0,focus:0}],['中心',{x:0,y:0}],['边缘',{x:.9,y:.3}]],
    build(g,s){
      g.part('lens',[0,0,-2],()=>g.lens(-2.8,7.27,6.12,2.68));
      g.part('ap',[0,0,-4],()=>g.flange(-7,2.57*s.angle,4.96,.34,'gold'));
      g.part('sample',[0,0,4],()=>g.plate(10.2,6.74))
    },
    run(m,s){
      const q={...s,angle:on(s,'ap')?s.angle:1};
      const pts=[],delta=[],aperture=disk(105);
      const center=offset(s,-2.8);
      const goal=[s.x*2.7,s.y*2.7,10];
      for(const [i,[u,v]] of aperture.entries()){
        const e=i%3-1;
        const start=[u*q.angle*2.55,v*q.angle*2.55,-12];
        const [x,y]=errorModel(q,u,v,e);
        const dx=x*1.7+center[0],dy=y*1.7+center[1];
        const target=add(goal,[dx,dy,0]);pts.push(target);delta.push([dx,dy,e]);
        m.ray([start,[start[0],start[1],-2.8],target],s.kind===1?['signal','electrons','secondary'][e+1]:'electrons',on(s,'sample')?'落在标样':'离开',{alpha:.38})
      }
      const centroid=[0,1].map(j=>mean(pts.map(p=>p[j])));
      const radius=sqrt(mean(pts.map(p=>sq(p[0]-centroid[0])+sq(p[1]-centroid[1]))));
      m.metric('束斑 RMS',radius,'mm',4);m.metric('质心偏移',hypot(centroid[0]-goal[0],centroid[1]-goal[1]),'mm',3);
      m.metric('子午边缘偏差',errorModel(q,1,0,1)[0],'',4);
      m.field=p=>({B:Lab.solenoid(sub(p,center),-2.8,1.18,160*part(s,'lens'))});
      if(m.fast)return;
      m.points=pts.map(([x,y])=>[x-goal[0],y-goal[1]]);m.pointTitle='相对指令位置的落点';
      for(const [x,y] of aperture.filter((_,j)=>j%12===0))m.line([[x*2.55*q.angle,y*2.55*q.angle,-2.8],goal],'ideal');
      m.chart('孔径扇形图 · 横向偏差',[['X',steps(-1,1,101,t=>errorModel(q,t,0,1)[0])],['Y',steps(-1,1,101,t=>errorModel(q,t,0,1)[1])]],'归一孔径 −1 → +1');
      const rays=aperture.filter((_,i)=>i%5===0);
      m.image('同一网格的扫描图',(x,y)=>{
        if(!on(s,'sample'))return 0;
        let v=0;
        for(let j=0;j<rays.length;j++){
          const p=rays[j],d=errorModel(q,p[0],p[1],j%3-1,x,y);
          const u=x+d[0]*.24+center[0]*.2,z=y+d[1]*.24+center[1]*.2;
          v+=.15+.73*gauss(min(abs(sin(u*13)),abs(sin(z*10))),.155);
        }
        return v/rays.length
      },1.45);
      m.label('圆瞳',[-3,0,-7],-1,'ap');m.label('物镜',[4,1,-2.8],1,'lens');
      m.label('指令位置',goal,-1,'sample');m.label('实际质心',[...centroid,10],1,'sample','beam');
      m.explain='六种模式分别使用三阶横向像差项，色差取三档能量。落点图对应单一视场，网格逐点扫描全视场。横向比例放大，场探针给出标称物镜近轴场。'
    }
 });
 def('hexapole',{
   span:36,pitch:.25,plane:-3,shape:['rotation','relay'],
   parts:[['first','第一六极器'],['L1','传递透镜一'],['L2','传递透镜二'],['second','第二六极器'],['objective','圆物镜'],['sample','样品']],
   params:[['K1','第一六极强度',0,1.7,1,.02],['K2','第二六极强度',0,1.7,.64,.02],['rotation','相对转角',-60,60,0,.5,'°'],['relay','传递倍率',.65,1.35,1,.01],['cs','物镜球差系数',0,2,1,.05,'mm'],['alpha','相对孔径',.1,1,.92,.01],['focus','相对焦移',-.4,.4,0,.01]],
   presets:[['仅物镜',{K1:0,K2:0}],['单六极',{K1:1,K2:0}],['共轭配对',{K1:1,K2:1,rotation:0,relay:1,cs:1,focus:0}]],
   build(g,s){
     for(const [key,z] of [['first',-10.5],['second',3.5]])g.part(key,[0,0,z<0?-4:2],()=>{
        Poles.yoke(g,z,5.6);Poles.poles(g,z,5.6,6,key==='first'?0:s.rotation*deg)
     });
     for(const [key,z] of [['L1',-7.2],['L2',-.2]])g.part(key,[0,0,z*.35],()=>g.lens(z,4.8,2.47,1.58));
     g.part('objective',[0,0,4],()=>g.lens(8.1,5.33,3.68,1.65));
     g.part('sample',[0,0,6],()=>g.plate(14.25,4))
   },
   run(m,s){
     const K1=part(s,'first')*s.K1,K2=part(s,'second')*s.K2*(1-s.loss);
     const theta=3*s.rotation*deg,relay=part(s,'L1')*part(s,'L2'),M=s.relay;
     const U=K1-K2*relay*M*M*cos(theta),V=-K2*relay*M*M*sin(theta);
     const Cs=part(s,'objective')*s.cs-.5*(K1*K1+K2*K2*relay*M**3);
     const off=offset(s,3.5);
     const B=p=>add(add(Poles.field(p,3,0,K1*4,2,-10.5),Poles.field(sub(p,off),3,theta/3,K2*4,2,3.5)),[['L1',-7.2],['L2',-.2],['objective',8.1]].reduce((q,[id,z])=>add(q,Lab.solenoid(p,z,.68,part(s,id)*120)),[0,0,0]));
     m.field=p=>({B:B(p)});
     const hits=[],middle=[];
     for(const [x,y] of disk(144,s.alpha)){
        const A=x*x-y*y,H=-2*x*y,r2=x*x+y*y;
        const p=[x+.46*K1*A,y+.46*K1*H,-7.2];middle.push(p);
        const q=[-x*M*relay+p[0]*(1-relay),-y*M*relay+p[1]*(1-relay),3.5];
        const dx=.55*(A*U-H*V)-Cs*r2*x*.52+s.focus*x+off[0]*K2*.33,dy=.55*(H*U+A*V)-Cs*r2*y*.52+s.focus*y+off[1]*K2*.33;
        const target=on(s,'objective')?[dx,dy,14]:[q[0]*2+dx,q[1]*2+dy,14];
        hits.push(target);
        m.ray([[x,y,-15.5],[x,y,-10.5],p,[q[0]-.46*K1*A,q[1]-.46*K1*H,-.2],q,[q[0]+dx*.19,q[1]+dy*.19,8.1],target],'electrons',on(s,'sample')?'到达样品':'出射',{alpha:.28})
     }
     m.metric('等效净球差',Cs,'mm',3);m.metric('三重像散系数',hypot(U,V),'',3);m.metric('末端 RMS',rms(hits),'mm',3);
     if(m.fast)return;
     for(const z of [-10.5,3.5])Poles.arrows(m,B,z,2);
     m.chart('相对角度与球差项',[['物镜',steps(0,1,81,r=>s.cs*part(s,'objective')*r**3)],['配对后',steps(0,1,81,r=>Cs*r**3)]],'轴线 → 边缘');
     m.points=hits;m.pointTitle='样品面 · 剩余像差';
     spot(m,on(s,'sample')?hits:[],.65,1,'细条纹');
     m.image('第一六极后的截面',(x,y)=>{
       const r=hypot(x,y),a=Math.atan2(y,x);
       return .08+.8*gauss(r-.53-.12*K1*cos(3*a),.045)
     },1);
     m.label('第一六极',[-4,0,-10.5],-1,'first');m.label('传递镜 1',[3,0,-7.2],1,'L1');m.label('传递镜 2',[3,0,-.2],1,'L2');
     m.label('第二六极',[-4,0,3.5],-1,'second');m.label('圆物镜',[3.9,0,8.1],1,'objective');m.label('样品',[-2.3,0,14],-1,'sample');
     m.explain='简化共轭传递，六极场二次项按三倍角相减，负球差按强度平方标度演示。单位强度对应每段 −0.5 mm，忽略高阶残差、衍射和色差。可在 Z = −7.2、3.5、14 mm 观察截面。'
   }
 })
})();

'use strict';
const Collectors=(()=>{
 const {def,PI,tau,deg,clamp,sq,fix,steps,seq,cos,sin,sqrt,max,min,abs,hypot,add,mul,sub,unit,polar,on,offset,spot,part,rms,disk,exp,log,gauss,mean,lerp,random}=Lab;
 function grid(g,z,r,n,cut=false){
   g.ring(z,r,r*1.15,.18,'gold',cut);
   for(let i=1;i<n;i++){
    const x=r*(i*2/n-1),b=sqrt(max(0,r*r-x*x));
    g.rod([x,-b,z],[x,b,z],.021,'bright',7);
    g.rod([-b,x,z],[b,x,z],.021,'bright',7)
   }
 }
 function source(g,x,y,z,R=2.3){
   g.local([x,y,z+.21],null,g=>g.plate(0,R));
   g.ball([x,y,z],.24,'bright')
 }
 function primary(m,x,y,z,start=z-8){
   m.ray([[x,y,start],[x,y,z]],'input','入射点',{copies:5,name:'入射电子'})
 }
 const stageX=(i,n)=>4+(i+.45)*9.4/n;
 def('scintillator',{
    span:38,yaw:-.21,pitch:.30,plane:0,time:'信号接力',duration:12,
    parts:[['specimen','样品与物镜'],['grid','收集栅网'],['flash','闪烁体'],['pipe','光导'],['cathode','光阴极'],['dynodes','倍增极'],['anode','阳极']],
    params:[['bias','栅网偏压',-80,350,200,5,'V'],['distance','收集距离',3,9,5,.25,'mm'],['voltage','闪烁体电压',1,14,10,.5,'kV'],['qe','光阴极量子效率',1,50,24,1,'%'],['stages','倍增级数',2,12,8],['gain','每级平均增益',1,6,3,.1,'×'],['e','初始动能',1,45,6,1,'eV']],
    shape:['distance','stages'],
    build(g,s){
      const x=-5.94-s.distance;
      g.part('specimen',[-3,0,3],()=>{source(g,x,0,3.7,2.28);g.local([x,0,-6],null,g=>g.lens(0,3.7,3.82,1.15))});
      g.local([0,0,0],[1,0,0],g=>{
        g.part('grid',[0,0,-2.5],()=>{grid(g,-6.1,2.22,13);g.ring(-5.31,2.22,2.4,1.54,'dark')});
        g.part('flash',[0,0,-1.22],()=>{g.flange(-4.33,1.76,2.61,.39);g.ring(-4.51,0,1.83,.22,'sensor',false);g.torus(-4.64,1.61,.08,'gold',false)});
        g.part('pipe',[0,-2.3,0],()=>{
          g.ring(-.65,0,1.71,7.13,'glass',false);
          for(let j=0;j<6;j++)g.torus(-3.94+j*1.24,1.7,.037,'bright',false)
        });
        g.part('cathode',[0,0,.98],()=>{g.ring(3.15,0,1.93,.16,'violet');g.flange(3.09,1.89,2.56,.53)});
        g.part('dynodes',[0,0,2.36],()=>{
          g.ring(8.67,2.05,2.29,10.58,'steel');g.ring(8.67,2.01,2.07,10.54,'glass',false);
          for(let j=0;j<s.stages;j++){
           const X=(j%2?1:-1)*1.12,Z=stageX(j,s.stages);
           const q=g.box([X,0,Z],[.21,2.37,7.33/s.stages],'gold',.053);q.rotation.y=X*.31;
           g.rod([X,0,Z],[X,-2.02,Z],.078,'bright');
           g.torus(Z,2.28,.041,'dark')
          }
        });
        g.part('anode',[0,0,4],()=>{
          g.ring(14.21,0,2.2,.38,'gold',false);g.flange(14.68,.32,2.77,.53);
          g.rod([0,0,14.2],[0,0,16.1],.18,'copper');
          for(let i=0;i<9;i++){const a=tau*i/9;g.rod(polar(1.48,a,14.84),polar(1.48,a,15.82),.088,'gold')}
        })
      })
    },
    run(m,s){
      const x=-5.94-s.distance,origin=[x,0,3.7],rng=random(193);
      const V=part(s,'grid')*s.bias,pull=clamp(.09+V/410-.016*(s.e-6)-.032*(s.distance-5),0,.91);
      const sh=offset(s,-6);
      if(on(s,'specimen'))primary(m,x,0,3.7,-11);
      let landed=0;
      if(on(s,'specimen'))for(let i=0;i<72;i++){
       const u=(rng()-.5)*7.6,v=(rng()-.5)*8.4;
       const y=u*(1-pull)+sh[1],z=v*(1-pull)+sh[0];
       const ok=hypot(y,z)<2.18&&V>-s.e;
       const target=[ok&&on(s,'flash')?-4.64:-6.1,y,z];
       const p=steps(0,1,36,t=>[lerp(x,target[0],t),y*t,lerp(3.7,z,t)-(.9+1.4*rng0(i))*sin(t*PI)]);
       if(ok&&on(s,'flash'))landed++;
       m.ray(p,'secondary',ok&&on(s,'flash')?'命中闪烁体':'未转光',{window:[0,.31],name:'二次电子',alpha:.34})
      }
      function rng0(i){return .5+.4*sin(i*2.4)}
      const photons=landed*s.voltage*13,photo=photons*part(s,'pipe')*part(s,'cathode')*.33*s.qe/100;
      const A=on(s,'dynodes')?s.gain**s.stages:0,signal=A*photo*part(s,'anode')*(1-s.loss);
      m.metric('收集比例',landed/72*100,'%',1);m.metric('平均光子数',photons,'',0);
      m.metric('平均初级光电子',photo,'',1);m.metric('倍增增益',A,'×',1);m.metric('输出电荷',signal*1.602176634e-7,'pC',4);
      const voltage=([x,y,z])=>V*(1+Math.tanh((x+7.1)/2))/2+s.voltage*1000*part(s,'flash')*(1+Math.tanh((x+5.25)*2))/2;
      m.field=p=>({E:Lab.potentialField(voltage,p),V:voltage(p)});
      if(m.fast)return;
      if(photons&&on(s,'pipe'))for(let i=0;i<14;i++){
       const yy=(rng()-.5)*1.2,a=.55+rng()*.68;
       m.ray(steps(0,1,51,t=>[lerp(-4.37,3.12,t),yy,a*2/PI*Math.asin(sin((i+9)*t+i))]),'light','光导末端',{window:[.31,.52],name:'光子',alpha:.77})
      }
      if(photo&&A){
       let a=[3.28,0,0];
       for(let j=0;j<=s.stages;j++){
         const b=j===s.stages?[14.01,0,0]:[stageX(j,s.stages),0,j%2?-1.04:1.04];
         for(let n=0;n<min(9,1+Math.floor((s.gain-1)*j));n++){
           const lateral=(rng()-.5)*1.91;
           const path=steps(0,1,18,t=>[lerp(a[0],b[0],t)+.26*sin(PI*t),lateral*sin(PI*t),lerp(a[2],b[2],t)]);
           m.ray(path,'signal',j===s.stages?on(s,'anode')?'阳极':'离窗':'第 '+(j+1)+' 级',{name:'光电子',window:[.52+.47*j/(s.stages+1),.52+.47*(j+1)/(s.stages+1)],alpha:.64})
         }
         a=b
       }
      }
      for(let j=-3;j<=3;j++)m.line([[-4.73,.5*j,0],[-6.01,.5*j,0]],'E',{arrows:1});
      m.chart('光电子数 · log₁₀(1 + N)',[['级联',seq(s.stages+1,j=>Math.log10(1+photo*(j?part(s,'dynodes'):1)*s.gain**j))]],'光阴极 → 第 '+s.stages+' 级');
      m.chart('归一化脉冲',[['输出',steps(0,1,151,t=>signal>0?gauss(t-.68,t<.68?.035:.12):0)]],'相对读出时间');
      m.image('侧置二次电子',(u,v)=>Lab.phantom(u,v)*min(1.25,Math.log10(1+signal)/5));
      m.dynamic=t=>[t<.31?'收集二次电子':t<.52?'闪烁与导光':t<.97?'倍增 · 第 '+min(s.stages,1+Math.floor((t-.52)/.47*(s.stages+1)))+' 级':'阳极读出',fix(signal*1.602176634e-7,3)+' pC'];
      m.timing='各阶段分别慢放，图上每条轨迹代表一组载体。';
      m.label('样品',origin,-1,'specimen');m.label('收集栅网',[-6.1,1,-1.8],-1,'grid');m.label('闪烁体',[-4.55,1.32,1.05],-1,'flash','B');
      m.label('光导',[0,0,-1.51],1,'pipe');m.label('光阴极',[3.22,0,1.51],1,'cathode');m.label('倍增极',[8,.2,-.84],1,'dynodes');m.label('阳极',[14.1,.81,.6],1,'anode');
      m.explain='青色二次电子、蓝色光子、紫色光电子。栅网采用角度收集近似，闪烁效率 13 光子/keV、光导传输率 33% 为例值。未计饱和，探针给出入口电势近似。'
    }
 });
 return {grid,source,primary}
})();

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

'use strict';
(()=>{
 const {def,PI,tau,deg,clamp,sq,fix,steps,seq,cos,sin,sqrt,max,min,abs,hypot,add,mul,sub,unit,polar,on,offset,spot,part,rms,disk,exp,log,gauss,mean,lerp,speed}=Lab;
 const {boris,addTrack}=Charged;
 function cup(g){
   g.ring(0,1.18,1.44,2.25,'steel');g.torus(-1.13,1.33,.1,'bright',false);
   Collectors.grid(g,-1.1,1.15,11);g.ring(.34,0,1.11,.22,'chip',false);
   g.ring(1.13,0,1.66,.49,'dark');g.bolts(1.42,1.32,8,.12,false);
   g.rod([0,0,1.34],[0,0,3.26],.39,'gold');g.ring(2.17,.34,.61,1.54,'ceramic',false)
 }
 def('wien',{
   span:29,pitch:.29,yaw:-.18,plane:-3,
   parts:[['magnet','横向磁极与线圈'],['plates','偏转电极'],['aperture','出射孔'],['detector','侧收集器'],['target','样品']],
   params:[['kv','入射动能',1,30,10,.5,'keV'],['secondary','返回动能',60,3000,320,10,'eV'],['balanced','电场控制',['手动','按入射速度配平'],1],['E','横向电场',-280,280,60,1,'V/mm',s=>!s.balanced],
    ['B','横向磁场',-3,3,1.5,.05,'mT'],['enableE','电场',['关闭','开启'],1],['enableB','磁场',['关闭','开启'],1],['angle','返回倾角',-20,20,6,1,'°']],
   presets:[['配平入射',{balanced:1,enableE:1,enableB:1}],['仅电场',{enableB:0,enableE:1}],['仅磁场',{enableE:0,enableB:1}]],
   shape:[],
   build(g,s){
    g.part('magnet',[0,-3.8,0],()=>{
      for(const d of (g.cut?[-1]:[-1,1]))g.local([0,d*3.55,0],[0,d,0],g=>{
        g.ring(2.22,0,1.2,4.43,'steel',false);
        g.ring(.28,0,2.02,.62,'bright',false);
        g.stack(2.28,2.41,1.28,2.62,12,5,d===1?g.cut:false);
        g.flange(4.11,.66,2.77,.78,'dark')
      });
      g.box([3.71,g.cut?-3.92:0,5.77],[1.2,g.cut?9.3:17.15,1],'dark',.11);
      for(const i of (g.cut?[-1]:[-1,1]))g.box([0,i*8.02,2.47],[6.28,.92,6.8],'steel',.08)
    });
    g.part('plates',[3,0,0],()=>Apertures.plates(g,0,2.75,6,3.7));
    g.part('aperture',[0,0,-3],()=>g.flange(-7.4,.88,3.12,.45));
    g.part('detector',[-3,0,0],()=>g.local([-5.15,0,-5.74],[-1,0,-.37],cup));
    g.part('target',[0,0,2.92],()=>g.plate(10.23,4.41))
   },
   run(m,s){
     const v=speed(s.kv*1000);
     const B0=s.B*(1-s.loss),B=B0*part(s,'magnet')*s.enableB;
     const E=(s.balanced?v*B0/1e6:s.E)*s.enableE*part(s,'plates');
     const envelope=z=>.5*(Math.tanh((z+3)*5)-Math.tanh((z-3)*5));
     m.field=p=>{
       const f=envelope(p[2]);
       return {E:[E*f,0,0],B:[0,B*f,0],V:-E*f*p[0]}
     };
     const impact=(p,prev,u)=>abs(p[0])>2.51&&abs(p[2])<2.99&&on(s,'plates')?'电极':abs(p[1])>3.52&&abs(p[2])<2.1&&on(s,'magnet')?'磁极':null;
     const result=[];
     for(const dir of [1,-1]){
       for(const [j,[x,y]] of [[0,0],...disk(m.fast?0:21,.33)].entries()){
         const ev=dir>0?s.kv*1000:s.secondary;
         const start=dir>0?[x+s.dx,y+s.dy,-12]:[x,y,10];
         const theta=dir===1?s.tilt*.001:s.angle*deg;
         const tr=boris(start,[sin(theta),0,dir*cos(theta)],ev,m.field,(p,q,u)=>{
           const plate=impact(p,q,u);if(plate)return plate;
           if(on(s,'aperture')&&abs(p[2]+7.4)<.22&&hypot(p[0],p[1])>.88&&hypot(p[0],p[1])<3.12)return '孔缘';
           if(dir<0&&on(s,'detector')&&p[0]<-4&&abs(p[2]+5.3)<1.28&&abs(p[1])<1.23)return '侧探头';
           if(p[2]>=10&&dir>0)return on(s,'target')?'样品':'出射';
           if(p[2]<-12.08||hypot(...p)>14)return '离窗'
         },{step:.095,n:386});
         if(!j)result.push(tr);
         addTrack(m,tr,dir>0?'electrons':'return',dir>0?'入射电子':'返回电子',{alpha:j?.27:1})
       }
     }
     const left=.0001602176634;
     m.metric('入射横向合力',left*(v*B/1e6-E),'pN',5);
     m.metric('电场力 X',-left*E,'pN',4);m.metric('入射磁力 X',left*v*B/1e6,'pN',4);
     m.metric('返回横向合力',-left*(E+speed(s.secondary)*cos(s.angle*deg)*B/1e6),'pN',4);
     m.metric('横向电场',E,'V/mm',2);m.metric('下行末端偏移',result[0].path.at(-1)[0],'mm',3);
     if(m.fast)return;
     for(let j=-2;j<=2;j++){
       if(E)m.line([[-2.44*Math.sign(E),0,j],[2.44*Math.sign(E),0,j]],'E',{arrows:1});
       if(B)m.line([[j*.87,-3.5*Math.sign(B),0],[j*.87,3.5*Math.sign(B),0]],'B',{arrows:1})
     }
     for(const [z,a] of [[.45,v],[-.45,-speed(s.secondary)]]){
       const k=clamp((a*B/1e6-E)/87,-2.2,2.2);
       if(abs(k)>.001)m.line([[0,0,z],[k,0,z]],'positive',{arrows:1,alpha:1})
     }
     m.chart('沿各自行程的横移 · mm',result.map((tr,i)=>[i?'返回':'入射',tr.path.map(p=>p[0])]),'起点 → 各自终点');
     const score=m.counts['侧探头']||0;
     m.image('侧向分离后的信号',(x,y)=>Lab.phantom(x,y)*score/22);
     m.label('偏转电极',[2.6,0,-1.47],1,'plates');m.label('磁极',[0,-4.1,1.51],1,'magnet');m.label('侧收集器',[-5.2,0,-5.72],-1,'detector');
     m.label('入口孔',[1.3,0,-7.4],1,'aperture');m.label('返回电子',[0,0,7.62],-1,'target','B');
     m.explain='入射沿 +Z，电场沿 X，磁场沿 Y。剖开时隐藏前磁极。采用同形轴向包络与相对论动量积分。力表按两束在场中心的名义轴向速度计算。红箭头为横向合力，返回束由样品侧独立注入。'
   }
 });
 def('ttl',{
  span:29,pitch:.21,plane:-1.1,shape:['bore','bias','collector'],
  parts:[['obj','浸没物镜'],['extract','抽取电极'],['ring','接收环'],['target','样品']],
  params:[['B','轴向场强',0,135,21,1,'mT'],['bias','抽取电压',0,400,110,5,'V'],['energy','二次电子动能',1,80,12,1,'eV'],['theta','标记出射角',0,80,44,1,'°'],['bore','物镜孔半径',.6,3,1.9,.1,'mm'],['collector','收集环内半径',.1,1.4,.35,.05,'mm']],
  build(g,s){
    g.part('obj',[0,0,-1],()=>g.lens(-.3,7.3,6.7,s.bore,2.21));
    g.part('extract',[0,0,2.4],()=>{g.flange(4.25,2.77,5.54,.41,'gold');g.torus(4.55,2.91,.124,'gold')});
    g.part('ring',[0,0,-4],()=>{g.ring(-7.31,s.collector,3.09,.25,'sensor',false);g.flange(-7.64,3.04,4.66,.77);g.torus(-7.31,1.83,.04,'gold',false)});
    g.part('target',[0,0,4],()=>Collectors.source(g,0,0,9.1,4))
  },
  run(m,s){
    const bias=s.bias*part(s,'extract'),B0=s.B*(1-s.loss)*part(s,'obj');
    const pot=([x,y,z])=>bias*clamp((9-z)/4.75);
    m.field=p=>({B:Charged.axisField(p,s,1.6,7.3,B0),V:pot(p),E:Lab.potentialField(pot,p)});
    let captured=0;
    if(on(s,'target'))Collectors.primary(m,0,0,9,-12.5);
    const trace=angle=>{
      const a=angle*deg;
      return boris([0,0,8.96],[sin(a),0,-cos(a)],s.energy,m.field,p=>{
        const R=hypot(p[0],p[1]);
        if(p[2]<-7.17)return on(s,'ring')&&R>s.collector&&R<3.09?'进入收集环':'未命中';
        if(abs(p[2]+.3)<3.4&&R>s.bore&&on(s,'obj'))return '物镜孔壁';
        if(abs(p[2]-4.25)<.21&&R>2.77&&on(s,'extract'))return '电极截获';
        if(p[2]>9||R>10)return '返回样品侧'
      },{step:.12,n:800,limit:.32})
    };
    const r=trace(s.theta);if(on(s,'target'))addTrack(m,r,'signal','标记电子',{alpha:1});
    const angles=seq(39,i=>i*2);
    const distribution=angles.map(a=>{
       const t=trace(a);
       if(on(s,'target')){
        addTrack(m,t,'secondary','二次电子',{alpha:.55});if(t.end==='进入收集环')captured++
       }
       return t.end==='进入收集环'?1:0
    });
    m.metric('被收集的角度样本',captured,'/ 39',0);m.metric('标记电子末半径',hypot(...r.path.at(-1).slice(0,2)),'mm',3);
    m.metric('标记电子末能量',r.energy.at(-1),'eV',2);m.metric('标记电子去向',on(s,'target')?r.end:'无样品');
    if(m.fast)return;
    if(B0)Magnet.fieldLines(m,p=>m.field(p).B,seq(10,i=>polar(1.5,i*tau/10,0)),'B',.22,72);
    if(bias)for(let i=0;i<8;i++){const a=i*tau/8;m.line([polar(2.68,a,4.47),polar(2.68,a,8.8)],'E',{arrows:1})}
    m.chart('极角接收窗口',[['是否命中',distribution]],'0 → 76° · 每 2° 一条',[0,1],s.theta/80);
    m.image('镜筒内信号',(x,y)=>Lab.phantom(x,y)*sqrt(captured/39));
    m.label('收集环',[-2,0,-7.5],-1,'ring');m.label('物镜',[-4.7,0,-1],-1,'obj');m.label('抽取电极',[3.1,0,4.25],1,'extract');
    m.label('入射与返回',[0,0,8.96],1,'target','B');
    m.explain='青线为不同极角的电子，紫线为单独标记。取同一方位的 39 个极角样本，命中比例不等于全立体角收集效率。抽取场近似为平行板，物镜按近轴场展开。'
  }
 });
})();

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

'use strict';
(()=>{
 const {def,PI,tau,deg,clamp,sq,fix,steps,seq,cos,sin,sqrt,max,min,abs,hypot,add,mul,sub,unit,polar,on,offset,spot,part,rms,disk,exp,log,gauss,mean,lerp,random}=Lab;
 def('sdd',{
   span:22,pitch:.56,plane:-.34,time:'一次光子事件',duration:11,
   parts:[['window','入口窗与栅格'],['silicon','耗尽硅片'],['rings','漂移环'],['anode','中心阳极'],['board','前放与冷端']],
   params:[['keV','入射光子能量',.2,16,5.9,.01,'keV'],['r','入射位置',0,4.5,3.35,.05,'mm'],['field','径向场幅值',0,32,12,.5,'V/mm'],
     ['depth','吸收深度',1,99,58,1,'%'],['eff','收集效率',10,100,97,1,'%'],['cap','等效电容',20,250,90,5,'fF'],['width','能量半高宽',55,260,125,5,'eV'],['double','脉冲',['单光子','双光子重叠']]],
   presets:[['Al Kα₁',{keV:1.49}],['Fe Kα₁',{keV:6.41}],['Cu Kα₁',{keV:8.05}]],shape:[],
   scaleNote:'标称有效硅厚 0.45 mm，教学模式把深度放大 6 倍。窗和连线为可见性加厚。',
   build(g,s){
     const h=s.magnify?2.7:.45;
     g.part('window',[0,0,-4.1],()=>{
       g.flange(-h-.93,4.85,6.42,.57);
       g.ring(-h-.83,0,4.89,.045,'glass',false);
       for(let j=-4;j<=4;j++){
         const q=sqrt(4.8**2-j*j);
         g.rod([j,-q,-h-.94],[j,q,-h-.94],.048,'dark',6);
         g.rod([-q,j,-h-.94],[q,j,-h-.94],.048,'dark',6)
       }
     });
     g.part('silicon',[0,0,-1.88],()=>{
       g.ring(-h/2,0,4.86,h,'glass',false);g.ring(-h/2,4.86,5.53,h,'chip');
       g.ring(-h-.017,0,4.88,.026,'chip');g.torus(-h,4.65,.082,'gold');
       g.ring(-h/2,5.53,6.33,h+.24,'ceramic')
     });
     g.part('rings',[0,1,1.1],()=>{
       for(let j=0;j<15;j++){
        g.ring(.075,.37+j*.294,.52+j*.294,.072,j%3?'gold':'copper',false);
        g.ball([-.44-j*.294,0,.16],.052,'bright')
       }
       g.ring(.15,4.79,5.49,.32,'steel')
     });
     g.part('anode',[2.22,0,2.83],()=>{
       g.ring(.05,0,.27,.15,'gold',false);g.rod([0,0,.13],[0,0,1.65],.09,'wire');
       g.tube([[0,0,1.63],[.54,0,1.5],[1.73,.44,1.37],[2.22,.68,1.17]],.047,'gold')
     });
     g.part('board',[0,0,4.55],()=>{
       g.ring(2.02,.36,5.4,.45,'chip');g.box([2.31,.71,1.45],[1.54,1.23,.82],'ink',.08);
       for(let j=0;j<6;j++)for(const d of [-1,1])g.box([1.69+.238*j,.71+d*.73,1.78],[.098,.37,.13],'gold');
       g.ring(2.78,0,4.71,.78,'ceramic');
       for(let j=0;j<5;j++)g.ring(3.46+.38*j,0,4.9,.22,'copper')
     })
   },
   run(m,s){
     const E=s.keV*1000,h=s.magnify?2.7:.45,r=min(4.84,hypot(s.r+s.dx,s.dy)),z=h*(s.depth/100-1);
     const F=s.field*part(s,'rings')*(1-s.loss),T=part(s,'silicon');
     const n=T*E/3.6,q=n*s.eff*.01*(F||r<.27?1:0)*part(s,'anode'),charge=q*.0001602176634,volts=1000*charge/s.cap*part(s,'board');
     const ns=r/(.000135*max(.001,F)),peak=q&&volts?E*s.eff/100*(s.double?2:1):0;
     m.metric('平均电子空穴对',n,'对',0);m.metric('收集电荷',charge,'fC',4);
     m.metric('理想漂移时间',F?ns:'无径向场','ns',1);
     m.metric('阳极脉冲',volts*(s.double?2:1),'mV',3);m.metric('峰位示例',peak/1000,'keV',3);
     m.field=([x,y,Z])=>{
       const R=hypot(x,y),inChip=T&&Z<=0&&Z>=-h&&R<4.9;
       const b=inChip?F:0;
       return {E:[b*x/max(.03,R),b*y/max(.03,R),inChip?-(Z/h+.42)*36:0],V:inChip?-b*R+18*.45*sq(Z/h+.42):0}
     };
     if(m.fast)return;
     const p=[s.r+s.dx,s.dy,z];
     m.ray([[s.r+s.dx-8*s.tilt/1000,s.dy,-9.5],T?p:[p[0],p[1],4]],'light',T?'吸收':'穿过',{window:[0,.25],name:'X 射线光子'});
     if(T){
       const rng=random(64);
       for(let i=0;i<42;i++){
        const hit=i/42<s.eff/100&&q>0;
        const path=steps(0,1,48,t=>[lerp(p[0],hit?0:p[0]*.81,t)+.18*(rng()-.5)*sin(t*PI),p[1]*(1-t)+(rng()-.5)*.27*sin(PI*t),lerp(z,hit?0:-.42*h,t)-.21*h*sin(PI*t)]);
        m.ray(path,'secondary',hit?'收集':'损失',{window:[.26,.63+.08*rng()],name:'漂移电子'});
        if(i<17)m.ray([p,[p[0]+rng()-.5,p[1]+rng()-.5,-h]],'positive','背电极',{window:[.26,.4+.04*rng()],name:'空穴'})
       }
       if(volts)m.ray([[0,0,.07],[0,0,1.64],[2.22,.68,1.34]],'signal','前放',{window:[.73,.91],name:'读出信号'});
       if(F)for(let i=0;i<16;i++)m.line([polar(.32,tau*i/16,-h*.45),polar(4.6,tau*i/16,-h*.45)],'E',{arrows:2})
     }
     const maxE=max(10,2.16*s.keV),width=s.width/2.355;
     m.chart('前置放大器 · mV',[['成形信号',steps(0,1,151,t=>volts*(gauss(t-.53,.095)+(s.double?gauss(t-.57,.095):0)))]],'相对时间');
     m.chart('能谱 · 相对计数',[['记录峰',steps(0,maxE,512,t=>peak?gauss(t*1000-peak,width):0)]],'0 → '+fix(maxE,1)+' keV',[0,1.05],peak/(maxE*1000));
     m.image('一次事件的电荷云',(x,y)=>{
       const R=hypot(x,y);
       return R>.98?.08:.26+.08*cos(R*91)+.6*T*gauss(hypot(x-p[0]/5,y-p[1]/5),.071)
     },1);
     m.dynamic=t=>[t<.25?'X 射线光子':t<.36?'电子与空穴':t<.7?'向中央漂移':'脉冲读出',fix(t<.25?E/1000:volts,3)+(t<.25?' keV':' mV')];
     m.label('入射窗口',[-4.3,.4,-h-.94],-1,'window');m.label('吸收点',p,1,'silicon','beam');
     m.label('漂移环',[3.93,1,0],1,'rings');m.label('小阳极',[0,0,.08],-1,'anode');
     m.label('前置放大器',[2.13,.5,1.44],1,'board');m.label('冷端',[-4,0,4.2],-1,'board');
     m.explain='假设所选光子穿窗后完全吸收，3.6 eV 产生一对载流子。收集效率在这里按电荷损失处理。迁移率取 0.135 m²/(V·s)，忽略速度饱和。脉冲为整形示意，双光子峰按同时到达计算。'
   }
 });
 function normSet(s){
    const yaw=s.angle*deg,pitch=-s.tiltFace*deg+s.tilt/1000,roll=s.roll*deg;
    function orient([x,y,z]){
       const a=x*cos(yaw)-y*sin(yaw),b=x*sin(yaw)+y*cos(yaw),c=z*cos(pitch)-a*sin(pitch),d=z*sin(pitch)+a*cos(pitch);
       return [d,b*cos(roll)-c*sin(roll),b*sin(roll)+c*cos(roll)]
    }
    const basis=[[1,0,0],[0,1,0],[0,0,1],[1,1,0],[1,-1,0],[0,1,1],[0,1,-1],[1,0,1],[1,0,-1],[1,1,1],[1,-1,1],[1,1,-1],[-1,1,1]];
    return {normals:basis.map(n=>({n:unit(orient(n)),width:Lab.lambda(s.energy)*hypot(...n)/(2*s.pitch)})),orient}
 }
 def('ebsd',{
   span:34,yaw:-.39,pitch:.31,plane:0,shape:['distance','shift','height','angle','tiltFace','roll'],
   parts:[['crystal','倾斜晶体'],['screen','荧光屏'],['camera','相机与镜头'],['stand','探头支架']],
   params:[['angle','晶体转角',-90,90,16,1,'°'],['tiltFace','晶体倾角',0,80,68,1,'°'],['roll','面内转角',-90,90,6,1,'°'],['distance','屏距',7,18,12,.25,'mm'],['shift','屏中心横移',-3,3,0,.1,'mm'],['height','屏中心高度差',-3,3,1,.1,'mm'],['energy','着陆能量',5,30,20,.5,'keV'],['pitch','立方晶格常数',.25,.6,.36,.01,'nm'],['band','标记晶面',['100','010','001','110','1−10','011','01−1','101','10−1','111'],1]],
   build(g,s){
     const X=-6+s.distance;
     g.part('crystal',[-3,0,2],()=>{
       const {orient}=normSet(s);
       const q=orient([0,0,1]);
       g.local([-6,0,0],q,g=>{
        g.ring(1.12,0,4.5,1.57,'dark',false);
        g.ring(.42,0,4.38,.22,'bright',false);
        g.box([0,0,.16],[4.92,4.82,.29],'chip',.05)
       });
       for(let x=-2;x<=2;x++)for(let y=-2;y<=2;y++)for(let z=-2;z<=0;z++)g.ball(add([-6,0,0],orient([x*.71,y*.71,z*.71])),.15,z?'steel':'gold')
     });
     g.part('screen',[2,0,-3],()=>{
       g.box([X+.11,s.shift,s.height],[.24,11,10],'gas',.09);
       for(const i of [-1,1]){
        g.box([X+.14,s.shift+i*5.71,s.height],[.86,.47,10.86],'steel',.09);
        g.box([X+.14,s.shift,s.height+i*5.2],[.86,11.5,.49],'bright',.065)
       }
     });
     g.part('camera',[4,0,0],()=>g.local([X,s.shift,s.height],[1,0,0],g=>{
       g.ring(1.3,2.42,2.91,2.34,'black');g.torus(1.99,2.92,.14,'gold');
       g.ball([0,0,.9],2.3,'glass').scale.z=.39;
       g.box([0,0,3.8],[5.82,5.82,2.97],'dark',.23);
       for(let i=0;i<5;i++)g.ring(3.6+.37*i,2.98,3.33,.17,'steel');
       g.rod([0,0,5.4],[0,0,7],.75,'dark')
     }));
     g.part('stand',[0,-3,4],()=>{
       g.box([X+3,0,7.1],[2.85,2.7,6.42],'steel',.14);g.box([X+3,0,10.32],[6.33,6.15,.71],'dark',.21)
     })
   },
   run(m,s){
    const {normals}=normSet(s),sel=normals[s.band],n=sel.n;
    const point=[-6+s.dx,s.dy,0],X=-6+s.distance,L=X-point[0];
    const test=(y,z)=>[L,y+s.shift-point[1],z+s.height];
    const intensity=(y,z)=>{
      const u=unit(test(y,z));let base=.14;
      for(const {n,width} of normals){
        const d=abs(Lab.dot(n,u))/width;
        base+=.15*gauss(d,1)+.21*gauss(d-1,.22)
      }
      return base*part(s,'crystal')*part(s,'screen')*(1-s.loss)
    };
    m.field=([x,y,z])=>({I:intensity(y-s.shift,z-s.height)*gauss(x-X,.78)});
    m.metric('投影距离',L,'mm');m.metric('布拉格角',Math.asin(sel.width)/deg,'°',3);
    m.metric('屏面中心带宽近似',2*L*sel.width,'mm',3);
    m.metric('花样中心 X',(point[1]-s.shift+5.5)/11,'屏宽',3);m.metric('花样中心 Y',(5-s.height)/10,'屏高',3);
    if(m.fast)return;
    const points=[];
    const live=on(s,'crystal')&&on(s,'screen');
    if(on(s,'crystal'))Collectors.primary(m,point[0],point[1],0,-11.8);
    const cone=(q,j)=>{
      const {n,width}=q,U=unit(Lab.cross(n,abs(n[2])<.85?[0,0,1]:[0,1,0])),V=Lab.cross(n,U);
      for(const side of [-1,1]){
       let prev=null;
       for(let i=0;i<=384;i++){
         const a=i*tau/384;
         const d=add(mul(n,width*side),mul(add(mul(U,cos(a)),mul(V,sin(a))),sqrt(1-width*width)));
         if(d[0]<=.05){prev=null;continue}
         const p=add(point,mul(d,L/d[0]));
         if(abs(p[1]-s.shift)>5.45||abs(p[2]-s.height)>5){prev=null;continue}
         if(prev&&live)m.line([prev,p],j===s.band?'electrons':'B',{alpha:j===s.band?1:.62});
         if(!(i%4)&&j===s.band&&live){
           m.ray([point,p],'secondary','荧光屏',{window:[.24,.66]});points.push([p[1]-s.shift,p[2]-s.height])
         }
         prev=p
       }
      }
    };
    normals.forEach(cone);
    if(live&&on(s,'camera'))for(let j=0;j<points.length;j+=3){
      const [u,v]=points[j];m.ray([[X,u+s.shift,v+s.height],[X+1,s.shift,s.height],[X+3.2,s.shift-.29*u,s.height-.29*v]],'light','相机',{window:[.66,1]})
    }
    m.line([point,[X,s.dy,0]],'ideal',{arrows:1});
    m.chart('屏面水平线 · 相对强度',[['衍射带',steps(-5.5,5.5,190,y=>intensity(y,0))]],'−5.5 → +5.5 mm');
    m.image('相机花样',(u,v)=>{const y=u*5.5,z=v*5;
      const base=intensity(y,z)*part(s,'camera');
      if((abs(y+s.shift-s.dy)<.037||abs(z+s.height)<.037)&&hypot(y+s.shift-s.dy,z+s.height)<.49)return [.28,1,.71];
      return base
    },1.1);
    m.label('晶体',point,-1,'crystal');m.label('荧光屏',[X,s.shift-3,s.height-5],1,'screen');
    m.label('相机',[X+3,s.shift,s.height],1,'camera');m.label('花样中心',[X,s.dy,0],-1,'screen','B');
    m.explain=(points.length?'选中带为金色交线。':'当前所选带未与屏相交，可换晶面或转角。')+'用立方晶面和相对论波长求锥面投影，忽略结构因子与动力学散射。十字表示花样中心，角度由理想平屏计算。'
   }
 })
})();

'use strict';
const Meter=(()=>{
 const {def,PI,tau,deg,clamp,sq,fix,steps,seq,cos,sin,sqrt,max,min,abs,hypot,add,mul,sub,unit,polar,on,offset,spot,part,rms,disk,exp,log,gauss,mean,lerp,random}=Lab;
 function vessel(g,top,bottom,R,hole){
   const h=bottom-top;
   if(h>.01){
     g.ring((top+bottom)/2,R-.52,R,h,'dark');g.ring((top+bottom)/2,R-.65,R-.5,h,'black');
     g.ring(top,hole,R+.32,.34,'steel');g.torus(top-.18,hole+.12,.075,'bright');
     g.bolts(top-.18,R-.17,8,.124);
     for(let i=0;i<4;i++)g.torus(top+(i+.65)*h/4,R,.05,'bright')
   }
   g.ring(bottom+.33,0,R,.64,'dark');
   g.ring(bottom-.03,0,R-.18,.15,'black',false);
   g.ring(bottom+.95,0,R+.63,.53,'ceramic');
   g.flange(bottom+1.39,1.19,R+.75,.46);
   g.rod([0,0,bottom+.36],[0,0,bottom+2.4],.24,'gold')
 }
 function electrometer(g,z){
   g.tube([[0,0,z],[0,0,z+1.18],[.75,0,z+2.1],[4.5,0,z+2.1],[6.64,0,z+1.5],[7,0,z]],.14,'copper');
   g.box([7.55,0,z-.61],[3.46,2.19,2.58],'steel',.16);
   g.box([7.55,1.13,z-.82],[3,.11,1.48],'black',.034);
   for(let i=-3;i<=3;i++)g.box([7.55+i*.35,1.21,z-.8],[.036,.03,.83-abs(i)*.1],'chip');
   for(const i of [-1,1])g.rod([7.55+i*.87,1,z+.25],[7.55+i*.87,1.28,z+.25],.18,i===1?'red':'dark')
 }
 def('cup',{
  span:27,pitch:.28,shape:['mode','depth','hole','aim'],
  parts:[['cup','收集杯与绝缘体'],['guard','抑制栅'],['meter','微电流计'],['beam','入射束']],
  params:[['mode','靶结构',['平面','浅腔','深腔'],2],['depth','深腔深度',3,10,7,.2,'mm',s=>s.mode===2],['hole','杯口半径',.3,3.5,1.32,.02,'mm',s=>s.mode>0],
     ['aim','落点 X',-3.5,3.5,0,.05,'mm'],['volts','抑制栅负偏压',0,100,8,1,'V'],['current','入射电流',10,1000,100,10,'pA'],['time','积分时间',.1,10,2,.1,'ms'],['yield','二次电子产额',0,1,.46,.02],['back','背散射率',0,.65,.24,.01]],
  build(g,s){
    const H=[0,1.4,s.depth][s.mode],top=-3;
    g.part('cup',[-2,0,0],()=>vessel(g,top,top+H,4,s.hole));
    g.part('guard',[0,0,-3],()=>Collectors.grid(g,top-1.1,3.9,8));
    g.part('meter',[3,0,2],()=>electrometer(g,top+H+2.24));
    g.part('beam',[0,0,-3.5],()=>g.ring(-10,.8,1.36,1.26,'gold',true,s.aim+s.dx,s.dy))
  },
  run(m,s){
    const H=[0,1.4,s.depth][s.mode],top=-3,bottom=top+H,volts=part(s,'guard')*s.volts;
    const N=260,det=part(s,'meter')*part(s,'cup'),I=s.current*part(s,'beam')*(1-s.loss);
    const rng=random(92);let count=0,sec=0,bse=0,rim=0;
    const starting=add([s.aim,0,-10],offset(s,-10));
    for(let i=0;i<N&&I;i++){
      const [u,v]=polar(sqrt(rng())*.18,i*2.4,0);
      const x=s.aim+s.dx+u+s.tilt*.007,y=s.dy+v;
      const hit=on(s,'cup')&&hypot(x,y)<=4,edge=hit&&H&&hypot(x,y)>s.hole;
      if(edge)rim++;
      const a=[x,y,hit?edge?top:bottom:bottom+2];
      m.ray([add(starting,[u,v,0]),a],'electrons',!hit?'未击中':edge?'杯缘':'收集面',{alpha:.11,radius:.0016});
      if(!hit)continue;
      count++;
      for(let j=0;j<2;j++){
        if(rng()>(j?s.back:s.yield))continue;
        const e=j?500+rng()*9000:2+35*rng()**3,t=cos(rng()*PI/2),theta=tau*rng(),dz=max(t,.001),vx=cos(theta)*sqrt(1-t*t),vy=sin(theta)*sqrt(1-t*t);
        const line=[a];let escaped=false;
        for(let k=1;k<94;k++){
           const dl=k*.18;const p=[x+dl*vx,y+dl*vy,a[2]-dz*dl];
           line.push(p);const r=hypot(p[0],p[1]);
           if(!edge&&H&&((p[2]>top&&r>=3.35)||(p[2]<=top&&r>s.hole)))break;
           if(p[2]<=top){
             if(e*dz*dz>volts){line.push(add(p,[vx*3,vy*3,-dz*3]));escaped=true;if(j)bse++;else sec++}
             else line.push(add(p,[vx*.55,vy*.55,-.55]),[p[0]+vx,p[1]+vy,a[2]]);
             break
           }
        }
        m.ray(line,j?'light':'secondary',escaped?j?'BSE 逸出':'SE 逸出':'再吸收',{alpha:.35,name:j?'背散射电子':'二次电子'})
      }
    }
    const net=(count-sec-bse)/N*I*det;
    m.metric('净电流读数',net,'pA',2);m.metric('积分电荷',net*s.time,'fC',3);
    m.metric('净收集电子估计',Math.round(net*s.time/.0001602176634),'个',0);
    m.metric('杯口边缘入射',rim,'条',0);m.metric('相对读数偏差',I?(net/I-1)*100:0,'%',2);
    m.field=p=>({V:-volts*gauss(p[2]-top+1.1,.68),E:[0,0,-volts*(p[2]-top+1.1)*gauss(p[2]-top+1.1,.68)/sq(.68)]});
    if(m.fast)return;
    if(volts)for(const a of seq(9,i=>i*tau/9))m.line([polar(2.47,a,top),polar(2.47,a,top-1.04)],'E',{arrows:1});
    m.chart('累积电荷 · fC',[['入射',steps(0,s.time,61,t=>I*t)],['实收',steps(0,s.time,61,t=>net*t)]],'0 → '+s.time+' ms');
    m.image('杯底可见的出口',(x,y)=>hypot(x,y)<1&&on(s,'cup')?(H?hypot(3.6*x-s.aim,3.6*y)<s.hole?.91:.12:.91):.03,1);
    m.label('入射束',starting,-1,'beam','beam');m.label('抑制栅',[2.87,0,top-1.14],1,'guard');
    m.label('收集面',[-1.3,0,bottom],-1,'cup');m.label('电流计',[7.5,1,bottom+1.41],1,'meter');
    m.explain='260 条等权入射路径，按指定产额抽样。绿线为 SE，蓝线为 BSE。按直线路径和栅网法向能量估计逃逸，未处理多次散射。读数取净吸收电子对应的正值。'
  }
 });
 function erf(x){
   const a=abs(x),t=1/(1+.3275911*a);
   return Math.sign(x)*(1-(((((1.061405429*t-1.453152027)*t)+1.421413741)*t-.284496736)*t+.254829592)*t*exp(-x*x))
 }
 function profile(s){
    const theta=(s.az-s.orientation)*deg;
    const amp=s.current*(1-s.loss)*part(s,'meter')*part(s,'cup');
    const sigma=hypot(s.fwhm*cos(theta),s.fwhm*s.ratio*sin(theta))/2.35482;
    const center=(s.dx*cos(s.az*deg)+s.dy*sin(s.az*deg))*2+s.tilt*.04;
    const W=max(8,5*sigma),dx=2*W/200,rng=random(94);
    const transmission=x=>on(s,'knife')?.5+.5*erf((x-center)/(sqrt(2)*sigma)):1;
    const values=steps(-W,W,201,(x,t)=>amp*clamp(transmission(x-s.drift*(t-.5))+s.noise*.01*Lab.gaussian(rng)));
    const deriv=values.map((_,j)=>(values[min(200,j+2)]-values[max(0,j-2)])/((min(200,j+2)-max(0,j-2))*dx));
    const peak=max(...deriv),half=peak*.5,i=deriv.indexOf(peak);
    let l=i,r=i;
    while(l>0&&deriv[l]>=half)l--;
    while(r<200&&deriv[r]>=half)r++;
    const cross=(x,y)=>x+(half-deriv[x])/(deriv[y]-deriv[x]||1)*(y-x);
    const measured=peak>1e-9&&l<i&&r>i?dx*(cross(r,r-1)-cross(l,l+1)):null;
    return {sigma,values,deriv,measured,truth:sigma*2.35482,W,dx,amp,center}
 }
 def('knife',{
   span:28,plane:-3.3,shape:['edge','az','fwhm','ratio','orientation'],
   parts:[['knife','直刃与滑台'],['cup','接收杯'],['meter','读出电路']],
   params:[['edge','刀口位置',-100,100,0,1,'%'],['fwhm','短轴半高宽',1,24,6,.5,'nm'],['ratio','像散轴比',1,4,1.7,.1,'×'],['az','扫描方位',0,180,0,1,'°'],['orientation','短轴方位',0,180,15,1,'°'],['noise','采样噪声',0,3,0,.05,'%'],['drift','扫描全程漂移',-8,8,0,.2,'nm'],['current','入射电流',10,500,120,5,'pA']],
   presets:[['水平扫描',{az:0}],['正交扫描',{az:90}],['噪声与漂移',{noise:.9,drift:4}]],
   scaleNote:'教学模式将 ±5σ 束斑映射到 ±3.3 mm，便于对照纳米宽度和机械刀口。实体比例保留毫米台面，束斑在全景下接近一个点。',
   build(g,s){
     const t=s.az*deg,r=profile(s),scale=s.magnify?3.3:r.W*1e-6;
     g.part('knife',[0,0,-3.4],()=>g.local([0,0,-3.9],null,(g,o)=>{
       o.rotation.z=t;
       const X=s.edge/100*scale;
       g.box([X+3.22,0,.03],[5.99,7.55,.75],'steel',.066);
       const blade=g.box([X+.24,0,.16],[.64,7.58,.23],'bright',.022);blade.rotation.y=.48;
       g.box([X+6.25,0,.4],[1.32,8.3,1.52],'dark',.13);
       for(const d of [-1,1])g.rod([-6,d*4.3,.58],[10,d*4.3,.58],.18,'bright')
     }));
     g.part('cup',[0,0,2.8],()=>vessel(g,-1.65,3.5,4.26,3.56));
     g.part('meter',[3,0,1.6],()=>electrometer(g,5.6))
   },
   run(m,s){
     const {sigma,values,deriv,measured,truth,W,dx,amp,center}=profile(s);
     const x=s.edge/100*W,theta=s.az*deg,scale=s.magnify?3.3/W:1e-6;
     m.metric('测得半高宽',measured??'无法分辨','nm',3);
     m.metric('方向真值',truth,'nm',3);m.metric('宽度误差',measured==null?'无读数':100*(measured/truth-1),'%',2);
     m.metric('此处杯电流',values[s.edge+100],'pA');m.metric('单步位移',dx,'nm',3);
     const orient=s.orientation*deg,ca=cos(orient),sa=sin(orient);
     const density=(u,v)=>gauss(u*ca+v*sa,s.fwhm/2.35482)*gauss(v*ca-u*sa,s.fwhm*s.ratio/2.35482);
     m.field=([x,y,z])=>({I:density(x/scale-center,y/scale)});
     if(m.fast)return;
     const rng=random(123);
     for(let i=0;i<246;i++){
       const u=Lab.gaussian(rng)*s.fwhm/2.35482,v=Lab.gaussian(rng)*s.ratio*s.fwhm/2.35482;
       const p=(u*ca-v*sa)+center*cos(theta),q=(u*sa+v*ca)+center*sin(theta);
       const stop=on(s,'knife')&&p*cos(theta)+q*sin(theta)>x;
       m.ray([[p*scale,q*scale,-11],[p*scale,q*scale,stop?-3.95:3.36]],stop?'stopped':'electrons',stop?'刀口':on(s,'cup')?'杯底':'出射',{alpha:.31,radius:.0021})
     }
     for(let k=-2;k<=2;k++)m.line([polar(3.46,theta,-4.86+k*.11),polar(-3.46,theta,-4.86+k*.11)],'B',{arrows:1});
     const label='−'+fix(W,1)+' → +'+fix(W,1)+' nm',f=(1+s.edge/100)*.5;
     m.chart('杯电流 · pA',[['电流台阶',values]],label,null,f);
     m.chart('电流导数 · pA/nm',[['四点跨度差分',deriv],['理想高斯',steps(-W,W,201,u=>amp*gauss(u-center,sigma)/(sqrt(tau)*sigma))]],label,null,f);
     m.image('束斑与刀口',(u,v)=>{const a=density(u*W-center*cos(theta),v*W-center*sin(theta));return on(s,'knife')&&u*cos(theta)+v*sin(theta)>s.edge/100?[.15+a*.65,.14,.14]:a},1);
     m.label('刀口',polar(x*scale,theta,-3.9),1,'knife');m.label('接收杯',[-3.4,1,.35],-1,'cup');m.label('电流计',[7.1,0,5],1,'meter');m.label('电子束',[0,0,-9],-1,'','beam');
     m.explain='按椭圆高斯沿扫描方向投影，201 点累积电流与中心差分求宽度。红色表示阻挡。轨迹为抽样示意，曲线用解析积分并叠加漂移和噪声。'
   }
 });
 return {profile,vessel,electrometer}
})();

'use strict';
(()=>{
 const {def,PI,tau,deg,clamp,sq,fix,steps,seq,cos,sin,sqrt,max,min,abs,hypot,add,mul,sub,unit,polar,on,offset,spot,part,rms,disk,exp,log,gauss,mean,lerp}=Lab;
 def('standard',{
   span:23,pitch:.76,plane:4,time:'扫描标样',
   parts:[['target','节距标准片'],['scale','参考游标'],['coil','偏转系统']],
   params:[['pitch','标称节距',200,2000,1000,50,'nm'],['axis','测量方向',['X 轴','Y 轴']],['steps','测量周期数',1,6,4],
     ['ratio','Y 扫描增益',.82,1.18,1.04,.01,'×'],['width','视场示值',8,20,12,.25,'µm'],['face','标样倾角',0,60,15,1,'°'],['error','终点定位误差',-4,4,.5,.1,'px'],['size','显示宽度',120,460,240,10,'mm']],
   scaleNote:'教学视图横向放大标样，1 µm 映射到 0.72 mm。实体比例下标样按标称节距居中，使用测量图观察微结构。',
   shape:['pitch','face','steps','axis'],
   build(g,s){
    const f=s.magnify?.72:.001,P=s.pitch*.001*f,T=s.face*deg+s.tilt*.001;
    g.part('coil',[0,0,-4],()=>Steering.steering(g,-5.6,3.56));
    g.part('target',[0,0,3],()=>g.local([0,0,4],[0,-sin(T),cos(T)],g=>{
       g.ring(.47,0,7.37,.8,'dark',false);g.torus(.12,7.18,.136,'bright',false);
       g.box([0,0,.055],[9.81,9.81,.112],'black',.048);
       for(let i=-min(30,Math.floor(5/(s.pitch*.00072)));i<=min(30,Math.floor(5/(s.pitch*.00072)));i++){
         for(let j=0;j<2;j++)g.box([j?i*P:0,j?0:i*P,-.022-j*.002],j?[P*.17,12.8*f,.023]:[12.8*f,P*.17,.022],j?'bright':'gold')
       }
    }));
    g.part('scale',[1,0,-2.1],()=>{
      for(const i of [-1,1]){
        const p=s.steps*P*.5*i;
        const t=s.axis?[0,p*cos(T),3.84+p*sin(T)]:[p,0,3.84];
        g.ball(t,.125,'red');g.rod(t,add(t,[0,0,-1.12]),.045,'wire')
      }
    })
   },
   run(m,s){
     const T=s.face*deg+s.tilt*.001,A=s.axis?cos(T):1,nom=s.width*1000/1024;
     const trueSize=nom*(s.axis?s.ratio:1)*(1+s.loss),project=s.pitch*A;
     const npx=s.steps*project/trueSize+s.error,cal=s.steps*s.pitch/npx,corrected=cal*A;
     const scale=s.magnify?.72:.001,active=part(s,'target')*part(s,'coil');
     const pos=(x,y)=>[x+.001*s.dx,(y*s.ratio+s.dy*.001)/cos(T)];
     const signal=(x,y)=>{
       const [a,b]=pos(x,y),P=s.pitch/1000;
       return active*(.15+.77*gauss(min(abs(sin(PI*a/P)),abs(sin(PI*b/P))),.23))
     };
     const span=s.width*.5*(1+s.loss);
     m.metric('标称像素间距',nom,'nm/px',3);
     m.metric('实测跨距',active?npx:'无图案','px',2);m.metric('未校倾斜',active?cal:'无测量','nm/px',3);
     m.metric('校倾后刻度',active?corrected:'无测量','nm/px',3);m.metric('刻度误差',active?(corrected/trueSize-1)*100:0,'%',3);
     m.metric('显示倍率',active?s.size*1e6/(corrected*1024):0,'×',0);
     m.field=([x,y,z])=>({I:signal(x/scale,y/scale)*gauss(z-4,.29),B:Lab.solenoid([x,y,z],-5.6,1.1,part(s,'coil')*32)});
     if(m.fast)return;
     const L=s.steps*s.pitch*.0005*scale;
     if(active)for(let i=0;i<55;i++){
       const v=L*(i/27-1);
       m.ray([[0,0,-10],[0,0,-5.6],s.axis?[0,v*A,4+v*sin(T)]:[v,0,4]],'electrons','入射',{alpha:.22})
     }
     if(on(s,'scale'))m.line(s.axis?[[0,-L*A,3.73-L*sin(T)],[0,L*A,3.73+L*sin(T)]]:[[-L,0,3.7],[L,0,3.7]],'positive',{alpha:1});
     m.chart('沿测量方向的强度',[['灰度',steps(-span,span,512,u=>s.axis?signal(s.pitch*.0005,u):signal(u,s.pitch*.0005))]],'−'+fix(span,2)+' → +'+fix(span,2)+' µm');
     m.image('节距标样',(x,y)=>{
       const a=s.axis?y:x,b=s.axis?x:y;
       if(active&&on(s,'scale')&&abs(abs(a)-npx/1024)<.009&&abs(b)<.66)return [1,.38,.16];
       return signal(x*span,y*span)
     },1);
     m.label('偏转器',[3,0,-5.4],1,'coil');m.label('标准片',[-4.3,0,4],-1,'target');m.label('标记跨距',[L,0,3.71],1,'scale','beam');
     m.explain='以 1024 × 1024 采样，红线跨过设定的完整周期。跨距可为亚像素，显示倍率同时依赖显示宽度。假定倾转轴沿 X，仅 Y 间距受余弦投影影响。'+(npx>1024?'标记跨距超出当前视场，请减小周期数或扩大视场。':'')
   }
 })
})();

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

'use strict';
(()=>{
 const {def,PI,tau,deg,clamp,sq,fix,steps,seq,cos,sin,sqrt,max,min,abs,hypot,add,mul,sub,unit,polar,on,offset,spot,part,rms,disk,exp,log,gauss,mean,lerp,random}=Lab;
 const {geometry,axisNames,table,objective}=Mechanics;
 const probes=[['et','侧置 ET'],['bse','环形 BSE'],['eds','能谱探头'],['ebsd','衍射屏'],['camera','观察相机']];
 function heads(s){
    return [[-10.7,-5,-2.6],[1.8,0,4-s.wd+1.36],[12.7,-4,-4.6],[14-s.insert,0,2],[-4.4,-11.7,-7]]
 }
 function chamberWall(g,R=17){
   g.ring(1,R-.83,R,28,'steel');
   for(const d of [-1,1])g.flange(1+d*13.55,R-1.6,R+.82,.92);
   for(let j=0;j<5;j++)g.torus(-8+4.5*j,R-.76,.075,'bright');
   for(const a of [0,PI,PI*1.5]){
      g.local(polar(R,a,-4.2),polar(1,a,0),g=>{
        g.ring(1.4,2,2.66,3.51,'steel',false);g.flange(3.1,2.12,3.23,.58,'bright',false);
        g.ring(3.26,.11,2,.06,'glass',false)
      })
   }
 }
 function instrumentHead(g,type,p){
    const [x,y,z]=p;
    if(type==='bse'){
      g.ring(z,.88,4.36,.27,'dark');
      for(const r of [1.6,2.4,3.2,4])g.torus(z+.23,r,.35,'sensor');
      g.box([5.38,0,z],[2.71,1.15,.56],'dark',.08);return
    }
    if(type==='ebsd'){
      g.box(p,[.16,7.46,7.2],'chip',.038);
      g.box([x+.79,y,z],[1.52,7.77,7.54],'black',.22);
      g.local([x+1.45,y,z],[1,0,0],g=>{g.ring(2.5,0,2.53,5.3,'dark',false);g.flange(4.1,1.8,3.12,.4,'steel',false);g.rod([0,0,4.32],[0,0,9.44],1.33,'dark')});return
    }
    g.local(p,unit(sub(p,[0,0,4])),g=>{
      const et=type==='et',R=et?2.41:type==='camera'?1.37:1.83;
      g.ring(2.66,0,R,5.28,et?'glass':'steel',false);
      if(et)Collectors.grid(g,-.28,R,10);
      else{
        g.ring(-.07,0,R*.85,.21,type==='camera'?'enamel':'chip',false);
        for(let j=0;j<5;j++)g.torus(j*.18,R,.092,'dark',false)
      }
      g.flange(.12,R*.8,R*1.23,.52,et?'gold':'bright',false);
      g.ring(5.85,0,R*1.24,2.24,'dark',false);g.bolts(6.78,R,6,.084,false)
    })
 }
 function visibility(s,geo,p,source,index){
   const target=on(s,probes[index][0]);
   if(!target||!on(s,'stub'))return {ok:false,stop:0,why:'缺部件'};
   const v=sub(p,source);
   // 在台面局部坐标中求光线与沟壁的首次交点。
   const a=Lab.dot(v,geo.tilt(geo.rotate([1,0,0]))),b=Lab.dot(v,geo.tilt(geo.rotate([0,1,0]))),h=-Lab.dot(v,geo.tilt([0,0,1]));
   const u=geo.toLocal(source),wall=abs(a)>1e-9?((a>0?1:-1)*s.trench*.5-u[0])/a:2;
   if(h<0)return {ok:false,stop:.01,why:'背向'};
   if(wall>=0&&wall<=1&&wall*h<s.depth&&abs(u[1]+b*wall)<1.72)return {ok:false,stop:wall,why:'沟壁'};
   if(index!==3&&on(s,'ebsd')&&v[0]>0){
     const d=(14-s.insert-source[0])/v[0];
     if(d>0&&d<1&&abs(source[1]+v[1]*d)<3.73&&abs(source[2]+v[2]*d-2)<3.6)return {ok:false,stop:d,why:'衍射屏'}
   }
   if(index!==1&&on(s,'bse')&&v[2]<0){
     const d=(5.36-s.wd-source[2])/v[2],r=hypot(source[0]+d*v[0],source[1]+d*v[1]);
     if(d>0&&d<1&&r>.88&&r<4.4)return {ok:false,stop:d,why:'BSE 环'}
   }
   return {ok:true,stop:1,why:'到达'}
 }
 def('chamber',{
  span:53,pitch:.33,yaw:-.26,plane:4,
  parts:[['shell','腔体与法兰'],['objective','物镜'],...probes,['rod','样品交换杆'],...Mechanics.stageParts],
  params:[['channel','追踪通道',probes.map(p=>p[1]),2],['depth','沟深',.1,3,.48,.02,'mm'],['trench','槽宽',.45,2.9,1.65,.05,'mm'],['beam','入射点横移',-95,95,0,1,'% 半槽宽'],['insert','衍射屏伸入',0,8,2,.1,'mm'],['wd','物镜至倾转轴',4,13,9,.25,'mm'],['exchange','交换杆伸入',0,8,2,.2,'mm'],...Mechanics.axes.map(p=>p[0]==='tiltFace'||p[0]==='z'?[...p.slice(0,4),0,...p.slice(5)]:p)],
  shape:[...axisNames,'depth','trench','insert','wd','exchange'],
  presets:[['浅沟',{depth:.12,tiltFace:0,insert:0}],['深沟',{depth:2.2,tiltFace:0}],['伸入衍射屏',{depth:.16,insert:7.9,channel:2}]],
  build(g,s){
    g.part('shell',[0,-5,0],()=>chamberWall(g));
    g.part('objective',[0,0,-7],()=>objective(g,4-s.wd));
    table(g,s,true);
    heads(s).forEach((p,i)=>g.part(probes[i][0],mul(unit(p),4),()=>instrumentHead(g,probes[i][0],p)));
    g.part('rod',[-5,0,1],()=>{
      g.rod([-22,3,5],[-14+s.exchange,3,5],.46,'bright');
      g.local([-19,3,5],[1,0,0],g=>g.flange(.16,.42,1.38,.54,'steel',false));
      for(const d of [-1,1])g.box([-13.5+s.exchange,3+d*.63,5],[2.55,.39,.34],'gold')
    })
  },
  run(m,s){
    const geo=geometry(s),p=geo.map(s.trench*s.beam/200,0),arr=heads(s),k=s.channel;
    const loc=arr[k],check=(hit,idx=k)=>visibility(s,geo,arr[idx],hit,idx);
    const source=(u,v)=>geo.map(u*s.trench*.497,v*1.68),v=check(p);
    const W=seq(45,(_,i)=>check(source(2*i-1,0)).ok?1:0);
    m.metric('沟底中央线可见率',100*mean(W),'%',1);
    m.metric('中心路径',v.why);m.metric('探头距离',hypot(...sub(loc,p)),'mm');
    m.metric('落点工作距离',p[2]-(4-s.wd),'mm',2);
    m.field=q=>({H:q[2]-geo.zAt(q[0],q[1]),B:Lab.solenoid(q,1.52-s.wd,2.44,120*part(s,'objective')*(1-s.loss))});
    if(m.fast)return;
    if(on(s,'stub'))m.ray([[0,0,-20],[0,0,3-s.wd],p],'electrons','样品',{copies:5});
    arr.forEach((dest,j)=>{
     const {ok,stop,why}=check(p,j);
     if(stop)m.ray([p,Lab.mix(p,dest,stop)],ok?j===k?'signal':'secondary':'stopped',why+' · '+probes[j][1],{alpha:1,copies:4,name:j===2?'X 射线':'示意信号'})
    });
    for(let j=0;j<12;j++){
      const d=add(loc,[0,sin(j*.53),cos(j*.53)]),t=visibility(s,geo,d,p,k);
      if(t.stop)m.line([p,Lab.mix(p,d,t.stop)],t.ok?'B':'positive',{arrows:1,alpha:.79})
    }
    m.chart('沟底可见性',[['通视 1 · 遮挡 0',W]],'左壁 → 右壁',[0,1]);
    m.image('沟底 · '+probes[k][1],(x,y)=>{const q=check(source(x,y));return q.ok?.59+.22*cos(x*9+y*2):.095});
    m.image('腔室相机视图',(x,y)=>{
      const [a,b]=geo.toLocal([x*10,y*8]);
      if(!on(s,'camera')||!on(s,'holder'))return 0;
      return hypot(a,b)>6?.09:abs(a)<2&&abs(b)<1.72?abs(a)<s.trench/2?.2:.86:.51
    });
    m.label('环形 BSE',arr[1],1,'bse');m.label('ET 收集栅',arr[0],-1,'et');m.label('EDS 探头',arr[2],1,'eds');m.label('EBSD 屏',arr[3],1,'ebsd');
    m.label('相机',arr[4],-1,'camera');m.label('交换杆',[-14+s.exchange,3,5],-1,'rod');m.label('样品槽',p,-1,'stub','beam');
    m.explain='紫色标记选中的接收方向，红线停在首个遮挡处。按沟槽局部坐标和理想探头轮廓做直线判定。电子轨迹未叠加收集电场，图像供几何比较。'
  }
 });
})();

'use strict';
const Pumps=(()=>{
 const {def,PI,tau,deg,clamp,sq,fix,steps,seq,cos,sin,sqrt,max,min,abs,hypot,add,mul,sub,unit,polar,on,offset,spot,part,rms,disk,exp,log,gauss,mean,lerp,random}=Lab;
 function port(g,p,dir,R=1.55,L=3.5){
   g.local(p,dir,g=>{
    g.ring(L/2,R*.71,R,L,'steel',false);
    g.flange(L,R*.71,R*1.42,.36,'bright',false);
    g.torus(L*.84,R,.086,'dark',false);g.torus(.31,R,.1,'bright',false)
   })
 }
 function vaneReach(a,e,R=6.97){return sqrt(R*R-sq(e*sin(a)))-e*cos(a)}
 function chamber(a,s){
    const count=24,h=tau/(count*s.vanes),e=s.ecc;
    let area=0;
    for(let j=0;j<count;j++)area+=.5*h*max(0,sq(vaneReach(a+(j+.5)*h,e))-sq(4.75));
    return area*5.46
 }
 def('rotary',{
   span:30,pitch:1.04,yaw:-.34,time:'转子相位',duration:8,plane:0,shape:['vanes','ecc','rpm','pressure','valve'],
   parts:[['body','泵壳与密封'],['rotor','偏心转子'],['vanes','滑动旋片'],['in','进气口'],['out','排气阀'],['motor','传动轴']],
   params:[['ecc','偏心距',.1,2.18,2.12,.02,'mm'],['vanes','旋片数',[ '两片','三片','四片'],0],['rpm','转速',0,3000,1450,50,'rpm'],['phase','取样相位',0,360,146,1,'°'],['pressure','入口压强',.1,20,4,.1,'kPa'],['valve','排气阈值',1,90,12,1,'kPa']],
   build(g,s){
     const n=s.vanes+2,e=s.ecc;
     g.part('body',[0,0,5],()=>{
       g.ring(0,7,8.23,5.62,'steel',false);
       g.flange(2.93,1.2,8.67,.47,'dark',false);
       g.flange(-3,7.01,8.67,.37,'bright',false);g.torus(-3.28,7.34,.15,'rubber',false);
       if(!g.cut)g.ring(-3.45,1,7.12,.28,'dark',false);
       for(const i of [-1,1])g.box([0,i*7.56,3.52],[14,1.63,.74],'dark',.21)
     });
     g.part('rotor',[0,0,-3],()=>{
       g.local([e,0,0],null,(g,node)=>{
         g.ring(0,.91,4.73,5.3,'dark',false);
         for(const R of [1.51,4.31,4.66])g.torus(-2.68,R,.066,'bright',false);
         g.bolts(-2.66,2.92,8,.22,false);
         for(let j=0;j<n;j++){
           const a=tau*j/n;const b=g.box(polar(3.24,a,-2.67),[3.13,.53,.12],'black',.03);
           b.rotation.z=a
         }
         g.move(node,(obj,t)=>obj.rotation.z=tau*t)
       })
     });
     g.part('vanes',[0,0,-5.11],()=>{
       for(let i=0;i<n;i++)g.local([e,0,0],null,(g,node)=>{
         const b=g.box([0,0,0],[1,.29,5.4],'gold'),edge=g.box([0,0,0],[.124,.35,5.52],'copper');
         g.move(node,(obj,t)=>{
           const a=tau*(t+i/n),L=vaneReach(a,e);
           obj.rotation.z=a;
           b.position.x=(L+3.64)*.5;b.scale.x=L-3.64;edge.position.x=L
         })
       })
     });
     g.part('motor',[0,0,7],()=>{
       g.rod([e,0,-3.6],[e,0,7.2],.91,'steel');
       g.ring(6.3,.81,3.34,4.77,'dark',false,e,0);
       for(let j=0;j<7;j++)g.ring(4.54+j*.61,3.25,3.68,.23,'bright',false,e,0)
     });
     for(const [j,k] of ['in','out'].entries()){
       const a=j?-.75:.75;
       g.part(k,[3,j?-3:3,0],()=>{
         port(g,polar(7.65,a,0),polar(1,a,0));
         if(j)g.local(polar(8.53,a,0),polar(1,a,0),(g,node)=>{
           g.ring(0,0,1.16,.11,'copper',false);
           g.move(node,(o,t)=>{o.position.copy(Machine.V(polar(8.53+.46*clamp((s.pressure*chamber(PI-PI/n,{...s,vanes:n})/chamber(tau*t,{...s,vanes:n})-s.valve)/s.valve) ,a,0)))})
         })
       })
     }
   },
   run(m,s){
     const n=s.vanes+2,config={...s,vanes:n},e=s.ecc;
     const volume=t=>chamber(t*tau,config);
     const V=steps(0,1,181,volume),lo=min(...V),hi=max(...V),moving=part(s,'rotor')*part(s,'vanes')*part(s,'motor')*s.rpm;
     const P=t=>moving?s.pressure*hi/max(.001,volume(t)):s.pressure;
     const speed=(hi-lo)*moving*n/60/1000*part(s,'in')*part(s,'out')*part(s,'body')*(1-s.loss);
     const phase=s.phase/360;
     m.metric('几何排量',speed,'cm³/s',2);
     m.metric('取样腔容积',volume(phase),'mm³',1);
     m.metric('封闭压强估计',P(phase),'kPa',2);
     m.metric('容积比',hi/lo,'×',2);
     m.metric('每转时间',moving?60000/s.rpm:'停止','ms',2);
     m.field=([x,y,z])=>{
       const r=hypot(x-e,y),a=Math.atan2(y,x-e)/tau;
       const cell=phase+Math.floor((a-phase)*n)/n;
       return {P:abs(z)>2.77||r<4.75||hypot(x,y)>7?null:1000*P(cell)}
     };
     m.phase=t=>moving?t:s.phase/360;
     if(m.fast)return;
     const rng=random(87);
     for(let j=0;j<56&&on(s,'in');j++){
       const q=rng(),u=.09+.76*rng(),z=4.4*(rng()-.5);
       const path=steps(0,1,92,t=>{
         const a=lerp(.57,5.65,t),r=lerp(4.84,vaneReach(a,e),clamp(q+.14*sin(t*23+j)));
         return add([e,0,0],polar(r,a,z+.26*sin(t*18+j)))
       });
       path.unshift(polar(11,.75,z*.28),polar(7.75,.75,z*.25));
       const out=speed>0&&max(...V)/min(...V)*s.pressure>=s.valve;
       if(out)path.push(polar(7.53,-.75,z*.24),polar(11.4,-.75,z*.27));
       m.ray(path,'gas',out?'排出示例':'泵腔内',{name:'分子',stationary:!moving,phase:u,alpha:.105})
     }
     for(let j=0;j<n;j++)m.line(steps(0,1,55,t=>{const a=tau*(phase+(j+t)/n);return add([e,0,-2.85],polar(vaneReach(a,e)-.12,a,0))}),j?'ideal':'return',{arrows:1});
     m.chart('一周容积 · mm³',[['标记腔',V]],'0° → 360°',null,phase);
     m.chart('封闭压缩 · kPa',[['等温估计',steps(0,1,181,P)],['阈值',[s.valve,s.valve]]],'0° → 360°',null,phase);
     m.image('取样时各腔压强',(x,y)=>{const p=m.field([x*7,y*7,0]).P;return p==null?.08:clamp(.12+.86*p/(s.pressure*hi/lo))},1);
     m.dynamic=t=>[fix(volume(m.phase(t)),1)+' mm³',fix(P(m.phase(t)),2)+' kPa · '+(moving&&P(t)>s.valve?'满足示例阈值':'标记腔')];
     m.label('入口',polar(10.11,.75,0),1,'in','B');m.label('排气阀',polar(10.2,-.75,0),1,'out');
     m.label('偏心轴',[e,0,-3.31],-1,'motor');m.label('滑动旋片',t=>add([e,0,0],polar(vaneReach(m.phase(t)*tau,e)-.35,m.phase(t)*tau,-2.74)),-1,'vanes','beam');
     m.label('定子',[-7.75,.2,-2.86],-1,'body');
     m.timing='慢放一周，真实时长按转速换算。';
     m.explain='按偏心圆的射线交点计算旋片伸出长度，积分扇区容积。封闭压强假定在最大容积封气并等温压缩。取样相位固定曲线游标，动画显示一周几何过程。分子路径为流向示意。'
   }
 });
 function blades(g,z,index,angle,moving,n,R){
   g.local([0,0,z],null,(g,node)=>{
     const sign=moving?1:-1;
     if(moving)g.ring(0,.82,2.23,.52,'dark',false);
     else g.ring(0,R-.22,R+.31,.51,'steel',g.cut);
     for(let j=0;j<n;j++){
       const a=tau*j/n+.1*index;
       if(g.cut&&!moving&&sin(a)>.67)continue;
       const r=(R+2.11)*.5;
       const blade=g.box(polar(r,a,0),[R-2.16,1.34,.108],moving?'bright':'copper',.024);
       blade.rotation.order='ZXY';blade.rotation.z=a;blade.rotation.x=sign*angle
     }
     if(moving)g.move(node,(o,t)=>o.rotation.z=t*tau)
   })
 }
 def('turbo',{
   span:31,pitch:.42,yaw:-.25,plane:0,time:'叶轮转角',
   parts:[['body','圆筒与进气法兰'],['rotor','转子叶片'],['fixed','定子叶片'],['shaft','转轴与轴承'],['out','前级排气口']],
   params:[['rpm','转速',0,90000,60000,1000,'rpm'],['gas','气体',['氢气','氮气','氩气'],1],['alpha','叶片倾角',0,65,29,1,'°'],['pairs','动静叶级数',1,6,4],['temp','气体温度',200,600,300,5,'K']],
   shape:['pairs','alpha'],
   build(g,s){
     const half=s.pairs*1.41;
     g.part('body',[2.66,-3.88,0],()=>{
       g.ring(.22,6.51,7.27,half*2+2.43,'dark');g.flange(-half-1.21,5.94,8.2,.68,'steel');g.flange(half+1.24,2.42,7.86,.66);
       for(let i=-1;i<=1;i++)g.torus(i*half*.71,7.33,.072,'bright')
     });
     for(const [j,k] of ['rotor','fixed'].entries())g.part(k,[0,0,j?3.66:-3.66],()=>{
       for(let i=0;i<s.pairs;i++)blades(g,-half+i*2.82+j*1.41+.62,i,s.alpha*deg,!j,18,6.03)
     });
     g.part('shaft',[0,0,-5],()=>{
       g.rod([0,0,-half-1.34],[0,0,half+3.55],1.06,'steel');
       for(const d of [-1,1])g.ring(d*(half+.72),.74,1.92,.68,'gold',false);
       g.stack(half+3.1,2.03,1.2,2.25,9,4)
     });
     g.part('out',[3,0,2],()=>port(g,[6.88,0,half+.24],[1,0,0],1.27,3.72))
   },
   run(m,s){
     const half=s.pairs*1.41;
     const v=sqrt(8*8.314462618*s.temp/(PI*[.002016,.028014,.039948][s.gas]));
     const tip=tau*.00603*s.rpm/60*part(s,'rotor')*part(s,'shaft')*(1-s.loss);
     const transfer=tip/v*sin(2*deg*s.alpha)*(on(s,'fixed')?1:.31)*part(s,'body');
     const ratio=exp(3.8*s.pairs*transfer),rng=random(223);
     m.field=([x,y,z])=>({P:.001*ratio**clamp((z+half)/2/half),N:clamp(hypot(x,y)/6.03)*tip/v});
     m.metric('叶尖速度',tip,'m/s',1);m.metric('平均热速率',v,'m/s',1);m.metric('相对压缩比',ratio,'×',3);
     m.phase=t=>tip?t:0;
     m.metric('单转时间',tip?60000/(s.rpm*(1-s.loss)):'停止','ms',3);
     if(m.fast)return;
     let pass=0;
     for(let i=0;i<74;i++){
       let a=tau*rng(),r=2.3+3.34*rng(),z=-half-2.96;
       const path=[polar(r,a,z)];
       let stage=0;
       for(let j=0;j<s.pairs*5&&stage>=0&&stage<s.pairs*2;j++){
         z=-half+stage*1.41+.62;
         a+=(rng()-.5)*.67;path.push(polar(r,a,z));
         a+=(stage%2?-.1:.21)+transfer*1.7+(rng()-.5)*.27;
         stage+=rng()<(stage%2?.79:.58+.36*Math.tanh(transfer*6))?1:-1;
         r=clamp(r+rng()-.5,2.42,5.84)
       }
       let dest='级间';
       if(stage>=2*s.pairs&&on(s,'out')){path.push(polar(r,a,half+.35),[6.55,0,half+.24],[10.55,0,half+.24]);pass++;dest='前级出口'}
       else if(stage<0){path.push(polar(r,a,-half-3.2));dest='返回入口'}
       m.ray(path,'gas',dest,{alpha:.19,name:'气体分子'})
     }
     m.metric('示例穿过',pass,'/ 74',0);
     for(let i=0;i<s.pairs;i++)m.line(steps(0,PI*1.7,45,t=>polar(6.19,t,-half+i*2.82+.62)),'B',{arrows:2});
     m.chart('沿级数的压缩趋势',[['相对压力',seq(s.pairs+1,(_,t)=>ratio**t)]],'吸气侧 → 排气侧');
     m.image('轴向压力分布',(x,y)=>.11+.78*clamp((y+1)*.5)**max(.12,log(ratio+1))*(abs(x)>.26&&abs(x)<.91));
     m.label('进气法兰',[-5.92,1,-half-1.11],-1,'body');m.label('动叶片',[4.04,0,-half+.62],1,'rotor');
     m.label('定叶片',[-5.37,.7,-half+2.03],-1,'fixed');m.label('轴承',[0,0,half+1.11],-1,'shaft');m.label('前级出口',[9.35,0,half+.24],1,'out');
     m.explain='按 6.03 mm 示意半径换算叶尖速度，用叶速与热速之比估计级间动量传递。压缩曲线为假设指数律，分子在动、静叶平面间随机转向，不预测抽速和抽空时间。'
   }
 });
 return {vaneReach,chamber,blades,port}
})();

'use strict';
const Vacuum=(()=>{
 const {def,PI,tau,deg,clamp,sq,fix,steps,seq,cos,sin,sqrt,max,min,abs,hypot,add,mul,sub,unit,polar,on,offset,spot,part,rms,disk,exp,log,gauss,mean,lerp,random}=Lab;
 const cells=[[0,0,0],...seq(6,i=>polar(4.26,tau*i/6,0))];
 def('ionpump',{
   span:26,pitch:.61,yaw:.24,plane:0,time:'电离与俘获',duration:12,
   parts:[['shell','真空外壳'],['magnet','永磁体与磁轭'],['anode','筒形阳极阵列'],['cathode','钛阴极'],['inlet','进气法兰']],
   params:[['B','轴向磁场',0,220,98,2,'mT'],['volts','阳极电势',1,7,3.5,.25,'kV'],['pressure','压强指数 log₁₀(P/Pa)',-9,-2,-5,.25],['gas','气体',['氧气','氮气','氩气'],1],['cell','追踪单元',1,7,1],['yield','溅射权重',.1,2,1,.05]],
   shape:['cell'],
   build(g,s){
     g.part('shell',[0,-4,0],()=>{
       g.ring(0,6.62,7.28,10.28,'steel');g.torus(0,7.32,.11,'dark');
       for(const i of [-1,1])g.flange(i*4.97,6.6,7.74,.59)
     });
     g.part('magnet',[-4.1,0,0],()=>{
       for(const i of [-1,1]){
         g.ring(i*6.2,0,6.75,1.53,i===1?'enamel':'red');g.ring(i*7.1,0,7.04,.41,'dark');
         g.box([0,-6.82,i*6.81],[8.52,3.46,.64],'dark',.12)
       }
       g.box([0,-8.26,0],[8.52,.85,13.73],'steel',.14)
     });
     g.part('anode',[0,0,-3.47],()=>{
       for(const [i,[x,y]] of cells.entries()){
         if(g.cut&&y>2.5&&i!==s.cell-1)continue;
         g.ring(0,1.76,1.91,6.97,i===s.cell-1?'gold':'bright',i===s.cell-1&&g.cut,x,y);
         for(const d of [-1,1])g.torus(d*3.43,1.87,.081,'copper',i===s.cell-1&&g.cut,x,y)
       }
     });
     g.part('cathode',[0,0,3.5],()=>{
       for(const d of [-1,1]){g.ring(d*4.14,0,6.37,.39,'steel',d<0&&g.cut);g.torus(d*4.08,6.33,.105,'bright')}
     });
     g.part('inlet',[3.7,0,0],()=>Pumps.port(g,[6.75,0,0],[1,0,0],2.3,3.73))
   },
   run(m,s){
    const p=cells[s.cell-1],B=s.B*part(s,'magnet')*(1-s.loss),V=s.volts*1000*part(s,'anode')*part(s,'cathode'),P=10**s.pressure;
    const r=clamp(34/max(B,.1),.12,4),turns=max(.1,B/7),rng=random(846);
    const U=([x,y,z])=>V*clamp(1-(abs(z)/4.12)**6);
    m.field=q=>({B:[0,0,B*gauss(q[2],8)],V:U(q),E:Lab.potentialField(U,q),P});
    const path=[];
    if(V&&on(s,'inlet')){
      for(let j=0;j<=420;j++){
       const f=j/420,a=tau*turns*f,c=add(p,polar(r,a,-3.96*cos(f*tau*1.55)));
       c[0]+=s.dx+c[2]*s.tilt/1000;c[1]+=s.dy;path.push(c);
       if(hypot(c[0]-p[0],c[1]-p[1])>1.75){path.push(add(c,[0,0,.1]));break}
      }
      m.ray(path,'electrons','放电单元',{name:'电子',alpha:.96,window:[0,.44]})
    }
    const length=path.slice(1).reduce((val,q,j)=>val+hypot(...sub(q,path[j])),0);
    const prob=1-exp(-length*.001*P*2.1e-20/(1.380649e-23*300));
    const event=path[Math.floor(path.length*.43)];
    const impact=add(p,[.1,-.14,3.94]),count=V?Math.round(8*s.yield*sqrt(V/3500)):0;
    m.metric('示例电子路程',length,'mm',2);m.metric('一次电离概率',prob,'',4);
    m.metric('正离子能量上限',V/1000,'keV');m.metric('钛溅射路径',count,'条',0);
    if(m.fast)return;
    if(B)for(const c of cells)m.line([add(c,[0,0,-5.94]),add(c,[0,0,5.94])],'B',{arrows:2});
    if(event){
      m.ray([[10.88,0,.3],[6.5,0,.4],[3,-1.5,3.79],event],'gas','电离示例',{window:[0,.18],name:'气体分子'});
      m.ray([event,impact,add(impact,[0,0,.14])],'positive',s.gas===2?'埋入阴极':'撞击钛板',{window:[.18,.55],name:'正离子'});
      for(let i=0;i<count;i++){
        const end=add(p,polar(1.76,tau*rng(),lerp(-3.22,3.18,rng())));
        m.ray([impact,end],'neutral','钛膜沉积',{window:[.55,.84],name:'钛原子',alpha:.84});
        if(s.gas!==2&&i%2===0)m.ray([add(p,[0,0,.53]),end],'secondary','活性气体吸附',{window:[.82,1],name:'吸附示意'})
      }
    }
    m.chart('筒内电势 · kV',[['轴向',steps(-4.5,4.5,91,z=>U([0,0,z])/1000)]],'阴极 → 阳极区 → 阴极');
    m.image('放电单元截面',(x,y)=>{
      const d=min(...cells.map(([i,j])=>hypot(x*7-i,y*7-j)));
      if(d>1.76)return .09;
      return .16+.62*gauss(d-r,.11)*Number(!!event)
    },1);
    m.label('钛阴极',[-4,0,4.1],-1,'cathode');m.label('放电单元',p,1,'anode','beam');m.label('永磁体',[-4.1,0,-6.22],-1,'magnet');
    m.label('入口',[10.26,0,0],1,'inlet');
    m.explain='剖开时隐藏前排未选中的阳极筒。显示一次有条件发生的电离故事，未按真实概率等待。概率示例固定截面 2.1 × 10⁻²⁰ m²、300 K 和均匀数密度。回旋与反射是简化路径，吸附和埋入不代表实测抽速。'
   }
 });
 function pressure(s){
    // 300 K 氮气的分子流薄孔 C = v̄ A / 4，mm² 转换为 L/s。
    const speed=sqrt(8*8.314462618*s.temp/(PI*.0280134));
    const c=d=>speed*PI*d*d/16000;
    const lower=c(on(s,'lower')?s.lower:5),upper=c(on(s,'upper')?s.upper:5);
    const S1=part(s,'pump1')*s.pump1*(1-s.loss),S2=part(s,'pump2')*s.pump2;
    const Pe=s.inlet;
    const P1=Pe*lower/(S1+lower+upper*S2/(S2+upper)),P2=P1*upper/(upper+S2);
    return {P1,P2,Pe,lower,upper,S1,S2,flow1:lower*(Pe-P1),flow2:upper*(P1-P2)}
 }
 def('pressure',{
    span:36,pitch:.26,plane:4,shape:['upper','lower'],
    parts:[['shell','分区镜筒'],['lower','下限流孔'],['upper','上限流孔'],['pump1','中间室分子泵'],['pump2','枪室离子泵'],['source','电子束']],
    params:[['inlet','样品室压强',.01,5,.2,.01,'Pa'],['lower','下孔直径',.15,2,.85,.05,'mm'],['upper','上孔直径',.1,1.5,.35,.05,'mm'],['pump1','中间室抽速',1,180,60,1,'L/s'],['pump2','枪室抽速',1,100,26,1,'L/s'],['temp','气体温度',200,600,300,5,'K']],
    build(g,s){
       g.part('shell',[0,-4,0],()=>{
         for(let i=0;i<3;i++){
            const z=9.1*(i-1);
            g.ring(z,4.67,5.18,8.95,'steel');g.torus(z,4.71,.057,'bright');
            for(const d of [-1,1])g.flange(z+d*4.06,4.62,5.97,.54,'dark');
            g.ring(z,0,4.61,8.32,'glass')
         }
       });
       for(const [key,z] of [['upper',-4.55],['lower',4.55]])g.part(key,[0,0,z*.52],()=>{
         g.local(offset(s,z),null,g=>{
           g.ring(z,s[key]/2,4.99,.36,'dark');
           g.ring(z-.24,s[key]/2,s[key]/2+.74,.31,'gold');g.torus(z-.41,s[key]/2+.17,.043,'bright')
         })
       });
       g.part('pump1',[5,0,0],()=>{
         Pumps.port(g,[4,0,0],[1,0,0],1.85,4);
         g.local([8,0,0],[1,0,0],g=>{
           g.ring(2.33,2.32,2.61,4.62,'dark');g.rod([0,0,0],[0,0,5],.53,'bright');
           for(let i=0;i<6;i++)g.ring(.48+.69*i,.51,2.29,.26,i%2?'steel':'copper')
         })
       });
       g.part('pump2',[-4,0,0],()=>{
        Pumps.port(g,[-4,0,-9],[-1,0,0],1.72,4);
        g.box([-10.27,0,-9],[4.74,4.56,5.44],'dark',.33);
        for(let j=0;j<3;j++)g.ring(-9,.35,.67,4.28,'bright',false,-11.6+1.4*j,2.33)
       });
       g.part('source',[0,0,-3.3],()=>g.ring(-14,.22,1.48,1.12,'gold'))
    },
    run(m,s){
       const {P1,P2,Pe,lower,upper,S1,S2,flow1,flow2}=pressure(s);
       const P=z=>z< -4.55?P2:z<4.55?P1:Pe;
       m.field=p=>({P:P(p[2])});
       m.metric('枪室压强',P2,'Pa',6);m.metric('中间室压强',P1,'Pa',6);
       m.metric('下孔流导',lower,'L/s',5);m.metric('上孔流导',upper,'L/s',5);
       m.metric('下孔气流量',flow1,'Pa·L/s',5);m.metric('上孔气流量',flow2,'Pa·L/s',5);
       m.metric('中间室平衡残差',abs(flow1-flow2-S1*P1),'Pa·L/s',6);
       if(m.fast)return;
       const rng=random(198);
       for(let i=0;i<105;i++){
         const z=i<70?9.05:i<97?0:-9.05;
         const p=seq(6,()=>polar(4.35,rng()*tau,z+7*(rng()-.5)));
         m.ray(p,'gas',z?z>0?'样品室':'枪室':'中间室',{alpha:.085,name:'气体分子'})
       }
       for(let i=0;i<10;i++){
        const path=[polar(3,rng()*tau,10),add(offset(s,4.55),[0,0,4.55]),polar(2,rng()*tau,1.5)];
        if(i<4&&flow2>0)path.push(add(offset(s,-4.55),[0,0,-4.55]),[0,0,-9],[-10,0,-9]);
        else if(S1)path.push([9,0,0]);
        m.ray(path,'secondary','流向示例',{alpha:.62,name:'穿孔分子'})
       }
       if(on(s,'source')){
        const blocked=[['upper',-4.55],['lower',4.55]].find(([id,z])=>on(s,id)&&hypot(...offset(s,z))>s[id]/2);
        m.ray([[0,0,-14],[0,0,blocked?blocked[1]:14]],'electrons',blocked?'截获':'到样品',{alpha:1,copies:7});
       }
       m.line([[0,0,9],[0,0,0],[10,0,0]],'B',{arrows:3});m.line([[0,0,0],[0,0,-9],[-10,0,-9]],'B',{arrows:3});
       m.chart('压强 · log₁₀(P/Pa)',[['沿轴分布',steps(-14,14,145,z=>Math.log10(P(z)))]],'电子枪 → 样品');
       m.image('相对气体密度',(x,y)=>.09+.78*(Math.log10(P(y*14)/P2)+.01)/(Math.log10(Pe/P2)+.01)*Number(abs(x)<.8));
       m.label('枪室离子泵',[-9.8,0,-9],-1,'pump2');m.label('上限流孔',[1,0,-4.5],1,'upper');m.label('分子泵',[9.9,0,0],1,'pump1');
       m.label('下限流孔',[-2,0,4.45],-1,'lower');m.label('样品室',[3,0,9],1,'shell');
       m.explain='假设稳态氮气分子流、忽略放气，下腔为恒压源，孔流导 C = 平均热速率 × 孔面积 / 4。卸孔后以 5 mm 通道代替。分子数为分层示意，不按跨数量级压强比例抽样。'
    }
 });
 return {pressure,cells}
})();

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
