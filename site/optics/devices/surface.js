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
