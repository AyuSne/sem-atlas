'use strict';
function scopeStage(app){
 const {clamp,min,max,abs,add,sub,mul,deg,fix}=Lab;
 const compass=$('#compass'),ctx=compass.getContext('2d');
 const host=$('#stage'),canvas=$('#model'),svg=$('#notes'),s2=$('#sketch');
 let light,panes=[],active=true,w,h,raf=0,prev=0,job=null,labels=[],renderer;
 let drag=new Map(),gaze=null;
 function attempt(){
   const gl=canvas.getContext('webgl2',{alpha:true,antialias:true,powerPreference:'high-performance'});
   if(!gl)return;
   renderer=new THREE.WebGLRenderer({canvas,context:gl,antialias:true,alpha:true});
   renderer.localClippingEnabled=true;renderer.autoClear=false
 }
 try{attempt()}catch{renderer=null}
 function useFallback(flag){
   canvas.hidden=flag;s2.hidden=!flag;$('#quality').hidden=!flag
 }
 useFallback(!renderer);
 const request=()=>{if(!raf&&!document.hidden&&active)raf=requestAnimationFrame(frame)};
 function updateLabels(){
   const notes=app.m.notes;
   svg.innerHTML=notes.map(n=>'<g><path/><circle r="2.7"/><text></text></g>').join('');
   labels=notes.map((n,i)=>{
    const el=svg.children[i];
    el.lastChild.textContent=n.name;
    if(n.tint)el.classList.add(n.tint==='beam'?'beam':'field');
    return {...n,el}
   })
 }
 function orientation(pane,v){
   ctx.clearRect(0,0,260,142);
   const m=pane.model;
   const scale=pane.ortho.right-pane.ortho.left;
   compass.hidden=v.eye===2||!!app.ref;
   if(compass.hidden)return;
   const line=(a,b,c)=>Plots.line(ctx,a,b,c,3);
   const u=70*scale/w*(m.nm||1),base=10**Math.floor(Math.log10(u));
   const L=base*([5,2,1].find(n=>n*base<=u)||1),width=140*L/u;
   const ink=light?'#324c60':'#b4cada';
   line([7,126],[7+width,126],ink);line([7,119],[7,132],ink);line([7+width,119],[7+width,132],ink);
   Plots.text(ctx,fix(L,Math.abs(L)>=1?0:L>=.1?1:2)+(m.nm?' nm':' mm'),6,99,'left',ink,21);
   const o=pane.project(m.center);
   for(const [i,p] of [[1,0,0],[0,1,0],[0,0,1]].entries()){
    const q=pane.project(add(m.center,mul(p,scale/w*18))),x=(q[0]-o[0])*2,y=(q[1]-o[1])*2;
    if(Math.hypot(x,y)<5)continue;
    const color=Viewer.color(['positive','B','E'][i],light);
    line([64,42],[64+x*.69,42+y*.69],color);
    Plots.text(ctx,'XYZ'[i],64+x,42+y,'center',color,19)
   }
 }
 function layout(pane,v){
   orientation(pane,v);
   svg.style.opacity=v.notes&&panes.length===1&&!v.eye&&!v.spin?1:0;
   if(svg.style.opacity==='0')return;
   svg.setAttribute('viewBox','0 0 '+w+' '+h);
   const mobile=w<490,margin=mobile?12:26,space=mobile?22:26;
   const obstacles=[compass,$('#readingBox'),$('#livePlot'),$('#overlay'),$('.dock')].filter(el=>el.offsetHeight>0);
   for(const side of [-1,1]){
     const list=labels.filter(o=>o.side===side);
     const header=$(side===1?'.views':'.heading');
     const y0=header.offsetTop+header.offsetHeight+17;
     let y1=h-24;
     const reserve=mobile?103:176;
     for(const el of obstacles){
       if(side<0?el.offsetLeft<reserve:el.offsetLeft+el.offsetWidth>w-reserve)y1=min(y1,el.offsetTop-18)
     }
     const kept=[];
     for(const n of list){
       n.el.style.display='none';
       const point=typeof n.point==='function'?n.point(v.t):n.point;
       const part=pane.rig.parts.find(p=>p.key===n.key);
       const [x,y,z]=pane.project(part?add(point,mul(part.delta,v.explode)):point);
       if(x<=0||y<=0||x>=w||y>=h||abs(z)>1)continue;
       kept.push({n,x,y})
     }
     const start=kept.slice(0,max(0,Math.floor((y1-y0)/space)+1)).sort((a,b)=>a.y-b.y);
     let last=y0-space;
     start.forEach(({n,x,y},i)=>{
       const end=side<0?margin:w-margin;
       const text=n.el.lastChild;
       const span=(mobile?11:13)*Array.from(n.name).reduce((v,c)=>v+(c.charCodeAt(0)>255?1:.56),0);
       const lineEnd=end-side*(span+6);
       const Y=clamp(y,last+space,y1-(start.length-1-i)*space);last=Y;
       const nd=n.el.children;
       n.el.style.display='';
       text.setAttribute('x',end);text.setAttribute('y',Y+4);
       text.setAttribute('text-anchor',side<0?'start':'end');
       nd[1].setAttribute('cx',x);nd[1].setAttribute('cy',y);
       nd[0].setAttribute('d','M'+x+' '+y+'L'+(lineEnd-side*min(22,abs(lineEnd-x)*.25))+' '+Y+'H'+lineEnd)
     })
   }
 }
 function load(){
   if(!app.m)return;
   light=document.body.classList.contains('light');
   const models=app.ref?[app.ref,app.m]:[app.m];
   while(panes.length>models.length)panes.pop().clear();
   models.forEach((m,i)=>{
     const p=panes[i]??=new Viewer.Pane();
     p.load(m,app.v,light);
   });
   $('#split').hidden=!app.ref;updateLabels();request()
 }
 function update(){
   for(const pane of panes)pane.update(app.v);
   request()
 }
 function resize(){
   w=max(1,host.clientWidth);h=max(1,host.clientHeight);
   if(renderer){
    renderer.setPixelRatio(min(devicePixelRatio,2,Math.sqrt(2900000/(w*h))));
    renderer.setSize(w,h,false)
   }
   s2.width=w*2;s2.height=h*2;request()
 }
 function software(pane,i,pw){
   // 无 WebGL 时从同一网格提取分层线框与轨迹投影。
   const ctx=s2.getContext('2d');ctx.save();ctx.setTransform(2,0,0,2,i*pw*2,0);
   ctx.clearRect(0,0,pw,h);ctx.beginPath();ctx.rect(0,0,pw,h);ctx.clip();
   const scene=pane.body,vec=new THREE.Vector3(),matrix=new THREE.Matrix4(),pv=new THREE.Matrix4().multiplyMatrices(pane.camera.projectionMatrix,pane.camera.matrixWorldInverse);
   scene.traverseVisible(o=>{
     if(!o.isMesh||!o.geometry.attributes.position||o.material.visible===false)return;
     const a=o.geometry.attributes.position;
     const c=o.material.color?.getStyle()||'#8b99aa';
     ctx.strokeStyle=c;ctx.globalAlpha=o.material.opacity*.40;
     const n=o.isInstancedMesh?o.count:1;
     const transform=new THREE.Matrix4();
     ctx.beginPath();
     for(let j=0;j<n;j+=max(1,Math.floor(n/75))){
       transform.copy(o.matrixWorld);
       if(o.isInstancedMesh){o.getMatrixAt(j,matrix);transform.multiply(matrix)}
       for(let k=0;k<a.count;k+=max(1,Math.floor(a.count/110))){
        vec.fromBufferAttribute(a,k).applyMatrix4(transform);
        if(pane.clip.distanceToPoint(vec)<0)continue;
        vec.applyMatrix4(pv);
        ctx.lineTo((vec.x+1)*pw/2,(1-vec.y)*h/2)
       }
     }
     ctx.stroke()
   });
   const m=pane.model,v=app.v;
   ctx.globalAlpha=.65;
   for(const {path,type} of [...(v.field?m.flux:[]),...(v.beam&&v.eye!==2?v.single?m.tracks.slice(pane.index,pane.index+1):m.tracks:[])]){
     ctx.strokeStyle=Viewer.color(type,light);ctx.beginPath();
     path.forEach(p=>ctx.lineTo(...pane.project(p).slice(0,2)));ctx.stroke();
     const [x,y]=pane.project(Lab.interp(path,v.t));ctx.fillStyle=ctx.strokeStyle;ctx.fillRect(x-1,y-1,3,3)
   }
   ctx.restore()
 }
 function frame(now){
   raf=0;if(!active||document.hidden)return;
   if(job){const action=job;job=null;action()}
   if(!panes.length)return;
   const v=app.v,dt=prev?min(.07,(now-prev)/1000):0;prev=now;
   if(v.spin)v.yaw+=dt*.43;
   if(v.play){
     v.t+=dt*v.rate/(app.m.spec.duration||9);
     if(v.t>=1){if(v.single){v.t=1;v.play=false}else v.t%=1}
     app.clock()
   }
   if(gaze){
     const f=clamp((now-gaze.start)/310),frac=1-(1-f)**4;
     for(const k of ['yaw','pitch','zoom'])v[k]=Lab.lerp(gaze.from[k],gaze.to[k],frac);
     if(f===1)gaze=null
   }
   const pw=w/panes.length;
   if(renderer&&!canvas.hidden){renderer.setScissorTest(false);renderer.clear();renderer.setScissorTest(true)}
   panes.forEach((pane,i)=>{
    const camera=pane.render(v,pw,h);
    if(renderer&&!canvas.hidden){
      renderer.setViewport(i*pw,0,pw,h);renderer.setScissor(i*pw,0,pw,h);renderer.render(pane.scene,camera)
    }else software(pane,i,pw)
   });
   layout(panes.at(-1),v);
   app.frame?.();
   if(v.play||v.spin||gaze||job)request();else prev=0
 }
 function zoom(mult){
   gaze=null;app.v.zoom=clamp(app.v.zoom*mult,.36,28);request()
 }
 function face(mode){
   gaze=null;const v=app.v;
   if(mode){
     const to={yaw:mode==='iso'?app.spec.yaw:0,pitch:mode==='top'?Math.PI/2-.001:mode==='front'?0:app.spec.pitch,zoom:1};
     v.spin=false;v.pan=[0,0,0];v.eye=0;
     v.yaw=Math.atan2(Math.sin(v.yaw),Math.cos(v.yaw));
     if(motion.matches)Object.assign(v,to);
     else gaze={start:performance.now(),to,from:{...v}};
     app.syncView()
   }
   $$('[data-face]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.face===mode));
   request()
 }
 const distance=()=>{const [a,b]=drag.values();return Math.hypot(a.x-b.x,a.y-b.y)};
 for(const c of [canvas,s2]){
   c.onpointerdown=e=>{
     gaze=null;app.v.spin=false;app.syncView();c.setPointerCapture(e.pointerId);
     drag.set(e.pointerId,{x:e.clientX,y:e.clientY,start:e})
   };
   c.onpointermove=e=>{
     const old=drag.get(e.pointerId),v=app.v;
     if(!old){if(e.pointerType==='mouse'&&v.probe&&v.hover)probe(e);return}
     const d=drag.size===2?distance():0;
     drag.set(e.pointerId,{x:e.clientX,y:e.clientY,start:old.start});
     if(d){zoom(distance()/d);return}
     if(v.eye===2)return;
     const dx=e.clientX-old.x,dy=e.clientY-old.y;
     if(e.shiftKey){
       const f=app.m.span/min(w,h)/v.zoom;
       v.pan=add(v.pan,[-dx*f*Math.cos(v.yaw),dx*f*Math.sin(v.yaw),-dy*f])
     }else{
       v.yaw-=dx*.009;v.pitch=clamp(v.pitch+dy*.009,-1.569,1.569)
     }
     face('')
   };
   c.onpointerup=e=>{
     const start=drag.get(e.pointerId)?.start;
     if(start&&drag.size===1&&app.v.probe&&Math.hypot(e.clientX-start.clientX,e.clientY-start.clientY)<5)probe(e);
     drag.delete(e.pointerId)
   };
   c.onlostpointercapture=e=>drag.delete(e.pointerId);
   c.onwheel=e=>{e.preventDefault();zoom(Math.exp(-clamp(e.deltaY,-160,160)*.002))};
   c.onkeydown=e=>{
     const delta={ArrowLeft:[-.1,0],ArrowRight:[.1,0],ArrowDown:[0,-.1],ArrowUp:[0,.1]}[e.key];
     if(delta){e.preventDefault();app.v.yaw+=delta[0];app.v.pitch=clamp(app.v.pitch+delta[1],-1.569,1.569);face('')}
     if(e.key==='Home'){e.preventDefault();face('iso')}
     if(['+','=','-'].includes(e.key)){e.preventDefault();zoom(e.key==='-'?.8:1.25)}
     if(e.code==='Space'){e.preventDefault();$('#play').click()}
   }
 }
 function probe(e){
   const rect=e.currentTarget.getBoundingClientRect(),v=app.v;
   const f=(e.clientX-rect.left)/rect.width*panes.length;
   const p=panes.at(-1).pick(f%1,(e.clientY-rect.top)/rect.height,v.axis,v.xyz[v.axis]);
   if(p)app.moveProbe(p)
 }
 new ResizeObserver(resize).observe(host);
 new IntersectionObserver(([e])=>{active=e.isIntersecting;prev=0;if(active)request()}).observe(host);
 document.addEventListener('visibilitychange',()=>{prev=0;if(!document.hidden)request()});
 canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();useFallback(true);request()});
 canvas.addEventListener('webglcontextrestored',()=>{useFallback(!renderer);load()});
 resize();
 return {load,update,request,resize,zoom,face,panes,queue(fn){job=fn;request()},reset(){prev=0;job=null;gaze=null;drag.clear();for(const p of panes)p.clear();panes.length=0},get current(){return panes.at(-1)}}
}
