'use strict';

const abLessons={
  sphere:{
    name:'球差',english:'Spherical aberration',strength:'球差强度',key:['内圈电子','外圈电子'],
    cause:'同样的能量，穿过物镜外圈的电子偏转更强，先在光轴上会聚。',
    look:'先看外圈焦点，再切到内圈。两组电子在不同高度交叉，调到束斑最小时仍有散开的电子。',
    stops:['外圈聚焦','最小束斑','内圈聚焦'],at:[.97**2,2/3,.38**2],
    detail:'同一能量下，外圈电子比内圈更早穿过光轴。横向偏差随入射半径的三次方增大。三维图突出三圈代表射线，束斑统计整个圆瞳。最小束斑按相对质心的均方根半径确定。'
  },
  energy:{
    name:'色差',english:'Chromatic aberration',strength:'能量展宽',key:['高能电子','低能电子','中能电子'],
    cause:'同一个物镜中，低能电子偏转更强，高能电子偏转较弱，三组电子的焦点沿光轴分开。',
    look:'依次让三档能量聚焦。观察另外两档如何在束斑周围形成光晕，再把能量展宽调到零。',
    stops:['低能聚焦','中能聚焦','高能聚焦'],at:[1,0,-1],
    detail:'能量较高的电子动量更大，在相同磁场中转向更少。模型用等权的高、中、低三档能量近似能谱。轨迹颜色只区分能量分组。实际色差随相对能量展宽增大而增大。'
  },
  astig:{
    name:'像散',english:'Astigmatism',strength:'像散强度',key:['偏 Y 入射','偏 X 入射'],
    cause:'物镜在 X、Y 两个方向上的聚焦能力不同。一束电子会先后收缩成两条互相垂直的焦线。',
    look:'切换 X 向聚焦和 Y 向聚焦。一个方向最窄时，另一方向仍拉长。越过中间焦面，拉长方向转过 90°。',
    stops:['X 向聚焦','中间焦面','Y 向聚焦'],at:[1,0,-1],
    detail:'这里展示物镜不对称造成的两重像散。两个主方向的离焦量一正一负。X 向聚焦时横向宽度最小，焦线沿 Y 延伸。中间焦面的束斑接近圆形，仍有残余展宽。减小像散强度可模拟校正。'
  },
  coma:{
    name:'彗差',english:'Coma',strength:'彗差强度',key:['内圈电子','外圈电子'],
    cause:'离轴扫描时，电子穿过瞳孔的位置和方向会影响偏转，外圈电子在束斑一侧展开。',
    look:'在模拟图上从左向右拖动观察点。中心处拖尾消失，越过中心后拖尾换向。图中点目标的拖尾与束斑方向相反。',
    detail:'本例展示随扫描位置变化的离轴彗差。横向误差随场高和孔径半径的平方增大，扣除了圆瞳平均位移。扫描图按指令位置记录信号，探针尾部可提前扫到一个亮点，所以点像与探针分布存在方向反转。'
  },
  curve:{
    name:'场曲',english:'Field curvature',strength:'场曲强度',key:['内圈电子','外圈电子','最佳焦面'],
    cause:'不同扫描位置的最佳聚焦高度不同。蓝色网格标出弯曲的最佳焦面，样品表面保持平坦。',
    look:'中心清晰时选择右上角，再向右调焦。角落逐渐清晰，中心却会变模糊。观察蓝色焦面与样品相交的位置。',
    detail:'模型中的焦点偏移随扫描半径的平方增大。每个位置都能单独聚焦，却需要不同的调焦量。蓝色曲面表示各束在自由传播时的焦点集合，包含样品下方的外推位置。'
  },
  distort:{
    name:'畸变',english:'Distortion',strength:'畸变强度',key:['内圈电子','外圈电子','落点网格'],
    cause:'扫描电流与落点位置之间存在非线性。束斑仍可很小，实际位置却偏离了指令位置。',
    look:'选择右上角，再切换桶形和枕形。白色十字是指令位置，蓝网格是实际落点。对比点阵的行列如何弯曲。',
    detail:'横向偏移沿径向，随扫描半径的三次方变化。图像在指令坐标上显示，因此实际向外扩张的扫描网格会让样品图案向内收缩。畸变强度只改变位置映射，单独改变调焦量才会同时改变清晰度。'
  }
};

function aberrationLayout(root,w,h){
  const stacked=w<655||h<495;
  const mobile=matchMedia('(max-width:760px)').matches;
  const size=stacked?Math.min(216,(w-40)/2,Math.max(136,h*.26)):Math.min(300,w*.266,(h-192)*.62);
  const width=stacked?w:w-size-30;
  const top=mobile?121:Math.min(86,h*.12);
  const bottom=h-(stacked?size*.75+(mobile?210:237):119);
  root.classList.toggle('ab-stacked',stacked);
  root.style.setProperty('--ab-size',size+'px');
  root.style.setProperty('--ab-center',width*.5+'px');
  return {width,top,bottom,scale:Math.max(1,Math.min((bottom-top)/27.6,width/28.5))};
}

function createAberrations(state){
  const $=selector=>document.querySelector(selector),$$=selector=>[...document.querySelectorAll(selector)];
  const image=createAberrationImage($('#abImage')),comparison=$('#abComparison');
  const zoomed=$$('#abComparison canvas').map(createAberrationImage);
  const stops=$$('#abFocusStops button'),aim=$('#abAim'),box=$('#abImageBox');
  const compact=matchMedia('(max-width:760px)');
  function placeChoices(){
    if(compact.matches)$('#stage').insertBefore($('#abChoices'),$('#abMonitor'));
    else $('#abIntro').prepend($('#abChoices'));
  }
  placeChoices();compact.addEventListener('change',placeChoices);
  let playing=0,elapsed=0,last=0,lesson,pointKey='',slicing=false,paused=false;
  function stop(hold=false){
    paused=hold&&playing!==0&&!slicing;
    cancelAnimationFrame(playing);playing=0;last=0;
    slicing=false;pressed($('#abSlicePlay'),false);icon($('#abSlicePlay i'),'play');
    accessible('#abSlicePlay','从物镜向样品移动观察截面');
    pressed($('#abDemo'),false);
    icon($('#abDemo i'),'play');
    $('#abDemo span').textContent=paused?'继续演示':aberrationOptics.offAxis(state.abKind)?'演示离轴扫描':'演示调焦';
  }
  function change(values){
    stop();resetUndo();Object.assign(state,values);render();
  }
  function load({model,spot}){
    const info=abLessons[model.kind],varied=aberrationOptics.offAxis(model.kind);
    $('#title').textContent=info.name;$('#subtitle').textContent=info.english;
    if(lesson!==info){
      lesson=info;
      $('#abCause').textContent=info.cause;
      $('#abExplain').textContent=info.look;
      $('#abFunnels').hidden=!['sphere','astig','energy','coma'].includes(model.kind);
      $$('#abKey span').forEach((el,i)=>{el.hidden=!info.key[i];el.textContent=info.key[i]||''});
      if(info.stops)stops.forEach((b,i)=>b.textContent=info.stops[i]);
      stop();
    }
    $$('[data-ab]').forEach(b=>pressed(b,b.dataset.ab===state.abKind));
    $$('[data-ab-view]').forEach(b=>pressed(b,(b.dataset.abView==='ideal')===state.abIdeal));
    $$('[data-specimen]').forEach(b=>pressed(b,b.dataset.specimen===state.abSpecimen));
    $$('[data-warp]').forEach(b=>pressed(b,(b.dataset.warp==='pin')===state.abPin));
    $('#abWarp').hidden=state.abKind!=='distort';
    $('#abFocusStops').hidden=varied;$('#abFields').hidden=!varied;
    $('#abAdjust').hidden=state.abIdeal;
    $('label[for=abStrength]').textContent=info.strength;
    for(const key of ['abStrength','abFocus']){
      $('#'+key).value=state[key];syncRange(key);
      $('#'+key).disabled=state.abIdeal;
    }
    if(info.at)stops.forEach((b,i)=>{
      b.toggleAttribute('aria-current',state.abFocus===stopFocus(i));
    });
    const unit=paintAberrationSpot($('#abSpot'),spot);
    $('#abPlane').value=state.abPlane;
    $('#abPlane').style.setProperty('--fill',state.abPlane+'%');
    $('#abSection').textContent=spot.t<1?'截面 '+state.abPlane+'%':'束斑俯视';
    $('#abPlane').setAttribute('aria-valuetext',spot.t===1?'样品面':state.abPlane+'%');
    $('#abScale').textContent='每圈 '+Math.round(unit*100)+'%';
    const warp=state.abKind==='distort'&&spot.t===1;
    $('#abMetric').textContent=warp?'束心偏移':'均方根半径';
    $('#abValue').textContent=((warp?spot.shift:spot.rms)*100).toFixed(1)+'%';
    image.load(model,state.abSpecimen);
    aim.hidden=!varied;
    if(varied){
      box.tabIndex=0;box.setAttribute('role','group');
      box.setAttribute('aria-label','拖动或使用方向键移动观察点，Home 回中心');
    }else{
      for(const attr of ['tabindex','role','aria-label'])box.removeAttribute(attr);
    }
    box.classList.toggle('selectable',varied);
    if(varied){
      aim.style.left=50*(1+model.x)+'%';
      aim.style.top=50*(1+model.y/.75)+'%';
    }
    const label=state.abIdeal?'理想聚焦':varied?'拖动十字选点':'全视场';
    $('#abImageNote').textContent=(state.abSpecimen==='array'?'点阵':'微球')+' · '+label;
    $('#abSpot').setAttribute('aria-label',info.name+'，'+$('#abSection').textContent+'，'+$('#abMetric').textContent+'为半幅宽的 '+$('#abValue').textContent);
    const next=[model.x,model.y].join(',');
    if(next!==pointKey){
      pointKey=next;
      $$('[data-ab-point]').forEach(b=>pressed(b,positions[b.dataset.abPoint].join(',')===next));
    }
  }
  const positions={center:[0,0],edge:[.92,0],corner:[.92,-.67]};
  function stopFocus(i){
    return Math.round(aberrationOptics.scales[state.abKind]*state.abStrength*lesson.at[i]/aberrationOptics.focusScale);
  }
  stops.forEach((b,i)=>b.onclick=()=>change({abFocus:stopFocus(i)}));
  $$('[data-ab-point]').forEach(b=>b.onclick=()=>{
    const [abX,abY]=positions[b.dataset.abPoint];change({abX,abY});
  });
  $$('[data-ab]').forEach(b=>b.onclick=()=>{
    if(state.abKind===b.dataset.ab)return;
    change({abKind:b.dataset.ab,abIdeal:false,abFocus:0,abPlane:100,abX:.82,abY:0,abStrength:state.abStrength||85});
    enter($('#abIntro'));enter($('#abDetails'));enter($('.heading'));
  });
  $$('[data-ab-view]').forEach(b=>b.onclick=()=>change({abIdeal:b.dataset.abView==='ideal'}));
  $$('[data-specimen]').forEach(b=>b.onclick=()=>change({abSpecimen:b.dataset.specimen}));
  $$('[data-warp]').forEach(b=>b.onclick=()=>change({abPin:b.dataset.warp==='pin',abIdeal:false}));
  function selectPoint(event){
    const r=box.getBoundingClientRect(),clamp=t=>Math.max(-1,Math.min(1,t));
    change({abX:clamp(2*(event.clientX-r.left)/r.width-1),abY:.75*clamp(2*(event.clientY-r.top)/r.height-1)});
  }
  box.onpointerdown=e=>{
    if(e.button!==0||aim.hidden)return;
    box.setPointerCapture(e.pointerId);selectPoint(e);
  };
  box.onpointermove=e=>{if(box.hasPointerCapture(e.pointerId))selectPoint(e)};
  box.onkeydown=e=>{
    const delta={ArrowLeft:[-.05,0],ArrowRight:[.05,0],ArrowUp:[0,-.05],ArrowDown:[0,.05],Home:[-state.abX,-state.abY]}[e.key];
    if(!delta)return;
    e.preventDefault();
    change({abX:Math.max(-1,Math.min(1,state.abX+delta[0])),abY:Math.max(-.75,Math.min(.75,state.abY+delta[1]))});
  };
  function advance(now){
    if(state.mode!=='aberration'||!state.beam||!state.play||document.hidden)return stop(true);
    const dt=last?now-last:0;
    if(!last||dt>=32){
      elapsed+=Math.min(dt,80)*state.speed/1000;last=now;
      const t=Math.min(1,elapsed/8);
      if(slicing)state.abPlane=Math.round(100*t);
      else if(aberrationOptics.offAxis(state.abKind)){
        state.abX=-.94*Math.cos(Math.PI*t);state.abY=0;
      }else state.abFocus=Math.round(-100*Math.cos(Math.PI*t));
      render();
      if(t===1)return stop();
    }
    playing=requestAnimationFrame(advance);
  }
  $('#abDemo').onclick=()=>{
    if(playing&&!slicing)return stop(true);
    if(!paused)elapsed=0;
    stop();resetUndo();state.play=state.beam=true;state.abPlane=100;
    pressed($('#abDemo'),true);icon($('#abDemo i'),'pause');
    $('#abDemo span').textContent='暂停演示';
    playing=requestAnimationFrame(advance);
  };
  $('#abPlane').oninput=e=>change({abPlane:Number(e.target.value),beam:true});
  $('#abEnd').onclick=()=>change({abPlane:100});
  $('#abSlicePlay').onclick=()=>{
    if(slicing)return stop();
    stop();resetUndo();state.play=state.beam=true;slicing=true;
    elapsed=state.abPlane===100?0:state.abPlane*.08;
    pressed($('#abSlicePlay'),true);icon($('#abSlicePlay i'),'pause');
    accessible('#abSlicePlay','暂停移动观察截面');
    playing=requestAnimationFrame(advance);
  };
  $('#abEnlarge').onclick=()=>{
    stop();
    $('#abActual').textContent=lesson.name+' · 当前参数';
    zoomed.forEach((viewer,i)=>viewer.load(aberrationOptics.settings(state,i===0),state.abSpecimen));
    comparison.showModal();enter(comparison);
  };
  $('#abClose').onclick=()=>comparison.close();
  comparison.onclose=()=>zoomed.forEach(v=>v.cancel());
  const funnels=$('#funnelDialog'),frame=funnels.querySelector('iframe'),link=funnels.querySelector('a');
  function setPair(kind){
    $('#funnelTitle').textContent=kind==='coma'?'色差与彗差 · 漏斗对比':'球差与像散 · 漏斗对比';
    link.hash=kind;
  }
  $('#abFunnels').onclick=()=>{
    stop(true);
    link.search=state.light?'light':'dark';
    setPair(['energy','coma'].includes(state.abKind)?'coma':'astig');
    frame.src=link.href;
    funnels.showModal();enter(funnels);
  };
  $('#funnelClose').onclick=()=>funnels.close();
  window.addEventListener('message',event=>{
    if(!funnels.open||event.source!==frame.contentWindow)return;
    if(event.data==='sem-lab:close-funnels')funnels.close();
    if(event.data==='sem-lab:coma')setPair('coma');
    if(event.data==='sem-lab:astig')setPair('astig');
  });
  funnels.onclose=()=>frame.removeAttribute('src');
  function guide(){
    return '<h3>'+lesson.name+'是怎样产生的？</h3><p>'+lesson.detail+'</p>'+
      '<h4>从电子到图像</h4><p>彩色线是代表射线，光点沿束路慢放。理想轨迹用虚线表示。束斑图统计不同入射位置的电子在样品上的落点，中心方框是扫描指令位置。每圈刻度和读数以视场半幅宽为 100%。均方根半径衡量落点相对束心的分散程度，束心偏移衡量束心到指令位置的距离。</p>'+
      '<p>拖动束斑图下方的滑块，或点左侧播放键，从物镜主平面沿束路下移截面。蓝色圆盘标出取样位置，截面图以理想主射线为中心。刻度随束宽变化，比较大小请看半径读数。点「样品面」直接查看最终束斑。移动截面时，成像始终取自样品面。</p>'+
      '<p>每个像素都按该处的电子落点，在参考样品上取灰度平均。点「对比」可并排观察理想聚焦与当前参数。彗差、场曲和畸变支持在成像图上拖动十字，改变三维束路对应的观察点。</p>'+
      '<h4>模型范围</h4><p>这是归一化的几何电子光学模型，单独放大每种像差。强度和调焦量都是相对演示量。物镜附近用平滑的方向变化连接入射线和出射线。色差用三档能量，像散取两条正交主轴。模拟图省略衍射、样品相互作用与探测器噪声。</p>';
  }
  function leave(){
    stop();
    image.cancel();
    $('#stage').classList.remove('ab-stacked');
  }
  return {load,stop,guide,leave};
}
