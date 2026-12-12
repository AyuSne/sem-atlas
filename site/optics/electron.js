'use strict';

// 透镜和单电子共享相机，轨迹、局部矢量和 XY 投影共用一个积分时刻。
function createFlight(state, request, syncPlay) {
  const el=id=>document.getElementById(id);
  const scrub=el('scrub');
  const dock=el('flightTransport').parentElement;
  let dockTop=Infinity;
  const updateBounds=()=>{dockTop=dock.offsetTop};
  const observer=new ResizeObserver(updateBounds);
  observer.observe(dock);
  observer.observe(el('stage'));
  const v=new THREE.Vector3();
  let flight, time=0, playing=false, closest=0, scenePath, xyPath, local;
  const components=createComponents(state,()=>{previous=-1;request()});
  const trend=createTrend(seek);
  const stops={entry:-1.8,gap:0,exit:1.8}, jumps={};
  let point, previous=-1, transverseRadius=0;

  function projectPath(id,positions,project) {
    const length=[0];
    let last;
    const commands=positions.map((p,i)=>{
      const [x,y]=project(p);
      if(last)length.push(length[i-1]+Math.hypot(x-last[0],y-last[1]));
      last=[x,y];
      return (i?'L':'M')+x.toFixed(3)+' '+y.toFixed(3);
    }).join('');
    const past=el(id+'Past');
    past.setAttribute('d',commands);
    el(id+'Future').setAttribute('d',commands);
    return index=>{
      const i=Math.min(Math.floor(index),length.length-2);
      const d=length[i]+(index-i)*(length[i+1]-length[i]);
      past.setAttribute('stroke-dasharray',d+' '+(length.at(-1)+1));
    };
  }

  function load(next) {
    if(!next){playing=false;return}
    if(next===flight)return;
    const z=flight?optics.particleAt(flight,time).position[2]:stops.entry;
    flight=next;
    const samples=flight.samples;
    function atZ(target){
      const i=samples.findIndex(p=>p[2]>=target);
      if(i<0)return samples.length-1;
      if(!i)return 0;
      const a=samples[i-1][2];
      return i-1+(target-a)/(samples[i][2]-a);
    }
    const series=samples.map((_,i)=>optics.cylindrical(optics.particleAt(flight,i*flight.stepPs),flight.speed));
    components.calibrate(series);
    trend.load(flight,series);
    for(const [id,target] of Object.entries(stops)){
      jumps[id]=atZ(target);
      el(id).disabled=samples.at(-1)[2]<target;
    }
    closest=series.reduce((best,p,i)=>p.r<series[best].r?i:best,0);
    el('closest').disabled=closest===0||closest===samples.length-1;
    if(!el('closest').disabled){
      // 在相邻积分点之间求 vᵣ 过零的时刻。
      let lo=closest-1,hi=closest+1;
      for(let n=0;n<48;n++){
        const mid=(lo+hi)/2,p=optics.particleAt(flight,mid*flight.stepPs);
        if(p.position[0]*p.velocity[0]+p.position[1]*p.velocity[1]<0)lo=mid;
        else hi=mid;
      }
      closest=(lo+hi)/2;
    }
    jumps.closest=closest;
    scrub.max=samples.length-1;
    time=atZ(z)*flight.stepPs;
    const span=Math.max(.25,...samples.map(p=>Math.hypot(p[0],p[1])));
    transverseRadius=span;
    const k=62/span;
    const update=projectPath('xy',samples,([x,y])=>[x*k,y*k]);
    xyPath=(i,x,y)=>{
      const [c,s]=local.basis[1];
      const xy=(r,t)=>[r*c-t*s,r*s+t*c];
      el('localBasis').style.display=local.r?'':'none';
      el('spoke').setAttribute('d','M0 0L'+xy(51,0)+'M'+xy(46,-3)+'L'+xy(51,0)+'L'+xy(46,3));
      el('tangent').setAttribute('d','M'+xy(42,0)+'L'+xy(42,28)+'M'+xy(39,23)+'L'+xy(42,28)+'L'+xy(45,23));
      for(const [id,[a,b]] of [['rLabel',xy(34,-10)],['phiLabel',xy(38,39)]]){
        el(id).setAttribute('x',a);el(id).setAttribute('y',b);
      }
      update(i);
      el('xyDot').setAttribute('cx',x*k);
      el('xyDot').setAttribute('cy',y*k);
    };
    el('electronSpeed').textContent=(flight.speed/1e6).toFixed(2)+' × 10⁶ m/s';
    previous=-1;
  }

  function seek(index){
    playing=false;
    time=Math.min(flight.duration,Math.max(0,index*flight.stepPs));
    scrub.value=Math.round(time/flight.stepPs);
    syncPlay();
    request();
  }
  scrub.oninput=()=>seek(Number(scrub.value));
  el('rewind').onclick=()=>seek(0);
  el('stepBack').onclick=()=>seek(Math.ceil(time/flight.stepPs-1e-7)-1);
  el('stepNext').onclick=()=>seek(Math.floor(time/flight.stepPs+1e-7)+1);
  for(const id of [...Object.keys(stops),'closest'])el(id).onclick=()=>seek(jumps[id]);
  function toggle(){
    if(time>=flight.duration)time=0;
    playing=!playing;
    syncPlay();
    request();
  }

  function update(dt){
    if(playing) {
      time=Math.min(flight.duration,time+dt*state.trackSpeed*30);
      if(time>=flight.duration){playing=false;syncPlay()}
    }
    if(time===previous)return point;
    previous=time;
    point=optics.particleAt(flight,time);
    const i=time/flight.stepPs,[x,y,z]=point.position;
    local=optics.cylindrical(point,flight.speed);
    const near=!el('closest').disabled && Math.abs(closest-i)<2;
    components.update(local,z,near,flight.intercepted&&time>=flight.duration);
    for(const [id,index] of Object.entries(jumps)){
      const active=!el(id).disabled && Math.abs(index-i)<.5;
      if(active!==el(id).hasAttribute('aria-current')){
        if(active)el(id).setAttribute('aria-current','step');
        else el(id).removeAttribute('aria-current');
      }
    }
    const ps=time.toFixed(1)+' / '+flight.duration.toFixed(1)+' ps';
    trend.update(local,i,ps);
    el('flightTime').textContent=ps;
    scrub.value=Math.round(i);
    scrub.style.setProperty('--fill',100*time/flight.duration+'%');
    scrub.setAttribute('aria-valuetext',ps);
    el('stepBack').disabled=el('rewind').disabled=time<=0;
    el('stepNext').disabled=time>=flight.duration;
    el('radial').textContent='r = '+Math.hypot(x,y).toFixed(3)+' mm';
    el('axial').textContent='z = '+(Math.abs(z)<.005?0:z).toFixed(2)+' mm';
    el('electronField').textContent=(Math.hypot(...point.field)*1000).toFixed(2)+' mT';
    const force=Math.hypot(...point.force);
    el('electronForce').textContent=force>0&&force<.001?'< 0.001 pN':force.toFixed(3)+' pN';
    xyPath(i,x,y);
    return point;
  }

  function draw(camera,w,h,dirty){
    const screen=([x,y,z])=>{
      v.set(x,-z,y).project(camera);
      return [(1+v.x)*w*.5,(1-v.y)*h*.5];
    };
    if(dirty){
      el('flightScene').setAttribute('viewBox','0 0 '+w+' '+h);
      scenePath=projectPath('flight',flight.samples,screen);
      el('opticAxis').setAttribute('d','M'+screen([0,0,-15])+'L'+screen([0,0,15]));
    }
    const [cx,cy]=screen(point.position);
    el('electronDot').setAttribute('transform','translate('+cx+' '+cy+')');
    scenePath(time/flight.stepPs);
    el('vectors').style.display=state.vectors?'':'none';
    if(!state.vectors)return;
    // 正交投影保留三维方向的缩短效果，三种箭头采用各自的展示长度。
    const size=Math.min(104,w*.165,h*.14);
    function arrow(id,dir,length,side,label,style){
      const group=el(id),norm=Math.hypot(...dir);
      if(norm<1e-14){group.style.display='none';return}
      v.set(dir[0],-dir[2],dir[1]).transformDirection(camera.matrixWorldInverse);
      const a=v.x,b=-v.y,d=Math.hypot(a,b);
      const len=Math.min(size*length, b>0?(dockTop-cy-21)/b:Infinity,
        a>0?(w-cx-24)/a:a<0?(cx-24)/-a:Infinity);
      if(len*d<18){group.style.display='none';return}
      group.style.display='';
      const x=cx+len*a,y=cy+len*b;
      const ux=a/d,uy=b/d,ox=-uy,oy=ux;
      group.firstElementChild.setAttribute('d','M'+cx+' '+cy+'L'+x+' '+y+
        'm'+(-ux*8+ox*4)+' '+(-uy*8+oy*4)+'L'+x+' '+y+'l'+(-ux*8-ox*4)+' '+(-uy*8-oy*4));
      const text=group.lastElementChild;
      group.setAttribute('class',style);
      if(text.dataset.label!==label){
        text.dataset.label=label;
        text.textContent=label[0];
        if(label.length>1){
          const sub=document.createElementNS('http://www.w3.org/2000/svg','tspan');
          sub.setAttribute('dy','4');sub.setAttribute('font-size','13');
          sub.textContent=label[1];text.appendChild(sub);
        }
      }
      const radial=label.length>1 && Math.abs(ux)>.45 && !(w<430 && x<120 && ux<0);
      if(w<430 && x<120 && ux<0)side=-1;
      text.setAttribute('x',x+(radial?ux*18:side*ox*19));
      text.setAttribute('y',y+(radial?uy*18:side*oy*15)+4);
    }
    components.draw(arrow,point,local);
  }
  function fit(width,height,pitch,scale){
    const foreshortening=Math.abs(Math.cos(pitch));
    el('xyInset').classList.toggle('face-on',foreshortening<.15);
    const reach=Math.max(1.65,transverseRadius*1.23)+14.5*foreshortening;
    const target=Math.min(height,width*.8)/(2*reach);
    return Math.max(scale,target);
  }
  return {load,update,draw,toggle,fit,stop(){playing=false},get playing(){return playing},
    get ended(){return flight && time>=flight.duration}};
}
