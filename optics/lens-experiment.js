'use strict';
const lensExperiment=(()=>{
  const {sub,mul,length,cross}=saddleField;
  const radii=[.28,.48,.68,.88,1.08],steps=580,dz=29/steps;
  const zAt=i=>i*dz-14.5;
  function loop(s){
    const {amps,turns,azimuth,probe,offset}=s;
    const R=6.4,P=[offset,0,probe],a=azimuth*Math.PI/180;
    const A=[R*Math.cos(a),R*Math.sin(a),7.2*(.5/turns-.5)],r=sub(P,A),dl=mul([-Math.sin(a),Math.cos(a),0],Math.sign(amps));
    const db=mul(cross(dl,r),.1*Math.abs(amps)*R*(Math.PI/180)/length(r)**3);
    // 等间距圆环，按方位角中点积分。长度 mm、磁场 mT。
    function field(p){
      const B=[0,0,0],n=72,da=2*Math.PI/n;
      for(let j=0;j<n;j++){
        const t=(j+.5)*da,c=Math.cos(t),v=Math.sin(t),x=p[0]-R*c,y=p[1]-R*v;
        for(let k=0;k<turns;k++){
          const z=p[2]-height(k);
          const f=.1*amps*R*da/(x*x+y*y+z*z)**1.5;
          B[0]+=f*c*z;B[1]+=f*v*z;B[2]-=f*(v*y+c*x);
        }
      }
      return B;
    }
    const height=k=>7.2*((k+.5)/turns-.5);
    const axisTurn=(k,z)=>.2*Math.PI*amps*R*R/(R*R+(z-height(k))**2)**1.5;
    const axis=z=>{
      let value=0;
      for(let k=0;k<turns;k++)value+=axisTurn(k,z);
      return value;
    };
    return {A,P,dl,r,db,axisTurn,axis,height,B:field(P)};
  }
  const pos=(ray,i)=>Array.from(ray.pts.subarray(3*i,3*i+3));
  const vel=(ray,i)=>Array.from(ray.vels.subarray(3*i,3*i+3));
  function beam(model,s,radii,current=s.amps,test=null){
    const charge=test?.positive?1:-1;
    const field=(x,y,z,out=[0,0,0])=>{
      model.field(x,y,z,out);
      if(test){
        if(test.uniform){out[0]=out[1]=0;out[2]=model.peak}
        if(!test.radial)out[0]=out[1]=0;
        if(!test.axial)out[2]=0;
        if((z<0&&!test.entry)||(z>=0&&!test.exitField))out.fill(0);
      }
      for(let i=0;i<3;i++)out[i]*=current;
      return out;
    };
    function intercepted(x,y,z){
      const r=Math.hypot(x,y),a=Math.abs(z);
      return a<=3.6&&r>=4.4||s.kind>0&&a<=5.6&&a>=4&&r>=3.8||
        s.kind===2&&a<=5.6&&r>=s.bore/2&&a>=lensField.tip(s.bore,s.gap,r);
    }
    const rays=coilsOptics.traceBundle(radii.map(r=>[r,0]),-14.5,14.5,field,s.kv,steps,
      intercepted,(test?.kick||0)*.001,charge);
    return {rays,field,charge,passed:rays.filter(ray=>!ray.clipped)};
  }
  function radius(ray,i){
    return Math.hypot(ray.pts[i*3],ray.pts[i*3+1]);
  }
  function rms(rays,i){
    return Math.sqrt(rays.reduce((n,ray)=>n+radius(ray,i)**2,0)/rays.length);
  }
  function waist(rays){
    if(!rays.length||rays.some(r=>r.clipped)||rays.every(r=>radius(r,0)===0))return null;
    let best=steps/2;
    for(let i=steps/2+1;i<=steps;i++)if(rms(rays,i)<rms(rays,best))best=i;
    if(best===steps||best===steps/2)return null;
    return {i:best,z:zAt(best),r:rms(rays,best)};
  }
  function particle(beam,i,kv){
    const ray=beam.rays[0],position=pos(ray,i),velocity=vel(ray,i),field=beam.field(...position);
    const speed=299792458*Math.sqrt(1-(1+kv/510.99895)**-2);
    const force=mul(cross(velocity,field),beam.charge*1.602176634e-7*speed);
    const cyl=optics.cylindrical({position,velocity,field,force},speed);
    const [z,r,phi]=cyl.basis;
    function pair(a,b){
      const product=cross(a,b);
      return {a,b,product,force:mul(product,beam.charge*.0001602176634)};
    }
    const {v,B}=cyl;
    const pairs=[z,r,phi].flatMap((axis,j)=>[z,r].map((dir,k)=>pair(mul(axis,v[j]),mul(dir,B[k]))));
    pairs.push(pair(mul(velocity,speed/1e6),mul(field,1000)));
    const angle=length(field)>1e-12?Math.acos(Math.min(1,Math.max(-1,velocity.reduce((n,x,j)=>n+x*field[j],0)/length(field))))*180/Math.PI:null;
    return {position,velocity,field,force,...cyl,pairs,angle,speed:speed/1e6};
  }
  function compare(s){
    const models=[0,1,2].map(kind=>lensField.get(kind,s.bore,s.gap));
    return models.map((model,kind)=>{
      const b=beam(model,{...s,kind},[.28]);
      return {model,...b,focus:waist(b.rays)};
    });
  }
  return {loop,radii,beam,pos,vel,radius,rms,waist,particle,compare,steps,zAt,dz};
})();
