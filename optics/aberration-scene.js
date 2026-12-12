'use strict';

function createAberrationScene({solid,beam,field},state){
  const T=THREE,{R,lensY,sampleY,distance,point,hit,coefficients}=aberrationOptics;
  const palette=(state.light?[0x008d82,0xd46704,0x3758be]:[0x4ee3d4,0xffb14d,0x8fbfff]).map(c=>new T.Color(c));
  const axisColor=state.light?0x52677a:0xc0d2ed;
  const white=new T.Color(0xfffbdb);
  function buffer(group,capacity,material,points=false){
    const geo=new T.BufferGeometry();
    const positions=new T.BufferAttribute(new Float32Array(capacity*3),3).setUsage(T.DynamicDrawUsage);
    geo.setAttribute('position',positions);
    const colors=new T.BufferAttribute(new Float32Array(capacity*3),3);
    if(material.vertexColors)geo.setAttribute('color',colors);
    const obj=points?new T.Points(geo,material):new T.LineSegments(geo,material);
    obj.frustumCulled=false;
    group.add(obj);
    let index=0;
    return {put(x,y,z,color){
      positions.setXYZ(index,x,y,z);
      if(color)colors.setXYZ(index,color.r,color.g,color.b);
      index++;
    },finish(){
      positions.needsUpdate=true;colors.needsUpdate=true;
      geo.setDrawRange(0,index);index=0;
    }};
  }
  function lines(group,count,color,opacity,overlay=false){
    return buffer(group,count,new T.LineBasicMaterial({transparent:true,opacity,depthWrite:false,
      depthTest:!overlay,vertexColors:color===null,color:color??0xffffff}));
  }
  const frame=lines(solid,200,0x8da5b7,.43),axis=lines(solid,148,axisColor,.5);
  for(let i=-10;i<=10;i++){
    const x=i*.86,z=Math.sqrt(9.55**2-x*x);
    frame.put(x,sampleY+.01,-z);frame.put(x,sampleY+.01,z);
    frame.put(-z,sampleY+.01,x);frame.put(z,sampleY+.01,x);
  }
  frame.finish();
  for(let y=sampleY;y<11;y+=.52){
    axis.put(0,y,0);axis.put(0,y+.24,0);
  }
  axis.finish();
  const steps=60;
  const bundle=lines(beam,steps*2*48,null,state.light?.71:.74);
  const reference=lines(field,steps*2*16,axisColor,.54);
  const grid=lines(beam,2800,0x7db7ff,.67,true);
  const target=lines(beam,16,0xf2f4fa,.88,true);
  const footprints=buffer(beam,3072,new T.PointsMaterial({size:2,vertexColors:true,transparent:true,
    depthWrite:false,opacity:.44}),true);
  const slice=buffer(beam,3072,new T.PointsMaterial({size:2.2,vertexColors:true,transparent:true,
    depthWrite:false,opacity:.67}),true);
  const plane=new T.Mesh(new T.CircleGeometry(R*1.16,96),new T.MeshBasicMaterial({
    color:0x88b8fc,side:T.DoubleSide,transparent:true,depthWrite:false,opacity:.16}));
  const rim=new T.Mesh(new T.RingGeometry(R*1.15,R*1.16,96),new T.MeshBasicMaterial({
    color:0x8ccaff,side:T.DoubleSide,transparent:true,depthWrite:false,opacity:.95}));
  plane.rotation.x=rim.rotation.x=-Math.PI/2;
  beam.add(plane,rim);
  const map=paths.glowMap();
  function particleLayer(size,alpha){
    const material=new T.PointsMaterial({size,map,vertexColors:true,transparent:true,opacity:alpha,
      depthWrite:false,blending:state.light?T.NormalBlending:T.AdditiveBlending});
    return {material,points:buffer(beam,144,material,true)};
  }
  const halo=particleLayer(14,.78),core=particleLayer(6,1);
  let paths3D=[];
  function updateGrid(model){
    const {kind,x,y,amp,focus}=model;
    const tx=x*R,ty=y*R,level=sampleY+.04;
    for(const sign of [-1,1]){
      target.put(tx+sign*.16,level,ty);target.put(tx+sign*.63,level,ty);
      target.put(tx,level,ty+sign*.16);target.put(tx,level,ty+sign*.63);
    }
    const center=coefficients(model,0,0);
    if(kind==='distort'){
      const [px,py]=hit(center,x,y);
      target.put(tx,level,ty);target.put(px*R,level,py*R);
    }
    target.finish();
    if(kind==='curve'||kind==='distort'){
      function position(u,v){
        if(kind==='curve'){
          const t=1/(1-focus+amp*(u*u+v*v));
          return [R*t*u,lensY-distance*t+.045,R*t*v];
        }
        const [px,py]=hit(center,u,v);
        return [R*px,level,R*py];
      }
      for(let i=-5;i<=5;i++)for(let d=0;d<2;d++){
        let prev;
        for(let j=-24;j<=24;j++){
          const v=i/5,u=j/24;
          const p=position(d?u:v,.75*(d?v:u));
          if(prev){grid.put(...prev);grid.put(...p)}
          prev=p;
        }
      }
    }
    grid.finish();
  }
  function load({model,rays,spot,surface}){
    updateGrid(model);
    const ideal={...model,focus:0,amp:0};
    paths3D=rays.map(({ray,group},index)=>{
      const color=palette[group],points=[];
      const idealRay=index%3===0?coefficients(ideal,ray.u,ray.v):null;
      for(let i=0;i<=steps;i++){
        const t=1.5*i/steps-.5;
        const p=point(model,ray,t);
        if(i){
          bundle.put(...points[i-1],color);bundle.put(...p,color);
          if(idealRay&&i%2===0&&t>0){
            reference.put(...point(ideal,idealRay,t-1.5/steps));reference.put(...point(ideal,idealRay,t));
          }
        }
        points.push(p);
      }
      return {points,color,bright:color.clone().lerp(white,state.light?.08:.62)};
    });
    bundle.finish();reference.finish();
    for(const p of surface.dots)footprints.put((model.x+p.x)*R,sampleY+.065,(model.y+p.y)*R,palette[p.group]);
    footprints.finish();
    const t=spot.t;
    plane.visible=rim.visible=t<1;
    if(t<1){
      const x=R*t*model.x,y=lensY-distance*t,z=R*t*model.y;
      plane.position.set(x,y,z);rim.position.copy(plane.position);
      for(const p of spot.dots)slice.put(x+p.x*R,y,z+p.y*R,palette[p.group]);
    }
    slice.finish();
  }
  function tick(clock,pp){
    halo.material.size=Math.max(8,pp*.95);
    core.material.size=Math.max(4,pp*.32);
    for(let n=0;n<paths3D.length;n++){
      const {points,color,bright}=paths3D[n];
      for(let j=0;j<3;j++){
        const u=((clock+n*.618034+j/3)%1)*steps,i=Math.floor(u),f=u-i;
        const a=points[i],b=points[i+1];
        const x=a[0]+(b[0]-a[0])*f,y=a[1]+(b[1]-a[1])*f,z=a[2]+(b[2]-a[2])*f;
        halo.points.put(x,y,z,color);core.points.put(x,y,z,bright);
      }
    }
    halo.points.finish();core.points.finish();
  }
  return {load,tick};
}
