'use strict';
function createScan(state,request,syncPlay){
  const {rows,sweep,trace,field,intervals,steps:cols}=scanOptics;
  const el=id=>document.getElementById(id);
  const scrub=el('scanScrub'),slider=el('scanDwell'),axis=el('spotPosition').children;
  const ray=new Float64Array(3*(intervals+1)),center=[0,0,0],display=scanDisplay(state);
  const number=(value,digits=2)=>(Math.abs(value)<.5*10**-digits?0:value).toFixed(digits).replace('-','−');
  const time=v=>Number(v.toFixed(2))+' µs';
  let phase=(4+sweep*.88)/rows,frame,key,clock,image,landing,voltage;
  function load(){
    el('scanCapture').hidden=el('scanSweep').hidden=state.manual;
    const next=[state.scanPeak,state.scanKv,state.scanDwell,state.scanStair,state.scanLag].join('/');
    if(!state.manual&&next!==key){
      if(voltage!==state.scanKv){
        voltage=state.scanKv;landing=scanTiming.landing(voltage);
      }
      clock=scanTiming.clock(state);
      image=scanTiming.acquire(clock,landing);
      key=next;
    }
    if(!state.manual){
      el('prevLine').textContent=state.scanScale===2?'上一像素':'上一行';
      el('nextLine').textContent=state.scanScale===2?'下一像素':'下一行';
      slider.value=state.scanDwell;
      slider.style.setProperty('--fill',100*slider.value/slider.max+'%');
      slider.setAttribute('aria-valuetext',time(clock.dwell));
      el('scanDwellValue').textContent=time(clock.dwell);
      el('scanLag').setAttribute('aria-pressed',state.scanLag);
      document.querySelectorAll('[data-scan-ramp]').forEach(b=>b.setAttribute('aria-pressed',(b.dataset.scanRamp==='step')===state.scanStair));
      document.querySelectorAll('[data-scope]').forEach(b=>b.setAttribute('aria-pressed',+b.dataset.scope===state.scanScale));
      el('scanTimes').innerHTML='<span>正扫 '+time(clock.active)+'</span><span>回扫 '+time(clock.fly)+'</span><span>'+cols+' × '+rows+'</span><span>整帧 '+time(clock.frame)+'</span>';
    }
    display.set(clock,image,landing);
    frame=null;update(0);
  }
  function showSweep(f){
    const {row,col,back,u,part}=f;
    const status=back?(row===rows-1?'帧回扫':'行回扫'):'正扫';
    el('scanStatus').textContent=status;
    const count='第 '+(row+1)+' 行 · '+(back?status:'第 '+(col+1)+' 列');
    el('lineNumber').textContent=count;
    scrub.value=[phase,part,u][state.scanScale];
    scrub.setAttribute('aria-valuetext',count+'，X '+number(f.ix)+' A，Y '+number(f.iy)+' A');
    const pixel=state.scanScale===2;
    el('prevLine').disabled=row===0&&(!pixel||col===0);
    el('nextLine').disabled=row===rows-1&&(!pixel||col>=cols-1);
  }
  function update(dt){
    if(frame&&(!dt||state.manual||!state.scanPlay))return frame;
    if(dt&&!state.manual&&state.scanPlay)phase=(phase+dt*state.scanSpeed/(rows*1.5*clock.dwell/.5))%1;
    const drive=state.manual?{ix:state.currentX,iy:state.currentY,back:false}:clock.at(phase);
    const {ix,iy,back}=drive;
    const spot=trace(ix,iy,state.scanKv,ray);
    field(0,0,0,ix,iy,center);
    frame={...drive,ray,spot,center,samplePaths:state.manual?[]:image.paths};
    if(state.manual)el('scanStatus').textContent='定点';
    else showSweep(frame);
    el('scanMap').classList.toggle('returning',back);
    axis[0].textContent='X '+number(spot.x);axis[1].textContent='Y '+number(spot.y);
    el('scanField').lastElementChild.textContent=number(Math.hypot(...center)*1000)+' mT';
    el('scanAngle').lastElementChild.textContent=number(spot.angle,1)+' mrad';
    const lesson=state.manual?
      (!ix&&!iy?'两路电流为零，电子束沿光轴直达样品中心。':
        !iy?(ix>0?'磁场指向 +Y，电子受力指向 +X，束斑向右偏。':'磁场指向 −Y，电子受力指向 −X，束斑向左偏。'):
        !ix?(iy>0?'磁场指向 −X，电子受力指向 +Y，束斑向下偏。':'磁场指向 +X，电子受力指向 −Y，束斑向上偏。'):
        '青色 B 表示磁场，红色 F 表示电子受力。切到俯视，观察两者的夹角。'):
      back?'回扫期间暂停采样，X 复位，Y 换行。':state.scanScale===2?'灰线是条纹信号，绿点为采样值。窗口结束时取均值写入像素。':'虚圈是目标，实点是束位。拖动波形暂停，切到单像素看采样。';
    el('scanLesson').textContent=lesson;
    display.paint(frame);
    return frame;
  }
  function seek(t){
    state.scanPlay=false;
    phase=Math.max(0,Math.min(1,t));
    frame=null;update(0);syncPlay();request();
  }
  scrub.oninput=()=>{
    const {row,col,back}=frame,t=Math.min(.99999999,+scrub.value);
    const part=back?sweep+t*(1-sweep):sweep*(col+t)/cols;
    seek([t,(row+t)/rows,(row+part)/rows][state.scanScale]);
  };
  el('scanStart').onclick=()=>seek(0);
  function stepLine(n){
    if(state.scanScale!==2){seek((frame.row+n+Math.min(sweep-1e-9,frame.part))/rows);return}
    const index=frame.row*cols+frame.col+(frame.back&&n>0?0:n);
    const offset=frame.back?.5:frame.u;
    seek((Math.floor(index/cols)+sweep*((index%cols)+offset)/cols)/rows);
  }
  el('prevLine').onclick=()=>stepLine(-1);
  el('nextLine').onclick=()=>stepLine(1);
  function change(k,v){
    state[k]=v;resetUndo();load();request();
  }
  slider.oninput=()=>change('scanDwell',+slider.value);
  el('scanLag').onclick=()=>change('scanLag',!state.scanLag);
  document.querySelectorAll('[data-scan-ramp]').forEach(b=>b.onclick=()=>change('scanStair',b.dataset.scanRamp==='step'));
  document.querySelectorAll('[data-scope]').forEach(b=>b.onclick=()=>change('scanScale',+b.dataset.scope));
  const layers=el('scanLayers');
  layers.onclick=()=>{
    const open=layers.getAttribute('aria-expanded')!=='true';
    layers.setAttribute('aria-expanded',open);layers.textContent=open?'返回扫描':'显示图层';
    document.body.classList.toggle('scan-layers',open);
  };
  const mobile=matchMedia('(max-width:760px)');
  function placeMap(){
    if(mobile.matches)document.querySelector('aside').before(el('scanMap'));
    else el('scanVectors').after(el('scanMap'));
  }
  mobile.addEventListener('change',placeMap);placeMap();
  const resize=new ResizeObserver(()=>{if(state.mode==='scan'&&frame)display.paint(frame)});
  resize.observe(el('scanWave'));resize.observe(el('scanLanding'));
  return {load,update,hold(){
    state.currentX=Math.round(frame.ix*100)/100;
    state.currentY=Math.round(frame.iy*100)/100;
  }};
}
