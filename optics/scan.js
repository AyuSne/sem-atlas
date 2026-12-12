'use strict';

// 波形、样品俯视和三维场景共用帧内进度，每一行独立记录正扫轨迹。
function createScan(state,request,syncPlay){
  const {rows,sweep,drive,trace,field,intervals,steps,maxCurrent}=scanOptics;
  const el=id=>document.getElementById(id);
  const scrub=el('scanScrub'),ray=new Float64Array(3*(intervals+1));
  const waveX=document.querySelector('#waves path.scan-x'),waveY=document.querySelector('#waves path.scan-y');
  const markers=document.querySelectorAll('#waves circle'),axis=el('spotPosition').children;
  const center=[0,0,0],samplePaths=[];
  let phase=(4+sweep*.88)/rows,frame,key;
  const number=(value,digits=2)=>(Math.abs(value)<.5*10**-digits?0:value).toFixed(digits).replace('-','−');
  const xy=p=>(20.4*p.x).toFixed(2)+' '+(20.4*p.y).toFixed(2);
  function label(node,value){
    if(node.textContent!==value)node.textContent=value;
  }
  const waveYAt=(axis,current)=>(axis?107:22)-20*current/maxCurrent;
  function waveform(){
    let x='',y='';
    for(let i=0;i<rows;i++){
      for(const part of [0,sweep]){
        const t=(i+part)/rows, {ix,iy}=drive(t,state.scanPeak),start=t?'L':'M';
        x+=start+(264*t)+' '+waveYAt(0,ix);
        y+=start+(264*t)+' '+waveYAt(1,iy);
      }
    }
    const last=drive(1,state.scanPeak);
    waveX.setAttribute('d',x+'L264 '+waveYAt(0,last.ix));
    waveY.setAttribute('d',y+'L264 '+waveYAt(1,last.iy));
  }
  function raster(){
    waveform();
    samplePaths.length=0;
    for(let i=0;i<rows;i++){
      const points=[],commands=[];
      for(let j=0;j<=steps;j++){
        const {ix,iy}=drive((i+sweep*j/steps)/rows,state.scanPeak);
        const p=trace(ix,iy,state.scanKv);
        points.push(p);
        commands.push((j?'L':'M')+xy(p));
      }
      samplePaths.push({points,commands,path:commands.join('')});
    }
    el('scanFuture').setAttribute('d',samplePaths.map(r=>r.path).join(''));
  }
  function load(){
    const next=state.manual?'manual':state.scanPeak+'/'+state.scanKv;
    if(key!==next){
      if(state.manual){
        samplePaths.length=0;
        el('scanFuture').removeAttribute('d');
        el('scanDone').removeAttribute('d');
      }else raster();
      key=next;
    }
    frame=null;
    update(0);
  }
  function showSweep({row,back,progress,ix,iy,spot}){
    const past=samplePaths.slice(0,row).map(r=>r.path).join('');
    const line=samplePaths[row];
    const part=back?line.path:line.commands.slice(0,Math.floor(progress*steps)+1).join('')+'L'+xy(spot);
    el('scanDone').setAttribute('d',past+part);
    const status=back?(row===rows-1?'帧回扫':'行回扫'):'正扫';
    label(el('scanStatus'),status);
    const count='第 '+(row+1)+' / '+rows+' 行';
    label(el('lineNumber'),count);
    label(el('readX'),number(ix)+' A');
    label(el('readY'),number(iy)+' A');
    const x=264*phase;
    el('waveCursor').setAttribute('transform','translate('+x+' 0)');
    markers.forEach((m,i)=>{
      m.setAttribute('cx',x);
      m.setAttribute('cy',waveYAt(i,i?iy:ix));
    });
    scrub.value=phase;
    scrub.setAttribute('aria-valuetext',count+'，'+status+'，X '+number(ix)+' A，Y '+number(iy)+' A');
    el('prevLine').disabled=row===0;
    el('nextLine').disabled=row===rows-1;
  }
  function update(dt){
    if(frame && (!dt || state.manual || !state.scanPlay))return frame;
    if(dt && !state.manual && state.scanPlay)phase=(phase+dt*state.scanSpeed/(rows*1.5))%1;
    const driveState=state.manual?{ix:state.currentX,iy:state.currentY,back:false}:drive(phase,state.scanPeak);
    const {ix,iy,back}=driveState;
    const spot=trace(ix,iy,state.scanKv,ray);
    field(0,0,0,ix,iy,center);
    frame={...driveState,ray,spot,center,samplePaths};
    if(state.manual)label(el('scanStatus'),'定点');
    else showSweep(frame);
    el('scanMap').classList.toggle('returning',back);
    el('mapSpot').setAttribute('transform','translate('+xy(spot)+')');
    label(axis[0],'X '+number(spot.x));
    label(axis[1],'Y '+number(spot.y));
    label(el('scanField').lastElementChild,number(Math.hypot(...center)*1000)+' mT');
    label(el('scanAngle').lastElementChild,number(spot.angle,1)+' mrad');
    const lesson=state.manual?
      (!ix&&!iy?'两路电流为零，电子束沿光轴直达样品中心。':
        !iy?(ix>0?'磁场指向 +Y，电子受力指向 +X，束斑向右偏。':'磁场指向 −Y，电子受力指向 −X，束斑向左偏。'):
        !ix?(iy>0?'磁场指向 −X，电子受力指向 +Y，束斑向下偏。':'磁场指向 +X，电子受力指向 −Y，束斑向上偏。'):
        '青色 B 表示磁场，红色 F 表示电子受力。切到俯视，观察两者的夹角。'):
      '正扫时 X 电流递增，回扫时 X 复位、Y 换行。空心点表示回扫，暂停采样。';
    label(el('scanLesson'),lesson);
    return frame;
  }
  function seek(t){
    state.scanPlay=false;
    phase=Math.max(0,Math.min(1,t));
    frame=null;
    update(0);
    syncPlay();request();
  }
  scrub.oninput=()=>seek(Number(scrub.value));
  el('scanStart').onclick=()=>seek(0);
  function stepLine(n){
    const offset=phase*rows-frame.row;
    seek((frame.row+n+Math.min(sweep,offset))/rows);
  }
  el('prevLine').onclick=()=>stepLine(-1);
  el('nextLine').onclick=()=>stepLine(1);
  return {load,update,hold(){
    state.currentX=Math.round(frame.ix*100)/100;
    state.currentY=Math.round(frame.iy*100)/100;
  }};
}
