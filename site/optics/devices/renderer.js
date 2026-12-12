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
