'use strict';

// 读数、公式和箭头都引用同一组局部坐标分量。
function createComponents(state, refresh) {
  const el=id=>document.getElementById(id);
  const rows={B:['磁场','mT','field'],v:['速度','10⁶ m/s','beam'],F:['磁力','pN','force']};
  const axes=['z','r','φ'], keys=Object.keys(rows), cells={};
  const modes=Array.from(document.querySelectorAll('[data-vector]'));
  let mode='auto', peak, active, currentLesson;
  for(const [key,[name,unit,style]] of Object.entries(rows)){
    const row=el('components').tBodies[0].insertRow();
    row.className=style;
    const head=document.createElement('th');
    head.scope='row';
    head.innerHTML=name+' '+key+'<small>'+unit+'</small>';
    row.append(head);
    axes.forEach((axis,j)=>{
      const cell=row.insertCell();
      cell.innerHTML='<span></span><i></i>';
      cells[key+j]={cell,key,j};
    });
  }
  modes.forEach(button=>button.onclick=()=>{
    const next=button.dataset.vector;
    mode=mode===next?'auto':next;
    modes.forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.vector===mode)));
    el('components').hidden=mode==='all';
    el('magnitudes').hidden=mode!=='all';
    if(!state.vectors)document.querySelector('[data-toggle=vectors]').click();
    refresh();
  });

  // 每行固定标尺，拖动时间轴时保持相同的参考值。
  function calibrate(series){
    peak=Object.fromEntries(keys.map(key=>[key,Math.max(...series.map(p=>Math.hypot(...p[key]))) ]));
  }
  const formulas={
    entry:'<b class="force">F<sub>φ</sub></b> = −e (<b class="beam">v<sub>z</sub></b> <b class="field">B<sub>r</sub></b> − v<sub>r</sub> B<sub>z</sub>)',
    focus:'<b class="force">F<sub>r</sub></b> = −e <b class="beam">v<sub>φ</sub></b> <b class="field">B<sub>z</sub></b>',
    drift:'dr / dt = <b class="beam">v<sub>r</sub></b>',
    parallel:'<b class="beam">v</b> ∥ <b class="field">B</b>　·　<b class="force">F</b> = 0',
    zero:'<b class="field">B</b> = 0　·　<b class="force">F</b> = 0',
    B:'<b class="field">B<sub>φ</sub></b> = 0',
    v:'<b class="beam">v</b>² = v<sub>z</sub>² + v<sub>r</sub>² + v<sub>φ</sub>²',
    F:'<b class="force">F<sub>z</sub></b> = +e <b class="beam">v<sub>φ</sub></b> <b class="field">B<sub>r</sub></b>',
    all:'<b class="force">F</b> = −e (<b class="beam">v</b> × <b class="field">B</b>)'
  };
  const lessons={
    B:'本模型中磁场只有轴向和径向分量。观察径向分量在中心两侧如何变号。',
    v:'径向速度为负时电子靠近光轴。磁力只改变速度方向，速率不变。',
    F:'轴向力也会变化。它与径向、环向力合成的磁力始终垂直于速度。',
    all:'箭头显示三个合矢量的方向。磁力同时垂直于速度和磁场。'
  };
  const links={
    entry:['B1','v0','F2'], focus:['B0','v2','F1'], drift:['v0','v1','v2'],
    parallel:['B0','v0','F0'],zero:['B0','v0','F0']
  };
  function lesson({B,v,F},z,near,hit) {
    if(hit)return ['撞到极靴','all','轨迹停在碰撞前。减小电流或入射偏移，再从入口观察。'];
    if(!state.amps)return ['匀速直行','zero','电流为零，电子保持原来的速度和方向。'];
    if(!state.offset)return ['沿光轴直行','parallel','轴上没有径向磁场，电子沿磁场方向入射，始终没有横向速度。'];
    if(near)return ['最近轴点','drift','电子最靠近光轴。观察前后两步，径向速度从负变正，离轴距离先减后增。'];
    if(z<-.5 && F[2]>0 && B[1]<0){
      return z < -3
        ? ['平行入射','entry','起初速度沿 +z，平行的轴向磁场不会令它偏转。留意逐渐增强的径向磁场。']
        : ['开始绕轴','entry','电子沿 +z 入射，径向磁场朝内。负电荷受到沿 +φ 的力分量，开始绕轴。'];
    }
    if(z<.95 && F[1]<0 && v[2]>0){
      return ['向内偏转','focus',F[2]<0
        ? '环向力已反向，环向速度仍为正。轴向磁场使转动中的电子受到向内的力。'
        : '已有的环向速度与轴向磁场作用，产生向内的径向力。两个过程同时发生。'];
    }
    if(z>=.95 && z<2.8 && F[2]<0 && v[2]>0 && v[1]<0){
      return ['离开强场','entry','环向力反向，阻碍绕轴运动。径向速度仍为负，电子继续靠近光轴。'];
    }
    if(v[1]>0)return ['远离光轴','drift','径向速度为正，离轴距离 r 增大。俯视图中亮点正在远离圆心。'];
    if(v[1]<0)return ['靠近光轴','drift','径向速度为负，离轴距离 r 减小。即使磁力减弱，电子也能继续靠近光轴。'];
    return ['沿轴入射','drift','径向速度为零，此刻离轴距离没有变化。'];
  }
  function signed(value){
    if(Math.abs(value)<1e-10)return '0';
    const n=Math.abs(value),sign=value<0?'−':'+';
    if(n<.0005)return sign+n.toExponential(0).replace('-', '−');
    return sign+n.toFixed(n>=99.995?1:n>=9.9995?2:3);
  }
  function update(local,z,near,hit){
    const [phase,formula,description]=lesson(local,z,near,hit);
    const auto=mode==='auto'||!state.offset||!state.amps||hit;
    const key=auto?formula:mode;
    const signature=phase+key+description;
    if(currentLesson!==signature){
      currentLesson=signature;
      el('flightStatus').textContent=phase;
      el('equation').innerHTML=formulas[key];
      el('explain').textContent=auto?description:lessons[mode];
      enter(el('lesson'),[{opacity:.55,transform:'translateY(3px)'},{opacity:1,transform:'none'}],175);
    }
    active=mode==='auto'?links[formula]:mode==='all'?null:axes.map((_,i)=>mode+i);
    if(mode==='all')return;
    for(const [id,{key,j,cell}] of Object.entries(cells)){
      const value=local[key][j], label=signed(value);
      if(cell.firstChild.textContent!==label)cell.firstChild.textContent=label;
      cell.classList.toggle('lit',!!active?.includes(id));
      const ratio=peak[key]?value/peak[key]:0;
      cell.lastChild.style.transform='scaleX('+ratio+')';
    }
  }
  function draw(arrow,point,local){
    const groups=['magnetic','velocity','lorentz'];
    if(!active){
      const vectors=[point.field,point.velocity,point.force];
      keys.forEach((key,i)=>arrow(groups[i],vectors[i],[1,.67,.87][i],i===1?-1:1,key,rows[key][2]));
      return;
    }
    active.forEach((id,i)=>{
      const {key,j}=cells[id], value=local[key][j];
      const direction=local.basis[j].map(x=>x*value);
      // 微弱分量逐渐缩短，避免在过零时突然翻向。
      const scale=peak[key]?Math.min(1,Math.sqrt(Math.abs(value)/peak[key]*16)):0;
      const parallel=active[0]==='B0' && active[1]==='v0';
      const length=parallel&&key==='v'?.66:j===0?1:1.13;
      const side=j===0 && !(parallel&&key==='B')?-1:1;
      arrow(groups[i],direction,scale*length,side,key+axes[j],rows[key][2]);
    });
  }
  return {calibrate,update,draw};
}
