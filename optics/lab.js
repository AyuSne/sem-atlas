'use strict';
const $=(selector,root=document)=>root.querySelector(selector);
const $$=selector=>[...document.querySelectorAll(selector)];
const icons={
 aberration:'M3 4L21 18M3 20L21 6M3 12H21M8 2V22M17 3V21',
 scan:'M3 8V4H7M17 4H21V8M3 16V20H7M17 20H21V16M6 9H18L6 15H18',
 sampling:'M4 4H20V20H4ZM4 10H20M4 16H20M10 4V20M16 4V20',
 coils:'M12 3A9 9 0 1 0 12.01 3M12 7A5 5 0 1 0 12.01 7M12 2V5M12 19V22M2 12H5M19 12H22M5 5L7.2 7.2M16.8 16.8L19 19M19 5L16.8 7.2M7.2 16.8L5 19',
 rewind:'M4 5V19M19 5L8 12L19 19Z',back:'M15 5L8 12L15 19',next:'M9 5L16 12L9 19',
 vector:'M4 20L19 5M10 5H19V14M4 16V20H8',
 lens:'M3 6C3 2 21 2 21 6S3 10 3 6ZM3 18C3 14 21 14 21 18S3 22 3 18ZM3 6V18M21 6V18M12 2V22',
 coil:'M4 5C4 2 20 2 20 5S4 10 4 7S20 7 20 10S4 15 4 12S20 12 20 15S4 20 4 17S20 17 20 20M4 5V2M20 20V22',
 gun:'M7 3L12 10L17 3M4 8V13H9M20 8V13H15M3 18H9M15 18H21M12 14V22',
 book:'M12 6Q7 2 2 5V20Q7 17 12 21Q17 17 22 20V5Q17 2 12 6V21',
 sun:'M12 7A5 5 0 1 1 11.99 7M12 2V4M12 20V22M2 12H4M20 12H22M5 5L6.5 6.5M17.5 17.5L19 19M5 19L6.5 17.5M17.5 6.5L19 5',
 moon:'M20.8 14A9 9 0 0 1 10 3.2A9 9 0 1 0 20.8 14Z',
 cube:'M12 2L21 7V17L12 22L3 17V7ZM3 7L12 12L21 7M12 12V22',
 pause:'M6 4H9V20H6ZM15 4H18V20H15Z',play:'M6 3.6L20 12L6 20.4Z',
 orbit:'M5 8C-1 11 1 17 12 17C25 17 26 8 15 7M15 4L12 7L15 10M9 11V20M9 4V7',
 plus:'M5 12H19M12 5V19',minus:'M5 12H19',
 target:'M9 3H5Q3 3 3 5V9M15 3H19Q21 3 21 5V9M3 15V19Q3 21 5 21H9M15 21H19Q21 21 21 19V15M12 8A4 4 0 1 0 12.01 8',
 expand:'M4 10V4H10M14 4H20V10M20 14V20H14M10 20H4V14',
 shrink:'M4 10H10V4M14 4V10H20M20 14H14V20M4 14H10V20',
 mouse:'M5 9A7 7 0 1 1 19 9V15A7 7 0 1 1 5 15ZM12 6V10',
 sliders:'M3 6H7M11 6H21M3 12H13M17 12H21M3 18H7M11 18H21M9 4A2 2 0 1 0 9.01 4M15 10A2 2 0 1 0 15.01 10M9 16A2 2 0 1 0 9.01 16',
 undo:'M4 10A8 8 0 1 1 5 17M4 4V10H10',
 split:'M10 4H3V20H10ZM14 4H21V20H14Z',download:'M12 3V16M7 11L12 16L17 11M4 16V21H20V16',
 layers:'M2 7L12 2L22 7L12 12ZM2 12L12 17L22 12M2 17L12 22L22 17',
 wave:'M2 9C7 -1 17 19 22 9M2 15C7 5 17 25 22 15',
 ray:'M3 4L21 20M3 20L21 4M3 12H21',
 cut:'M12 2L21 7V17L12 22L3 17V7ZM3 7L12 12L21 7M12 12V22M12 2V5M12 8V9',
 tag:'M3 3H12L21 12Q22 13 21 14L14 21Q13 22 12 21L3 12ZM8 7A1 1 0 1 0 8.01 7',
 chart:'M3 3V21H22M5 17C12 17 9 5 13 5S14 17 21 17',x:'M6 6L18 18M6 18L18 6'
};
function icon(el,id){
 el.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+icons[id]+'"/></svg>';
}
$$('[data-icon]').forEach(el=>icon(el,el.dataset.icon));
const motion=matchMedia('(prefers-reduced-motion: reduce)');
const defaults={amps:2,kv:15,offset:1.14,coilA:5,single:false,turn:6,bias:180,anode:true,cup:true,compare:false,
  scanDwell:3,scanStair:false,scanLag:true,scanScale:0,scanPeak:2.6,scanKv:15,currentX:2,currentY:0,manual:false,
  abStrength:85,abFocus:0,abX:.82,abY:0,abIdeal:false,abPin:false,abSpecimen:'array',abPlane:100,
  sampView:'overview',sampTier:'teach',sampMag:100,sampMagPos:0,sampGrid:1,sampDwell:.5,sampRamp:false,sampDigital:false,sampCompare:false,sampSync:'clock',
  sampFwhm:140,sampSpecimen:'pair',sampPitch:240,sampField3d:true,sampGrid3d:true,sampRef:true,sampGridLines:true,sampOverlap:true,
  coilsAct:'trio',coilsCoil:'solenoid',coilsShell:'cut',coilsBeam:'circle',
  coilsDrive:100,coilsReverse:false,coilsMarker:true,coilsShowSlice:true,coilsSliceMode:'xy',coilsSliceZ:0,
  coilsSolI:1.7,coilsSolIron:true,coilsSolAc:false,
  coilsSadManual:false,coilsSadX:2.0,coilsSadY:0,coilsSadIron:false,
  coilsOctA:.65,coilsOctB:0,coilsFourPole:false,coilsChallenge:false,coilsChalIdx:0,
  coilsStackFocus:false,coilsStackStigma:false,coilsStackScan:false};
const state={...defaults,mode:'lens',field:true,beam:true,cut:true,notes:true,
  abKind:'sphere',
  scanPlay:!motion.matches,scanSpeed:1,sampSpeed:1,coilsSpeed:1,currents:true,
  track:false,vectors:true,trackSpeed:.25,speed:1,play:!motion.matches,spin:false,light:false};
try{state.light=location.search==='?light'||(!location.search&&localStorage.getItem('sem-lab.theme')==='light')}catch{}
const config={
  lens:{title:'电磁透镜',sub:'Magnetic lens',ranges:['amps','kv','offset']},
  coil:{title:'线圈磁场',sub:'Air-core coil',ranges:['coilA','turn'],layers:{cut:false}},
  scan:{title:'扫描偏转线圈',sub:'Scanning coils',ranges:['scanPeak','currentX','currentY','scanKv']},
  aberration:{title:'像差实验',sub:'Aberrations',ranges:['abStrength','abFocus'],layers:{field:false}},
  sampling:{title:'扫描与采样',sub:'Scanning & sampling',ranges:['sampMagPos','sampFwhm','sampPitch']},
  coils:{title:'三大线圈',sub:'SEM coils comparison',ranges:['coilsDrive','coilsSolI','coilsSadX','coilsSadY','coilsOctA','coilsOctB']},
  gun:{title:'钨灯丝热发射电子枪',sub:'Tungsten thermionic electron gun',ranges:['bias']}
};
const ranges={
  abStrength:['像差强度',0,100,1,'%',0],abFocus:['相对调焦量',-100,100,1,'%',0],
  sampMagPos:['放大倍率 Mag',0,1000,1,'×',0],sampFwhm:['束斑直径 FWHM',20,360,2,'nm',0],sampPitch:['特征间距',80,360,4,'nm',0],
  coilsDrive:['统一励磁强度',0,100,5,'%',0],
  coilsSolI:['励磁电流',-3,3,.1,'A',1],
  coilsSadX:['X 偏转电流',-3,3,.1,'A',1],
  coilsSadY:['Y 偏转电流',-3,3,.1,'A',1],
  coilsOctA:['Stig X（A组 0°/90°）',-1.2,1.2,.02,'A',2],
  coilsOctB:['Stig Y（B组 45°/135°）',-1.2,1.2,.02,'A',2],
  scanPeak:['X 快扫峰值',.2,scanOptics.maxCurrent,.1,'A',1],scanKv:['加速电压',10,30,1,'kV',0],
  currentX:['X 线圈电流',-scanOptics.maxCurrent,scanOptics.maxCurrent,.01,'A',2],
  currentY:['Y 线圈电流',-scanOptics.maxCurrent,scanOptics.maxCurrent,.01,'A',2],
  offset:['入射偏移',0,1.4,.02,'mm',2],
  amps:['励磁电流',0,3,.05,'A',2],kv:['加速电压',5,30,1,'kV',0],
  turn:['选择单匝',1,COIL.turns.length,1,'匝',0],
  coilA:['线圈电流',-10,10,.1,'A',1],bias:['杯极负偏压幅值',0,360,30,'V',0]
};
let stage,data,noticeTimer,undo,refresh=0;
const tracking=()=>state.mode==='lens'&&state.track;
const flight=createFlight(state,()=>stage?stage.request():flight.update(0),syncPlay);
const scan=createScan(state,()=>stage?.request(),syncPlay);
const pressed=(el,value)=>el.setAttribute('aria-pressed',String(value));
const aberrations=createAberrations(state);
const sampling=createSampling(state,()=>stage?.request(),syncPlay);
const coils=createCoils(state,()=>stage?.request(),syncPlay);
function message(text){
  clearTimeout(noticeTimer);$('#notice').textContent=text;
  $('#notice').classList.add('show');
  noticeTimer=setTimeout(()=>$('#notice').classList.remove('show'),1700);
}
function accessible(id,text){
  const el=$(id);el.setAttribute('aria-label',text);el.title=text;
}
function enter(el,frames=[{opacity:.38,transform:'translateY(3px)'},{opacity:1,transform:'translateY(0)'}],duration=195){
  el.getAnimations().forEach(a=>a.cancel());
  if(!motion.matches)el.animate(frames,{duration,easing:'cubic-bezier(.16,1,.3,1)'});
}
function theme(){
  document.body.classList.toggle('light',state.light);
  icon($('#theme i'),state.light?'moon':'sun');
  accessible('#theme',state.light?'切换为深色':'切换为浅色');
}
function positionIndicator(){
  const nav=$('nav'),active=$('nav [aria-pressed=true]');
  if(!active)return;
  $('#indicator').style.transform='translateX('+active.offsetLeft+'px)';
  $('#indicator').style.width=active.offsetWidth+'px';
  if(nav.scrollWidth>nav.clientWidth+2){
    nav.scrollLeft=Math.max(0,active.offsetLeft-(nav.clientWidth-active.offsetWidth)/2);
  }
}
function rangeUI(){
  const panel=$('#ranges');
  panel.replaceChildren();
  for(const key of config[state.mode].ranges){
    const [label,min,max,step,unit]=ranges[key];
    const el=document.createElement('div');el.className='control';
    el.innerHTML='<div class="row"><label for="'+key+'">'+label+'</label><output for="'+key+'"></output></div>'+
      '<input type="range" id="'+key+'" min="'+min+'" max="'+max+'" step="'+step+'">'+
      '<div class="bounds"><span>'+min+' '+unit+'</span><span>'+max+' '+unit+'</span></div>';
    if(key==='offset')el.hidden=!state.track;
    if(key==='turn'){
      el.hidden=!state.single;
      el.querySelector('.bounds').innerHTML='<span>顶部 · 第 1 匝</span><span>底部 · 第 '+max+' 匝</span>';
    }
    if(key==='sampMagPos')el.classList.add('samp-only-over');
    if(key==='sampFwhm'||key==='sampPitch')el.classList.add('samp-only-micro');
    panel.append(el);
    const input=el.querySelector('input');
    input.value=state[key];
    input.oninput=()=>{
      if(state.mode==='aberration')aberrations.stop();
      state[key]=Number(input.value); resetUndo();
      syncRange(key); schedule();
    };
    syncRange(key);
  }
}
function syncRange(key){
  const input=$('#'+key),[,min,max,,unit,digits]=ranges[key];
  input.style.setProperty('--fill',100*(state[key]-min)/(max-min)+'%');
  const txt=key==='turn'?'第 '+state.turn+' 匝':key==='sampMagPos'?samplingOptics.magFromSlider(state.sampMagPos)+'×':state[key].toFixed(digits)+' '+unit;
  input.setAttribute('aria-valuetext',txt);
  input.parentNode.querySelector('output').textContent=txt;
}
function syncPlay(){
  const active=tracking()?flight.playing:state.mode==='scan'?state.scanPlay:state.mode==='sampling'?sampling.playing:state.mode==='coils'?coils.playing:state.play;
  icon($('#play i'),active?'pause':'play');
  accessible('#play',active?'暂停运动':tracking()&&flight.ended?'重播电子轨迹':'播放运动');
}
function updateActions(){
  for(const el of $$('[data-toggle]')) pressed(el,state[el.dataset.toggle]);
  const gun=state.mode==='gun',coil=state.mode==='coil',scanning=state.mode==='scan';
  document.body.classList.toggle('tracking',tracking());
  $('#lensMode').hidden=state.mode!=='lens';
  $$('[data-lens]').forEach(el=>pressed(el,(el.dataset.lens==='electron')===state.track));
  if(state.mode==='lens'){
    $('#offset').parentNode.hidden=!state.track;
    $('#subtitle').textContent=state.track?'单电子追踪':config.lens.sub;
    if(state.track && !stage){flight.load(data.flight);flight.update(0)}
    $('#still').href=state.track?'previews/electron.png':'previews/lens.png';
  }
  $('#ranges').hidden=(gun && !data.gun.cup)||(state.mode==='aberration'&&state.abIdeal);
  $('[data-toggle=cut] em').textContent=coil?'沿轴剖开':scanning?'淡化前侧绕组':'剖切视图';
  if(scanning){
    $$('[data-scan]').forEach(el=>pressed(el,(el.dataset.scan==='manual')===state.manual));
    $('#scanPeak').parentNode.hidden=$('#scanSweep').hidden=state.manual;
    $('#currentX').parentNode.hidden=$('#currentY').parentNode.hidden=$('#scanPresets').hidden=!state.manual;
  }
  if(coil){
    $$('[data-coil]').forEach(el=>pressed(el,(el.dataset.coil==='single')===state.single));
    $('#turn').parentNode.hidden=!state.single;
    $('.only-coil a').hidden=state.single;
    $('#coilSummary').textContent=state.single?'实线为所选匝，虚线为 12 匝合场。':'半径 5 mm，匝间距 0.68 mm';
  }
  $('[data-toggle=notes]').hidden=tracking()||(gun&&state.compare);
  $('[data-toggle=beam]').hidden=tracking();
  $('[data-toggle=field] em').textContent=gun?'电场线':scanning?'磁感线与受力':data.aberration?'理想轨迹':'磁感线';
  $('[data-toggle=beam] em').textContent=coil?'电流方向':'电子轨迹';
  $('[data-toggle=field]').hidden=gun && !data.gun.lines.length;
  $('#pair').hidden=!(gun&&state.compare);
  $$('[data-compare]').forEach(el=>pressed(el,state.compare===el.dataset.compare));
  for(const key of ['cup','anode']) $('[data-toggle='+key+']').hidden=state.compare===key;
  $('#speed').textContent=(tracking()?state.trackSpeed:scanning?state.scanSpeed:state.mode==='sampling'?state.sampSpeed:state.mode==='coils'?state.coilsSpeed:state.speed)+'×';
  $('#play').hidden=$('#speed').hidden=$('#speed + .rule').hidden=state.mode==='sampling'||state.mode==='coils'?false:scanning?state.manual:!tracking()&&(!state.beam || (coil&&!state.coilA));
  syncPlay();
  pressed($('#spin'),state.spin);
}
function observation(){
  const s=state;
  $('#still').href=s.compare==='anode'?'previews/anode.png':s.compare?'previews/gun.png':'previews/single.png';
  const through=m=>m.anode?' · 穿孔 '+m.passed+'/12':'';
  const tag=s.compare==='anode'?['有阳极','无阳极']:['有杯','无杯'];
  $$('#pair span').forEach((el,i)=>el.textContent=tag[i]+through(i?data.alt:data.gun));
  let msg;
  if(s.compare==='anode')msg=s.cup&&s.bias?'右侧没有阳极，杯极负偏压使电子在灯丝附近折返。':'右侧没有阳极，热电子沿发射方向飞行。';
  else if(!s.anode)msg=data.gun.cup&&s.bias?'没有阳极引出电场，负偏压使电子很快折返灯丝。':'电场为零，电子沿发射方向飞行。';
  else if(s.compare)msg='两侧共用同一带孔阳极。穿孔数按 12 条代表射线统计。';
  else if(!s.cup)msg='阳极加速电子。离轴较远的电子可能撞上阳极或从外侧绕过。';
  else if(!data.gun.passed)msg='当前负偏压抑制了电子引出。减小偏压幅值，观察电子束重新出现。';
  else msg='杯极改变出射方向，阳极吸引并加速电子。向上箭头表示电场方向。';
  $('#observation').textContent=msg;
}
function moveControls(update) {
  if(motion.matches){update();return}
  const items=$$('aside section+section, .only-gun .switch, #ranges, #observation, .toolbar');
  const previous=items.map(el=>el.getBoundingClientRect());
  update();
  items.forEach((el,i)=>{
    const a=previous[i],b=el.getBoundingClientRect();
    if(!b.height)return;
    if(!a.height){enter(el);return}
    if(Math.abs(a.top-b.top)>1)enter(el,[{transform:'translateY('+(a.top-b.top)+'px)'},{transform:'translateY(0)'}],210);
  });
}
function schedule(){
  if(!refresh)refresh=requestAnimationFrame(()=>{refresh=0;render()});
}
function render(){
  data=optics.compute(state);
  if(data.scan)scan.load();
  if(data.aberration)aberrations.load(data.aberration);
  if(data.sampling)sampling.load();
  if(data.coils)coils.load();
  stage?.rebuild(data);
  updateActions();
  document.body.classList.toggle('paired',state.mode==='gun'&&!!state.compare);
  if(state.mode==='gun')observation();
  if(data.flight||data.scan||data.aberration||data.sampling||data.coils)$('#probe').hidden=true;
  else plot();
}
function resetUndo(){
  undo=undefined;
  $('#reset span').textContent='重置';
  accessible('#reset','还原本实验参数');
}
function changeMode(mode,initial=false){
  const c=config[mode];
  if(!initial && state.mode===mode)return;
  if(state.mode==='aberration')aberrations.leave();
  if(state.mode==='sampling')sampling.leave();
  if(state.mode==='coils')coils.leave();
  if(!initial){
    const layers=['field','beam','notes','cut'];
    config[state.mode].layers=Object.fromEntries(layers.map(k=>[k,state[k]]));
    for(const key of layers) state[key]=c.layers?.[key]??true;
  }
  if(initial&&c.layers)Object.assign(state,c.layers);
  state.mode=mode;
  document.body.dataset.mode=mode;
  $('#still').href=mode==='coil'?'coil-3d.png':mode==='sampling'?'previews/scan.png':mode==='coils'?'previews/lens.png':'previews/'+mode+'.png';
  $('#title').textContent=c.title;$('#subtitle').textContent=c.sub;
  $$('nav button').forEach(b=>pressed(b,b.dataset.mode===mode));
  positionIndicator();resetUndo();rangeUI();
  if(!initial){
    $('aside').scrollTop=0;
    enter($('.heading'));enter($('.params'));
    if(mode==='sampling'){
      if(state.sampView==='micro')enter($('#samplingStage'),[{opacity:.38},{opacity:1}],240);
      else {enter($('canvas'),[{opacity:.28},{opacity:1}],260);enter($('#sampMonitor'),[{opacity:.38},{opacity:1}],240);}
    }
    else enter($('canvas'),[{opacity:.28},{opacity:1}],260);
  }
  render();
  if(!initial||tracking()||mode==='aberration'||mode==='sampling'||mode==='coils')stage?.view('iso');
}
let coord=[],index=0,reading=false;
function plot(){
  const gun=state.mode==='gun';
  $('#plotTitle').textContent=gun?'轴上电势':'轴上磁场';
  const a=data.profile;
  const compare=gun&&state.compare;
  const secondary=compare?data.alt.profile.map(x=>x/1000):data.total||[];
  if(data.turn)$('#plotTitle').textContent='第 '+state.turn+' 匝 · 轴上磁场';
  const maximum=gun?Math.max(.0001,...a.map(Math.abs),...secondary.map(Math.abs)):
    state.mode==='lens'?LENS.bz[0][150]*3000:COIL.profile[125]*10000;
  const negative=a[Math.floor(a.length/2)]<0;
  const floor=negative?7:81;
  coord=a.map((u,i)=>[284*i/(a.length-1),Math.max(6,Math.min(82,floor-u*74/maximum))]);
  const line='M'+coord.map(p=>p[0].toFixed(2)+' '+p[1].toFixed(2)).join('L');
  $('#curve').setAttribute('d',line);
  $('#alternate').setAttribute('d',secondary.length?'M'+secondary.map((u,i)=>coord[i][0].toFixed(2)+' '+(floor-u*74/maximum).toFixed(2)).join('L'):'');
  $('#area').setAttribute('d',line+'V'+floor+'H0Z');
  const [low,high]=data.range;
  $('#graph').setAttribute('aria-valuemin',low);$('#graph').setAttribute('aria-valuemax',high);
  $('#ticks').children[0].textContent=low;
  $('#ticks').children[2].textContent='+'+high+' mm';
  sampleAt(null);
  let label='近轴焦点',value=data.focus?('z = '+data.focus.toFixed(2)+' mm'):state.amps?'视野内未会聚':'平行束';
  if(state.mode==='coil'){label='电流方向 · 从上俯视';value=state.coilA===0?'无电流':state.coilA>0?'顺时针':'逆时针'}
  if(data.turn){label='12 匝合场 · 虚线';value=''}
  $('#value').classList.toggle('secondary',!!data.turn);
  if(gun){
    label=state.anode?'穿孔射线':'灯丝温度';
    value=state.anode?data.gun.passed+' / 12':'2800 K';
    if(state.compare){label='左侧实线 · 右侧虚线';value=''}
  }
  $('#metric').textContent=label;
  if(value)$('#value').textContent=value;
}
function sampleAt(i){
  if(!data.profile)return;
  const [lo,hi]=data.range;
  reading=i!==null;
  index=reading?Math.min(coord.length-1,Math.max(0,i)):Math.round(-lo/(hi-lo)*(coord.length-1));
  const [x,y]=coord[index],z=lo+index*(hi-lo)/(coord.length-1);
  const text=data.profile[index].toFixed(state.mode==='lens'?1:2)+(state.mode==='gun'?' kV':' mT');
  $('#reading').textContent=text;
  if(data.turn)$('#value').textContent=data.total[index].toFixed(2)+' mT';
  if(state.mode==='gun'&&state.compare)$('#value').textContent=(data.alt.profile[index]/1000).toFixed(2)+' kV';
  $('#marker').setAttribute('cx',x);$('#marker').setAttribute('cy',y);
  for(const attr of ['x1','x2'])$('#cursor').setAttribute(attr,x);
  $('#ticks').children[1].textContent='z = '+(reading?z.toFixed(2):0);
  $('#graph').setAttribute('aria-valuenow',z.toFixed(2));
  const reference=data.turn?'，12 匝合场 '+$('#value').textContent:'';
  $('#graph').setAttribute('aria-valuetext','z = '+z.toFixed(2)+' mm，'+text+reference);
  $('#probe').hidden=!reading;
  stage?.probe(reading?z:null);
}
const graph=$('#graph');
graph.onpointerdown=graph.onpointermove=e=>{
  const box=graph.getBoundingClientRect();
  sampleAt(Math.round((e.clientX-box.left)/box.width*(coord.length-1)));
};
graph.onpointerleave=graph.onblur=()=>sampleAt(null);
graph.onkeydown=e=>{
  const d={ArrowRight:1,ArrowLeft:-1,ArrowDown:-1,ArrowUp:1}[e.key];
  if(d){e.preventDefault(); sampleAt(index+d)}
  if(e.key==='Home'||e.key==='Escape')sampleAt(null);
};
const guideText={
 scan:`<h3>线圈怎样让电子束逐行扫过样品？</h3>
 <p>金线是此刻的束路。样品俯视图里，实线是本帧已采样的部分，虚线是待扫路径。亮点从左向右移动，空心点表示回扫，回扫期间不记录信号。俯视图以样品中心为原点，+X 向右，+Y 向下。</p>
 <h4>先只开一路电流</h4>
 <p>选「手动偏转」，点「只开 X」，再切到「俯视」。铜色绕组产生沿 +Y 的磁场 B。电子沿 +Z 入射，带负电，所以受到沿 +X 的磁力 F。把电流从正调到负，磁场和束斑一起反向。试试「只开 Y」，蓝色绕组产生沿 −X 的磁场，束斑沿 +Y 偏转。</p>
 <code>F = −e (v × B)<br>Fₓ ≈ e v<sub>z</sub> Bᵧ　 Fᵧ ≈ −e v<sub>z</sub> Bₓ</code>
 <p>绕组上的白色箭头表示约定电流方向。青色 B 和红色 F 表示绕组几何中心处沿 +Z 入射的参考电子所见的场和力方向。箭头随视角投影，俯视时可看清直角。中心磁场读数给出合场的模，偏转角取束流到达样品时的方向与光轴的夹角。</p>
 <h4>再看完整的一帧</h4>
 <p>选「逐行扫描」。X 指令在正扫时连续上升或逐像素步进，回扫时快速下降。Y 电流在正扫时保持不变，回扫时换行，峰值为 X 的 75%。最后一次回扫把两路电流都送回帧起点。拖动波形可以暂停，逐行按钮方便比较相同列的落点。</p>
 <p>每帧 24 × 12 个像素。正扫占行周期的 84%，回扫占 16%。驻留时间决定每个像素的采集窗口。底部倍速只改变演示速度，1× 下 0.5 µs 对应每行演示 1.5 秒。增大扫描电流，扫描区域扩大。提高加速电压，电子动量增大，相同磁场下偏转变小。</p>
 <h4>模型范围</h4>
 <p>单级空芯偏转器由两对正交的马鞍线圈组成，每只 40 匝。按毕奥–萨伐尔定律叠加各段磁场，沿三维轨迹数值积分相对论洛伦兹方程。每个时刻的束路采用当时的准静态电流。实机还可使用上下两级偏转与物镜配合。可选一阶线圈响应，时间常数 0.18 µs。示例省略物镜、磁芯和探测器滞后。</p><h4>一个像素如何取值？</h4><p>选「单像素」，拖动波形查看采样。连续扫描中电子束在窗口内移动，阶梯扫描把目标设在像素中心。模拟 ADC 以 20 MHz 采集条纹信号，窗口内样本均值决定灰度。条纹宽 0.62 mm，亮暗信号为满标 84% 和 16%。每次采样满标平均 16 个计数，用固定随机种子演示散粒噪声。理想图采用无滞后无噪声的相同扫描。</p>`,
 lens:`<h3>电子束为什么会聚？</h3>
 <p>磁力总是垂直于速度和磁场。用右手找出 v × B 的方向，再反过来，就得到带负电的电子的受力方向。磁力会改变速度方向，电子的速率保持不变。</p>
 <code>F = dp/dt = −e (v × B)，e &gt; 0</code>
 <h4>从入口到出口，沿同一条轨迹看</h4>
 <p>在「单电子」里选「联动」。沿入射方向是 +z，远离光轴是 +r，从入口向下看顺时针是 +φ。俯视小图中的两个方向随电子的位置转动。本模型线圈沿环向通电，磁场在轴向和径向构成的平面内，B<sub>φ</sub> = 0。</p>
 <p><strong>入口</strong>　电子起初只有轴向速度。与速度平行的轴向磁场对它没有作用。离轴处的磁场向内倾斜，B<sub>r</sub> &lt; 0。此时 v<sub>r</sub> 很小，第一项占主导，环向力为正，电子获得绕轴的速度。</p>
 <code>F<sub>φ</sub> = −e (v<sub>z</sub> B<sub>r</sub> − v<sub>r</sub> B<sub>z</sub>)</code>
 <p><strong>透镜中心</strong>　有了环向速度，轴向磁场就能使电子向内偏转。这两种作用在入口已同时存在。默认参数下，中心处的环向力已经变负。它使先前获得的环向速度逐渐减小，此时电子仍沿 +φ 运动。</p>
 <code>F<sub>r</sub> = −e v<sub>φ</sub> B<sub>z</sub></code>
 <p><strong>出口</strong>　磁场向外倾斜，径向磁场反向，轴向力也随之变号。电子仍有朝内的速度。判断它是否正在接近光轴，直接看 v<sub>r</sub> = dr/dt 是否为负。点「最近轴点」，逐步前后对照 r 的变化。</p>
 <code>F<sub>z</sub> = +e v<sub>φ</sub> B<sub>r</sub>　　F · v = 0</code>
 <h4>跟着一颗电子看</h4><p>选择「单电子」，初始停在极靴入口附近。回到入射点后按播放，或拖动时间轴逐步观察。金色实线是已走轨迹，虚线是后续计算轨迹，灰色虚线是光轴。俯视投影以光轴为原点，r 表示电子到光轴的距离。放大时画面自动跟随电子。</p>
 <p>「联动」随运动阶段标亮关键分量。「磁场」「速度」「磁力」分别显示该量的三个分量，再点一次回到联动。「合量」显示完整矢量与模。箭头仅示方向，微弱或朝向视线的分量会缩短至隐藏。屏幕上投影的夹角会随视角变化。</p>
 <p>表中正负表示方向，短条从零向两边延伸。每一行以沿途该矢量的最大模为标尺。拖动「透镜区」曲线能精看入口到出口。四行共用时间轴，横线为零，各行按自身峰值缩放，可比较先后顺序和正负。</p>
 <p>单电子默认 0.25×，每秒演示 7.5 ps。1× 时为每秒 30 ps。步进按钮跳到相邻积分点，积分弧长步长 0.04 mm。设入射偏移为 0，可观察沿光轴直行的电子。若碰到极靴，轨迹停在碰撞前最后一个积分点。</p>
 <h4>动手看焦点</h4><p>先保持 15 kV，把励磁电流从 2.00 A 调到 2.40 A。近轴焦点向极靴靠近。再调高加速电压，动量增大，聚焦减弱。设为 0 A 可观察平行入射。</p>
 <h4>如何读图</h4><p>金色轨迹是三组半径不同的电子。焦点取入射半径 0.28 mm 的射线最接近光轴的位置。外圈先会聚，可观察球差。绿色线是磁通等值线，部分投影在剖面上以显示铁内回路。</p>
 <h4>模型范围</h4><p>240 匝，极靴间隙 2.4 mm，假设相对磁导率 800 恒定。求解轴对称磁矢势后用相对论动量积分轨迹。未计铁芯饱和、磁滞和空间电荷。</p>`,
 coil:`<h3>电流如何产生磁场？</h3>
 <p>线圈由 12 匝同向通电的圆环组成。每个位置的磁场都是 12 个磁场矢量的和。青色线沿合磁场方向弯曲，金色箭头表示约定电流。</p>
 <code>𝐁(P) = 𝐁₁(P) + 𝐁₂(P) + … + 𝐁₁₂(P)</code>
 <h4>为什么能看到这么多条线？</h4>
 <p>同一组磁感线绕轴取了多个方位。屏幕上的交叉来自三维投影。开启「沿轴剖开」，可以单看穿过轴线的一个截面。</p>
 <h4>看每一匝贡献了多少</h4>
 <p>切到「单匝贡献」，滑动选择铜环。青色实线给出该匝的轴向分量，蓝色虚线给出同一位置的合场。轴上各匝磁场同向，越靠近取样点的匝贡献越大。离开轴线，还需要逐分量相加。</p>
 <code>Bᵢ(z) = μ₀ I R² / [2(R² + (z − zᵢ)²)³ᐟ²]</code>
 <h4>试试反向电流</h4><p>切换俯视，改变电流正负，用右手四指沿金色箭头弯曲，拇指指向轴上磁场。把电流调为原来的一半，中心磁场也减半。</p>
 <h4>模型范围</h4><p>Python 用完全椭圆积分计算 12 个同轴圆环的毕奥–萨伐尔场。线圈为空芯，半径 5 mm，间距 0.68 mm。渲染铜线有粗细，计算按理想线电流处理。</p>`,
 gun:`<h3>钨灯丝、杯极和阳极分别做什么？</h3>
 <p>加热到 2800 K 的钨灯丝发射电子。阴极取 0 V 为参考，韦内尔特杯相对阴极偏负，带孔阳极为 +15 kV。外加电场从高电势指向低电势，电子受力方向与电场相反。</p>
 <code>∇²φ = 0　 E = −∇φ　 dp/dt = −eE</code>
 <h4>逐个改变电极</h4><p>选「对比杯极」，两侧只差杯极。选「对比阳极」可固定杯极状态，观察引出电场。再次点击已选项回到单个模型。观察阳极截获的电子，再关掉阳极。只剩灯丝时电子按初速度散开，负偏压杯极单独存在时电子很快折返。加回阳极并调大负偏压，观察引出受抑制。</p>
 <h4>怎样读穿孔数</h4><p>从等效发射面选取 12 个法向角，每条轨迹绕轴复制用于展示。只计通过阳极孔的代表射线。该数字不能换算为束流或透过率。碰到金属的轨迹在那里终止。</p>
 <h4>模型范围</h4><p>外形展示发卡状灯丝。电势计算用半径 0.18 mm 的轴对称圆头阴极代替弯曲尖端，初始动能取 kT，忽略空间电荷和热速度分布。曲线以尖端为 z = 0。</p>`
};
function openManual(){
  if(data.aberration)aberrations.stop(true);
  $('article').innerHTML=data.aberration?aberrations.guide():data.sampling?sampling.guide():data.coils?coils.guide():guideText[state.mode]+(state.mode==='scan'?'':`<h4>看图与操作</h4>
    <p>光轴向下为 +z。曲线上滑动或按左右键取样。拖动转向，双指或滚轮缩放。聚焦模型时方向键可旋转，Home 回到立体视角，空格暂停，Esc 退出专注模式。</p>
    <p>轨迹按教学时标慢放，各场景独立归一化。剖切只改变外观。场线疏密取决于选取的种子，定量读数以曲线为准。</p>`);
  const dlg=$('#manual'); dlg.showModal();dlg.scrollTop=0;
  enter(dlg,[{opacity:0,transform:'translateY(9px) scale(.985)'},{opacity:1,transform:'none'}]);
}
$$('button[aria-label]').forEach(el=>el.title=el.getAttribute('aria-label'));
$$('nav button').forEach(el=>el.onclick=()=>changeMode(el.dataset.mode));
$$('[data-view]').forEach(el=>el.onclick=()=>stage?.view(el.dataset.view));
$$('[data-toggle]').forEach(el=>el.onclick=()=>{
  const key=el.dataset.toggle;
  state[key]=!state[key];
  if(['cup','anode','cut'].includes(key)){
    resetUndo();moveControls(render);
    enter($('canvas'),[{opacity:.66},{opacity:1}]);
  }else {updateActions();stage?.request()}
});
$('#reset').onclick=()=>{
  if(data.aberration)aberrations.stop();
  const keys=data.aberration?['abIdeal','abStrength','abFocus','abX','abY','abPin','abSpecimen','abPlane']:
    data.sampling?['sampTier','sampMag','sampMagPos','sampGrid','sampDwell','sampRamp','sampDigital','sampCompare','sampSync','sampFwhm','sampSpecimen','sampPitch','sampField3d','sampGrid3d','sampRef','sampGridLines','sampOverlap']:
    data.coils?['coilsAct','coilsCoil','coilsShell','coilsBeam','coilsDrive','coilsReverse','coilsMarker','coilsShowSlice','coilsSliceMode','coilsSliceZ','coilsSolI','coilsSolIron','coilsSolAc','coilsSadManual','coilsSadX','coilsSadY','coilsSadIron','coilsOctA','coilsOctB','coilsFourPole','coilsChallenge','coilsChalIdx','coilsStackFocus','coilsStackStigma','coilsStackScan']:
    state.mode==='gun'?['cup','anode','bias','compare']:
    state.mode==='coil'?['coilA','single','turn']:state.mode==='scan'?['manual','scanDwell','scanStair','scanLag','scanScale',...config.scan.ranges]:config[state.mode].ranges;
  if(undo){Object.assign(state,undo);resetUndo();message('已撤销重置')}
  else {
    if(keys.every(k=>state[k]===defaults[k])){message('已是默认参数');return}
    undo=Object.fromEntries(keys.map(k=>[k,state[k]]));
    for(const key of keys)state[key]=defaults[key];
    $('#reset span').textContent='撤销';accessible('#reset','撤销参数重置');
  }
  rangeUI();render();enter($('#ranges'));
};
$$('[data-scan]').forEach(el=>el.onclick=()=>{
  const manual=el.dataset.scan==='manual';
  if(manual===state.manual)return;
  if(manual)scan.hold();
  state.manual=manual;
  resetUndo();rangeUI();moveControls(render);
});
$$('[data-drive]').forEach(el=>el.onclick=()=>{
  state.currentX=el.dataset.drive==='x'?2:0;
  state.currentY=el.dataset.drive==='y'?2:0;
  resetUndo();
  for(const key of ['currentX','currentY']){
    $('#'+key).value=state[key];syncRange(key);
  }
  render();
});
$$('[data-lens]').forEach(el=>el.onclick=()=>{
  const track=el.dataset.lens==='electron';
  if(state.track===track)return;
  state.track=track;
  resetUndo();
  render();
  stage?.view('iso');
  enter($('.when-track#flightInfo'));
});
$$('[data-coil]').forEach(el=>el.onclick=()=>{
  const single=el.dataset.coil==='single';
  if(state.single===single)return;
  state.single=single;
  resetUndo();
  moveControls(render);
  enter($('canvas'),[{opacity:.62},{opacity:1}],180);
});
$$('[data-compare]').forEach(el=>el.onclick=()=>{
  resetUndo();state.compare=state.compare===el.dataset.compare?false:el.dataset.compare;
  moveControls(render);enter($('#pair'));enter($('canvas'),[{opacity:.4},{opacity:1}],240);
});
$('#theme').onclick=()=>{
  state.light=!state.light;theme();if(data.scan)scan.load();
  try{localStorage.setItem('sem-lab.theme',state.light?'light':'dark')}catch{}
  stage?.rebuild(data);if(state.mode==='sampling')sampling.request();if(state.mode==='coils')coils.request();enter($('#theme i'));
};
$('#play').onclick=()=>{
  if(tracking())flight.toggle();
  else if(state.mode==='scan'){state.scanPlay=!state.scanPlay;syncPlay();stage?.request()}
  else if(state.mode==='sampling'){sampling.togglePlay()}
  else if(state.mode==='coils'){coils.togglePlay()}
  else {state.play=!state.play;syncPlay();stage?.request()}
  enter($('#play i'));
};
$('#speed').onclick=()=>{
  const speeds=[.25,.5,1,1.5,2], key=tracking()?'trackSpeed':state.mode==='scan'?'scanSpeed':state.mode==='sampling'?'sampSpeed':state.mode==='coils'?'coilsSpeed':'speed';
  state[key]=speeds[(speeds.indexOf(state[key])+1)%speeds.length];
  $('#speed').textContent=state[key]+'×';enter($('#speed'));stage?.request();if(state.mode==='sampling')sampling.request();if(state.mode==='coils')coils.request();
};
$('#spin').onclick=()=>{
  state.spin=!state.spin;pressed($('#spin'),state.spin);stage?.selectView('');stage?.request();
};
$('#out').onclick=()=>stage?.scale(.8);
$('#in').onclick=()=>stage?.scale(1.25);
$('#home').onclick=()=>{stage?.view('iso');enter($('#home i'))};
$('#expand').onclick=()=>{
  const focus=document.body.classList.toggle('focus');
  pressed($('#expand'),focus);icon($('#expand i'),focus?'shrink':'expand');
  accessible('#expand',focus?'退出专注模式':'专注模式');
  if(!focus)positionIndicator();
};
$('#guide').onclick=openManual;
$('#close').onclick=()=>$('#manual').close();
$('#manual').onclick=e=>{
  const r=e.currentTarget.getBoundingClientRect();
  if(e.x<r.left||e.x>r.right||e.y<r.top||e.y>r.bottom)e.currentTarget.close();
};
document.onkeydown=e=>{
  if($('dialog[open]'))return;
  if(e.code==='Space' && e.target.matches('canvas,body') && !$('#play').hidden){e.preventDefault();$('#play').click()}
  if(e.key==='Escape'&&document.body.classList.contains('focus'))$('#expand').click();
};
motion.onchange=()=>{
  if(motion.matches){flight.stop();aberrations.stop();sampling.stop();coils.stop();state.spin=state.play=state.scanPlay=false;updateActions();stage?.request();if(state.mode==='sampling')sampling.request();if(state.mode==='coils')coils.request()}
};
coils.bind(recenter=>{
  resetUndo();rangeUI();render();
  if(recenter)stage?.view('iso');
});
new ResizeObserver(positionIndicator).observe($('nav'));
if(matchMedia('(pointer:coarse)').matches)$('#gesture').textContent='双指缩放';
theme();
if(location.hash==='#electron')state.track=true;
try{stage=createStage(state,motion,flight,scan,sampling,coils)}catch(error){$('#stage').classList.add('lost');console.error(error)}
changeMode(Object.hasOwn(config,location.hash.slice(1))?location.hash.slice(1):'lens',true);
if(state.mode==='scan')stage?.view('iso');
enter($('canvas'),[{opacity:.55},{opacity:1}],370);
if(parent!==window){
  document.body.classList.add('framed');
  const sendState=()=>{
    parent.postMessage({atlas:'optics',mode:state.mode,track:tracking()},'*');
  };
  window.addEventListener('message',e=>{
    if(e.source===parent&&typeof e.data?.atlasLight==='boolean'){
       state.light=e.data.atlasLight;theme();stage?.rebuild(data);if(state.mode==='sampling')sampling.request();if(state.mode==='coils')coils.request();
    }
  });
  document.addEventListener('click',sendState);
  sendState();
}
