'use strict';
function createStage(s, motion, flight, scan, sampling, coils) {
  const T=THREE, root=document.querySelector('#stage'), cvs=root.querySelector('canvas');
  const renderer=new T.WebGLRenderer({canvas:cvs,alpha:true,antialias:true,powerPreference:'high-performance'});
  const scene=new T.Scene(), camera=new T.OrthographicCamera(-1,1,1,-1,.1,300);
  const light=new T.DirectionalLight(0xffebdc,2.5);
  light.position.set(-10,12,25);
  scene.add(light,new T.HemisphereLight(0xfff5ea,0xbdd9ff,1.65));
  const v=new T.Vector3(), svg=root.querySelector('#notes');
  let panes=[],labels=[],w=1,h=1,pp=1,clock=0,raf=0,last=0,prev='',data;
  let abLayout, sampLayout, coilsLay, targetY=null;
  let yaw=.19,pitch=.30,zoom=1,goal=null,dirty=true,probe=null,active=true;
  const reduced=()=>motion.matches;
  const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
  const paneWidth=()=>w/(s.mode==='gun'&&s.compare?2:1);

  function dispose(group) {
    group.traverse(obj=>{
      obj.geometry?.dispose();
      if(obj.isInstancedMesh) obj.dispose();
      if(obj.material && !obj.material.isShaderMaterial) obj.material.dispose();
    });
    group.clear();
  }
  function rebuild(model,force=false){
    data=model;
    flight.load(data.flight);
    const key=[s.mode,s.sampView,s.cut,s.cup,s.anode,s.compare,s.light,!!data.flight].join('/');
    if(!data.sampling) targetY=null;
    if(data.sampling && s.sampView==='micro'){
      prev=key;
      for(const {body} of panes){scene.remove(body);dispose(body)}
      panes=[];labels=[];probe=null;svg.replaceChildren();
      renderer.setScissorTest(false);renderer.clear();
      return;
    }
    const full=force||prev!==key;
    if(full){
      prev=key;
      for(const {body} of panes){scene.remove(body);dispose(body)}
      panes=[];
      const count=s.mode==='gun' && s.compare?2:1;
      for(let i=0;i<count;i++){
        const body=new T.Group(),solid=new T.Group(),field=new T.Group(),beam=new T.Group();
        const {cup,anode}=i?data.alt:data.gun||{};
        body.add(solid,field,beam);scene.add(body);
        instruments[s.mode](solid,s.cut,cup,anode);
        if(s.mode==='gun') paths.lamp(solid,new T.Vector3(0,.19,.18),0xff7a19,2.45,.85);
        panes.push({body,solid,field,beam,cup});
      }
    }
    panes.forEach((p,i)=>{
      if(data.aberration){
        if(full)p.aberrations=createAberrationScene(p,s);
        p.aberrations.load(data.aberration);
        p.tick=p.aberrations.tick;
        return;
      }
      if(data.scan){
        if(full)p.scanner=createScanScene(p,s);
        return;
      }
      if(data.sampling){
        if(full)p.sampler=createSamplingScene(p,s);
        return;
      }
      if(data.coils){
        if(full)p.coilsScene=createCoilsScene(p,s);
        return;
      }
      const set=i?data.alt:data.gun;
      if(s.mode==='coil'){
        instruments.highlightCoil(p.solid,data.turn);
        p.field.position.y=-(data.turn?.z??0);
      }
      const fieldKey=[s.mode,Math.sign(s.mode==='lens'?s.amps:s.coilA),s.bias,!!data.turn].join('/');
      if(full || p.fieldKey!==fieldKey){
        dispose(p.field); paths.field(p.field,s,set); p.fieldKey=fieldKey;
      }
      dispose(p.beam);
      p.tick=data.flight?null:s.mode==='coil'?paths.current(p.beam,s,data.turn):paths.electrons(p.beam,s,data,set);
      p.field.visible=s.field;p.beam.visible=s.beam;
    });
    makeNotes();
    request();
  }

  function makeNotes(){
    if(data.flight){svg.replaceChildren();labels=[];probe=null;return}
    const entries=[];
    function add(text,x,y,z,side,dy,tint=''){
      entries.push({text,point:new T.Vector3(x,y,z),side,dy,tint});
    }
    if(s.mode==='lens'){
      add('入射电子束',1.15,11,0,1,-.045,'beam');
      add('磁轭',-8.96,5.27,1,-1,-.047);
      if(s.cut){
        add('励磁线圈',6.5,.05,2.5,1,-.045);
        add('极靴',-2,-1.5,.78,-1,.066);
      }
      if(data.focus) add('近轴焦点',0,-data.focus,0,1,.024,'beam');
    }else if(s.mode==='coil'){
      const height=-(data.turn?.z??0);
      add(data.turn?'第 '+s.turn+' 匝':'铜线圈',-5,data.turn?height:2.38,0,-1,-.10);
      if(s.coilA){
        const path=data.turn?COIL.singlePaths[0]:COIL.paths[0];
        const [r,z]=path.filter(p=>p[1]<0).reduce((a,b)=>Math.abs(b[0]-9)<Math.abs(a[0]-9)?b:a);
        const angle=s.cut?0:.09;
        add(data.turn?'单匝磁场':'合磁场',r*Math.cos(angle),height-z,r*Math.sin(angle),1,-.061,'field');
      }
    }else if(data.aberration){
      probe=null;
      const {model}=data.aberration;
      const {lensY,R,sampleY,distance}=aberrationOptics;
      add('物镜',-8.55,lensY+1.8,.2,-1,-.046);
      add('样品面',-7.6,sampleY,3,-1,-.045);
      const {kind,focus,amp,x,y}=model;
      if(amp && ['sphere','energy','astig'].includes(kind)){
        const t=1/(1-focus+amp*(kind==='sphere'?.97**2:1));
        if(t<.99)add(({sphere:'外圈焦点',energy:'低能焦点',astig:'X 向聚焦'})[kind],0,lensY-distance*t,0,1,-.06,'beam');
      }else if(kind==='distort'||kind==='curve'){
        add(kind==='distort'?'实际落点':'观察点',R*x*(1+(kind==='distort'?amp*(x*x+y*y):0)),sampleY,R*y,1,-.068,'beam');
      }else if(kind==='coma')add('偏转束',R*x*.64,-5,R*y*.64,1,-.062,'beam');
    }else if(data.sampling){
      probe=null;
      add('入射电子束',0,10.6,0,1,.008,'beam');
      add('X 快扫线圈',-2.5,3.5,-6,-1,-.06,'scan-x');
      add('Y 慢扫线圈',-5.8,1.3,2.9,-1,.015,'scan-y');
      add('物镜极靴',-6.6,-8.6,1.0,-1,.03);
      add('样品台',-6.65,-scanOptics.sample-.4,0,-1,.05);
    }else if(data.coils){
      probe=null;
      if(s.coilsAct==='stack'){
        add('入射电子束',0,20.5,0,1,-.01,'beam');
        add('① 物镜螺线管',-6.4,12,0,-1,-.02);
        add('② 八极消像散',-5.6,1,0,-1,.0);
        add('③ 鞍形扫描',-5.0,-8,0,-1,.02);
        add('样品接收屏',-5.4,-20,0,-1,.03);
      }else if(s.coilsAct==='solo'){
        add('入射 12 电子环',0,11.2,0,1,-.01,'beam');
        if(s.coilsCoil==='solenoid'){
          add(s.coilsSolIron?'软铁磁轭与极靴':'裸铜螺线管',-8.2,2.2,0,-1,-.03);
          add('底部荧光屏',-4.6,-13.5,0,-1,.03);
        }else if(s.coilsCoil==='saddle'){
          add(s.coilsSadIron?'强行套上的铁壳':'鞍形绕组',-7.4,2.4,0,-1,-.03);
          add('底部荧光屏',-4.6,-13.5,0,-1,.03);
        }else{
          add('A 组铜极 (45°)',-6.4,1.2,4.4,-1,-.04);
          add(s.coilsFourPole?'B 组已关闭':'B 组蓝极 (0°/90°)',6.8,1.2,0,1,-.02);
          add('底部荧光屏',-4.6,-13.5,0,-1,.03);
        }
      }
    }else if(data.scan){
      probe=null;
      add('入射电子束',0,10,0,1,.011,'beam');
      add('X 快扫线圈',-2.5,3.85,-6,-1,-.061,'scan-x');
      add('Y 慢扫线圈',-5.8,1.6,2.95,-1,.022,'scan-y');
      add('样品台',6.65,-scanOptics.sample-.36,0,1,-.044);
    }else if(!s.compare){
      add('钨灯丝',0,.2,.15,-1,-.09,'beam');
      if(s.cup) add('韦内尔特杯',3.25,1,1,1,-.05);
      if(s.anode) add('带孔阳极',-3.86,-5.5,.9,-1,.06);
      if(data.gun.passed && s.anode) add('出射电子束',0,-8,0,1,-.046,'beam');
    }
    svg.innerHTML=entries.map(e=>'<g class="'+e.tint+'"><path/><circle r="3"/><text>'+e.text+'</text></g>').join('');
    labels=entries.map((e,i)=>({...e,node:svg.children[i]}));
  }
  function project(){
    const area=data.aberration?abLayout.width:data.sampling?sampLayout.width:data.coils?coilsLay.width:w,compact=area<620;
    svg.style.opacity=s.notes && !s.spin && !(data.sampling && zoom>1.75) && Math.cos(yaw)>.3 && Math.abs(pitch)<.99 ? 1:0;
    svg.setAttribute('viewBox','0 0 '+w+' '+h);
    svg.classList.toggle('no-beam',!s.beam);
    svg.classList.toggle('no-field',!s.field);
    const used=[];
    for(const e of labels){
      const {side,node}=e;
      const pos=v.copy(e.point).project(camera);
      const x=(pos.x+1)*w/2,y=(1-pos.y)*h/2, y2=y+e.dy*h;
      const end=area*.5+side*Math.min(area*(data.scan?.265:compact?.30:.34),h*.45);
      const bend=x+side*Math.min(Math.abs(y2-y),Math.abs(end-x)*.48);
      const width=e.text.length*(compact?11:13);
      const top=data.aberration?abLayout.top:data.sampling?sampLayout.top:data.coils?coilsLay.top:data.scan?(compact?74:99):56;
      const hide=(end-x)*side<14 || y2<top || y2>(data.aberration?abLayout.bottom:data.sampling?sampLayout.bottom:data.coils?coilsLay.bottom:h-78) || (side>0?area-end:end)<width+10 ||
        used.some(a=>a[0]===side && Math.abs(y2-a[1])<25);
      node.style.display=hide?'none':'';
      if(hide) continue;
      used.push([side,y2]);
      const [path,circle,text]=node.children;
      path.setAttribute('d','M'+x+' '+y+' L'+bend+' '+y2+' H'+end);
      circle.setAttribute('cx',x); circle.setAttribute('cy',y);
      text.setAttribute('x',end+8*side);text.setAttribute('y',y2+4);
      text.setAttribute('text-anchor',side>0?'start':'end');
    }
    document.querySelectorAll('#axes g').forEach((el,i)=>{
      const dir=v.set(i===0?1:0,i===2?-1:0,i===1?1:0).transformDirection(camera.matrixWorldInverse);
      el.children[0].setAttribute('x2',34+dir.x*20);
      el.children[0].setAttribute('y2',34-dir.y*20);
      el.children[1].setAttribute('x',34+dir.x*28);
      el.children[1].setAttribute('y',38-dir.y*28);
    });
    if(probe!==null) {
      const pos=v.set(0,-probe,0).project(camera);
      const mark=document.querySelector('#probe');
      mark.style.left=(pos.x+1)*paneWidth()/2+'px';mark.style.top=(1-pos.y)*h/2+'px';
      mark.style.setProperty('--gap',panes.length===2?paneWidth()+'px':'0px');
    }
  }
  function request() {
    dirty=true;
    if(!active && data?.flight)flight.update(0);
    if(!raf && active)raf=requestAnimationFrame(draw);
  }
  function reveal(group,enabled,dt) {
    const target=Number(enabled), prev=group.userData.intensity??target;
    const next=prev+(target-prev)*(1-Math.exp(-dt*26));
    const value=reduced()||Math.abs(target-next)<.013 ? target : next;
    if(value!==prev || value!==1){
      group.children.forEach(obj=>{
        const m=obj.material;
        if(!m)return;
        m.userData.fullOpacity??=m.opacity;
        m.opacity=value*m.userData.fullOpacity;
      });
    }
    group.userData.intensity=value;group.visible=value>0;
    return value!==target;
  }
  function draw(now) {
    raf=0;
    if(data?.sampling && s.sampView==='micro'){last=0;return}
    const dt=last?Math.min(.05,(now-last)/1000):0;
    last=now;
    if(s.spin){yaw+=dt*.28; dirty=true}
    if(goal){
      const f=reduced()?1:1-Math.exp(-dt*15);
      yaw+=(goal.yaw-yaw)*f; pitch+=(goal.pitch-pitch)*f; zoom+=(goal.zoom-zoom)*f;
      if(goal.mid!==undefined){
        const cur=targetY??-4.8;
        targetY=cur+(goal.mid-cur)*f;
      }
      const midDiff=goal.mid!==undefined?Math.abs(goal.mid-(targetY??goal.mid)):0;
      if(Math.abs(goal.yaw-yaw)+Math.abs(goal.pitch-pitch)+Math.abs(goal.zoom-zoom)+midDiff<.002){
        ({yaw,pitch,zoom}=goal);
        if(goal.mid!==undefined)targetY=goal.mid;
        goal=null;
      }
      dirty=true;
    }
    const particle=data.flight && flight.update(dt);
    if(particle && zoom>1)dirty=true;
    const reproject=dirty;
    if(dirty) {
      const width=paneWidth(), gun=s.mode==='gun', coil=s.mode==='coil';
      if(data.aberration)abLayout=aberrationLayout(root,w,h);
      if(data.sampling)sampLayout=samplingLayout(root,w,h);
      if(data.coils){
        coilsLay=coilsLayout(root,w,h);
        const ch=Math.max(150,(coilsLay.stacked?cvs:root).clientHeight);
        if(Math.abs(ch-h)>2){resize();return;}
      }
      const height=data.scan?33.7:gun?17.4:coil?29.2:35.7, extent=data.scan?30:gun?(!s.anode||!s.cup||s.compare?17.8:14):coil?39.8:43;
      const pad=particle?Math.min(334,h*.55):h<475?100:103;
      const scale=Math.min((h-pad)/height,width/extent);
      pp=(data.aberration?abLayout.scale:data.sampling?sampLayout.scale:data.coils?coilsLay.scale:particle?flight.fit(width,h-pad,pitch,scale):scale)*zoom;
      const mid=data.sampling?(targetY??-4.8):data.coils?(s.coilsAct==='stack'?-0.8:-0.9):data.scan?-4.25:gun?-2.55:0;
      const adjust=data.sampling||data.coils?0:-(particle?Math.min(92,h*.173):h<475?11:17)/pp;
      camera.left=-width/pp/2;camera.right=-camera.left;
      if(data.scan){
        const shift=Math.min(44,Math.max(0,660-width)*.28)/pp;
        camera.left-=shift;camera.right-=shift;
      }
      camera.top=h/pp/2;camera.bottom=-camera.top;
      if(data.aberration){
        const dx=(w-abLayout.width)*.5/pp,dy=(abLayout.top+abLayout.bottom-h+34)*.5/pp;
        camera.left+=dx;camera.right+=dx;camera.top+=dy;camera.bottom+=dy;
      }else if(data.sampling){
        const dx=(w-sampLayout.width)*.5/pp,dy=(sampLayout.top+sampLayout.bottom-h+16)*.5/pp;
        camera.left+=dx;camera.right+=dx;camera.top+=dy;camera.bottom+=dy;
      }else if(data.coils){
        const dx=(w-coilsLay.width)*.5/pp,dy=(coilsLay.top+coilsLay.bottom-h+(s.coilsAct==='trio'?26:12))*.5/pp;
        camera.left+=dx;camera.right+=dx;camera.top+=dy;camera.bottom+=dy;
      }
      camera.position.set(90*Math.sin(yaw)*Math.cos(pitch),mid+adjust+90*Math.sin(pitch),90*Math.cos(yaw)*Math.cos(pitch));
      camera.lookAt(0,mid+adjust,0);
      if(particle && zoom>1){
        const [x,y,z]=particle.position;
        camera.position.addScaledVector(v.set(x,-z,y),1-1/zoom);
      }
      camera.updateProjectionMatrix(); camera.updateMatrixWorld(); project();dirty=false;
    }
    if(particle)flight.draw(camera,w,h,reproject);
    if(!particle&&!data.scan&&!data.sampling&&!data.coils&&s.play&&s.beam){
      const beta=kv=>Math.sqrt(1-(1+kv/510.999)**-2);
      clock+=dt*s.speed*(data.aberration?.32:s.mode==='coil'?.34:s.mode==='gun'?.45:.38*beta(s.kv)/beta(15));
    }
    let changing=false;
    renderer.setScissorTest(true);
    panes.forEach((p,i)=>{
      for(const q of panes) q.body.visible=q===p;
      changing=reveal(p.field,data.sampling?s.sampField3d:s.field,dt)||changing;
      changing=reveal(p.beam,data.sampling?true:s.beam,dt)||changing;
      if(data.scan)p.scanner(scan.update(dt),camera,w,h,pp);
      if(data.sampling)p.sampler(sampling.update(dt),camera,w,h,pp);
      if(data.coils)p.coilsScene(coils.update(dt),camera,w,h,pp);
      if(p.beam.visible && p.tick) p.tick(clock,pp);
      renderer.setViewport(i*paneWidth(),0,paneWidth(),h);
      renderer.setScissor(i*paneWidth(),0,paneWidth(),h);
      renderer.render(scene,camera);
    });
    const sweeping=data.scan&&!s.manual&&s.scanPlay;
    const samplingBusy=data.sampling&&s.sampView==='overview'&&sampling.busy;
    const coilsBusy=data.coils&&coils.busy;
    if(active && (changing || s.spin || goal || sweeping || samplingBusy || coilsBusy || (particle && flight.playing) || (s.beam && s.play && panes.some(p=>p.tick)))) raf=requestAnimationFrame(draw);
    else last=0;
  }
  function resize(){
    const useCvs=(data?.coils&&(root.classList.contains('coils-stacked')||matchMedia('(max-width:760px)').matches))||
      (data?.sampling&&s.sampView==='overview'&&matchMedia('(max-width:760px)').matches);
    w=Math.max(1,root.clientWidth);h=Math.max(150,(useCvs?cvs:root).clientHeight);
    renderer.setPixelRatio(Math.min(devicePixelRatio,2,Math.sqrt(2800000/(w*h))));
    renderer.setSize(w,h,false);
    request();
  }
  function stopSpin() {
    s.spin=false;goal=null;
    document.querySelector('#spin').setAttribute('aria-pressed','false');
  }
  function view(name){
    stopSpin();
    const coilsIso=s.coilsAct==='trio'?[.05,.34]:s.coilsAct==='stack'?[.22,.22]:[.32,.36];
    const angles={iso:data?.aberration?[.29,.31]:data?.sampling?[.38,.49]:data?.coils?coilsIso:data?.scan?[.31,.42]:data?.flight?[-.78,.48]:[.19,.30],front:[0,0],top:[0,Math.PI/2-.0001],close:[.44,.72]};
    const [y,p]=angles[name]||angles.iso;
    goal={yaw:y+Math.round((yaw-y)/(2*Math.PI))*2*Math.PI,pitch:p,zoom:name==='close'?2.55:1};
    if(data?.sampling)goal.mid=name==='close'?-14.9:-4.8;
    selectView(name);request();
  }
  function selectView(name) {
    document.querySelectorAll('[data-view]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.view===name));
  }
  function scale(f,immediate){
    const target=clamp((goal?.zoom??zoom)*f,.65,4);
    if(immediate){zoom=target;goal=null}
    else goal={yaw,pitch,zoom:target};
    request();
  }
  const touch=new Map();
  function span(){
    const [a,b]=[...touch.values()];
    return Math.hypot(a.x-b.x,a.y-b.y);
  }
  cvs.addEventListener('pointerdown',e=>{
    if(e.button!==0) return;
    cvs.setPointerCapture(e.pointerId); touch.set(e.pointerId,e);
    stopSpin();
  });
  cvs.addEventListener('pointermove',e=>{
    const old=touch.get(e.pointerId); if(!old)return;
    const prev=touch.size===2?span():0;
    touch.set(e.pointerId,e);
    if(touch.size===2 && prev) scale(span()/prev,true);
    else {
      yaw-=(e.x-old.x)*.008;pitch=clamp(pitch+(e.y-old.y)*.008,-1.568,1.568);
      selectView('');request();
    }
  });
  cvs.onlostpointercapture=e=>touch.delete(e.pointerId);
  cvs.addEventListener('wheel',e=>{
    e.preventDefault();scale(Math.exp(-clamp(e.deltaY,-120,120)*.0017),true);
  },{passive:false});
  cvs.onkeydown=e=>{
    if(!['ArrowDown','ArrowUp','ArrowLeft','ArrowRight','+','-','=','Home'].includes(e.key))return;
    e.preventDefault();stopSpin();
    if(e.key==='Home')return view('iso');
    if(e.key.length===1) return scale(e.key==='-'?.8:1.25);
    const dx=Number(e.key==='ArrowRight')-Number(e.key==='ArrowLeft');
    const dy=Number(e.key==='ArrowUp')-Number(e.key==='ArrowDown');
    yaw+=dx*.1;pitch=clamp(pitch+dy*.1,-1.568,1.568);selectView('');request();
  };
  new ResizeObserver(resize).observe(root);
  document.addEventListener('visibilitychange',()=>{last=0;request()});
  new IntersectionObserver(([e])=>{active=e.isIntersecting;if(active) request()}).observe(root);
  cvs.addEventListener('webglcontextlost',e=>{e.preventDefault();active=false;root.classList.add('lost')});
  cvs.addEventListener('webglcontextrestored',()=>{active=true;root.classList.remove('lost');rebuild(data,true)});
  resize();
  return {rebuild,view,request,scale,selectView,probe(z){probe=z;request()}};
}
