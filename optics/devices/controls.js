'use strict';
function createPanel(app){
 const {clamp,fix,seq,min,max}=Lab;
 const glyph=name=>'<i data-icon="'+name+'"></i>';
 const switcher=(key,title,ico='layers')=>`<button type="button" class="switch" data-view="${key}">${glyph(ico)}${title}<span></span></button>`;
 const menu=(id,label,options)=>`<div class="row control"><label for="${id}">${label}</label><select id="${id}">${options.map((name,i)=>'<option value="'+i+'">'+name+'</option>').join('')}</select></div>`;
 function range(id,label,lo,hi,step,unit=''){
   return `<div class="control"><div class="row"><label for="${id}">${label}</label><output for="${id}"></output></div><input id="${id}" type="range" min="${lo}" max="${hi}" step="${step}" data-unit="${unit}"><div class="bounds"><span>${lo} ${unit}</span><span>${hi} ${unit}</span></div></div>`
 }
 const fill=i=>i.style.setProperty('--fill',100*(+i.value-i.min)/(i.max-i.min||1)+'%');
 function set(id,value){
   const i=$('#'+id);if(!i)return;
   i.value=value;
   if(i.type==='range'){
     fill(i);const label=i.parentNode.querySelector('output');if(label)label.textContent=(i.dataset.u?fix(i.value*+i.dataset.u,3):i.value)+' '+i.dataset.unit
   }
 }
 const head=(title,ic,extra='')=>`<div class="section-head row"><h2>${glyph(ic)}${title}</h2>${extra}</div>`;
 function memoryPart(){return app.spec.parts.map(p=>`<button class="switch" data-part="${p.key}">${p.name}<span></span></button>`).join('')}
 function mount(){
   const {spec,s,v,m}=app;
   const R=+(m.span*.5).toPrecision(5),D=.001,unit='mm';
   const initial=v.xyz;
   const keys=Object.keys(m.field(initial));
   if(!keys.includes(v.quantity))v.quantity=keys[0];
   const paramUI=p=>p.items?menu('d-'+p.key,p.label,p.items):range('d-'+p.key,p.label,p.lo,p.hi,p.step,p.unit);
   const axisNames=['X','Y','Z'];
   const sliders=spec.params.map(p=>{
     const group=spec.arrangement?.includes(p.key);return {group,markup:paramUI(p)}
   });
   const positions=sliders.filter(q=>q.group).map(q=>q.markup).join('');
   const appearance=`<section>${head('观察方式','layers')}${switcher('field','场线与参考线','wave')}${switcher('beam','运动轨迹','ray')}${switcher('cut','局部剖开','cut')}${switcher('notes','结构标注','tag')}</section>`;
   $('#panels').innerHTML=`
   <div data-tool="settings">
     <section>${head('实验参数','sliders','<div class="row"><button id="undoBtn">撤销</button><button id="reset">'+glyph('undo')+'重置</button></div>')}
     <div id="presets" class="segments">${(spec.presets||[]).map(([label],i)=>'<button data-preset="'+i+'">'+label+'</button>').join('')}</div><div id="variables">${sliders.filter(q=>!q.group).map(q=>q.markup).join('')}</div></section>
     ${positions?'<details id="axialControls"><summary>镜筒内的部件位置</summary>'+positions+'</details>':''}
     ${appearance}
   </div>
   <div data-tool="parts">
     <section>${head('拆解设备','cube')}
       ${range('explode','展开距离',0,100,1,'%')}${range('opacity','部件不透明度',0,100,1,'%')}
       ${switcher('clip','自由剖切','cut')}
       <div id="planeAngles">${range('cutAz','切面方位',-180,180,1,'°')}${range('cutEl','切面仰角',-90,90,1,'°')}${range('cutAt','法向位置',-50,50,.5,'%')}</div>
       ${menu('scaleMode','结构比例',['实体比例','教学放大'])}
       <p id="scaleNote" class="tip"></p>
     </section>
     <section>${head('部件装配','layers','<button id="restoreParts">全部装回</button>')}${memoryPart()}
       <p class="tip">展开和剖切只改变观察方式。卸下部件后，按当前配置重新计算。</p>
     </section>
     <section>${head('制造误差','sliders','<button id="noErrors">归零</button>')}
      ${range('err-dx','横向偏心 X',-1,1,.01,unit)}${range('err-dy','横向偏心 Y',-1,1,.01,unit)}${range('err-tilt','轴线倾角',-30,30,.5,'mrad')}${range('err-loss',spec.lossTitle||'激励偏差',-.25,.25,.01,'')}
      <p class="tip" id="errNote"></p>
     </section>
   </div>
   <div data-tool="tracking">
     <section>${head('单载体追踪','ray')}
     ${switcher('single','锁定一条轨迹','target')}
     <div id="trackPick">
      ${switcher('force','方向与受力箭头','vector')}
      <div class="row control"><label for="carrier">按去向定位</label><select id="carrier"></select></div>
      ${range('track','轨迹编号',1,max(1,m.tracks.length),1)}
      ${menu('eye','相机位置',['全局观察','随行跟拍','第一视角'])}
      <div class="segments"><button id="begin">起点</button><button id="backstep">上一步</button><button id="nextstep">下一步</button><button id="end">终点</button></div>
      <div id="flightData"></div>
     </div>
     <div id="particles"></div>
     <p class="tip" id="timeInfo"></p>
     </section>
   </div>
   <div data-tool="survey">
     <section>${head('空间探针','target')}
     ${switcher('probe','三维取样','target')}<div id="sampling">
     ${switcher('hover','跟随鼠标','mouse')}
     ${axisNames.map((name,i)=>range('probe'+i,name+' 坐标',+(m.center[i]-R).toFixed(5),+(m.center[i]+R).toFixed(5),D,unit)).join('')}
     <div id="sampleData" class="readout"></div>
     <p class="tip">点取视图内的采样平面。平面垂直于下方选择的轴，侧视平面时可用坐标微调。</p>
     </div></section>
     <section>${head('任意截面','cut')}
     ${menu('axis','截面法线',axisNames)}${switcher('slice','截面与穿越点','cut')}
     <div id="sliceContent">${range('plane','距中心偏移',-R,R,D,unit)}<button id="sampleSlice" class="compare">把探针移到截面</button><div id="sectionPlot"></div></div>
     </section>
     <section>${head('空间分布','wave')}
     ${menu('quantity','显示量',keys.map(k=>m.fieldName[k]||k))}${switcher('iso','三维等值面','layers')}
     <div id="equipotential">${range('level','取值范围内的位置',1,99,1,'%')}<p id="isoValue" class="tip"></p></div>
     </section>
   </div>
   <div data-tool="compare">
     <section>${head('双机对照','split')}
      <button id="pin" class="action">保留本机，开始对照</button>
      <div id="refMore"><p class="tip">左侧锁定为参照。回到参数或结构面板调整右侧设备，两个视图同步旋转。</p>
      <div class="segments"><button id="swap">交换两侧</button><button id="unpin">结束对照</button></div>
      <p class="tip" id="differences"></p></div>
     </section>
     <section>${head('参数扫描','chart')}
      ${menu('sweepInput','改变参数',spec.params.map(p=>p.label))}
      <div id="scanChoice"></div>
      <button class="action" id="sweep">计算响应曲线</button>
      <div id="scanPlot"></div>
     </section>
   </div>`;
   for(const i of $$('#panels [data-icon]'))icon(i,i.dataset.icon);
   const change=(k,n)=>{app.record(k);app.s[k]=n;app.refresh()};
   for(const p of spec.params){
      const el=$('#d-'+p.key);
      el.oninput=()=>{set(el.id,el.value);change(p.key,+el.value)};
      el.onchange=()=>app.release()
   }
   for(const b of $$('[data-preset]'))b.onclick=()=>{
     const patch=spec.presets[+b.dataset.preset][1];
     app.patch(typeof patch==='function'?patch(app.s):patch)
   };
   $('#undoBtn').onclick=app.undo;$('#reset').onclick=app.reset;
   $('#restoreParts').onclick=()=>app.patch({off:[]});
   $('#noErrors').onclick=()=>app.patch({dx:0,dy:0,tilt:0,loss:0});
   for(const k of ['dx','dy','tilt','loss']){
     const el=$('#err-'+k);el.oninput=()=>{set(el.id,el.value);change(k,+el.value)};el.onchange=app.release
   }
   $$('#panels [data-part]').forEach(b=>b.onclick=()=>{
     const key=b.dataset.part;
     app.patch({off:Lab.on(app.s,key)?app.s.off.concat(key):app.s.off.filter(i=>i!==key)})
   });
   $('#scaleMode').onchange=e=>app.patch({magnify:+e.target.value});
   $('#carrier').onchange=e=>{v.track=+e.target.value;v.beam=true;viewChanged(false)};
   $$('#panels [data-view]').forEach(b=>b.onclick=()=>{
     const k=b.dataset.view;v[k]=!v[k];
     if(k==='single'){v.eye=0;v.beam=true;v.play=false;app.clock()}
     if(k==='cut')app.stage.load();
     if(k==='iso'&&v.iso)v.field=false;
     if(k==='probe'&&!v.probe)v.hover=false;
     viewChanged()
   });
   for(const k of ['explode','opacity','cutAz','cutEl','cutAt','track','eye','axis','plane','level','quantity']){
    const i=$('#'+k);
    i.oninput=()=>{
      const n=+i.value;
      v[k]=k==='track'?n-1:k==='quantity'?keys[n]:['explode','opacity','cutAt','level'].includes(k)?n/100:n;
      if(k==='track'||k==='eye')v.single=true;
      if(k==='axis')v.plane=0;
      viewChanged()
    }
   }
   for(let i=0;i<3;i++)$('#probe'+i).oninput=e=>{v.xyz[i]=+e.target.value;viewChanged(false)};
   $('#sampleSlice').onclick=()=>{v.xyz[v.axis]=app.m.center[v.axis]+v.plane;v.probe=true;viewChanged(false)};
   for(const [id,n] of [['begin',-1],['backstep',-.0125],['nextstep',.0125],['end',1]])$('#'+id).onclick=()=>{
    v.play=false;v.t=clamp(v.t+n);app.clock();app.stage.request();flight()
   };
   $('#pin').onclick=()=>app.pin();$('#unpin').onclick=app.unpin;$('#swap').onclick=app.swap;
   $('#sweep').onclick=()=>sweep();
   $('#sweepInput').onchange=()=>{$('#scanPlot').replaceChildren()};
   $('#errNote').textContent=spec.error||'偏心和倾角显示名义参考轴与装配轴的差异。仅对关联该轴的器件计算光路影响。正偏差按减弱激励或传递量演示。';
   $('#scaleNote').textContent=(spec.scaleNote||'模型按代表性几何尺寸绘制，教学放大突出微小结构与载体。')+'两种视图中的粒子点均为位置标记。';
   function viewChanged(updateSlice=true){app.stage.update();syncView();probe();if(updateSlice)planes();flight()}
   app.moveProbe=p=>{
     v.xyz=p.map((x,i)=>clamp(x,app.m.center[i]-R,app.m.center[i]+R));viewChanged(false)
   };
   $('.precision aside').scrollTop=0;
   selectTab('settings',false)
 }
 function syncView(){
   const {v,m}=app;
   Plots.preview(m,v,app.tab,app.ref);
   $$('[data-view]').forEach(b=>b.setAttribute('aria-pressed',!!v[b.dataset.view]));
   for(const k of ['explode','opacity','cutAt','level'])set(k,+(v[k]*100).toFixed(3));
   for(const k of ['cutAz','cutEl','axis','plane','eye'])set(k,v[k]);
   v.xyz.forEach((x,i)=>set('probe'+i,x));
   set('quantity',Object.keys(m.field(v.xyz)).indexOf(v.quantity));
   set('track',1+v.track);
   const dest=m.tracks[v.track]?.dest;
   const family=m.tracks.findIndex(r=>r.dest===dest);
   set('carrier',family);
   $('#carrier').closest('.control').hidden=$('#carrier').options.length<2;
   for(const [id,flag] of Object.entries({planeAngles:v.clip,trackPick:v.single&&m.tracks.length,sampling:v.probe,sliceContent:v.slice,equipotential:v.iso,refMore:app.ref}))$('#'+id).hidden=!flag;
   $('#spin').setAttribute('aria-pressed',v.spin);
   $('#pin').textContent=app.ref?'用当前机替换参照':'保留本机，开始对照';
   $('#model').classList.toggle('sampleCursor',v.probe);
   $('#stage').classList.toggle('onAxis',!!v.single&&v.eye===2)
 }
 function selectTab(tab,auto=true){
   const v=app.v;app.tab=tab;
   for(const b of $$('[data-tab]'))b.setAttribute('aria-pressed',b.dataset.tab===tab);
   $$('[data-tool]').forEach(el=>el.hidden=el.dataset.tool!==tab);
   $('aside').scrollTop=0;
   if(auto){
     if(tab==='survey'&&!v.slice&&!v.iso&&!v.probe){v.slice=true;app.stage.update()}
     if(tab==='tracking'&&!v.single&&app.m.tracks.length){v.single=true;v.beam=true;app.stage.update()}
     syncView();probe();planes();flight();app.stage.request();
     if(!motion.matches)$('[data-tool="'+tab+'"]').animate([{opacity:.76,transform:'translateY(3px)'},{opacity:1,transform:'none'}],{duration:190,easing:'cubic-bezier(.2,.78,.2,1)'});
     if(matchMedia('(max-width:760px)').matches&&scrollY>0)scrollTo(0,$('aside').getBoundingClientRect().top+scrollY-$('#stage').offsetHeight)
   }
 }
 function probe(){
  const {m,v}=app;if(!v.probe)return;
  const f=m.field(v.xyz);
  $('#sampleData').innerHTML=Object.entries(f).map(([k,q])=>Plots.row((m.fieldName[k]||k)+' '+k,fix(Survey.scalar(q),3)+' '+(m.fieldUnit[k]||''))+
   (Array.isArray(q)?'<p class="note">'+k+' (x, y, z)　'+q.map(t=>fix(t,3)).join('，')+'</p>':'')).join('')
 }
 function planes(){
   const {m,v}=app,over=$('#overlay'),parent=$('#sectionPlot');
   if(v.iso){
     const p=app.stage.current;
     $('#isoValue').textContent=p.layer.skin.children.length?'等值面 '+fix(p.level,3)+' '+(m.fieldUnit[v.quantity]||'')+' · 21³ 取样':'当前范围内没有穿越该值的表面。'
   }
   over.hidden=!v.slice||!!app.ref;parent.replaceChildren();
   if(!v.slice)return;
   if(m.drive)m.drive(m.sampleAt);
   const slice=Survey.section(m,v.axis,v.plane,33);
   const vals=slice.field.map(r=>r.map(f=>Survey.scalar(f[v.quantity])));
   const title='截面 · '+slice.hits.length+' 次穿越';
   const image=Plots.points(slice.hits,vals,slice.range,m.nm);
   if(!over.hidden){
    const small=document.createElement('small');small.textContent=title;
    const c=document.createElement('canvas');c.width=image.width;c.height=image.height;c.getContext('2d').drawImage(image,0,0);
    over.replaceChildren(small,c);over.onclick=()=>parent.querySelector('button').click()
   }
   const val=vals.flat().filter(Number.isFinite),label=m.fieldName[v.quantity]||v.quantity;
   Plots.tile(parent,title,image,!val.length?'截面位于场数据范围外。':'底色为'+label+'，'+fix(min(...val),3)+' 至 '+fix(max(...val),3)+' '+(m.fieldUnit[v.quantity]||'')+'。穿越点在短边内按坐标显示。')
 }
 function flight(){
   const {m,v}=app;
   if(!v.single||app.tab!=='tracking')return;
   const f=Survey.follow(m,v.track,v.t);if(!f)return;
   const labels=['X','Y','Z'];
   $('#flightData').innerHTML=labels.map((name,i)=>Plots.row(name,fix(f.u[i]*(m.nm||1),3)+(m.nm?' nm':' mm'))).join('')+
     Object.entries(f.fields).map(([k,x])=>Plots.row(m.fieldName[k]||k,fix(Survey.scalar(x),3)+' '+(m.fieldUnit[k]||''))).join('')+
     (f.r.energy?.length?Plots.row('动能',fix(f.r.energy[Math.round((f.r.energy.length-1)*v.t)],3)+' eV'):'')+
     (f.r.times?.length?Plots.row('飞行时间',fix(f.r.times[Math.round((f.r.times.length-1)*v.t)],3)+' ps'):'')+
     (f.speed!=null?Plots.row('速度',fix(f.speed/1e6,2)+' ×10⁶ m/s'):'')+
     f.forces.map(([name,q,type])=>Plots.row('<i class="highlight" style="background:'+Viewer.color(type,document.body.classList.contains('light'))+'"></i>'+name,fix(Lab.norm(q),5)+' pN')).join('')+
     Plots.row('终点',f.r.dest||'示意路径')+
     (v.force?'<p class="tip">金色箭头表示行进方向。'+(f.forces.length?'力箭头按当前各力模长的平方根缩放。':'路径未提供可求力的局部速度与场。')+'</p>':'')
 }
 function sweep(){
   const {m,s,spec}=app,key=spec.params[+$('#sweepInput').value],i=+$('#sweepY').value,label=m.values[i];
   const target=$('#scanPlot');target.replaceChildren();
   const points=Survey.scan(spec,s,key.key,i);
   const use=points.filter(p=>Number.isFinite(p[1]));
   if(!use.length){target.textContent='当前组合没有可比较的数值。';return}
   const name=x=>key.items?key.items[x]:x+' '+key.unit;
   const plot={series:[[label.label,points.map(p=>p[1])]],xlabel:name(key.lo)+' → '+name(key.hi),mark:(s[key.key]-key.lo)/(key.hi-key.lo)};
   Plots.tile(target,label.label+' '+label.unit,Plots.graph(plot),'固定其余条件 · '+points.length+' 个取样点');
   const info=document.createElement('p');info.className='tip';info.textContent='点击取样值带入对应参数。';target.append(info);
   const choices=document.createElement('div');choices.className='segments';
   points.forEach(([x,y])=>{
     const b=document.createElement('button');b.textContent=name(x)+' → '+(Number.isFinite(y)?fix(y,2):'无读数');
     b.onclick=()=>{app.patch({[key.key]:x});app.selectTab('settings')};choices.append(b)
   });
   target.append(choices)
 }
 function live(){
   const {m,s,spec,ref}=app;
   $('#undoBtn').disabled=false;
   for(const p of spec.params)if(p.visible)$('#d-'+p.key).closest('.control').hidden=!p.visible(s);
   $('#outputs').classList.add('updating');
   $('#livePlot').classList.add('waiting');
   Plots.values(m,ref);
   if(app.v.slice)planes()
 }
 function sync(){
   $('#outputs').classList.remove('updating');
   $('#livePlot').classList.remove('waiting');
   const {m,s,v,spec,ref}=app;
   const factor=m.nm||1,unit=m.nm?'nm':'mm';
   for(const key of ['probe0','probe1','probe2','plane']){
     const node=$('#'+key);node.dataset.unit=unit;node.dataset.u=factor;
     node.parentElement.querySelector('.bounds').innerHTML='<span>'+fix(+node.min*factor,2)+' '+unit+'</span><span>'+fix(+node.max*factor,2)+' '+unit+'</span>'
   }
   for(const p of spec.params){
     set('d-'+p.key,s[p.key]);$('#d-'+p.key).closest('.control').hidden=!!p.visible&&!p.visible(s)
   }
   for(const key of ['dx','dy','tilt','loss'])set('err-'+key,s[key]);
   set('scaleMode',s.magnify);
   const actual=spec.id==='assembly'?Complete.act(s):s;
   $$('[data-part]').forEach(b=>{
     b.setAttribute('aria-pressed',Lab.on(actual,b.dataset.part));
     b.disabled=spec.id==='assembly'&&Complete.elements.find(a=>a[0]===b.dataset.part)?.[3]>s.stage
   });
   if(spec.id==='assembly'){
     $('#axialControls').hidden=s.stage<4;
     $('#axialControls summary').textContent='镜筒内的部件位置'
   }
   $('#undoBtn').disabled=!app.previous;
   const input=$('#track');input.max=max(1,m.tracks.length);input.parentNode.querySelector('.bounds').lastChild.textContent=m.tracks.length;
   v.track=clamp(v.track,0,+input.max-1);
   const dests=new Map();
   m.tracks.forEach((r,i)=>{if(!dests.has(r.dest))dests.set(r.dest,i)});
   $('#carrier').replaceChildren(...Array.from(dests,([name,i])=>new Option(name||'独立标记',i)));
   $('#particles').innerHTML=Plots.tally(m);
   $('#timeInfo').textContent=m.tracks.length?(m.time+'。'+(m.timing||'逐条轨迹按路径采样顺序回放，时间已归一化。')+' 计数只统计本组示例路径。'):'当前没有可追踪的载体，检查激励或部件状态。';
   const options=$('#sweepInput').options;
   for(const [i,p] of spec.params.entries()){
     options[i].disabled=!!p.visible&&!p.visible(s)
   }
   if(options[$('#sweepInput').selectedIndex]?.disabled)$('#sweepInput').selectedIndex=[...options].findIndex(o=>!o.disabled);
   const nums=m.values.map((a,i)=>[a,i]).filter(([a])=>typeof a.value==='number');
   const previous=$('#sweepY')?.value;
   $('#scanChoice').innerHTML=menu('sweepY','观测量',nums.map(([a])=>a.label));
   Array.from($('#sweepY').options).forEach((o,j)=>o.value=nums[j][1]);
   if(nums.some(([,i])=>i===+previous))$('#sweepY').value=previous;
   $('#sweepY').onchange=()=>$('#scanPlot').replaceChildren();
   $('#sweep').disabled=!nums.length;
   $('#scanPlot').replaceChildren();
   if(ref){
     const changed=spec.params.filter(p=>s[p.key]!==ref.s[p.key]).map(p=>p.label);
     if(JSON.stringify(s.off)!==JSON.stringify(ref.s.off))changed.push('部件');
     if(['dx','dy','tilt','loss'].some(k=>s[k]!==ref.s[k]))changed.push('制造误差');
     $('#differences').textContent=changed.length?'差异　'+changed.join('、'):'两侧条件相同。'
   }
   Plots.results(m,ref);syncView();probe();planes();flight()
 }
 for(const b of $$('[data-tab]'))b.onclick=()=>selectTab(b.dataset.tab);
 return {mount,sync,syncView,selectTab,flight,fill,live}
}
