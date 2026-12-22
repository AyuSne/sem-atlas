'use strict';
const paths = (() => {
  const T=THREE, tau=Math.PI*2;
  const xyz=(r,z,a)=>new T.Vector3(r*Math.cos(a),-z,r*Math.sin(a));
  function lamp(parent,pos,color,size,alpha=.55) {
    const material=new T.SpriteMaterial({map:glowMap(),color,transparent:true,opacity:alpha,
      blending:T.AdditiveBlending,depthWrite:false});
    const light=new T.Sprite(material);
    light.position.copy(pos); light.scale.setScalar(size);
    parent.add(light);
  }
  let glow;
  function glowMap(){
    if(glow) return glow;
    const cvs=document.createElement('canvas'); cvs.width=cvs.height=96;
    const c=cvs.getContext('2d'), f=c.createRadialGradient(48,48,0,48,48,48);
    for(const [o,v] of [[0,1],[.06,.95],[.15,.45],[.32,.18],[.61,.06],[1,0]])
      f.addColorStop(o,'rgba(255,255,255,'+v+')');
    c.fillStyle=f; c.fillRect(0,0,96,96);
    glow=new T.CanvasTexture(cvs);
    return glow;
  }
  function batch(parent,lines,color,opacity,light=false) {
    const positions=[];
    for(const line of lines) for(let j=1;j<line.length;j++) positions.push(line[j-1],line[j]);
    if(!positions.length) return;
    const geo=new T.BufferGeometry().setFromPoints(positions);
    parent.add(new T.LineSegments(geo,new T.LineBasicMaterial({color,transparent:true,
      opacity,depthWrite:false,blending:light?T.NormalBlending:T.AdditiveBlending})));
  }
  function arrows(parent,items,color,size){
    if(!items.length) return;
    const geometry=new T.ConeGeometry(size*.30,size,8);
    const tips=new T.InstancedMesh(geometry,new T.MeshBasicMaterial({color,transparent:true,opacity:.9}),items.length);
    const m=new T.Matrix4(),q=new T.Quaternion(),up=new T.Vector3(0,1,0),scale=new T.Vector3(1,1,1);
    items.forEach(([p,v],i)=>tips.setMatrixAt(i,m.compose(p,q.setFromUnitVectors(up,v.normalize()),scale)));
    parent.add(tips);
  }
  function addArrow(items,line,index){
    const i=Math.max(1,Math.min(line.length-2,index));
    if(line.length>2) items.push([line[i],line[i+1].clone().sub(line[i-1])]);
  }
  function field(g,s,model){
    const color=s.light?0x008884:0x43e3d0;
    const lines=[],quiet=[],arrow=[],active=[];
    if(s.mode==='gun'){
      model.lines.forEach((p,j)=>{
        if(p.length<4) return;
        for(let i=0;i<8;i++){
          if(j<4 && i%2) continue;
          const line=p.map(([r,z])=>xyz(r,z,tau*i/8));
          (i%2?quiet:lines).push(line);
          if(j%2===0 && i%2===0) addArrow(arrow,line,Math.floor(line.length*(.27+.055*(j%4))));
        }
      });
    } else {
      const lens=s.mode==='lens', current=lens?s.amps:s.coilA;
      if(!current) return;
      if(lens){
        coilsIronLines.forEach((runs,j)=>{
          for(let i=0;i<8;i++){
            if(runs.length>1&&(i%2||j%2))continue;
            const a=tau*i/8;
            for(const {points,outside} of runs){
              const line=points.map(([r,z])=>xyz(r,z,a));
              if(current<0)line.reverse();
              if(outside)quiet.push(line);
              else if(i%4===0&&j%2)active.push(line);
              else lines.push(line);
              if(i%2===0&&j===coilsIronLines.length-1)addArrow(arrow,line,Math.floor(line.length/2));
            }
          }
        });
      }else{
        const contours=s.single?COIL.singlePaths:COIL.paths;
        contours.forEach((path,j)=>{
          const n=s.cut?2:12;
          for(let i=0;i<n;i++){
            const a=tau*i/n+(s.cut?0:.09);
            const line=path.map(([r,z])=>xyz(r,z,a));
            if(current<0)line.reverse();
            const main=i===0 || i===n/2;
            (main || (i%2===0 && j%2)?lines:quiet).push(line);
            if(j%2===0 && (main || i%3===0)){
              const k=line.reduce((acc,v,i)=>Math.abs(v.x)+Math.abs(v.z)>Math.abs(line[acc].x)+Math.abs(line[acc].z)?i:acc,0);
              addArrow(arrow,line,k);
              addArrow(arrow,line,(k+Math.floor(line.length*.21))%line.length);
              if(s.cut && j===0){
                const inner=path.reduce((best,p,index)=>p[0]<path[best][0]?index:best,0);
                addArrow(arrow,line,current<0?line.length-1-inner:inner);
              }
            }
          }
        });
      }
    }
    const alpha=s.mode==='gun'?.51:.69;
    batch(g,quiet,color,s.mode==='lens'?.085:.26,s.light);
    batch(g,lines,color,alpha,s.light);
    if(active.length){
      batch(g,active,color,.79,true);
      g.children.at(-1).material.depthTest=false;
      g.children.at(-1).renderOrder=2;
    }
    arrows(g,arrow,color,s.mode==='gun'?.18:.5);
  }
  function electrons(g,s,data,model) {
    const lines=[],times=[], dots=[], light=s.light;
    const lens=s.mode==='lens';
    if(lens){
      data.rays.forEach(({points},j)=>{
        const total=[4,8,12][j];
        for(let i=0;i<total;i++){
          const a=tau*i/total;
          lines.push(points.map(([x,y,z])=>new T.Vector3(x*Math.cos(a)-y*Math.sin(a),-z,x*Math.sin(a)+y*Math.cos(a))));
          times.push(null);
        }
      });
      if(data.focus) lamp(g,new T.Vector3(0,-data.focus,0),0xffac47,2.4,.84);
    } else {
      model.rays.forEach((path,j)=>{
        if(path.length<2) return;
        const total=j===0?1:4;
        for(let i=0;i<total;i++){
          lines.push(path.map(([r,z])=>xyz(r,z,tau*i/total+(j%2)*.2)));
          times.push(path.map(p=>p[2]));
        }
      });
    }
    batch(g,lines,light?0xb95100:0xffad40,lens?.51:.47,light);
    const duration=lens?1:Math.max(...times.map(t=>t.at(-1)));
    lines.forEach((line,i)=>{
      for(let j=0;j<(lens?4:2);j++){
        dots.push({line,t:times[i],phase:(i*.618+j/(lens?4:2))%1});
      }
    });
    const pos = new T.BufferAttribute(new Float32Array(dots.length*3),3).setUsage(T.DynamicDrawUsage);
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',pos);
    for(const [size,color,alpha] of [[lens?.93:.45,0xff8a19,.86],[lens?.19:.097,light?0xe77009:0xfff5cc,1]]){
      const cloud=new T.Points(geo,new T.PointsMaterial({size,color,map:glowMap(),transparent:true,opacity:alpha,
        depthWrite:false,blending:light?T.NormalBlending:T.AdditiveBlending}));
      cloud.frustumCulled=false;
      g.add(cloud);
    }
    return (time,pixels)=>{
      g.children.at(-2).material.size=pixels*(lens?.94:.43);
      g.children.at(-1).material.size=Math.max(5,pixels*(lens?.32:.15));
      for(let k=0;k<dots.length;k++){
        const {line,t,phase}=dots[k];
        const progress=(time+phase)%1;
        let f=progress*(line.length-1);
        if(t){
          const local=progress*duration;
          if(local>t.at(-1)){
            pos.setXYZ(k,0,500,0);
            continue;
          }
          let a=0,b=t.length-1;
          while(b-a>1){const m=(a+b)>>1; if(t[m]<local)a=m;else b=m}
          f=a+(local-t[a])/Math.max(1e-12,t[b]-t[a]);
        }
        const i=Math.min(Math.floor(f),line.length-2), a=line[i], b=line[i+1];
        f-=i;
        pos.setXYZ(k,a.x+(b.x-a.x)*f,a.y+(b.y-a.y)*f,a.z+(b.z-a.z)*f);
      }
      pos.needsUpdate=true;
    };
  }
  function current(g,s,selected){
    if(!s.coilA) return;
    const turns=selected?[selected]:COIL.turns;
    const tips=[];
    for(let j=0;j<turns.length;j+=3){
      const a=s.cut?-.12:j*.35+.6;
      const t=xyz(5.34,turns[j].z,a);
      tips.push([t,new T.Vector3(-Math.sin(a),0,Math.cos(a)).multiplyScalar(Math.sign(s.coilA))]);
    }
    arrows(g,tips,0xffd79b,.8);
    const geo=new T.BufferGeometry();
    const pos=new T.BufferAttribute(new Float32Array(turns.length*3),3);
    geo.setAttribute('position',pos);
    const material=new T.PointsMaterial({color:0xffdb8b,map:glowMap(),depthWrite:false,
      transparent:true,blending:T.AdditiveBlending});
    const moving=new T.Points(geo,material); moving.frustumCulled=false; g.add(moving);
    return (time,pixels)=>{
      material.size=1.4*pixels;
      for(let i=0;i<turns.length;i++){
        const a=tau*(time*Math.sign(s.coilA)+.13*i);
        if(s.cut && Math.sin(a)>0)pos.setXYZ(i,0,500,0);
        else pos.setXYZ(i,5.32*Math.cos(a),-turns[i].z,5.32*Math.sin(a));
      }
      pos.needsUpdate=true;
    };
  }
  return {field,electrons,current,lamp,glowMap};
})();
