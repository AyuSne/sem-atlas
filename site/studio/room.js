'use strict';
function runStudio(id){
 const lab=workshop[id],guide=guidesLab[id];
 const pathIndex=routesLab.findIndex(row=>row[2].split(' ').includes(id));
 const sequence=routesLab[pathIndex][2].split(' '),next=sequence[sequence.indexOf(id)+1]||routesLab[(pathIndex+1)%6][2].split(' ')[0];
 const key='room.'+id, backup='beforeGuide.'+id, noteKey=()=>'prediction.'+id+'.'+state.case;
 const start={...lab.defaults,t:lab.start??.54,yaw:lab.yaw??.37,pitch:lab.pitch??.38};
 const state={...start},memo=Studio.memo();
 function load(from){
   for(const p of lab.parts){
    if(!Number.isFinite(from[p.key]))continue;
    state[p.key]=clamp(+((Math.round((from[p.key]-p.min)/p.step)*p.step)+p.min).toFixed(6),p.min,p.max)
   }
   for(const k of ['t','yaw','pitch'])if(Number.isFinite(from[k]))state[k]=from[k]
 }
 load(store.read(key,{}));store.set('recentLab',id);store.set('path',pathIndex);
 const label=p=>p.items?p.items[state[p.key]]:state[p.key]+p.unit;
 const controls=lab.parts.map(p=>`<div class="param" data-field="${p.key}">${p.items?`<label>${p.name}<select id="p-${p.key}">${p.items.map((t,i)=>`<option value="${i}">${t}</option>`).join('')}</select></label>`:range('p-'+p.key,p.name,state[p.key],p.min,p.max,p.step,p.unit)}</div>`).join('');
 const mapping=lab.parts.filter(p=>sharedKeys.includes(p.key));
 const shareable=Object.keys(shareValues(id,state)).length||id==='immersion';
 const common=mapping.filter(p=>Object.hasOwn(scopeBridge,p.key));
 const time=lab.time;
 const shared=store.read('sharedLab',null);
 const compatible=shared?mapping.filter(p=>Number.isFinite(shared.values[p.key])):[];
 const timeline=routesLab.flatMap(r=>r[2].split(' '));
 main.innerHTML=`<div class="studio">
  <div class="between roomTop"><a href="#lab" class="back">${icon('ChevronLeft',16)}${routesLab[pathIndex][0]}</a>
    <div class="row">${jump('#learn/'+lab.lesson,'原理课','ghost','BookOpen')}${jump('#lab/'+next,'下一实验','ghost')}</div></div>
  <div class="between roomTitle"><h1>${lab.title}</h1>${tabs([[0,'引导'],[1,'自由'],[2,'挑战']],'method',0,'实验方式')}</div>
  <div class="worktop"><div class="picture">
   <figure><canvas id="scene" role="img" aria-label="${lab.title}"></canvas>
    <div id="referenceView" hidden><canvas role="img" aria-label="保留的实验对照"></canvas></div>
   </figure>
   <div class="deckTools">${time?`${tool('runBtn','播放','Play')}<label for="clock">${time}</label><input aria-label="${time}" id="clock" min="0" max="1000" type="range" step="1"><output id="tick"></output>`:''}
    ${lab.rotate?tool('orient','恢复视角','Rotate3d'):''}
    ${tool('freeze','留一张对照','Split')}${tool('saveFig','保存当前图','Download')}</div>
   <div class="readback" role="status"></div>
   <p class="help">${lab.rotate?'拖动图形或使用方向键旋转。':''}${lab.hint||''}${time?'拖动时间轴可停在任一时刻。':''}</p>
   <div id="kept" hidden><label for="comparePosition">拖动分界，左侧为参照</label><input id="comparePosition" type="range" min="0" max="100" value="50"><p></p></div>
  </div>
  <aside class="instruments">
   <div id="guideMode"><div class="between"><strong>观察步骤</strong><div class="row">${tool('prevStep','上一步','ChevronLeft')}<small id="stepNo"></small>${tool('nextStep','下一步','ChevronRight')}</div></div>
   <p id="guidance"></p><div class="between"><button id="example">${icon('Play',15)}试试这组条件</button><button id="restoreLab" hidden>恢复原参数</button></div></div>
   <div id="openMode" hidden><h2>${guide.title}</h2><p>${lab.desc}</p></div>
   <div id="challengeMode" hidden><div id="practiceQ" class="quiz"></div></div>
   ${compatible.length&&shared.name!==lab.title?`<button id="carry" class="carry">${icon('Replace',16)}沿用${esc(shared.name)}的 ${compatible.length} 项条件</button>`:''}
   <div class="between adjust"><h2>实验条件</h2><div class="row">${tool('undoRoom','撤销上一次改变','Undo2')}${tool('homeRoom','复位','RotateCcw')}</div></div>
   <div class="adjusters">${controls}</div>
   ${lab.note?'<label class="prediction">我的预测<textarea id="prediction" rows="3" placeholder="哪种变化能区分两种解释？"></textarea></label>':''}
   ${shareable?`<details><summary>带入或传递条件</summary><p class="small">各实验单独保存。只传递同名参数，超出范围时取最近刻度。</p><div class="exchange">
   ${compatible.length?`<button id="adopt">从${esc(shared.name)}带入 ${compatible.length} 项</button>`:''}
   ${common.length?'<button id="benchIn">读取虚拟电镜</button>':''}
   <button id="pin">留给其他实验</button>
   ${common.length?'<button id="benchOut">带到虚拟电镜</button>':''}
   </div><small id="exchangeRead">${mapping.map(p=>p.name).join('、')}</small><div id="pinNext" hidden></div></details>`:''}
  </aside></div>
  <section class="belowRoom"><div><h2>${guide.title}</h2><p>${md(guide.text)}</p></div>
  <div><h2>怎样理解这张图</h2><p>${lab.limit}</p></div></section>
  <details class="sources"><summary>来源与延伸阅读</summary>${guide.refs.map(([name,url])=>outside(url,name)).join('')}</details>
  <div class="between labEnd">${jump('#lab','全部实验','ghost','FlaskConical')}${jump('#lab/'+next,workshop[next].title)}</div>
 </div>`;
 document.title=lab.title+' · SEM Atlas';
 const el=$('#scene'),read=$('.readback'),scrub=$('#clock');
 let lastFrame,paused=true,step=0,raf=0,dirty=true,drag=null,previous=null,compare=null,seen=true,delay=0,focusKey=null;
 if(lab.rotate||lab.touch)el.tabIndex=0;
 if(lab.rotate)el.classList.add('orbit');
 function save(){store.set(key,state)}
 function mark(){if(!raf&&!life.signal.aborted&&seen&&!document.hidden)raf=requestAnimationFrame(frame)}
 function request(){dirty=true;mark()}
 function halt(){
    paused=true;lastFrame=null;
    if(!time)return;
    const btn=$('#runBtn');btn.innerHTML=icon('Play');btn.title=btn.ariaLabel=state.t>=1?'重播':'播放';btn.setAttribute('aria-pressed',false)
 }
 function play(){
    if(!paused){halt();save();return}
    if(state.t>=1)state.t=0;
    const btn=$('#runBtn');btn.innerHTML=icon('Pause');btn.title=btn.ariaLabel='暂停';btn.setAttribute('aria-pressed',true);paused=false;mark()
 }
 function draw(){
   const g=Studio.paint(el);if(!g)return;
   if(compare){
     const ref=$('#referenceView canvas');
     if(compare.dirty||ref.width!==el.width||ref.height!==el.height){
       const left=Studio.paint(ref);
       if(left){lab.draw(left,{...compare.state,memo:Studio.memo()});compare.dirty=false}
     }
   }
   const sentence=lab.draw(g,{...state,memo});
   if(sentence!==read.textContent){read.textContent=sentence;el.ariaLabel=lab.title+'。'+sentence}
   if(time){
     scrub.value=Math.round(state.t*1000);fillSlider(scrub);$('#tick').textContent=Math.round(state.t*100)+'%';
   }
   dirty=false
 }
 function frame(now){
   raf=0;if(!seen||document.hidden)return;
   if(!paused){
    state.t=Math.min(1,state.t+(lastFrame?Math.min(now-lastFrame,65):0)/(lab.duration||9500));lastFrame=now;
    dirty=true;
    if(state.t>=1){halt();save()}else mark()
   }
   if(dirty)draw()
 }
 function record(){previous={...state};$('#undoRoom').disabled=false;$('#undoRoom').title=$('#undoRoom').ariaLabel='撤销上一次改变'}
 const table=id==='spectra'?mountElements(state,change):null;
 function sync(){
   if(table)table();
   const visible=typeof lab.dynamic==='function'?lab.dynamic(state):{};
   if(time){
     const off=visible.time===false;
     if(off&&!paused)halt();
     for(const node of [scrub,$('#runBtn'),$('#tick'),$('label[for=clock]')])node.hidden=off;
   }
   if(lab.rotate){
    $('#orient').hidden=visible.rotate===false;
    el.classList.toggle('orbit',visible.rotate!==false)
   }
   for(const p of lab.parts){
    const input=$('#p-'+p.key);input.closest('.param').hidden=Boolean((p.when&&!p.when(state))||visible[p.key]===false);input.value=state[p.key];
    if(p.key==='case'&&lab.note)$('#prediction').value=store.read(noteKey(),'');
    if(!p.items){fillSlider(input);$('#p-'+p.key+'Out').textContent=label(p)}
   }
   request();clearTimeout(delay);delay=setTimeout(save,110)
 }
 function change(obj){record();halt();load(obj);sync()}
 for(const p of lab.parts){
   const input=$('#p-'+p.key);
   input.oninput=()=>{
    if(focusKey!==p.key){record();focusKey=p.key}
    state[p.key]=+input.value;
    if(p.key==='case'&&lab.note){
      halt();state.reveal=0;read.textContent='';
      if(id==='blind')Object.assign(state,{first:0,second:0,intervention:0,t:0});
    }
    sync()
   };
   input.onchange=()=>{focusKey=null;save()};
 }
 $('#undoRoom').disabled=true;
 $('#undoRoom').onclick=e=>{
   if(!previous)return;
   const tmp={...state};halt();load(previous);previous=tmp;sync();
   const b=e.currentTarget;b.title=b.ariaLabel=b.title==='重做'?'撤销上一次改变':'重做';notify('已恢复实验条件');
 };
 $('#homeRoom').onclick=()=>{change(start);notify('已复位，可撤销')};
 if(time){
   $('#runBtn').onclick=play;
   scrub.oninput=()=>{halt();state.t=+scrub.value/1000;request()};
   scrub.onchange=save;
   listen(reduced,'change',()=>{if(reduced.matches)halt()});
 }
 if(lab.rotate||lab.touch){
   const coords=e=>{const r=el.getBoundingClientRect();return [e.clientX-r.x,e.clientY-r.y]};
   el.onpointerdown=e=>{drag={...state,xy:coords(e)};el.setPointerCapture(e.pointerId)};
   el.onpointermove=e=>{
    if(!drag||!lab.rotate||$('#orient').hidden)return;
    const [x,y]=coords(e);
    state.yaw=drag.yaw+(x-drag.xy[0])*.008;state.pitch=clamp(drag.pitch+(y-drag.xy[1])*.006,.04,1.54);request()
   };
   el.onpointerup=e=>{
    if(!drag)return;
    const [x,y]=coords(e);
    if(lab.touch&&Math.hypot(x-drag.xy[0],y-drag.xy[1])<6){
     if(compare&&x/el.clientWidth<divider.value/100){notify('左侧是固定参照，请在右侧选点');return}
     const patch=lab.touch(x,y,state);if(patch)change(patch)
    }
    drag=null;save()
   };
   el.onlostpointercapture=()=>drag=null;
   el.onkeydown=e=>{
     const delta={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[e.key];
     if(!delta)return;e.preventDefault();
     if(lab.rotate&&!$('#orient').hidden){state.yaw+=delta[0]*.12;state.pitch=clamp(state.pitch+delta[1]*.12,.04,1.54)}
     else if(lab.touch){
       const keys=['channels','journey'].includes(id)?['px','py']:['x','y'];
       const key=keys[delta[0]?0:1],p=lab.parts.find(p=>p.key===key);
       if(p)change({[key]:clamp(state[key]+delta[0]+delta[1],p.min,p.max)});
     }
     request();save()
   };
 }
 if(lab.rotate)$('#orient').onclick=()=>change({yaw:start.yaw,pitch:start.pitch});
 const divider=$('#comparePosition');
 divider.oninput=()=>{
    const dest=$('#referenceView');
    dest.getAnimations().forEach(a=>a.cancel());
    dest.style.setProperty('--divider',divider.value+'%');
    fillSlider(divider)
 };
 $('#freeze').onclick=()=>{
   const dest=$('#referenceView');
   if(!compare){compare={state:{...state},dirty:true};$('#kept p').textContent='左侧参照　'+lab.parts.filter(p=>!p.when||p.when(state)).map(p=>p.name+' '+label(p)).join(' · ')+(time?' · 进度 '+Math.round(state.t*100)+'%':'')}
   else compare=null;
   dest.hidden=$('#kept').hidden=!compare;
   $('#freeze').setAttribute('aria-pressed',!!compare);
   $('#freeze').title=$('#freeze').ariaLabel=compare?'结束对照':'留一张对照';
   if(compare){draw();divider.value=50;divider.oninput()}
   if(compare)animate(dest,[{clipPath:'inset(0 100% 0 0)'},{clipPath:'inset(0 50% 0 0)'}]);
 };
 $('#saveFig').onclick=()=>{draw();download('SEM-Atlas-'+lab.id+'-模拟.png',el.toDataURL());notify('已导出当前实验图')};
 function guideStep(n){
   step=clamp(n,0,guide.steps.length-1);
   $('#prevStep').disabled=!step;$('#nextStep').disabled=step===guide.steps.length-1;
   $('#stepNo').textContent=(step+1)+' / '+guide.steps.length;$('#guidance').textContent=guide.steps[step];appear($('#guidance'),3);
 }
 $('#nextStep').onclick=()=>guideStep(step+1);$('#prevStep').onclick=()=>guideStep(step-1);
 choices(main,'method',v=>{
   selectIn($('.roomTitle'),'method',v);
   ['guideMode','openMode','challengeMode'].forEach((k,i)=>{$('#'+k).hidden=+v!==i;if(i===+v)appear($('#'+k),3)});
 });
 if(lab.note){
    const area=$('#prediction');
    const loadNote=()=>{area.value=store.read(noteKey(),'')};
    area.oninput=()=>store.set(noteKey(),area.value);
    listen($('#p-case'),'change',loadNote);loadNote();
 }
 const restore=$('#restoreLab');
 restore.hidden=!store.read(backup);
 restore.onclick=()=>{
    const original=store.read(backup);
    if(original)change(original);
    store.set(backup,null);restore.hidden=true;notify('已恢复演示前的条件')
 };
 $('#example').onclick=()=>{
    if(restore.hidden){store.set(backup,state);restore.hidden=false}
    const patch=guidedChanges[id][step];
    change(patch);
    if(time&&!scrub.hidden&&['column','phase','wobble','journey','et','solid','history','frames','transport'].includes(id)){
      if(!reduced.matches&&patch.t===undefined){state.t=0;play()}
    }
    const fields=Object.keys(guidedChanges[id][step]).filter(k=>k!=='t');
    for(const k of fields)animate($('#p-'+k)?.closest('.param'),[{background:'var(--pale)'},{background:'transparent'}],440);
    notify('已应用示例，可撤销')
 };
 guideStep(0);quiz($('#practiceQ'),null,guide.q,false);
 if(shareable){
   const read=$('#exchangeRead');
   const collected=(list,from,renameIn,renameOut)=>{
     const patch=Object.fromEntries(list.map(p=>[renameOut?.[p.key]||p.key,from[renameIn?.[p.key]||p.key]]));
     if(id==='coupling'&&patch.spread!=null)patch.variable=1;
     if(id==='stigma'&&patch.angleX!=null){patch.amp=0;patch.show=0}
     return patch
   };
   $('#pin').onclick=()=>{const values=shareValues(id,state);
     if(!Object.keys(values).length){notify('当前没有可传递的正着陆能量');return}
     store.set('sharedLab',{name:lab.title,values});
     const fields=Object.keys(values).map(k=>mapping.find(p=>p.key===k)||{key:k,name:({current:'演示束流',spread:'源能散',energy:'着陆能量'})[k],unit:({current:' pA',spread:' eV',energy:' keV'})[k]});
     read.textContent='已保留 · '+fields.map(p=>p.name+' '+(p.items?p.items[values[p.key]]:+values[p.key].toFixed(3)+p.unit)).join('，');
     const peers=timeline.filter(k=>k!==id&&workshop[k].parts.some(p=>sharedKeys.includes(p.key)&&Object.hasOwn(values,p.key)));
     const area=$('#pinNext');area.hidden=false;
     area.innerHTML='<p class="small">带着条件继续观察</p>'+peers.map(k=>'<a href="#lab/'+k+'">'+workshop[k].title+'</a>').join('');
     notify('其他实验可带入兼容条件')};
   if(compatible.length)$('#adopt').onclick=()=>{change(collected(compatible,shared.values));read.textContent='已带入 · '+compatible.map(p=>p.name+' '+label(p)).join('，')};
   if($('#carry'))$('#carry').onclick=()=>{
     $('#adopt').click();notify(read.textContent);
   };
   if(common.length){
    $('#benchIn').onclick=()=>{change(collected(common,store.read('scope',instrumentDefault),scopeBridge));read.textContent='已带入 · '+common.map(p=>p.name+' '+label(p)).join('，')};
    $('#benchOut').onclick=()=>{
     const prev=store.read('scope',instrumentDefault),next={...prev,...collected(common,state,null,scopeBridge)};
     if(id==='stigma'){
       const theta=state.axis*Math.PI/90;
       next.stigma=state.amp*Math.cos(theta)+(state.show===2?0:state.angleX);
       next.angle=state.amp*Math.sin(theta)+(state.show===1?0:state.angleY);
     }
     if(id==='coupling'||id==='design')next.current=shareValues(id,state).current;
     for(const [id,,lo,hi,step] of params)next[id]=clamp(+((Math.round((next[id]-lo)/step)*step)+lo).toFixed(4),lo,hi);
     store.set('benchUndo',prev);store.set('scope',next);location.hash='scope'
    };
   }
 }
 listen(document,'visibilitychange',()=>{lastFrame=null;if(!document.hidden)request()});
 listen(window,'pagehide',save);
 const io=new IntersectionObserver(([entry])=>{seen=entry.isIntersecting;lastFrame=null;if(seen)request()});io.observe(el);
 watch(el,request);
 onEnd(()=>{save();cancelAnimationFrame(raf);clearTimeout(delay);io.disconnect()});
 sync();draw()
}
