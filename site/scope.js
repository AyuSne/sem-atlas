'use strict';
const params=[
 ['zoom','倍率系数',1,8,.25,'×'],['focus','调焦',-6,6,.1,''],['stigma','像散 X',-3,3,.1,''],['angle','像散 Y',-3,3,.1,''],
 ['kv','着陆能量',1,30,1,' keV'],['current','束流',10,500,10,' pA'],['wd','工作距离',4,18,.5,' mm'],['dwell','驻留时间',.2,8,.2,' µs'],
 ['offset','亮度偏置',-40,40,1,'%'],['gain','对比度',25,220,5,'%']
];
const faultTypes=['无扰动','周期振动','缓慢漂移','局部荷电'];
function scope(){
 const s={...instrumentDefault,...store.read('scope',{})};
 const selector=(id,list)=>`<select id="${id}">${list.map((v,i)=>`<option value="${i}">${v}</option>`).join('')}</select>`;
 const sliders=(start,end)=>params.slice(start,end).map(([id,title,min,max,step,unit])=>range(id,title,s[id],min,max,step,unit)).join('');
 main.innerHTML=`<div class="wrap console">
 <div class="between scopeHead"><h1>虚拟电镜</h1><div class="row"><label>样品 ${selector('sample',sampleTypes)}</label><label>干扰 ${selector('fault',faultTypes)}</label></div></div>
 <div class="scanLayout">
 <div class="monitor">
 <div class="between">${tabs(channels.map((v,i)=>[i,v]),'channel',s.channel,'探测通道')}<button class="small" id="internal">${icon('Layers')}成像过程</button></div>
 <div id="field"><canvas id="display" tabindex="0" aria-label="模拟扫描图。拖动移动台面，方向键平移，点选图像追踪像素。"></canvas><canvas id="reference" hidden></canvas>
 <i id="spot" hidden></i><div id="refBar" hidden><span></span></div><div id="bar"><span></span></div><span class="watermark">模拟图像</span>
 <div id="twin" hidden><b>参照</b><b>当前</b></div></div>
 <div id="trace" hidden></div>
 <div id="budgetRow" class="between small"></div>
 <div class="between acts"><div class="row"><button class="btn" id="hold">${icon('Split')}留作对照</button><button class="btn" id="series">${icon('Play')}连续扫</button></div>
 <button class="btn primary" id="export">${icon('Download')}保存图像</button></div>
 <div id="refMeta" class="small" hidden></div>
 <details class="model"><summary>图像如何计算？</summary><p>在固定的 24 µm 合成视场上，台面和倍率选出采样位置。侧置通道强调迎侧坡面，镜筒内通道强调局部边缘，背散射通道按给定的相对产额加权。束斑与有效来源范围以两次可旋转的方窗平均近似。焦偏与两重像散改变两个主轴上的宽度。束流及驻留控制近似散粒噪声，增益和偏置改变显示。</p><p>512 × 360 次采样，正扫时间忽略回扫。平均入射数按 It/e 计算，除以像素面积得平均入射注量。自动校正使用已知模型焦面和零像散。干扰按帧序号演示，播放作时间压缩。系数用于对比趋势，尺寸只属于合成世界，与具体仪器的读数分开。</p></details>
 </div><aside class="controls panel">
 <div class="between"><h2>成像条件</h2><button class="small" id="resetScope">${icon('RotateCcw',16)}复位</button></div>
 <div class="panbox"><span id="position"></span><button id="center" class="ghost">回到中心</button></div>
 ${sliders(0,2)}<button class="btn auto" id="auto">${icon('Focus')}自动调焦与消像散</button>
 <details><summary>细调像散</summary>${sliders(2,4)}</details>
 <details open><summary>束流与采样</summary>${sliders(4,8)}</details>
 <details><summary>显示灰度</summary>${sliders(8)}</details>
 <p class="small">拖动图像移动视场，轻点追踪一个像素。参数会保留在本机。</p></aside></div></div>`;
 const canvas=$('#display'),ref=$('#reference'),field=$('#field');
 for(const details of $$('.controls details')){
   listen(details,'toggle',()=>{
     if(!details.open||!details.contains(document.activeElement)||innerWidth>940||innerHeight<=500)return;
     const top=details.getBoundingClientRect().top;
     const head=$('.mast').offsetHeight+field.offsetHeight+14;
     if(top<head||top+155>innerHeight)window.scrollBy({top:top-head,behavior:reduced.matches?'instant':'smooth'});
   });
 }
 const updateScale=(el,fov)=>{
   const scale=[5,2,1,.5].find(v=>v<=fov*.24);
   el.style.width=(100*scale/fov)+'%';$('span',el).textContent=scale+' µm';
 };
 let frame,marker=null,animation=0,timeout=0,tick=0,hold=null,playing=false,undo=null,drag=null,last=0,dirty=true;
 const fmt=(p=s)=>`${sampleTypes[p.sample]} · ${channels[p.channel]} · ${p.kv} keV · ${p.wd} mm · ${p.current} pA · ${p.dwell} µs · ${faultTypes[p.fault]}`;
 function showTrace(){
   $('#trace').hidden=$('#spot').hidden=!marker;
   if(!marker||!frame)return;
   const [x,y]=marker,d=frame.trace(Math.floor(x*frame.image.width),Math.floor(y*frame.image.height));
   Object.assign($('#spot').style,{left:x*100+'%',top:y*100+'%'});
   $('#trace').textContent=`第 ${Math.floor(y*360)+1} 行，第 ${Math.floor(x*512)+1} 列 → 落点约 (${d.u.toFixed(2)}, ${d.v.toFixed(2)}) µm → 邻域信号 ${d.signal.toFixed(3)} → 灰度 ${d.value} / 255。再点标记收起。`;
 }
 function blit(c,img){if(c.width!==img.width||c.height!==img.height){c.width=img.width;c.height=img.height}c.getContext('2d').putImageData(img,0,0)}
 function draw(preview=false){
   frame=scanFrame(s,preview?256:512,preview?180:360,tick);
   blit(canvas,frame.image);
   showTrace();
   const {fov,pitch,incident,time,fluence}=viewStats(s,512,360);
   updateScale($('#bar'),fov);
   $('#position').textContent=`中心 ${(s.x*.24).toFixed(1)} / ${(s.y*.24).toFixed(1)} µm`;
   $('#budgetRow').innerHTML=`<span>视场 ${fov.toFixed(2)} µm</span><span>间距 ${pitch.toFixed(1)} nm</span><span>${Math.round(incident)} e⁻/点</span><span>${fluence.toFixed(2)} e⁻/nm²</span><span>${(time*1000).toFixed(0)} ms/帧</span>`;
   dirty=false;
 }
 function update(now){
  animation=0;
  if(playing&&now-last>=130){tick=(tick+1)%16;last=now;dirty=true}
  if(dirty)draw(Boolean(timeout));
  if(playing&&!document.hidden)timer=setTimeout(request,Math.max(0,126-(performance.now()-last)));
 }
 let timer;
 function request(){clearTimeout(timer);if(!animation)animation=requestAnimationFrame(update)}
 function refresh(preview=false){
   const margin=50/s.zoom;
   s.x=clamp(s.x,margin,100-margin);s.y=clamp(s.y,margin*360/512,100-margin*360/512);
   dirty=true;request();
   clearTimeout(timeout);timeout=0;
   if(preview)timeout=setTimeout(()=>refresh(),95);else store.set('scope',s);
 }
 function sync(){
   $('#sample').value=s.sample;$('#fault').value=s.fault;
   selectIn(main,'channel',s.channel);
   for(const [id,,,,,unit] of params){$('#'+id).value=s[id];fillSlider($('#'+id));$('#'+id+'Out').textContent=s[id]+unit}
   refresh();
 }
 function change(){if(!undo)return;undo=null;$('#resetScope').innerHTML=icon('RotateCcw',16)+'复位'}
 function compare(){
  ref.hidden=$('#refBar').hidden=$('#refMeta').hidden=$('#twin').hidden=!hold;
  field.classList.toggle('divided',Boolean(hold));
  store.set('comparison',hold);
  $('#hold').setAttribute('aria-pressed',Boolean(hold));
  $('#hold').innerHTML=icon('Split')+(hold?'结束对照':'留作对照');
  if(hold){
    const p=hold.settings;
    const original=scanFrame(p,512,360,hold.tick);
    blit(ref,original.image);updateScale($('#refBar'),original.stats.fov);
    $('#refMeta').textContent='左侧参照　'+fmt(p)+' · 视场 '+original.stats.fov.toFixed(2)+' µm · 调焦 '+p.focus+' · 像散 '+p.stigma+' / '+p.angle;
    marker=null;showTrace();animate(ref,[{clipPath:'inset(0 100% 0 0)'},{clipPath:'inset(0 50% 0 0)'}])}
 }
 for(const [id,,,,,unit] of params){
  $('#'+id).oninput=e=>{change();s[id]=+e.target.value;fillSlider(e.target);$('#'+id+'Out').textContent=s[id]+unit;refresh(true)};
 }
 for(const id of ['sample','fault'])$('#'+id).onchange=e=>{change();s[id]=+e.target.value;tick=0;if(id==='sample'){s.x=s.y=50;marker=null}sync()};
 choices(main,'channel',v=>{change();s.channel=+v;sync()});
 $('#center').onclick=()=>{s.x=s.y=50;change();sync()};
 $('#hold').onclick=()=>{hold=hold?null:{settings:{...s},tick};compare()};
 hold=store.read('comparison');
 if(hold)compare();
 const previous=store.read('benchUndo');
 if(previous){undo=previous;store.set('benchUndo',null);$('#resetScope').innerHTML=icon('Undo2',16)+'撤销带入';notify('已带入实验条件，可以撤销')}
 function play(v){
  playing=v;
  $('#series').innerHTML=icon(v?'Pause':'Play')+(v?'暂停':'连续扫');
  $('#series').setAttribute('aria-pressed',v);request();
 }
 $('#series').onclick=()=>play(!playing);
 listen(document,'visibilitychange',()=>{if(document.hidden)clearTimeout(timer);else if(playing)request()});
 listen(reduced,'change',()=>{if(reduced.matches)play(false)});
 function replace(values){
   if(Object.entries(values).every(([key,v])=>s[key]===v))return;
   undo={...s};Object.assign(s,values);sync();
   $('#resetScope').innerHTML=icon('Undo2',16)+'撤销';
 }
 $('#auto').onclick=()=>{replace({focus:Math.round(-.23*(s.wd-8)*10)/10,stigma:0,angle:0});notify('已对齐模型焦面和两个像散方向')};
 $('#resetScope').onclick=()=>{if(undo){Object.assign(s,undo);change();sync()}else if(Object.keys(instrumentDefault).every(k=>s[k]===instrumentDefault[k]))notify('已经是初始参数');else replace(instrumentDefault)};
 function choose(x,y){
   if(hold&&x<.5){notify('左侧是参照图，请点右侧当前图');return}
   marker=marker&&Math.hypot(marker[0]-x,marker[1]-y)<.03?null:[clamp(x,0,.9999),clamp(y,0,.9999)];showTrace();
 }
 canvas.onpointerdown=e=>{drag={x:e.clientX,y:e.clientY,cx:s.x,cy:s.y};canvas.setPointerCapture(e.pointerId)};
 canvas.onlostpointercapture=()=>drag=null;
 canvas.onpointermove=e=>{
   if(!drag)return;
   const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
   if(Math.hypot(dx,dy)<4)return;
   const r=100/(s.zoom*canvas.clientWidth);
   s.x=drag.cx-dx*r;s.y=drag.cy-dy*r;change();refresh(true);
 };
 canvas.onpointerup=e=>{
   if(!drag)return;
   const b=canvas.getBoundingClientRect();
   if(Math.hypot(e.clientX-drag.x,e.clientY-drag.y)<4)choose((e.clientX-b.left)/b.width,(e.clientY-b.top)/b.height);
   refresh();
 };
 canvas.onkeydown=e=>{
   if(e.key==='Enter'){choose(.5,.5);return}
   const delta={ArrowLeft:[-1,0],ArrowUp:[0,-1],ArrowDown:[0,1],ArrowRight:[1,0]}[e.key];
   if(!delta)return;e.preventDefault();change();s.x+=delta[0]*3/s.zoom;s.y+=delta[1]*3/s.zoom;refresh(true)
 };
 $('#internal').onclick=()=>{
  const {r1,r2,incident}=viewStats(s,512,360);
  popup('这一帧经历了什么',`<div class="explanation"><h3>1　电子枪与扫描</h3><p>${s.current} pA 的束流停留 ${s.dwell} µs。当前每点平均约有 ${Math.round(incident)} 个电子入射，只有一部分信号能到达探测器。</p>
  <h3>2　物镜与信号范围</h3><canvas id="cross" width="360" height="165" aria-label="两个主轴方向的等效模糊范围示意"></canvas>
  <p>调焦 ${s.focus}，像散 X / Y 为 ${s.stigma} / ${s.angle}。图中两轴展示包括束斑和信号扩散的等效模糊半径参数 ${r1.toFixed(2)} 与 ${r2.toFixed(2)} 像素。</p>
  <h3>3　${channels[s.channel]}</h3><p>${['收集几何偏向一侧，坡向会影响灰度。','提高局部边缘信号权重，减弱左右方向差。','提高材料差异权重。较高能量在这里对应较宽的信号来源。'][s.channel]}</p>
  <p>${marker?esc($('#trace').textContent):'关闭面板后，点一下图像就能跟随单个像素。'}</p>${jump('#explore/3','回看物镜')}</div>`);
  const ctx=$('#cross').getContext('2d');
  ctx.translate(180,82);ctx.rotate(Math.atan2(s.angle,s.stigma)*.5);
  const ratio=70/Math.max(5,r1,r2);
  for(let i=9;i>=1;i--){ctx.fillStyle='#19958132';ctx.beginPath();ctx.ellipse(0,0,r1*ratio*i/9,r2*ratio*i/9,0,0,2*Math.PI);ctx.fill()}
 };
 $('#export').onclick=()=>{
   play(false);draw();
   const c=document.createElement('canvas');c.width=512;c.height=432;const ctx=c.getContext('2d');
   ctx.drawImage(canvas,0,0);ctx.fillStyle='#0b1921';ctx.fillRect(0,360,512,72);ctx.fillStyle='#f5faf9';ctx.font='13px sans-serif';
   ctx.fillText('SEM Atlas · 教学模拟　'+fmt(),12,379,486);
   ctx.fillText(`视场 ${frame.stats.fov.toFixed(2)} µm　中心 ${(s.x*.24).toFixed(2)}, ${(s.y*.24).toFixed(2)} µm　调焦 ${s.focus}　像散 ${s.stigma}, ${s.angle}`,12,401);
   ctx.fillRect(12,418,100,2);ctx.fillText((100*frame.stats.pitch/1000).toFixed(3)+' µm　增益 '+s.gain+'%　偏置 '+s.offset+'%　帧 '+tick,127,424);
   download('SEM-Atlas-模拟-'+Date.now()+'.png',c.toDataURL());notify('已生成当前帧和采集条件');
 };
 onEnd(()=>{cancelAnimationFrame(animation);clearTimeout(timer);clearTimeout(timeout);store.set('scope',s)});
 sync();
}
