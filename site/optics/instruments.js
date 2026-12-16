'use strict';
const instruments = (() => {
  const T=THREE, TAU=2*Math.PI;
  const palette={steel:0x8e9eb3, bright:0xc1d1de, black:0x344356, dark:0x566375,
    copper:0xef7938, wire:0xf39958, gold:0xffba63, insulator:0xe8e7dc, enamel:0x5fa5f2};
  const materials={};
  // 解析棚灯反射。以视空间计算高光，模型旋转时亮带连续移动。
  function material(key) {
    if (materials[key]) return materials[key];
    const warm=['copper','wire','gold'].includes(key);
    return materials[key]=new T.ShaderMaterial({
      uniforms:{base:{value:new T.Color(palette[key])}, warm:{value:+warm}},
      side:T.DoubleSide,
      vertexShader:`
        varying vec3 n; varying vec3 local;
        void main(){
          n=normalMatrix*normal; local=position;
          gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
        }`,
      fragmentShader:`
        varying vec3 n; varying vec3 local;
        uniform vec3 base; uniform float warm;
        float stripe(float x, float offset, float width){
          float d=(x-offset)/width;
          return exp(-d*d);
        }
        void main(){
          vec3 N=normalize(n);
          if(N.z<0.) N=-N;
          vec3 R=reflect(vec3(0.,0.,-1.),N);
          float up=dot(N,normalize(vec3(-.42,.84,.34)));
          float front=dot(N,normalize(vec3(.7,.1,.72)));
          float ambient=.078+.22*max(up,0.)+.1*max(front,0.)+.06*N.y;
          float u=R.x-.19*R.y;
          float soft=.49*stripe(u,-.64,.29)+.27*stripe(u,.82,.28);
          float glint=.98*stripe(u,-.59,.096)+.53*stripe(u,.8,.115)+.3*stripe(u,.14,.15);
          float bands=(soft+glint)*smoothstep(-.63,.36,R.z+.24);
          bands+=.65*stripe(R.y,.84,.16)+.21*stripe(R.y,-.68,.23);
          float edge=pow(1.-abs(N.z),3.);
          vec3 light=base*(ambient+bands);
          light+=mix(vec3(.40,.53,.70),vec3(1.,.5,.19),warm)*edge*.24;
          light+=vec3(.09,.11,.13)*pow(max(0.,up),5.);
          light+=vec3(.15,.08,.025)*warm*glint;
          light*=.98+.04*fract(sin(dot(floor(local*460.),vec3(13.5,6.43,26.4)))*3543.);
          gl_FragColor=vec4(light,1.);
          #include <colorspace_fragment>
        }`
    });
  }
  function mesh(group,geometry,key) {
    const obj=new T.Mesh(geometry,typeof key==='string'?material(key):key);
    group.add(obj);
    return obj;
  }
  // 在径向剖面上车削回转体，剖切面用同一多边形封口。
  function lathe(g,profile,key,gap=0,cap=key) {
    const count=96, angle=TAU-2*gap;
    const positions=[], normals=[], indices=[];
    function point(out,r,h,t) {out.push(r*Math.sin(t),h,r*Math.cos(t))}
    for (let j=0;j<profile.length;j++) {
      const a=profile[j],b=profile[(j+1)%profile.length];
      const dr=b[0]-a[0], dh=b[1]-a[1], length=Math.hypot(dr,dh);
      for(let i=0;i<=count;i++){
        const t=gap+angle*i/count, k=positions.length/3;
        point(positions,...a,t); point(positions,...b,t);
        point(normals,dh/length,-dr/length,t); point(normals,dh/length,-dr/length,t);
        if(i<count) indices.push(k,k+1,k+2,k+2,k+1,k+3);
      }
    }
    const geometry=new T.BufferGeometry();
    geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3));
    geometry.setAttribute('normal',new T.Float32BufferAttribute(normals,3));
    geometry.setIndex(indices);
    mesh(g,geometry,key);
    if(gap){
      const faces=T.ShapeUtils.triangulateShape(profile.map(p=>new T.Vector2(...p)),[]);
      const cut=[];
      for(const t of [gap, TAU-gap]) for(const f of faces) for(const i of f) point(cut,...profile[i],t);
      const geo=new T.BufferGeometry();
      geo.setAttribute('position',new T.Float32BufferAttribute(cut,3));
      geo.computeVertexNormals();
      mesh(g,geo,cap);
    }
  }
  function ring(g,inner,outer,h1,h2,key,gap=0,b=.025,cap=key){
    b=Math.min(b,(outer-inner)*.4,(h2-h1)*.4);
    lathe(g,[[inner+b,h1],[outer-b,h1],[outer,h1+b],[outer,h2-b],[outer-b,h2],
      [inner+b,h2],[inner,h2-b],[inner,h1+b]],key,gap,cap);
  }
  function loop(g,r,h,thickness,key,gap=0) {
    const geo=new T.TorusGeometry(r,thickness,16,112,TAU-2*gap);
    geo.rotateX(-Math.PI/2);
    geo.rotateY(Math.PI*1.5+gap);
    geo.translate(0,h,0);
    mesh(g,geo,key);
  }
  function bolts(g,radius,y,gap,count,scale){
    const bolt=new T.CylinderGeometry(scale,scale,scale*.39,32);
    const socket=new T.CylinderGeometry(scale*.6,scale*.6,scale*.43,6);
    for(let i=0;i<count;i++){
      const t=gap+(TAU-2*gap)*(i+.5)/count;
      for(const [part,key] of [[bolt,'dark'],[socket,'black']]){
        const head=mesh(g,part,key);
        head.position.set(radius*Math.sin(t),y,radius*Math.cos(t));
        head.rotation.y=t;
      }
    }
  }
  function lens(g,cut){
    const gap=cut?1.22:0;
    ring(g,8.92,10,-4.09,4.09,'dark',gap,.09,'steel');
    for (const side of [1,-1]) {
      const profile=[[1.6,1.28],[1.69,1.22],[3.74,2.33],[3.8,2.42],[3.8,4.10],[9.93,4.10],
        [10,4.17],[10,5.42],[9.82,5.6],[1.8,5.6],[1.6,5.4]];
      lathe(g,profile.map(([r,h])=>[r,h*side]),'steel',gap,'bright');
      ring(g,1.61,3.48,side*5.62-.07,side*5.62+.07,'dark',gap);
      ring(g,1.76,2.17,side*5.72-.05,side*5.72+.05,'bright',gap);
      ring(g,3.52,3.62,side*5.6-.025,side*5.6+.025,'bright',gap);
      ring(g,8.16,8.26,side*5.60-.02,side*5.60+.02,'dark',gap);
      ring(g,9.15,9.26,side*5.6-.018,side*5.6+.018,'bright',gap);
      ring(g,9.97,10.036,side*4.22-.06,side*4.22+.06,'bright',gap);
      ring(g,9.99,10.018,side*3.86-.035,side*3.86+.035,'black',gap);
      ring(g,3.98,8.67,side*3.83-.16,side*3.83+.16,'black',gap);
      ring(g,3.8,3.87,side*3.12-.05,side*3.12+.05,'bright',gap);
      bolts(g,7.52,side*5.6,gap,cut?7:10,.3);
    }
    ring(g,4.29,8.53,-3.66,3.66,'copper',gap,.055,'black');
    for(let i=0;i<20;i++){
      const h=.36*(i-9.5);
      loop(g,4.32,h,.175,'copper',gap);
      if(i===0 || i===19) loop(g,8.45,h,.18,'wire',gap);
    }
    if(cut){
      const ends=new T.InstancedMesh(new T.CylinderGeometry(.158,.158,.055,20),
          new T.MeshStandardMaterial({color:0xf69b5f,roughness:.4,metalness:.32}),480);
      const m=new T.Matrix4(), v=new T.Vector3(), q=new T.Quaternion(), scale=new T.Vector3(1,1,1);
      let i=0;
      for(const side of [-1,1]) {
        const t=gap*side;
        q.setFromUnitVectors(new T.Vector3(0,1,0),new T.Vector3(Math.cos(t),0,-Math.sin(t)));
        for(let row=0;row<20;row++) for(let col=0;col<12;col++){
          const r=4.37+.359*col;
          v.set(r*Math.sin(t),.36*(row-9.5),r*Math.cos(t));
          m.compose(v,q,scale);
          ends.setMatrixAt(i,m);
          ends.setColorAt(i++,new T.Color().setScalar(.62+.36*(col%4)/3));
        }
      }
      g.add(ends);
    }
  }
  function coil(g,cut){
    for(const {z} of COIL.turns){
      const ring=new T.Group();
      g.add(ring);
      ring.position.y=-z;
      loop(ring,5,0,.319,'copper',cut?Math.PI/2:0);
      if(cut){
        for(const x of [-5,5]){
          const face=mesh(ring,new T.CircleGeometry(.319,24),'wire');
          face.position.x=x;
        }
      }
    }
  }
  function highlightCoil(g,turn){
    g.children.forEach((ring,i)=>{
      const selected=!turn || COIL.turns[i]===turn;
      ring.children.forEach((obj,j)=>{
        obj.material=material(selected?(j?'wire':'copper'):'black');
      });
    });
  }
  function gun(g,cut,cup,anode){
    const gap=cut?1.22:0;
    if(cup){
      ring(g,3.15,3.6,-.41,3.4,'steel',gap,.08,'bright');
      ring(g,.85,3.6,-.78,-.42,'steel',gap,.06,'bright');
      ring(g,3.11,3.64,3.18,3.41,'dark',gap);
      ring(g,3.59,3.64,-.37,-.29,'dark',gap);
      ring(g,.86,1.18,-.805,-.759,'dark',gap);
      bolts(g,3.38,3.41,gap,6,.109);
    }
    if(anode){
      ring(g,1.05,4.4,-5.9,-5.2,'steel',gap,.085,'bright');
      ring(g,1.06,1.32,-5.22,-5.18,'gold',gap);
      ring(g,3.25,3.3,-5.21,-5.19,'dark',gap);
      ring(g,4.4,4.42,-5.75,-5.69,'dark',gap);
      bolts(g,3.84,-5.2,gap,7,.145);
    }
    for(const side of [-1,1]){
      const post=new T.Group(); post.position.x=1.13*side; g.add(post);
      ring(post,.01,.20,2.28,4.25,'dark');
      ring(post,.21,.38,3.13,4.16,'insulator');
      ring(post,.16,.26,2.24,2.68,'bright');
    }
    const hair=new T.CatmullRomCurve3([[-1.13,2.41],[-.93,1.85],[-.4,.43],[0,.087],
      [.4,.43],[.93,1.85],[1.13,2.41]].map(([x,y])=>new T.Vector3(x,y,0)));
    const tube=new T.TubeGeometry(hair,80,.087,12,false);
    const colors=[];
    for(let i=0;i<tube.attributes.position.count;i++){
      const a=tube.attributes.position.getY(i);
      const c=new T.Color(0xff650e).lerp(new T.Color(0xfff8bd),Math.max(0,1-a/1.35));
      colors.push(c.r,c.g,c.b);
    }
    tube.setAttribute('color',new T.Float32BufferAttribute(colors,3));
    mesh(g,tube,new T.MeshBasicMaterial({vertexColors:true}));
  }
  function scan(g,cut){
    const {sample,paths,turns,layers,radius}=scanOptics;
    const gap=cut?1.03:0;
    for(const h of [-5.6,5.6]){
      ring(g,7.02,8.06,h-.41,h+.41,'steel',gap,.11,'bright');
      ring(g,8.05,8.11,h-.09,h+.09,'black',gap);
      ring(g,7.06,7.24,h+.41,h+.47,'bright',gap);
      bolts(g,7.63,h+.4,gap,cut?6:8,.23);
    }
    for(let i=0;i<4;i++){
      const angle=Math.PI*(i+.5)/2;
      const bar=mesh(g,new T.BoxGeometry(.56,10.4,1.3),'dark');
      bar.rotation.y=angle;
      bar.position.set(6.8*Math.sin(angle),0,6.8*Math.cos(angle));
      if(cut&&(i===0||i===3))bar.visible=false;
    }
    const ghost=new T.MeshBasicMaterial({color:0xff974e,transparent:true,opacity:.11,depthWrite:false});
    for(let axis=0;axis<2;axis++)for(let n=0;n<paths.length;n++){
      const front=!axis && n<turns && cut;
      if(front && n!==0 && n!==turns-1)continue;
      const points=paths[n].map(([x,y,z])=>new T.Vector3(axis?-y:x,-z,axis?x:y));
      const curve=new T.CatmullRomCurve3(points,true);
      const wire=new T.TubeGeometry(curve,120,.117,9,true);
      for(let i=0;i<layers;i++){
        if(front && i!==2)continue;
        if(i>0 && i<layers-1 && n%turns!==0 && n%turns!==turns-1)continue;
        const loop=mesh(g,wire,front?ghost:axis?'enamel':'copper');
        const scale=1+(i-(layers-1)/2)*.24/radius;
        loop.scale.set(scale,1,scale);
      }
    }
    ring(g,.01,7.3,-sample-1.7,-sample-.93,'dark',0,.11);
    ring(g,.01,7.63,-sample-.98,-sample-.44,'steel',0,.1);
    ring(g,.01,7.31,-sample-.44,-sample-.29,'bright');
    ring(g,.01,6.88,-sample-.29,-sample-.07,'black');
    const wafer=mesh(g,new T.CylinderGeometry(6.7,6.74,.07,112),
      new T.MeshStandardMaterial({color:0x152633,metalness:.46,roughness:.6}));
    wafer.position.y=-sample-.035;
    const grid=[];
    for(let n=-6;n<=6;n++){
      const a=Math.sqrt(6.5**2-n*n);
      grid.push(-a,.004,n,a,.004,n,n,.004,-a,n,.004,a);
    }
    const guides=new T.BufferGeometry();
    guides.setAttribute('position',new T.Float32BufferAttribute(grid,3));
    const lines=new T.LineSegments(guides,new T.LineBasicMaterial({color:0x65829b,opacity:.48,transparent:true}));
    lines.position.y=-sample;g.add(lines);
  }
  function aberration(g,cut){
    const {lensY,sampleY}=aberrationOptics;
    const gap=cut?1.23:0;
    for(const sign of [-1,1]){
      const y=lensY+sign*1.72;
      ring(g,6.79,9.66,y-.46,y+.46,'steel',gap,.12,'bright');
      ring(g,6.49,6.85,y-.54,y+.54,'bright',gap);
      ring(g,9.63,9.72,y-.25,y-.06,'dark',gap);
      ring(g,7.18,7.29,y+.46,y+.5,'dark',gap);
      bolts(g,8.8,y+.45,gap,cut?7:10,.26);
    }
    ring(g,6.61,6.89,lensY-1.18,lensY+1.18,'dark',gap);
    ring(g,6.9,9.45,lensY-1.26,lensY+1.26,'copper',gap,.03,'black');
    for(let i=-4;i<=4;i++)for(const r of [7.05,9.44])
      loop(g,r,lensY+i*.278,.134,'wire',gap);
    if(cut){
      const ends=new T.InstancedMesh(new T.CylinderGeometry(.118,.118,.046,14),
        new T.MeshStandardMaterial({color:0xff9852,roughness:.45,metalness:.32}),162);
      const point=new T.Object3D();
      let n=0;
      for(const t of [gap,-gap]){
        point.rotation.set(0,t,Math.PI/2);
        for(let i=0;i<9;i++)for(let j=-4;j<=4;j++){
          const r=7.046+.281*i;
          point.position.set(r*Math.sin(t),lensY+j*.278,r*Math.cos(t));
          point.updateMatrix();ends.setMatrixAt(n++,point.matrix);
        }
      }
      g.add(ends);
    }
    ring(g,.01,10.14,sampleY-1.12,sampleY-.63,'black',0,.08);
    ring(g,.01,10.49,sampleY-.66,sampleY-.17,'steel',0,.085);
    ring(g,10,10.2,sampleY-.18,sampleY-.045,'bright');
    const disk=mesh(g,new T.CylinderGeometry(10,10,.18,112),
      new T.MeshStandardMaterial({color:0x152633,metalness:.45,roughness:.6}));
    disk.position.y=sampleY-.09;
  }
  let samplingWaferTex;
  function waferTexture(){
    if(samplingWaferTex)return samplingWaferTex;
    const size=512, cvs=document.createElement('canvas');
    cvs.width=cvs.height=size;
    const ctx=cvs.getContext('2d'), img=ctx.createImageData(size,size), d=img.data;
    // 圆形硅片半径 6.65 对应约 1242 µm（1 3D 单位 ≈ 186.8 µm），使 100× 视场与 3D 轨迹对齐。
    const spanUm=6.65*2*(1270/6.8);
    const filter=spanUm/size;
    for(let y=0;y<size;y++){
      const yUm=((y+.5)/size-.5)*spanUm;
      for(let x=0;x<size;x++){
        const xUm=((x+.5)/size-.5)*spanUm;
        const v=Math.round(samplingOptics.sampleWafer(xUm,yUm,filter)*230);
        const i=(y*size+x)*4;
        d[i]=Math.min(255,v*.9);d[i+1]=Math.min(255,v*.97+3);d[i+2]=Math.min(255,v*1.06+10);d[i+3]=255;
      }
    }
    ctx.putImageData(img,0,0);
    samplingWaferTex=new T.CanvasTexture(cvs);
    samplingWaferTex.colorSpace=T.SRGBColorSpace;
    samplingWaferTex.anisotropy=4;
    return samplingWaferTex;
  }
  function sampling(g,cut){
    scan(g,cut);
    // 移除默认粗十字线，改用真实标定芯片纹理与微浮雕几何。
    if(g.children.at(-1)?.isLineSegments)g.remove(g.children.at(-1));
    const gap=cut?1.03:0, y0=-scanOptics.sample;
    // 上方入射准直光阑法兰
    ring(g,1.9,5.4,7.45,7.95,'steel',gap,.09,'bright');
    ring(g,1.5,1.95,7.38,8.02,'bright',gap,.04);
    // 下方物镜极靴剖面环（内孔 3.7 > 100× 4 A 束锥半径 ~2.5，留足净空）
    lathe(g,[[4.6,-7.7],[7.65,-7.7],[7.65,-8.35],[5.95,-9.6],[3.72,-9.6],[3.72,-9.1],[4.95,-8.25],[4.6,-8.05]],'steel',gap,'bright');
    ring(g,3.62,3.88,-9.66,-9.05,'bright',gap,.035);
    bolts(g,6.95,-7.7,gap,cut?6:8,.21);
    // 硅片顶面标定纹理
    const disc=new T.CircleGeometry(6.65,96);
    disc.rotateX(-Math.PI/2);
    const top=mesh(g,disc,new T.MeshStandardMaterial({map:waferTexture(),metalness:.36,roughness:.58,polygonOffset:true,polygonOffsetFactor:1}));
    top.position.y=y0+.004;
    // 真实 3D 金属微浮雕标定结构（1 3D 单位 = 186.76 µm）
    const s=6.8/1270;
    const bar=(xUm,yUm,wUm,hUm,tall,mat='bright')=>{
      const m=mesh(g,new T.BoxGeometry(wUm*s,tall,hUm*s),mat);
      m.position.set(xUm*s,y0+tall*.5+.004,yUm*s);
    };
    const boxFrame=(hw,hh,t,tall,mat='steel')=>{
      bar(0,-hh+t*.5,hw*2,t,tall,mat); bar(0,hh-t*.5,hw*2,t,tall,mat);
      bar(-hw+t*.5,0,t,hh*2-t*2,tall,mat); bar(hw-t*.5,0,t,hh*2-t*2,tall,mat);
    };
    boxFrame(560,370,22,.055,'steel');
    for(const sx of [-1,1])for(const sy of [-1,1]){
      bar(sx*430,sy*298,160,52,.11,'bright');
      bar(sx*468,sy*262,52,152,.11,'bright');
      bar(sx*179,sy*124,48,26,.07,'steel');
    }
    for(const sx of [-1,1])for(let k=0;k<4;k++)bar(sx*(320+k*52),0,24,220,.085,'bright');
    for(const sy of [-1,1]){
      ring(g,44*s,68*s,y0+.004,y0+.095,'bright');
      g.children.at(-1).position.z=sy*262*s;
      const dot=mesh(g,new T.CylinderGeometry(16*s,16*s,.11,24),'gold');
      dot.position.set(0,y0+.059,sy*262*s);
    }
    boxFrame(240,160,11,.045,'bright');
    boxFrame(120,80,5.5,.035,'steel');
    // 1000× 中心微球群（贴近视角下可清晰看到立体球体）
    for(const [bx,by,br] of samplingOptics.waferBeads){
      const sp=mesh(g,new T.SphereGeometry(br*s,14,10),'bright');
      sp.position.set(bx*s,y0+br*s*.78,by*s);
    }
  }
  const build={material,mesh,lathe,ring,loop,bolts};
  return {lens,coil,highlightCoil,gun,scan,aberration,sampling,coils(){},build};
})();
