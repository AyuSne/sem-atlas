'use strict';
function lensScene(host,orbit,slide,pick){
  const T=THREE,E=lensExperiment,B=instruments.build;
  const {add,mul,unit,length,sub}=saddleField;
  const renderer=new T.WebGLRenderer({antialias:true,alpha:true});
  const overlay=host.querySelector('canvas'),ctx=overlay.getContext('2d');
  const camera=new T.OrthographicCamera(-1,1,1,-1,.1,200),scene=new T.Scene(),body=new T.Group();
  host.prepend(renderer.domElement);scene.add(body);
  const shared=new Set(['copper','wire','bright','steel','dark','gold'].map(B.material));
  let key,w,h,c,s,d,k,anchor,drag,labels;
  const vector=([x,y,z])=>new T.Vector3(x,-z,y);
  function proj(point){
    const v=vector(point).project(camera);
    return [(1+v.x)*w/2,(1-v.y)*h/2];
  }
  function line(points,color,width=1,dash=[]){
    ctx.strokeStyle=color;ctx.lineWidth=width;ctx.setLineDash(dash);ctx.beginPath();
    for(const p of points)ctx.lineTo(...proj(p));
    ctx.stroke();ctx.setLineDash([]);
  }
  function dot(point,color,r=4){
    ctx.beginPath();ctx.arc(...proj(point),r,0,Math.PI*2);ctx.fillStyle=color;ctx.fill();
    ctx.strokeStyle=c.bg;ctx.lineWidth=1.2;ctx.stroke();
  }
  function tag(point,str,color,dx=0,dy=-16){
    if(!str)return;
    let [x,y]=proj(point);
    const half=ctx.measureText(str).width/2+3;
    x=Math.max(half,Math.min(w-half,x+dx));y=Math.max(12,Math.min(h-12,y+dy));
    const y0=y;
    for(let j=1;j<12&&labels.some(([u,v,r])=>Math.abs(x-u)<r+half&&Math.abs(y-v)<17);j++){
      y=Math.max(12,Math.min(h-12,y0+Math.ceil(j/2)*18*(j%2?1:-1)));
    }
    labels.push([x,y,half]);ctx.strokeStyle=c.bg;ctx.lineWidth=4;ctx.strokeText(str,x,y);
    ctx.fillStyle=color;ctx.fillText(str,x,y);
  }
  function arrow(p,v,color,name,len=3,dash=[],alpha=1){
    if(length(v)<1e-10)return;
    const q=add(p,mul(unit(v),len)),a=proj(p),b=proj(q),[x,y]=sub(b,a),r=Math.hypot(x,y);
    ctx.save();
    ctx.globalAlpha=alpha;
    if(r<4){
      if(name){
        ctx.font=(alpha>=.9?'600 13px':'500 11.5px')+' system-ui';
        tag(p,(vector(v).dot(camera.position)>0?'⊙ ':'⊗ ')+name,color,30,18);
      }
      ctx.restore();
      return;
    }
    const bold=alpha>=.9&&Boolean(name);
    line([p,q],color,bold?2.7:alpha<.9?1.55:1.3,dash);
    const l=Math.min(bold?8:5.5,r*.42)/r;
    ctx.beginPath();
    ctx.moveTo(b[0]-l*(x-y*.48),b[1]-l*(y+x*.48));ctx.lineTo(...b);
    ctx.lineTo(b[0]-l*(x+y*.48),b[1]-l*(y-x*.48));ctx.stroke();
    if(name){
      ctx.font=(bold?'600 13px':'500 11.5px')+' system-ui';
      tag(q,name,color,14*x/r,14*y/r);
    }
    ctx.restore();
  }
  function build(){
    const next=[s.tab,s.kind,s.gap,s.bore,s.turns,s.kit,s.tab===2&&s.tool===0].join('/');
    if(next===key)return;
    key=next;
    body.traverse(o=>{o.geometry?.dispose();if(o.material&&!shared.has(o.material))o.material.dispose()});
    body.clear();
    if(s.tab===0){
      const count=s.turns;
      const geo=new T.TorusGeometry(6.4,Math.min(.13,3.4/count),8,96);
      geo.rotateX(Math.PI/2);
      const turns=new T.InstancedMesh(geo,B.material('wire'),count);
      for(let i=0;i<count;i++)turns.setMatrixAt(i,new T.Matrix4().makeTranslation(0,-d.loop.height(i),0));
      body.add(turns);
      return;
    }
    if(!s.kit||s.tab===2&&s.tool===0)return;
    let group=body;
    function part(id,side){
      group=new T.Group();group.userData={id,side};body.add(group);
    }
    part(1,0);
    const cut=1.32;
    for(let layer=0;layer<12;layer++){
      const r=4.4+(layer+.5)/3;
      const geo=new T.TorusGeometry(r,.162,10,72,2*Math.PI-2*cut);
      geo.rotateX(-Math.PI/2);geo.rotateY(1.5*Math.PI+cut);
      const mesh=new T.InstancedMesh(geo,B.material(layer%3?'copper':'wire'),20);
      for(let i=0;i<20;i++)mesh.setMatrixAt(i,new T.Matrix4().makeTranslation(0,(i-9.5)*.36,0));
      group.add(mesh);
    }
    if(s.kind>0){
      part(2,0);B.ring(group,8.8,10,-4,4,'dark',cut,.08,'bright');
      for(const j of [-1,1]){
        part(2,j);B.ring(group,3.8,10,4*j,5.6*j,'steel',cut,.08,'bright');
        B.ring(group,8.8,9.85,5.6*j,5.66*j,'dark',cut);
        B.bolts(group,7.45,5.62*j,cut,8,.27);
        if(s.kind===2){
          const a=s.bore/2;
          part(3,j);B.lathe(group,[[a,s.gap/2],[3.8,lensField.tip(s.bore,s.gap,3.8)],[3.8,5.6],[a,5.6]].map(([r,z])=>[r,z*j]),'bright',cut,'steel');
          B.ring(group,a,3.65,5.6*j,5.7*j,'dark',cut);
        }
      }
    }
  }
  function fields(){
    if(!s.amps){dot([s.offset,0,s.probe],c.ink);return}
    if(s.lines){
      const main=[],outer=[];
      if(s.followLine&&d.routes.length){
        const route=d.routes[Math.round(s.flux*(d.routes.length-1)/4)];
        line([...route,route[0]],c.green,3);
        const j=Math.floor(s.fluxPhase*300)%300;
        dot(route[j],c.gold,5);arrow(route[j],sub(route[(j+(s.amps>0?3:297))%300],route[j]),c.gold,'',.8);
      }
      for(const [p,q] of d.contours){
        const outside=s.kind&&(p[0]>10||p[1]>5.6);
        if(outside&&!s.leak)continue;
        for(const j of [-1,1])for(const i of [-1,1]){
          const a=proj([i*p[0],0,j*p[1]]),b=proj([i*q[0],0,j*q[1]]);
          (outside?outer:main).push([a,b]);
        }
      }
      for(const group of [main,outer]){
        ctx.globalAlpha=s.followLine?.09:group===outer?.14:.86;ctx.beginPath();ctx.strokeStyle=c.green;ctx.lineWidth=1.15;
        for(const [a,b] of group){ctx.moveTo(...a);ctx.lineTo(...b)}
        ctx.stroke();
      }
      ctx.globalAlpha=1;
    }
    if(s.arrows)for(let z=-7;z<=7;z+=1.4)for(let x=-3;x<=3;x+=.75){
      const p=[x,0,z],b=d.beam.field(...p);
      if(s.kind===2&&Math.abs(x)>=s.bore/2&&Math.abs(z)>=lensField.tip(s.bore,s.gap,Math.abs(x))&&Math.abs(z)<5.6)continue;
      arrow(p,b,c.green,'',Math.min(1,.28+length(b)*4));
    }
    const angle=s.az*Math.PI/180,p=[s.offset*Math.cos(angle),s.offset*Math.sin(angle),s.probe];
    const b=d.beam.field(...p),K=3.4/(length(b)||1);
    const corner=add(p,[0,0,b[2]*K]),rad=add(p,[b[0]*K,b[1]*K,0]);
    line([corner,add(p,mul(b,K)),rad],c.soft,1,[4,4]);
    if(Math.hypot(b[0],b[1])>1e-6&&Math.abs(b[2])>1e-6){
      arrow(p,sub(corner,p),c.blue,'Bz',length(sub(corner,p)));
      arrow(p,sub(rad,p),c.red,'Br',length(sub(rad,p)));
    }
    dot(p,c.ink);tag(p,'P',c.ink,14,9);arrow(p,b,c.green,'B',3.4);
  }
  function ringAt(r,z,color){
    line(Array.from({length:81},(_,i)=>[r*Math.cos(i*Math.PI/40),r*Math.sin(i*Math.PI/40),z]),color,1.6);
  }
  function bundle(){
    const rays=d.beam.rays;
    rays.forEach((ray,j)=>{
      const count=s.tab===1?8:s.tab>=4?6:1;
      const color=s.tab>=4?c.series[j]:c.gold;
      for(let n=0;n<count;n++){
        const a=n*2*Math.PI/count,ca=Math.cos(a),sa=Math.sin(a),pts=[];
        for(let i=0;i<ray.count;i+=3){
          const [x,y,z]=E.pos(ray,i);pts.push([x*ca-y*sa,x*sa+y*ca,z]);
        }
        if(ray.clipped){
          const [x,y,z]=E.pos(ray,ray.count-1);
          const end=[x*ca-y*sa,x*sa+y*ca,z];pts.push(end);dot(end,c.red,3);
        }
        ctx.globalAlpha=count>1?.66:1;line(pts,color,count>1?1.1:2.4);ctx.globalAlpha=1;
      }
    });
    if(s.tab===5&&d.focus){
      const spread=Math.min(24,E.steps-d.focus.i,d.focus.i);
      for(const j of [-1,0,1]){
        const i=d.focus.i+j*spread,z=E.zAt(i);
        ringAt(3.5,z,c.series[j+1]);
        ringAt(E.rms(d.beam.passed,i),z,c.series[j+1]);
      }
    }
    if(s.tab>=4){
      const p=[0,0,E.zAt(s.sample)];
      const plate=Array.from({length:65},(_,j)=>proj([4.5*Math.cos(j*Math.PI/32),4.5*Math.sin(j*Math.PI/32),p[2]]));
      ctx.beginPath();plate.forEach(a=>ctx.lineTo(...a));ctx.fillStyle=c.blue;ctx.globalAlpha=.18;ctx.fill();ctx.globalAlpha=1;
      ctx.strokeStyle=c.blue;ctx.lineWidth=1.5;ctx.stroke();
      tag([4.5,0,p[2]],'样品面',c.blue,20,4);
      if(d.focus){dot([0,0,d.focus.z],c.green);tag([0,0,d.focus.z],'最小束斑',c.green,-47,0)}
    }
    if(s.tab!==2&&s.tab!==3)return;
    const p=d.particle.position;
    anchor=proj(p);
    if(s.tab===3){
      const ray=d.reverse.rays[0];
      line(Array.from({length:ray.count},(_,i)=>E.pos(ray,i)),c.blue,2.3,[6,4]);
      const other=E.pos(ray,s.step);
      dot(other,c.blue,5);tag(other,'反向',c.blue,-28,5);
      dot(p,c.gold,5);tag(p,'原向',c.gold,28,-5);
      ringAt(d.particle.r,p[2],c.soft);
      return;
    }
    const span=Math.min(4,Math.min(w,h)*.27/k);
    if(s.drift){
      const v=d.particle.velocity;
      const end=add(p,mul(v,(14.5-p[2])/v[2]));
      line([p,end],c.ink,1.6,[6,4]);tag(end,'沿切线',c.ink,35,0);
    }
    line([[0,0,p[2]],p],c.soft,1.3,[2,3]);
    lensVectors.draw(s,d,c,span,{line,dot,tag,arrow,proj,ctx});
  }
  function draw(state,data,colors){
    s=state;d=data;c=colors;anchor=null;labels=[];
    w=host.clientWidth;h=host.clientHeight;
    if(!w||!h)return;
    const ratio=Math.min(2,devicePixelRatio);
    if(overlay.width!==Math.round(w*ratio)||overlay.height!==Math.round(h*ratio)){
      overlay.width=Math.round(w*ratio);overlay.height=Math.round(h*ratio);
      renderer.setPixelRatio(ratio);renderer.setSize(w,h,false);
    }
    build();
    const training=s.tab===2&&!s.tool;
    const exploded=s.tab===1&&s.assembly>0;
    for(const part of body.children)if(part.isGroup){
      const {id,side}=part.userData;
      part.visible=s.tab!==1||!s.part||id===s.part;
      const t=exploded?s.assembly/100:0;
      part.position.set(id===1?-11*t:id===2?9*t:0,side*t*(id===2?8:4),0);
    }
    const follow=s.tab===2&&!training&&s.closeUp;
    const aim=follow?vector(d.particle.position):new T.Vector3();
    const top=s.tab===3&&s.pitch>1.15;
    const span=training?18:exploded?26+18*s.assembly/100:top?Math.max(4,5+32*Math.cos(s.pitch)):follow?9:s.tab===0?18:26;
    const longitudinal=training?17:s.tab===0?Math.max(17,Math.abs(s.probe)*2+6):32;
    k=s.zoom*Math.min((w-38)/span,(h-44)/(top||follow?span:longitudinal));
    camera.left=-w/2/k;camera.right=-camera.left;camera.top=h/2/k;camera.bottom=-camera.top;
    camera.position.set(Math.sin(s.yaw)*Math.cos(s.pitch),Math.sin(s.pitch),Math.cos(s.yaw)*Math.cos(s.pitch)).multiplyScalar(80).add(aim);
    camera.up.set(0,1,0);
    if(s.tab===2&&!training&&s.cam===1){
      camera.position.copy(aim).addScaledVector(vector(d.particle.velocity),-80);
      camera.up.set(0,0,-1);
    }
    if(s.tab===2&&!training&&s.cam===2){
      camera.position.copy(aim).add(new T.Vector3(0,80,0));
      const [x,y]=d.particle.position,a=Math.atan2(y,x);
      camera.up.set(Math.sin(a),0,-Math.cos(a));
    }
    camera.lookAt(aim);camera.updateProjectionMatrix();renderer.render(scene,camera);
    ctx.setTransform(ratio,0,0,ratio,0,0);ctx.clearRect(0,0,w,h);ctx.font='600 13px system-ui';ctx.textBaseline='middle';ctx.textAlign='center';
    line([[0,0,-14.5],[0,0,14.5]],c.soft,1,[4,5]);
    if(s.tab===0){
      const {A,P,dl,B,db}=d.loop;
      const point=A;
      anchor=proj(point);
      arrow(point,dl,c.gold,'dℓ',2.1);dot(point,c.gold);tag(point,'A',c.gold,-17,12);
      arrow(point,sub(P,point),c.ink,'',length(sub(P,point)),[4,5]);
      tag(mul(add(point,P),.5),'r',c.ink);
      dot(P,c.ink);tag(P,'P',c.ink,18,9);
      if(s.element)arrow(P,db,c.blue,'dB',2.8,[4,3]);
      if(s.turns>1&&s.contributions){
        const n=Math.min(12,s.turns);
        for(let i=0;i<n;i++){
          const j=Math.round(i*(s.turns-1)/(n-1)),z=d.loop.height(j);
          const strength=d.loop.axisTurn(j,P[2])/d.loop.axisTurn(j,z);
          if(s.amps)arrow([0,0,z],[0,0,Math.sign(s.amps)],c.red,'',strength*1.4);
          ringAt(6.4,z,c.gold);
        }
      }
      arrow(P,B,c.green,'Σ B',4);
    }else{
      if(s.tab===1&&!exploded&&!s.part)fields();
      if(training)lensVectors.train(s,c,{line,arrow,tag,dot});
      else if(!exploded&&!(s.tab===1&&s.part))bundle();
    }
    for(let j=0;j<3;j++){
      const delta=sub(proj([0,1,2].map(i=>i===j?30/k:0)),proj([0,0,0]));
      const p=[46,h-47],q=add(p,delta);
      ctx.strokeStyle=[c.red,c.green,c.blue][j];ctx.beginPath();ctx.moveTo(...p);ctx.lineTo(...q);ctx.stroke();
      ctx.fillStyle=ctx.strokeStyle;ctx.fillText('xyz'[j],...add(p,mul(delta,1.28)));
    }
  }
  function local(e){const rect=overlay.getBoundingClientRect();return [e.clientX-rect.left,e.clientY-rect.top]}
  overlay.onpointerdown=e=>{
    overlay.setPointerCapture(e.pointerId);
    const p=local(e);drag={p,start:p,track:anchor&&s.tab!==3&&length(sub(p,anchor))<15};
  };
  overlay.onpointermove=e=>{
    if(!drag)return;
    const p=local(e);
    if(drag.track){
      let best=Infinity,index=0;
      const n=s.tab===0?360:d.beam.rays[0].count-1;
      for(let j=0;j<=n;j++){
        const a=j*Math.PI/180;
        const pt=s.tab===0?[6.4*Math.cos(a),6.4*Math.sin(a),d.loop.height(0)]:E.pos(d.beam.rays[0],j);
        const dist=length(sub(proj(pt),p));if(dist<best){best=dist;index=j}
      }
      slide(index);
    }else orbit(...sub(p,drag.p),0);
    drag.p=p;
  };
  overlay.onpointercancel=()=>{drag=null};
  overlay.onpointerup=e=>{
    const p=local(e),click=drag&&length(sub(p,drag.start))<5;
    drag=null;
    if(!click||s.tab!==1||!s.kit)return;
    const ray=new T.Raycaster();
    ray.setFromCamera({x:2*p[0]/w-1,y:1-2*p[1]/h},camera);
    const hit=ray.intersectObjects(body.children.filter(g=>g.visible),true)[0];
    if(hit)pick(hit.object.parent.userData.id);
  };
  overlay.onwheel=e=>{e.preventDefault();orbit(0,0,-Math.sign(e.deltaY)*.12)};
  return draw;
}
