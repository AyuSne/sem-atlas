'use strict';
function saddleScene(host,rotate,select,move){
  const T=THREE,{add,sub,mul,unit,length,cross}=saddleField;
  const renderer=new T.WebGLRenderer({alpha:true,antialias:true});
  const camera=new T.OrthographicCamera(-1,1,1,-1,.1,200),scene=new T.Scene();
  const canvas=host.querySelector('canvas'),ctx=canvas.getContext('2d');
  host.prepend(renderer.domElement);
  const metal=instruments.build.material('copper'),gold=instruments.build.material('gold');
  const muted=new T.MeshBasicMaterial({color:0x8b9aaa,transparent:true,opacity:.23,depthWrite:false});
  const ray=new T.Raycaster(),vec=p=>new T.Vector3(...p);
  let w,h,scale,model,s,colors,wireKey,drag,selected,tip,marks=[],cameraKey;
  const project=p=>{
    const v=vec(p).project(camera);
    return [(1+v.x)*w/2,(1-v.y)*h/2];
  };
  function stroke(points,color,width=1,dash=[]){
    ctx.strokeStyle=color;ctx.lineWidth=width;ctx.setLineDash(dash);ctx.beginPath();
    points.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));ctx.stroke();ctx.setLineDash([]);
  }
  function dot(p,color,r=4){
    ctx.fillStyle=color;ctx.beginPath();ctx.arc(...p,r,0,Math.PI*2);ctx.fill();
  }
  function label([x,y],str,color,dx=0,dy=-15){
    if(!str)return;
    ctx.font='600 13px system-ui';ctx.textAlign='center';ctx.textBaseline='middle';
    const half=ctx.measureText(str).width/2+4;
    x=Math.max(half,Math.min(w-half,x+dx));y=Math.max(12,Math.min(h-12,y+dy));
    for(let k=0;k<6&&marks.some(([a,b,r])=>Math.abs(a-x)<r+half&&Math.abs(b-y)<17);k++)y+=y<h/2?18:-18;
    marks.push([x,y,half]);ctx.strokeStyle=colors.bg;ctx.lineWidth=4;ctx.strokeText(str,x,y);
    ctx.fillStyle=color;ctx.fillText(str,x,y);
  }
  function arrow(a,b,color,str='',width=2,dash=[],offset=0){
    const p=project(a),q=project(b),dx=q[0]-p[0],dy=q[1]-p[1],d=Math.hypot(dx,dy);
    if(length(sub(a,b))<1e-9)return;
    if(d<3){
      if(str){
        const toward=vec(sub(b,a)).dot(camera.position)>0;
        label(p,(toward?'⊙ ':'⊗ ')+str,color,30,18);
      }
      return;
    }
    stroke([p,q],color,width,dash);
    const u=Math.min(9,d*.35)/d;
    stroke([1,0,-1].map(k=>k?[q[0]-u*(dx+k*dy*.5),q[1]-u*(dy-k*dx*.5)]:q),color,width);
    label(q,str,color,dx/d*14+offset,dy/d*14);
  }
  function wire(points,mat,r,i){
    const curve=new T.CatmullRomCurve3(points.map(vec));
    const obj=new T.Mesh(new T.TubeGeometry(curve,i<4?2:32,r,8),mat);
    obj.userData.index=i;obj.userData.path=points;scene.add(obj);
  }
  function winding(){
    const {R,L,alpha}=model;
    const progress=s.winding, bend=Math.min(1,Math.max(0,progress-1));
    const count=1+Math.round(Math.min(1,Math.max(0,progress-3))*(s.turns-1));
    const cols=Math.ceil(Math.sqrt(count));
    for(let turn=0;turn<count;turn++){
      const r=R+.16*Math.floor(turn/cols),a=alpha-.16*(turn%cols)/R,l=L-.16*(turn%cols);
      for(let i=0;i<8;i++){
        if((i===2||i===3||i===5||i===7)&&progress<=2)continue;
        const nodes=model.paths[i].map(([x,y,z])=>{
          const phi=Math.asin(x/R)*a/alpha;
          return [r*((1-bend)*phi+bend*Math.sin(phi)),Math.sign(y)*r*(1-bend+bend*Math.cos(phi)),z*l/L];
        });
        const fraction=i===0?1:Math.min(1,Math.max(0,progress-([2,3,5,7].includes(i)?2:0)));
        if(fraction>0)wire(nodes.slice(0,Math.max(2,Math.ceil(42*fraction))),metal,count>1?.073:.15,i);
        if(progress>4)wire(nodes.slice(0,Math.max(2,Math.ceil(42*(progress-4)))).map(([x,y,z])=>[-y*1.23,x*1.23,z*1.1]),gold,count>1?.073:.15,i);
      }
    }
  }
  function rebuild(){
    const windingKey=s.winding>=3&&s.winding<=4?3+Math.round((s.winding-3)*(s.turns-1))/s.turns:Math.round(s.winding*100)/100;
    const key=[s.tab,s.radius,s.half,s.angle,s.turns,windingKey,s.index,s.mask,s.source].join('/');
    if(key===wireKey)return;
    wireKey=key;
    scene.children.forEach(o=>o.geometry.dispose());scene.clear();
    if(s.tab===0){winding();return}
    model.paths.forEach((p,i)=>{
      const active=s.tab===1?i===s.index:s.tab===2?s.mask&(1<<i):s.tab===4?s.source&(1<<i):false;
      wire(p,active?metal:muted,active?.145:.095,i);
    });
  }
  function windingFlow(time){
    for(const o of scene.children){
      const path=o.userData.path;
      if(!s.current||s.winding<1)continue;
      const t=((time*Math.sign(s.current))%1+1)%1*(path.length-1);
      const i=Math.floor(t);
      dot(project(add(path[i],mul(sub(path[i+1],path[i]),t-i))),colors.ink,2);
    }
  }
  function detail(data){
    const {A,r,dl,b,parts}=data.el,{P}=data,{R,L}=model;
    const {warm,ink,green,blue}=colors;
    const C=[0,0,L];
    const p=project(P),a=project(A);
    tip=a;
    if(s.index===4&&s.pos===50&&length(P)<.001){
      stroke([a,project(C),p],ink,1,[3,5]);
      if(length(sub(project(C),p))>30)label(project(C),'C',ink,12,12);
    }
    arrow(A,P,ink,'',1.7,[6,5]);
    if(length(sub(a,p))>35)label(mul(add(a,p),.5),'r',ink,12,0);
    arrow(A,add(A,mul(dl,R*.5)),warm,'dℓ',3);
    const k=R*.72/(Math.max(length(b),...parts.map(length))||1);
    if(s.expand){
      let base=P;
      for(let j=0;j<3;j++){
        const next=add(base,mul(parts[j],k));
        if(length(parts[j])>1e-10)arrow(base,next,blue,'①②③'[j],1.7,[4,3]);
        base=next;
      }
    }
    arrow(P,add(P,mul(b,k)),green,'dB',3.3);
    dot(a,warm,6);label(a,'A',warm,-13,-15);
    dot(p,ink,5);label(p,'P',ink,-14,15);
  }
  function superpose(data,t){
    const {P,terms,total}=data;
    let cursor=P;
    const max=Math.max(length(total),...terms.map(length),...terms.map((_,i)=>length(saddleField.sum(terms.slice(0,i+1)))*t),1e-10);
    const k=model.R*.86/max;
    terms.forEach((v,i)=>{
      const tail=add(P,mul(sub(cursor,P),t)),delta=mul(v,k);
      if(s.contributions&&length(v)>1e-9)arrow(tail,add(tail,delta),i<4?colors.blue:colors.warm,String(i+1),1.7);
      cursor=add(cursor,delta);
    });
    if(s.result)arrow(P,add(P,mul(total,k)),colors.green,'Σ B',3.5);
    dot(project(P),colors.ink);label(project(P),'P',colors.ink,12,14);
  }
  function space(data){
    const {R,L,field}=model;
    const ref=length(field([0,0,0]))||1;
    const {green,blue,warm}=colors;
    if(s.space===0){
      if(!s.current)return;
      for(let i=-s.density;i<=s.density;i++)for(let j=-1;j<=1;j++){
        const seed=[i*R*.68/s.density,0,j*L*.78];
        for(const dir of [-1,1]){
          let p=seed;const pts=[project(p)];
          for(let k=0;k<66;k++){
            const v=mul(unit(field(p)),dir*R*.037);
            const next=add(p,mul(unit(field(add(p,mul(v,.5)))),dir*R*.037));
            if(Math.hypot(next[0],next[1])>R*.94||Math.abs(next[2])>L+R)break;
            pts.push(project(next));p=next;
            if(k===11&&dir===1)arrow(p,add(p,mul(unit(field(p)),R*.15)),green);
          }
          stroke(pts,green,1.1);
        }
      }
    }else if(s.space===1){
      const n=s.density;
      for(let i=-n;i<=n;i++)for(let j=-n;j<=n;j++)for(let k=-2;k<=2;k++){
        if(Math.hypot(i,j)>n)continue;
        const p=[R*.83*i/n,R*.83*j/n,k*L*.65],v=field(p),ratio=length(v)/ref;
        arrow(p,add(p,mul(v,R*.55/n/ref)),ratio>1.1?warm:ratio<.65?blue:green,'',1.5);
      }
    }else if(s.space===2){
      const {cells,max}=data.slice;
      for(const [corners,value] of cells){
        const u=value/(max||1);
        ctx.fillStyle=u<0?blue:green;ctx.globalAlpha=.06+.83*Math.abs(u);
        ctx.beginPath();corners.forEach(p=>ctx.lineTo(...project(p)));ctx.closePath();ctx.fill();
      }
      ctx.globalAlpha=1;
    }
    dot(project(data.P),warm,5);label(project(data.P),'P',warm);
  }
  function electron(data){
    const {rays,step}=data;
    const {warm,ink,green,blue,red}=colors;
    rays.forEach((ray,i)=>{
      stroke(ray.p.map(project),warm,i?1:2.4);
      dot(project(ray.p[Math.min(step,ray.count-1)]),warm,i?2:5);
    });
    const ray0=rays[0],p=ray0.p[step],v=ray0.v[step],b=model.field(p),f=cross(v,b);
    for(const [u,name,col] of [[v,'v',warm],[b,'B',green],[f,'v×B',blue],[mul(f,-1),'F',red]]){
      if(length(u)>1e-12)arrow(p,add(p,mul(unit(u),model.R*.65)),col,name,2.6,name==='v×B'?[5,4]:[]);
    }
    const end=project(ray0.p.at(-1));label(end,ray0.clipped?'触及筒壁':'落点',ink,0,19);
  }
  function draw(state,data,palette,t,time){
    s=state;model=data.model;colors=palette;marks=[];tip=null;
    w=host.clientWidth;h=host.clientHeight;
    if(!w||!h)return;
    const d=Math.min(devicePixelRatio,2);
    if(canvas.width!==Math.round(w*d)||canvas.height!==Math.round(h*d)){
      canvas.width=Math.round(w*d);canvas.height=Math.round(h*d);
      renderer.setPixelRatio(d);renderer.setSize(w,h,false);
    }
    const {R,L}=model;
    const extent=s.tab===4?L+R:Math.hypot(R,L)*(s.tab===0?1.25:1);
    scale=s.zoom*Math.min((w-48)/(2*extent),(h-58)/(2*extent));
    const key=[w,h,scale,s.yaw,s.pitch].join('/');
    const prev=wireKey;rebuild();
    if(key!==cameraKey||prev!==wireKey){
      cameraKey=key;
      camera.left=-w/2/scale;camera.right=-camera.left;camera.top=h/2/scale;camera.bottom=-camera.top;
      camera.position.set(-Math.sin(s.yaw)*Math.cos(s.pitch),Math.sin(s.pitch),Math.cos(s.yaw)*Math.cos(s.pitch)).multiplyScalar(80);
      camera.lookAt(0,0,0);camera.updateProjectionMatrix();renderer.render(scene,camera);
    }
    ctx.setTransform(d,0,0,d,0,0);ctx.clearRect(0,0,w,h);ctx.lineCap='round';
    const z=s.tab===4?L+R:L;
    stroke([project([0,0,z]),project([0,0,-z])],colors.soft,1,[3,6]);
    if(s.tab===0)windingFlow(time);
    if(s.tab===1||s.tab===2){
      for(const sign of [-1,1]){
        const circle=Array.from({length:81},(_,k)=>project([R*Math.cos(k*Math.PI/40),R*Math.sin(k*Math.PI/40),sign*L]));
        ctx.globalAlpha=.32;
        stroke(circle,colors.soft,1,[3,6]);ctx.globalAlpha=1;
      }
    }
    if(s.tab===2&&s.current){
      model.paths.forEach((path,i)=>{
        if(!(s.mask&(1<<i)))return;
        const dir=Math.sign(s.current);
        arrow(path[20-5*dir],path[20+5*dir],colors.ink,'',1.8);
      });
    }
    if(s.tab===1)detail(data);
    if(s.tab===2)superpose(data,t);
    if(s.tab===3)space(data);
    if(s.tab===4)electron(data);
    const entry=project([0,0,L]),exit=project([0,0,-L]);
    if(length(sub(entry,exit))>65&&s.tab!==4){
      label(entry,'入口',colors.soft,22,0);label(exit,'出口',colors.soft,-22,0);
    }
    for(let j=0;j<3;j++){
      const v=project([0,1,2].map(i=>i===j?30/scale:0)),dx=v[0]-w/2,dy=v[1]-h/2;
      const color=[colors.red,colors.green,colors.blue][j];
      stroke([[48,h-48],[48+dx,h-48+dy]],color,2);
      label([48+dx*1.35,h-48+dy*1.35],'xyz'[j],color,0,0);
    }
  }
  const local=e=>{const box=canvas.getBoundingClientRect();return [e.clientX-box.left,e.clientY-box.top]};
  canvas.onpointerdown=e=>{
    canvas.setPointerCapture(e.pointerId);
    const p=local(e);
    drag={p,start:p,tip:tip&&length(sub(p,tip))<16};
  };
  canvas.onpointermove=e=>{
    if(!drag)return;
    const p=local(e);
    if(drag.tip){
      let best=Infinity,index=0;
      for(let i=0;i<=100;i++){
        const dist=length(sub(project(model.point(s.index,i/100)),p));
        if(dist<best){best=dist;index=i}
      }
      move(index);
    }else rotate(...sub(p,drag.p),0);
    drag.p=p;
  };
  canvas.onpointerup=e=>{
    const p=local(e),click=drag&&!drag.tip&&length(sub(p,drag.start))<5;drag=null;
    if(!click||![1,2].includes(s.tab))return;
    ray.setFromCamera({x:2*p[0]/w-1,y:1-2*p[1]/h},camera);
    const hit=ray.intersectObjects(scene.children)[0];
    if(hit)select(hit.object.userData.index);
    else{
      let best=13;
      model.paths.forEach((path,i)=>path.forEach(v=>{
        const delta=length(sub(project(v),p));if(delta<best){best=delta;selected=i}
      }));
      if(best<13)select(selected);
    }
  };
  canvas.onpointercancel=()=>{drag=null};
  canvas.onwheel=e=>{e.preventDefault();rotate(0,0,-Math.sign(e.deltaY)*.08)};
  return draw;
}
