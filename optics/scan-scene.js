'use strict';

// 每帧更新原有顶点缓冲。物理 (x,y,z) 对应场景 (x,−z,y)。
function createScanScene({field,beam,solid},state){
  const T=THREE,{intervals,sample,entrance,rows}=scanOptics;
  const steps=scanTiming.pathSteps;
  const light=state.light,green=light?0x007d71:0x4eebd4;
  function segments(group,count,color,opacity){
    const geo=new T.BufferGeometry();
    const coords=new T.BufferAttribute(new Float32Array(count*6),3).setUsage(T.DynamicDrawUsage);
    geo.setAttribute('position',coords);
    const lines=new T.LineSegments(geo,new T.LineBasicMaterial({color,transparent:true,opacity,depthWrite:false}));
    lines.frustumCulled=false;
    group.add(lines);
    return {coords,finish(n){coords.needsUpdate=true;geo.setDrawRange(0,n)}};
  }
  const stripes=new T.Group();
  const width=scanTiming.stripeWidth;
  for(let i=-6;i<=6;i++){
    const strip=new T.Mesh(new T.PlaneGeometry(width,6.6),new T.MeshBasicMaterial({
      color:scanTiming.signal(i*width)>.5?0x708595:0x243647,side:T.DoubleSide
    }));
    strip.rotation.x=-Math.PI/2;
    strip.position.set(i*width,-sample+.009,0);
    stripes.add(strip);
  }
  solid.add(stripes);
  const dashes=2*(sample-entrance);
  const axis=segments(beam,dashes,light?0x3e536a:0xe4edf9,.52);
  for(let i=0;i<dashes;i++){
    axis.coords.setXYZ(i*2,0,-entrance-i*.5,0);
    axis.coords.setXYZ(i*2+1,0,-entrance-i*.5-.22,0);
  }
  axis.finish(2*dashes);
  const tube=new T.CylinderGeometry(1,1,1,10,intervals,true);
  const coords=tube.attributes.position;
  const envelope=new T.Mesh(tube,new T.MeshBasicMaterial({color:light?0xd96909:0xffc273,transparent:true,side:T.DoubleSide}));
  envelope.frustumCulled=false;
  beam.add(envelope);
  const past=segments(beam,rows*steps,0xffbe56,1),planned=segments(beam,rows*steps,0xa6c8de,.41);
  const target=new T.Mesh(new T.SphereGeometry(.15,20,12),new T.MeshBasicMaterial({color:0xfff4c6,transparent:true}));
  beam.add(target);
  paths.lamp(beam,target.position,0xff941d,2.15,.95);
  const glow=beam.children.at(-1);
  const halo=new T.Mesh(new T.RingGeometry(.22,.28,36),
    new T.MeshBasicMaterial({color:0xffbb67,transparent:true,side:T.DoubleSide}));
  halo.rotation.x=-Math.PI/2;
  beam.add(halo);
  function showPath(frame,pp){
    const {ray,spot,samplePaths,back,row,progress}=frame;
    stripes.visible=!state.manual;
    const radius=Math.max(.056,1.18/pp);
    for(let i=0;i<=intervals;i++)for(let j=0;j<=10;j++){
      const t=j*Math.PI/5;
      coords.setXYZ(i*11+j,ray[i*3]+radius*Math.sin(t),-ray[i*3+2],ray[i*3+1]+radius*Math.cos(t));
    }
    coords.needsUpdate=true;
    target.position.set(spot.x,-sample+.045,spot.y);
    glow.position.copy(target.position);
    halo.position.copy(target.position);
    glow.visible=target.visible=!back;
    let done=0,future=0;
    for(let r=0;r<samplePaths.length;r++){
      const {points}=samplePaths[r];
      for(let j=0;j<steps;j++){
        const a=points[j],b=points[j+1];
        planned.coords.setXYZ(future++,a.x,-sample+.016,a.y);
        planned.coords.setXYZ(future++,b.x,-sample+.016,b.y);
        if(r>row || (r===row && j>=progress*steps))continue;
        const end=r===row && j+1>progress*steps?spot:b;
        past.coords.setXYZ(done++,a.x,-sample+.028,a.y);
        past.coords.setXYZ(done++,end.x,-sample+.028,end.y);
      }
    }
    planned.finish(future);past.finish(done);
  }

  // 在垂直于中心合场的平面上撒点，沿 ±B 双向追踪孔内磁感线。
  const seeds=[];
  for(const z of [-5.6,-3,0,3,5.6]){
    for(const d of [-3.3,-1.65,0,1.65,3.3])seeds.push([d,z]);
  }
  const maxSteps=37,lines=segments(field,2*maxSteps*seeds.length,green,light?.65:.78);
  const tips=new T.InstancedMesh(new T.ConeGeometry(.112,.36,10),
    new T.MeshBasicMaterial({color:green,transparent:true}),seeds.length);
  tips.frustumCulled=false;
  field.add(tips);
  const vec=new T.Vector3(),pos=new T.Vector3(),up=new T.Vector3(0,1,0),one=new T.Vector3(1,1,1);
  const matrix=new T.Matrix4(),rot=new T.Quaternion();
  // 在代表匝的两条直边上标记约定电流。内外侧各一组，方向来自绕线顺序。
  const indicators=[];
  const head=new T.ConeGeometry(.27,.8,16),stem=new T.CylinderGeometry(.084,.084,.62,10);
  const white=new T.MeshBasicMaterial({color:0xfffefa});
  for(const axis of [0,1])for(const side of [0,1]){
    if(!axis && !side && state.cut)continue;
    const loop=scanOptics.paths[side*scanOptics.turns+3];
    for(let i=0;i<loop.length;i++){
      const [x,y,z]=loop[i],dz=loop[(i+1)%loop.length][2]-z;
      if(Math.abs(dz)<1)continue;
      for(const offset of [-1,1]){
        const arrow=new T.Group(),cone=new T.Mesh(head,white),shaft=new T.Mesh(stem,white);
        shaft.position.y=-.6;
        arrow.add(cone,shaft);
        const scale=1+offset*.67/scanOptics.radius;
        arrow.position.set((axis?-y:x)*scale,0,(axis?x:y)*scale);
        solid.add(arrow);
        indicators.push({arrow,axis,offset,direction:-Math.sign(dz)});
      }
    }
  }
  function currents({ix,iy},camera){
    for(const {arrow,axis,offset,direction} of indicators){
      const amps=axis?iy:ix;
      const facing=vec.copy(arrow.position).transformDirection(camera.matrixWorldInverse).z*offset;
      arrow.visible=state.currents && Math.abs(amps)>1e-8 && facing>0;
      arrow.scale.setScalar(Math.min(1,Math.sqrt(Math.abs(amps)*5),facing*3.5));
      arrow.rotation.x=amps*direction>0?0:Math.PI;
    }
  }
  function showField({ix,iy,center}){
    const norm=Math.hypot(...center),b=[0,0,0];
    let n=0,heads=0;
    if(norm>1e-10)for(const [d,z0] of seeds){
      for(const sign of [1,-1]){
        let x=d*center[1]/norm,y=-d*center[0]/norm,z=z0;
        for(let i=0;i<maxSteps;i++){
          scanOptics.field(x,y,z,ix,iy,b);
          const length=Math.hypot(...b);
          if(length<1e-11)break;
          const half=sign*.09/length;
          scanOptics.field(x+half*b[0],y+half*b[1],z+half*b[2],ix,iy,b);
          const h=sign*.18/Math.max(1e-11,Math.hypot(...b));
          const a=x+h*b[0],c=y+h*b[1],e=z+h*b[2];
          if(a*a+c*c>29.7 || Math.abs(e)>10.5)break;
          lines.coords.setXYZ(n++,x,-z,y);
          lines.coords.setXYZ(n++,a,-e,c);
          if(sign===1 && i===8 && (z0===0||Math.abs(d)<.1||Math.abs(d)>3)){
            pos.set(x,-z,y);vec.set(b[0],-b[2],b[1]).normalize();
            tips.setMatrixAt(heads++,matrix.compose(pos,rot.setFromUnitVectors(up,vec),one));
          }
          x=a;y=c;z=e;
        }
      }
    }
    lines.finish(n);tips.count=heads;tips.instanceMatrix.needsUpdate=true;
  }
  const svg=document.getElementById('scanVectors');
  function arrows({center},camera,w,h,pp){
    const norm=Math.hypot(...center);
    svg.style.opacity=state.field && norm>1e-10?'1':'0';
    if(!state.field || norm<1e-10)return;
    const origin=pos.set(0,0,0).project(camera);
    const x=(1+origin.x)*w/2,y=(1-origin.y)*h/2;
    const length=Math.min(3.7,118/pp)*Math.min(1,Math.sqrt(norm/.0008));
    function draw(node,dx,dy){
      const end=vec.set(length*dx/norm,0,length*dy/norm).project(camera);
      const u=(end.x-origin.x)*w/2,v=(origin.y-end.y)*h/2,r=Math.hypot(u,v);
      node.style.opacity=Math.max(0,Math.min(1,(r-9)/12));
      if(r<9)return;
      const a=u/r,b=v/r,X=x+u,Y=y+v;
      const path='M'+x+' '+y+' L'+X+' '+Y+' M'+(X-9*a+5*b)+' '+(Y-9*b-5*a)+
        ' L'+X+' '+Y+' L'+(X-9*a-5*b)+' '+(Y-9*b+5*a);
      node.firstElementChild.setAttribute('d',path);
      node.lastElementChild.setAttribute('x',X+14*a);
      node.lastElementChild.setAttribute('y',Y+14*b+5);
    }
    draw(svg.children[0],center[0],center[1]);
    draw(svg.children[1],center[1],-center[0]);
  }
  let previous,scale;
  return (frame,camera,w,h,pp)=>{
    if(previous!==frame)showField(frame);
    if(previous!==frame || scale!==pp)showPath(frame,pp);
    currents(frame,camera);
    arrows(frame,camera,w,h,pp);
    previous=frame;scale=pp;
  };
}
