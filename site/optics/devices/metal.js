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
