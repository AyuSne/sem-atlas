'use strict';
const lensLessons=(()=>{
  const E=lensExperiment,{length}=saddleField;
  const baseline={radial:true,axial:true,entry:true,exitField:true,positive:false,kick:0,uniform:false};
  const defaults={...baseline,lesson:-1,tool:1,part:0,assembly:0,followLine:false,flux:2,az:0,
    vz:1,vr:-.55,vt:.85,stage:4,hand:false,cam:0,basis:false,rate:1,chart:0,combine:false};
  const chapters=[
    ['一 · 圆环生磁',0,{element:true,turns:1,probe:2,offset:1}],
    ['一 · 多匝叠加',0,{turns:12,contributions:true}],
    ['二 · 先看裸线圈',1,{kind:0}],
    ['二 · 装上回磁路径',1,{kind:1}],
    ['二 · 让磁通穿过气隙',1,{kind:2,followLine:true}],
    ['三 · 认识柱坐标',2,{tool:0,step:260}],
    ['四 · 断电直行',2,{tool:2,amps:0,step:180}],
    ['四 · 均匀轴向场',2,{tool:2,uniform:true,step:230}],
    ['四 · 入口起旋',2,{step:260,pair:1,closeUp:true}],
    ['四 · 向内聚焦',2,{step:290,pair:4,closeUp:true}],
    ['四 · 出口减旋',2,{step:330,pair:1}],
    ['四 · 惯性会聚',2,{step:370,pair:6,drift:true}],
    ['四 · 穿过最近轴点',2,{step:475,tool:3,chart:3,closeUp:false}],
    ['五 · 去掉径向场',2,{tool:2,radial:false,step:370}],
    ['五 · 反转电流',3,{}],
    ['六 · 五个入射半径',4,{}],
    ['六 · 移动样品面',5,{}]
  ];
  const names=['vz × Bz','vz × Br','vr × Bz','vr × Br','vφ × Bz','vφ × Br','v × B'];
  const terms=['① 平行 · 0','② 环向力','③ 环向力','④ 平行 · 0','⑤ 径向力','⑥ 轴向力'];
  const metrics=[['Bz','Br','Bφ'],['vz','vr','vφ'],['Fz','Fr','Fφ'],['r','φ','夹角'],['速率','动能','夹角']];
  const presets=[[1,0,0],[0,-.7,0],[0,0,1],[1,0,1],[1,-.65,0],[1,-.55,.85]];
  function training(s,t){
    // 无量纲运动学：r 随时间线性变化，方位角为 vφ/r 的时间积分。
    const r=4+4*s.vr*t,a=s.vr?s.vt/s.vr*Math.log(r/4):s.vt*t;
    return [r*Math.cos(a),r*Math.sin(a),4*s.vz*(t-.5)];
  }
  function profile(beam,kv){
    let last=0,phi=0;
    return Array.from({length:beam.rays[0].count},(_,i)=>{
      const p=E.particle(beam,i,kv),a=Math.atan2(p.position[1],p.position[0]);
      phi+=Math.atan2(Math.sin(a-last),Math.cos(a-last));last=a;
      return [p.B,p.v,p.F,[p.r,phi*180/Math.PI,p.angle],[p.speed,kv,p.angle]];
    });
  }
  function chart(canvas,s,d,c){
    const rows=d.profile,idx=s.chart,w=canvas.clientWidth,h=canvas.clientHeight,g=canvas.getContext('2d');
    canvas.width=w*2;canvas.height=h*2;g.scale(2,2);
    const X=i=>8+(w-16)*i/E.steps;
    g.font='12px system-ui';
    for(let j=0;j<3;j++){
      const data=rows.map(row=>row[idx][j]),top=j*h/3,mid=top+h/5;
      const peak=Math.max(1e-10,...data.map(Math.abs)),value=data[s.step];
      g.strokeStyle=c.soft;g.setLineDash([2,4]);g.beginPath();g.moveTo(8,mid);g.lineTo(w-8,mid);g.stroke();
      g.setLineDash([]);g.strokeStyle=g.fillStyle=c.series[j];
      const unit=['mT',' ×10⁶ m/s','pN',['mm','°','°'][j],[' ×10⁶ m/s','keV','°'][j]][idx];
      g.fillText(metrics[idx][j]+'  '+(value===null?'无定义':value.toFixed(idx===2?4:2)+' '+unit),8,top+12);
      g.beginPath();data.forEach((v,i)=>{if(v!==null)g.lineTo(X(i),mid-v/peak*(h/7-9))});g.stroke();
    }
    g.strokeStyle=c.ink;g.beginPath();g.moveTo(X(s.step),0);g.lineTo(X(s.step),h);g.stroke();
  }
  function controls(s,btn,group,slider,progress,drive,voltage){
    const flags=(items)=>'<div class="ll-options">'+items.map(([k,n])=>btn(k,n)).join('')+'</div>';
    let html=group('tool',['柱坐标','叉乘','条件对照','分析仪']);
    if(!s.tool)return html+'<div class="ll-presets">'+['仅轴向','仅径向','仅环向','等径螺旋','直线会聚','三者合成'].map((n,i)=>btn('motionPreset',n,i)).join('')+'</div>'+
      slider('vz','轴向速度',0,1,.05,'')+slider('vr','径向速度',-.9,.5,.05,'')+slider('vt','环向速度',-2,2,.05,'')+
      slider('step','运动进度',0,580,1,'%')+group('move',['起点','后退','播放','前进']);
    html+=group('milestone',['轴上','入口','中心','出口','最近轴'])+progress;
    if(s.tool===1){
      html+='<div class="ll-matrix"><b>v × B</b><b>轴向 Bz</b><b>径向 Br</b>'+
       ['轴向 vz','径向 vr','环向 vφ'].map((n,j)=>'<b>'+n+'</b>'+terms.slice(j*2,j*2+2).map((v,i)=>btn('pair',v,j*2+i)).join('')).join('')+'</div>'+
       '<div class="ll-options">'+btn('pair','总受力',6)+btn('combine','首尾合成')+btn('hand','右手辅助')+'</div>'+
       group('stage',['速度','磁场','平面','叉乘','受力'])+btn('reveal','逐步演示叉乘');
    }
    if(s.tool===2)html+=flags([['radial','Br'],['axial','Bz'],['entry','入口半场'],['exitField','出口半场']])+
      flags([['positive','等质量正电荷'],['uniform','均匀场'],['invert','反向通电']])+slider('kick','初始环向倾角',-50,50,1,' mrad')+btn('normal','恢复完整场');
    if(s.tool===3)html+=group('chart',['磁场','速度','力','位置','能量'])+group('tempo',['0.1×','0.5×','1×','2×']);
    return html+'<details><summary>入射与透镜参数</summary>'+slider('radius','入射半径',0,1.15,.01,' mm')+drive+voltage+'</details>';
  }
  function explain(s,d,row,caption){
    const p=d.particle,pair=p.pairs[s.combine?6:s.pair];
    if(!s.tool){
      const [x,y,z]=training(s,s.step/E.steps);
      return [row('离轴距离',Math.hypot(x,y).toFixed(2))+row('轴向位置',z.toFixed(2)),
        caption('让三个方向跟着电子走','蓝色 z 沿轴，红色 r 指向径向外侧，青色 φ 沿圆周切线。橙色为合速度。切换预设并播放，观察虚线半径。','运动学示意 · 位置与速度均为相对单位，三个箭头为局部正方向。'),'运动学预设独立于电磁场。'];
    }
    const name=names[s.pair],angle=p.angle===null?'无定义':p.angle.toFixed(1)+'°';
    const info=row('离轴 r · 夹角',p.r.toFixed(3)+' mm · '+angle)+row('Br / Bz · mT',p.B[1].toFixed(2)+' / '+p.B[0].toFixed(2))+
      row('vr / vφ · 10⁶ m/s',p.v[1].toFixed(2)+' / '+p.v[2].toFixed(2));
    const label='橙色速度 · 青色磁场 · 蓝虚线为右手叉乘 · 红色力。⊙ 朝你，⊗ 远离你。';
    if(s.tool===2){
      const ref=d.reference.rays[0],i=Math.min(s.step,ref.count-1);
      return [info+row('原轨迹 r · 同一高度',i===s.step?E.radius(ref,i).toFixed(3)+' mm':'已截获'),
        caption('数学对照 · '+(s.positive?'正电荷':'电子'),!s.amps?'断电，电子沿入射方向直行。':!s.axial&&!s.radial?'两个场分量都已关闭，观察惯性直线运动。':s.uniform?'均匀轴向场中，平行入射时磁力为零。尝试加一点环向倾角。':s.kick?'初始速度已有环向分量。与灰色虚线的平行入射电子比较落点。':s.positive?'电荷变号，绕轴转向也改变。俯视比较灰色的负电子轨迹。':!s.radial?'只留轴向场时，平行入射的电子不会起旋，也不会向内会聚。':'灰色虚线为相同电流、平行入射的完整透镜。关掉 Br，观察电子还会不会起旋。','分量开关人为改变计算场，入口、出口分别对应 z < 0 和 z ≥ 0。组合条件可能不满足真实磁场约束。'),label];
    }
    if(s.tool===3)return [info+row('Fr · pN',p.F[1].toFixed(4)),caption('拖动曲线，定位同一颗电子','每行按自身峰值缩放，虚线表示零。比较各分量的方向和先后顺序。磁力垂直于速度，动能保持不变。','横轴从入口到出口，按 z 等距采样。φ 在穿轴附近会快速变化。'),'按左右键逐点移动，夹角取总速度与总磁场之间的角度。'];
    const texts=['同向或反向的两个轴向分量叉乘为零。','入口处的径向场使平行入射的离轴电子开始旋转。','径向运动也会与轴向场作用，贡献另一项环向力。','两个径向分量共线，叉乘为零。','已有的环向速度与轴向磁场作用，产生径向力。','环向速度与径向场也会改变轴向速度。','合力垂直于总速度。速度方向改变，速率保持不变。'];
    const isZero=length(pair.product)<1e-8;
    const note=!s.amps?'断电后磁场为零，电子沿入射方向直行。':s.combine?'按编号看各项怎样相加。② 和 ③ 都作用在环向，可能同向增强，也可能反向抵消。':!s.radius?'轴上直射时，速度与磁场共线，合力为零。点「入口」观察离轴电子。':s.drift?'白虚线沿当前位置的切线延伸。离开强场后，电子仍有向内的速度。':d.focus&&s.step>=d.focus.i-1?'对比最近轴点前后，vr 由负变正，r 先减后增。':texts[s.pair];
    return [info+row('所选力 / 合力 · pN',length(pair.force).toFixed(4)+' / '+length(p.force).toFixed(4)),
      caption(s.combine?'六项合成 · Σ Fᵢ = −e (v × B)':'−e ('+name+')'+(isZero?' · 零力':''),note,s.hand?'食指沿 v，中指沿 B 的垂直分量，拇指沿 v × B。电子的力与拇指反向。':label),
      s.combine?'各项按同一比例首尾相接，红箭头为总和。':'切换分量只改变显示。箭头表示方向，平行四边形由两个单位向量张成。'];
  }
  return {baseline,defaults,chapters,names,metrics,training,profile,chart,controls,explain,presets};
})();
