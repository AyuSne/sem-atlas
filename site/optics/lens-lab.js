'use strict';
(()=>{
  const E=lensExperiment,titles=['单匝与多匝','磁轭与极靴','聚焦叉乘','反转电流','多半径','亲手调焦'];
  const structures=['裸线圈','仅加磁轭','磁轭＋极靴'];
  const L=lensLessons;
  const initial={...L.defaults,fluxPhase:0,tab:1,kind:2,amps:2,kv:15,gap:2.4,bore:3.2,turns:1,azimuth:0,offset:0,probe:0,
    radius:.88,step:260,pair:0,hoverPair:null,sample:490,element:true,contributions:true,kit:true,lines:true,leak:true,arrows:false,
    closeUp:false,drift:false,challenge:false,yaw:.35,pitch:.32,zoom:1};
  const s={...initial};
  const lab=document.createElement('dialog');
  lab.id='lensLab';lab.setAttribute('aria-label','螺线管与电磁透镜实验');
  const q=selector=>lab.querySelector(selector);
  const num=(v,n=2)=>Number(v.toFixed(n)).toFixed(n);
  const btn=(k,label,n=0)=>'<button data-act="'+k+'" data-v="'+n+'">'+label+'</button>';
  const choices=(k,labels)=>'<div class="ll-options">'+labels.map((name,i)=>btn(k,name,i)).join('')+'</div>';
  const slider=(k,name,min,max,step,unit)=>'<label><span>'+name+'<output></output></span><input type="range" aria-label="'+name+'" data-var="'+k+'" min="'+min+'" max="'+max+'" step="'+step+'" data-unit="'+unit+'"></label>';
  lab.innerHTML='<div class="ll-head"><strong>磁透镜实验室</strong>'+btn('guide','引导学习')+choices('tab',titles)+
    '<div class="ll-options">'+btn('reset','复位')+btn('exit','返回 ×')+'</div></div>'+
    '<div class="ll-guide" hidden>'+btn('previous','上一步')+'<select aria-label="选择学习阶段"></select>'+btn('next','下一步')+btn('auto','连续演示')+'</div>'+
    '<div class="ll-body"><div class="ll-main">'+choices('view',['立体','正视','俯视','−','＋'])+
    '<div class="ll-stage"><canvas aria-label="线圈、电子轨迹和三维向量"></canvas></div>'+
    '<canvas class="ll-photo" aria-label="模拟样品图像"></canvas>'+
    '<div class="ll-bottom"><div class="ll-explain"></div><div class="ll-inset"><b></b><canvas></canvas></div></div></div>'+
    '<div class="ll-side"><div class="ll-controls"></div><div class="ll-read"></div>'+
    '<div class="ll-chart"><b></b><canvas></canvas></div><div class="ll-note"></div></div></div>';
  document.body.append(lab);
  q('select').innerHTML=L.chapters.map(([title],i)=>'<option value="'+i+'">'+(i+1)+' / '+L.chapters.length+'　'+title+'</option>').join('');
  q('select').onchange=e=>{auto=false;lesson(+e.target.value)};
  let reveal=0,travel=0,auto=false,deadline=0;
  const canvas=q('.ll-chart canvas');
  canvas.tabIndex=0;
  canvas.setAttribute('aria-label','拖动或用方向键移动观察位置');
  function seek(fraction){
    const f=Math.min(1,Math.max(0,fraction));
    playing=false;auto=false;travel=0;
    if(s.tab<2)s.probe=Math.max(-14,Math.min(14,Math.round((29*f-14.5)*10)/10));
    else if(s.tab<4)s.step=Math.round(E.steps*f);
    else s.sample=Math.min(570,Math.max(410,Math.round(E.steps*f)));
    request();
  }
  const chartPosition=e=>{const margin=s.tab===2&&s.tool===3?8:20;return (e.offsetX-margin)/(canvas.clientWidth-2*margin)};
  canvas.onpointerdown=e=>{canvas.setPointerCapture(e.pointerId);seek(chartPosition(e))};
  canvas.onpointermove=e=>{if(canvas.hasPointerCapture(e.pointerId))seek(chartPosition(e))};
  canvas.onkeydown=e=>{
    if(!['ArrowLeft','ArrowRight'].includes(e.key))return;
    e.preventDefault();
    const value=s.tab<2?(s.probe+14.5)*20:s.tab<4?s.step:s.sample;
    seek((value+(e.key==='ArrowLeft'?-1:1)*(s.tab<2?2:1))/E.steps);
  };
  q('.ll-photo').insertAdjacentHTML('afterend','<div class="ll-planes" hidden>'+['束腰前','最小束斑','束腰后'].map(v=>'<div>'+v+'<canvas></canvas><small></small></div>').join('')+'</div>');
  const host=q('.ll-stage'),panel=q('.ll-side');
  let renderer,colors,frame=0,turn=null,playing=false,previous=0,acc=0,solution,beamKey,viewData,needsData=true;
  function controls(){
    const drive=slider('amps','励磁电流',-3,3,.01,' A');
    const voltage=slider('kv','加速电压',5,30,1,' kV');
    const point=slider('probe','观察点 P · 高度',-14,14,.1,' mm')+slider('offset','观察点 P · 离轴',0,s.tab===0?5:12,.1,' mm');
    const stepSlider=slider('step','跟随电子',0,E.steps,1,' mm'),stepMoves=choices('move',['起点','后退','播放','前进','最近轴点']);
    const progress=stepSlider+stepMoves;
    const sample=slider('sample','样品面高度',410,570,1,' mm');
    const invert='<div class="ll-options">'+btn('invert','反转电流')+btn('kit','显示绕组')+'</div>';
    let html='';
    if(s.tab===0)html=choices('turnCount',['单匝','12 匝','240 匝'])+slider('turns','线圈匝数',1,240,1,' 匝')+drive+
      slider('azimuth','第一匝 · 电流元 A',0,360,1,'°')+point+'<div class="ll-options">'+btn('element','局部 dB')+btn('contributions','逐匝贡献')+btn('invert','反转电流')+'</div>';
    if(s.tab===1)html=choices('kind',structures)+drive+
      '<div class="ll-dims">'+slider('gap','极靴间隙',1.6,4,.4,' mm')+slider('bore','通孔直径',2.8,5.2,.4,' mm')+'</div>'+
      '<div class="ll-options">'+btn('lines','磁感线')+btn('leak','漏磁')+btn('arrows','场箭头')+btn('kit','绕组')+'</div>'+point;
    if(s.tab===1)html+=
      '<div class="ll-options">'+['轴心','入口','出口','磁轭','漏磁'].map((v,i)=>btn('locate',v,i)).join('')+'</div>'+
      '<div class="ll-options">'+btn('tour','沿轴巡游')+btn('followLine','追踪磁感线')+btn('parts','拆装与探针')+'</div>'+
      '<div class="ll-extras" hidden>'+slider('az','探针方位角',0,360,1,'°')+slider('flux','磁感线编号',0,4,1,'')+
      slider('assembly','拆开程度',0,100,1,'%')+choices('part',['整机','铜线','磁轭','极靴'])+'</div>';
    if(s.tab===2)html=L.controls(s,btn,choices,slider,stepSlider,stepMoves,drive,voltage);
    if(s.tab===3)html=drive+voltage+slider('radius','平行入射半径',0,1.15,.01,' mm')+progress+invert;
    if(s.tab===4)html=drive+voltage+sample+'<div class="ll-options">'+btn('best','移到最小束斑')+btn('kit','显示绕组')+'</div>';
    if(s.tab===5)html=drive+(s.challenge?'':voltage+sample)+
      '<div class="ll-options">'+(s.challenge?btn('answer','检查合焦')+btn('quit','退出挑战'):btn('best','样品移至束腰')+btn('start','隐藏提示挑战'))+'</div>';
    if(s.tab>=4&&!s.challenge)html+=choices('aberr',['球差','色差','像散']);
    q('.ll-controls').innerHTML=html;lab.classList.remove('ll-expanded');
    q('.ll-guide').hidden=s.lesson<0;
    q('[data-act=guide]').textContent=s.lesson<0?'引导学习':'自由实验';
    q('select').value=s.lesson;
    q('[data-act=previous]').disabled=s.lesson===0;
    q('[data-act=next]').disabled=s.lesson===L.chapters.length-1;
    const nav=q('.ll-main>.ll-options');
    nav.innerHTML=['立体','正视','俯视','−','＋'].map((v,i)=>btn('view',v,i)).join('')+
      (s.tab===2&&s.tool?btn('closeUp','跟随')+btn('cam','沿速度',1)+btn('cam','随φ转',2)+btn('basis','坐标轴')+btn('kit','绕组')+btn('drift','切线'):'');
    lab.dataset.tool=s.tab===2?s.tool:-1;
    q('.ll-photo').parentNode.classList.toggle('ll-triple',s.tab===5&&!s.challenge);
    lab.classList.toggle('ll-blind',s.challenge);
    lab.dataset.experiment=s.tab;
    q('.ll-photo').hidden=s.tab!==5; q('.ll-planes').hidden=true;
    q('.ll-chart').hidden=s.challenge||s.tab===2&&!s.tool;
    q('.ll-inset').hidden=s.challenge||s.tab===2&&!s.tool;
    q('.ll-stage').hidden=s.challenge;
    q('.ll-main>.ll-options').hidden=s.challenge;
  }
  function sync(){
    const items=s.tab===2&&s.tool===1&&viewData?.particle?L.analyze(viewData.particle):null;
    const zone=s.tab===2&&s.tool===1?L.zoneOf(E.zAt(s.step)):-1;
    for(const b of lab.querySelectorAll('button')){
      const k=b.dataset.act,n=+b.dataset.v;
      if(['kind','tab','pair','stage','cam','part','tool','chart'].includes(k))b.setAttribute('aria-pressed',s[k]===n&&!(k==='pair'&&s.combine));
      if(k==='pair'&&n<6&&items){
        const it=items[n];
        b.style.setProperty('--share',(it.share*100).toFixed(1)+'%');
        b.dataset.dir=it.dir;
        b.dataset.dominant=it.share>=.45&&it.mag>=1e-5?'true':'false';
        const em=b.querySelector('em'),sm=b.querySelector('small');
        if(em)em.textContent=it.tag;
        if(sm)sm.textContent=it.sub;
        b.title=it.name+' · '+it.tag+' · '+it.f.toFixed(4)+' pN'+(it.mag>=1e-5?' ('+it.pct+'%)':'');
        b.setAttribute('aria-label',b.title);
      }
      if(k==='relay'){
        const here=zone===n&&s.radius>0&&s.amps!==0;
        b.dataset.here=String(here);
        b.setAttribute('aria-pressed',here&&!s.combine&&(s.hoverPair??s.pair)===L.relaySteps[n][3]);
      }
      if(k==='axis')b.setAttribute('aria-pressed',!s.radius);
      if(k==='auto')b.textContent=auto?'暂停演示':'连续演示';
      if(k==='tempo')b.setAttribute('aria-pressed',s.rate===[.1,.5,1,2][n]);
      if(k==='part')b.disabled=n>s.kind+1;
      if(k==='tour')b.textContent=travel?'暂停巡游':'沿轴巡游';
      if(k==='turnCount')b.setAttribute('aria-pressed',s.turns===[1,12,240][n]);
      if(typeof s[k]==='boolean')b.setAttribute('aria-pressed',s[k]);
      if(k==='move'&&n===2)b.textContent=playing?'暂停':'播放';
      if(k==='best'){
        b.disabled=!viewData.focus||viewData.focus.i<410||viewData.focus.i>570;
        b.textContent=b.disabled?'束腰超出样品行程':'移到最小束斑';
      }
      if((k==='move'||k==='milestone')&&n===4)b.disabled=!viewData.focus;
      if(k==='contributions')b.disabled=s.turns===1;
      if(k==='leak')b.disabled=!s.lines||!s.kind;
    }
    lab.querySelectorAll('input').forEach(node=>{
      const k=node.dataset.var;
      if(k==='step'&&s.tool)node.max=viewData.beam.rays[0].count-1;
      node.value=s[k];node.disabled=['gap','bore'].includes(k)&&s.kind!==2;
      node.style.setProperty('--fill',100*(s[k]-node.min)/(node.max-node.min)+'%');
      const value=k==='step'&&!s.tool?Math.round(s.step/5.8):k==='sample'||k==='step'?num(E.zAt(s[k])):k==='amps'?num(s[k]):s[k];
      const text=value+node.dataset.unit;
      node.parentNode.querySelector('output').textContent=text;
      node.setAttribute('aria-valuetext',text);
    });
  }
  function compute(){
    const d={};
    if(!s.tab){d.loop=E.loop(s);return d}
    const test=s.tab===2&&s.tool===2?s:null;
    const key=[s.tab,s.amps,s.kv,s.radius,s.gap,s.bore,s.tool,...Object.keys(L.baseline).map(k=>test?.[k])].join('/');
    if(key!==beamKey){
      if(s.tab===1){
        solution={comparison:E.compare(s)};
      }else{
        const model=lensField.get(2,s.bore,s.gap);
        const beam=E.beam(model,s,s.tab>=4?E.radii:[s.radius],s.amps,test);
        solution={model,beam,focus:E.waist(beam.passed)};
        if(test)solution.reference=E.beam(model,s,[s.radius]);
        if(s.tab===2&&s.tool===3)solution.profile=L.profile(beam,s.kv);
        if(s.tab===3)solution.reverse=E.beam(model,s,[s.radius],-s.amps);
      }
      beamKey=key;
    }
    if(s.tab===1){
      Object.assign(d,solution.comparison[s.kind],{comparison:solution.comparison});
      if(!d.model.lines)d.model.lines=d.model.contours();
      d.contours=d.model.lines;d.routes=d.model.routes??=lensVectors.routes(d.model.contours(23,23));d.beam={field:d.field,rays:d.rays};
    }else{
      Object.assign(d,solution);
      if(s.tab<=3){
        const last=d.beam.rays[0].count-1;
        if(s.tool&&s.step>=last){s.step=last;playing=false}
        d.particle=E.particle(d.beam,Math.min(s.step,last),s.kv);
      }else d.size=d.beam.passed.length?E.rms(d.beam.passed,s.sample):null;
    }
    return d;
  }
  const fmtFocus=f=>f?num(f.z)+' mm':'范围内无束腰';
  const row=(a,b)=>'<div><span>'+a+'</span><strong>'+b+'</strong></div>';
  const explain=(a,b,c)=>'<strong>'+a+'</strong><p>'+b+'</p><small>'+c+'</small>';
  function describe(d){
    let html='',caption='',hint='',inset='沿束俯视 · +z 入纸面';
    let graph=s.tab<2?'轴上 Bz · mT':'离轴距离 r · mm';
    if(s.tab===0){
      const {B,db}=d.loop;
      html=row('小段 dB · 1°',num(saddleField.length(db)*1000,3)+' µT')+row('合场 Bx',num(B[0],4)+' mT')+row('合场 Bz',num(B[2],4)+' mT');
      caption=explain('dB ∝ |I| (dℓ × r) / |r|³','拖动铜线上的 A。右手食指沿橙色电流，中指沿虚线指向 P，大拇指就是蓝色 dB。青色箭头表示所有电流元的合场。','把 P 放在轴上，再增加匝数。横向分量因对称相消，轴向分量相加。');
      hint='半径 6.4 mm，长度 7.2 mm。每匝等分 72 段积分。红箭头在各匝处标出其对轴上 z = Pz 的贡献，最多展示 12 匝。';
      if(s.turns>1)html+=row('首匝 / 全部 · 轴上 Bz',num(d.loop.axisTurn(0,s.probe),3)+' / '+num(d.loop.axis(s.probe),3)+' mT');
    }
    if(s.tab===1){
      inset='|B| 剖面 · 0 至 320 mT';
      html='<div class="ll-table"><span>240 匝</span><span>中心 mT</span><span>半高宽 mm</span></div>';
      d.comparison.forEach(({model},i)=>{
        const color=[colors.gold,colors.blue,colors.green][i];
        html+='<div class="ll-table" style="color:'+color+'"><span>'+structures[i]+'</span><span>'+num(model.peak*s.amps*1000,1)+'</span><span>'+(s.amps?num(model.width):'—')+'</span></div>';
      });
      html+=row('P 点 |B|',num(Math.hypot(...d.field(s.offset,0,s.probe))*1000,2)+' mT')+row('近轴最近点',fmtFocus(d.focus));
      caption=explain(['裸铜线圈 · 磁场分散','只加磁轭 · 外侧回磁','再加极靴 · 窄缝聚磁'][s.kind],
        ['看外侧空气中的回路，再加上软铁，比较三条曲线的高度和宽度。','外壁和两端的环板提供回磁路径，中央仍是 7.6 mm 宽孔。观察与裸线圈相比，外侧磁场发生了什么变化。','极靴从两端伸向光轴，在中央留出气隙。固定电流和孔径，改变间隙，比较中心峰值与束腰位置。'][s.kind],
        '青线是磁通等值线，外部淡线表示漏磁。热图从深蓝到浅黄，亮度按场强平方根映射。');
      const [br,,bz]=d.field(s.offset,0,s.probe);
      html+=row('Br / Bz / Bφ · mT',num(br*1000)+' / '+num(bz*1000)+' / 0');
      if(s.assembly||s.part)caption=explain(['拆装结构','铜线绕组','软铁磁轭','上下极靴'][s.part],['拉开间距，查看同一根光轴附近的零件。','环向电流提供磁动势。','外筒和两块端板提供回磁路径。','两个锥形端部之间的窄缝让磁场集中在光轴附近。'][s.part],'拆装只改变显示，右侧曲线始终取装配状态。');
      else if(s.followLine)caption=explain('沿一条等磁通线观察',d.routes.length?'亮点指示磁场方向。反向通电，亮点反向。':'当前视窗内没有完整闭合线。','方向标记只表示磁场方向。可在拆装与探针里换线。');
      hint='轴对称磁静场 · 0.2 mm 网格，软铁相对磁导率 1000，忽略饱和与磁滞。点零件单独查看，再点还原。与主页面固定场表略有差异。';
    }
    if(s.tab===2){
      [html,caption,hint]=L.explain(s,d,row,explain);
      if(s.tool>=1)inset='沿束俯视 · 切向起旋 / 径向收拢';
      if(s.tool===3)graph='同步分析 · '+L.metrics[s.chart].join(' / ');
    }
    if(s.tab===3){
      const a=d.beam.rays[0],b=d.reverse.rays[0];
      const angle=ray=>E.radius(ray,s.step)<.01?'近轴':num(Math.atan2(ray.pts[3*s.step+1],ray.pts[3*s.step])*180/Math.PI,1)+'°';
      html=row('原向 '+num(s.amps)+' A',angle(a))+row('反向 '+num(-s.amps)+' A',angle(b))+row('原向最近点',fmtFocus(d.focus))+row('反向最近点',fmtFocus(E.waist([b])))+
        row('当前半径差',num(Math.abs(E.radius(a,s.step)-E.radius(b,s.step)),5)+' mm');
      caption=explain('电流反向，旋转反向','俯视看金色和蓝色两条轨迹。切到正视，比较两条轨迹的包络。vφ 和 Bz 同时变号，两者叉乘给出的径向聚焦力保持不变。','金色实线为原电流，蓝色虚线为反向电流。方位角相对于初始 +x，过轴后会发生约 180° 跳变。');
      hint='轴对称、平行入射，正反电流各自积分。曲线显示重合的两条半径变化。';
    }
    if(s.tab>=4){
      if(s.tab===4)d.beam.rays.forEach((ray,i)=>{html+=row('<i style="color:'+colors.series[i]+'">●</i> 入射 '+num(E.radii[i])+' mm',ray.clipped?'极靴截获':fmtFocus(E.waist([ray])))});
      html+=row('整束最小 RMS 位置',fmtFocus(d.focus))+row('样品面 RMS 半径',d.size===null?'无透射':num(d.size*1000,1)+' µm');
      if(s.tab===5)html+=row('样品相对束腰',d.focus?num(E.zAt(s.sample)-d.focus.z)+' mm':'—');
      inset='样品面 · 五环截面';
      graph='五个入射半径 · mm';
      caption=s.tab===4?explain('五束平行入射，分别寻找最近轴点','移动样品面，比较各色电子环。外圈电子经过的场与近轴电子不同，各自收得最紧的位置也不同。','整束以五环等权的均方根半径为准。窗口内没有出现最小值时不外推焦点。'):
        explain('把束腰移到样品面','保持样品高度不变，调节电流让微球边缘和细沟槽最清晰。再提高加速电压，试着重新找到合焦位置。','模拟图像按五环 RMS 半径匹配高斯模糊，只比较相对清晰度。');
      hint='同一入射面 z = −14.5 mm，沿轴每 0.05 mm 取样。样品面高度从透镜中心向下量。';
      if(s.challenge){
        html='';caption=explain('只看图像，试着合焦','拖动电流，让微球和沟槽的边缘尽量清晰。满意后点击「检查合焦」。','可用方向键按 0.01 A 微调。');
        hint='挑战采用固定的样品位置和加速电压。';
      }
    }
    if(s.tab>=2&&(s.tab!==2||s.tool)&&d.beam.passed.length<d.beam.rays.length&&(s.tab>=4||s.step===d.beam.rays[0].count-1)){
      caption=explain('极靴截获 · '+d.beam.passed.length+' / '+d.beam.rays.length+' 环通过',
        s.tab>=4?'轨迹在撞击处终止。仅通过的电子环参与束斑和图像计算。':'电子在碰到极靴时停止追踪，红点标记撞击位置。',
        '降低励磁电流或提高加速电压，再观察轨迹。');
    }
    q('.ll-explain').innerHTML=caption;q('.ll-read').innerHTML=html;
    q('.ll-chart b').textContent=graph;q('.ll-inset b').textContent=inset;
    q('.ll-note').textContent=hint;
  }
  function request(change=true){
    needsData||=change;
    if(!frame&&lab.open)frame=requestAnimationFrame(render);
  }
  function render(now){
    frame=0;
    if(!lab.open)return;
    if(turn){
      const t=motion.matches?1:Math.min(1,(now-turn.time)/490),ease=t*t*(3-2*t);
      s.yaw=turn.yaw+ease*turn.dx;s.pitch=turn.pitch+ease*turn.dy;
      if(t===1)turn=null;
    }
    if(auto&&now>=deadline){
      if(s.lesson===L.chapters.length-1){auto=false;needsData=true}
      else lesson(s.lesson+1);
    }
    const dt=Math.min(70,now-previous);
    if(s.tab===1&&s.followLine&&!motion.matches)s.fluxPhase=(s.fluxPhase+dt*Math.sign(s.amps)/4500+1)%1;
    if(travel){travel+=dt/350;s.probe=Math.min(14,Math.round((travel-14)*10)/10);if(s.probe===14)travel=0;needsData=true}
    if(reveal){s.stage=Math.min(4,Math.floor((now-reveal)/850));if(s.stage===4)reveal=0;needsData=true}
    if(playing){
      acc+=dt*s.rate/22;
      if(acc>=1){
        s.step=Math.min(E.steps,s.step+Math.floor(acc));acc%=1;needsData=true;
        if(s.step===E.steps)playing=false;
      }
    }
    previous=now;
    if(needsData){
      viewData=compute();sync();describe(viewData);
      if(!s.challenge){
        if(s.tab===2&&s.tool===3)L.chart(canvas,s,viewData,colors);
        else if(!q('.ll-chart').hidden)lensPlots.graph(canvas,s,viewData,colors);
        if(!q('.ll-inset').hidden)lensPlots.section(q('.ll-inset canvas'),s,viewData,colors);
      }
      if(s.tab===5){
        lensPlots.focus(q('.ll-photo'),viewData.size);
        const best=viewData.focus?.i;
        const planes=q('.ll-planes');
        planes.hidden=s.challenge||!best;
        if(!planes.hidden)planes.querySelectorAll('canvas').forEach((cv,j)=>{
          const offset=Math.min(24,E.steps-best,best);
          const i=best+(j-1)*offset;
          const r=E.rms(viewData.beam.passed,i);
          lensPlots.focus(cv,r);
          cv.nextElementSibling.textContent=num(E.zAt(i))+' mm · '+num(r*1000,0)+' µm';
        });
      }
      needsData=false;
    }
    if(!s.challenge)renderer(s,viewData,colors);
    if(auto||turn||playing||travel||reveal||s.tab===1&&s.followLine&&!motion.matches&&s.amps)request(false);
  }
  function orbit(x,y,z){
    if(auto){auto=false;needsData=true}
    if(s.cam&&!z){s.cam=0;needsData=true}
    turn=null;s.yaw-=x*.009;s.pitch=Math.max(-1.57,Math.min(1.57,s.pitch+y*.009));
    s.zoom=Math.max(.55,Math.min(3.5,s.zoom+z));request(false);
  }
  function view(n){
    if(n>2){orbit(0,0,n===3?-.16:.16);return}
    const [x,y]=[[.35,.32],[0,0],[0,Math.PI/2-.0001]][n];
    turn={time:performance.now(),yaw:s.yaw,pitch:s.pitch,dx:Math.atan2(Math.sin(x-s.yaw),Math.cos(x-s.yaw)),dy:y-s.pitch};
    request(false);
  }
  function lesson(i){
    if(i<0||i>=L.chapters.length)return;
    const [,tab,options]=L.chapters[i];turn=null;
    Object.assign(s,initial,{lesson:i});
    choose(tab);Object.assign(s,options);
    if(auto){
      deadline=performance.now()+6000;
      if(i===5){s.step=0;s.rate=2;playing=true;deadline+=1000}
      if(i===8||i===9){s.stage=0;reveal=performance.now()}
      if(i===12){s.step=410;s.rate=.5;playing=true}
    }
    controls();request();
  }
  function choose(tab){
    playing=false;reveal=travel=0;s.cam=0;lab.classList.remove("ll-expanded");s.part=0;s.assembly=0;
    s.tab=tab;s.challenge=false;s.closeUp=tab===2;s.zoom=1;
    if(tab===3){if(!s.radius)s.radius=.88;view(2)}
    else if(tab===0||Math.abs(s.pitch)>1.2)view(0);
    if(tab===0)s.offset=Math.min(5,s.offset);
    if(tab>=2)s.kind=2;
    if(tab===2){s.tool=1;s.pair=1;s.hoverPair=null;s.combine=false;s.stage=4;s.step=260;s.drift=false}
    if(tab===3){s.step=310;s.tool=1}
    panel.scrollTop=lab.scrollTop=0;
    controls();
  }
  lab.onclick=e=>{
    const b=e.target.closest('[data-act]');if(!b)return;
    const {act}=b.dataset,n=+b.dataset.v;
    if(act==='auto'){
      auto=!auto;
      if(auto)lesson(s.lesson===L.chapters.length-1?0:s.lesson);
      else{playing=false;reveal=0;request()}
      return;
    }
    auto=false;
    if(act==='exit'){lab.close();return}
    if(act==='view'){if(n<3)s.cam=0;view(n);request();return}
    if(act==='aberr'){
      lab.close();document.querySelector('[data-mode="aberration"]').click();
      document.querySelectorAll('[data-ab]')[n].click();return;
    }
    if(act==='guide'){
      playing=false;travel=reveal=0;
      if(s.lesson<0)lesson(0);else{s.lesson=-1;controls();request()}
      return;
    }
    if(act==='previous'||act==='next'){lesson(s.lesson+(act==='next'?1:-1));return}
    reveal=0;if(act!=='tour')travel=0;
    if(act!=='tempo'&&(act!=='move'||n!==2))playing=false;
    if(act==='tab'){s.lesson=-1;choose(n)}
    else if(act==='tool'){
      s.tool=n;s.cam=0;s.closeUp=n===1;s.drift=false;s.pair=n===2?6:1;s.hoverPair=null;s.combine=false;s.stage=4;
      if(!n)view(0);controls();
    }
    else if(act==='relay'){
      const [,,step,pair]=L.relaySteps[n];
      s.radius=s.radius||.88;s.step=step;s.pair=pair;s.hoverPair=null;s.combine=false;s.drift=false;s.closeUp=true;s.stage=4;
    }
    else if(act==='axis'){
      s.hoverPair=null;s.combine=false;s.drift=false;s.stage=4;
      if(s.radius){s.radius=0;s.step=260;s.pair=6}
      else{s.radius=.88;s.step=260;s.pair=1}
    }
    else if(act==='motionPreset'){
      [s.vz,s.vr,s.vt]=L.presets[n];s.step=0;playing=!motion.matches;
    }
    else if(act==='normal')Object.assign(s,L.baseline);
    else if(act==='cam'){s.cam=s.cam===n?0:n;s.closeUp=true}
    else if(act==='pair'){s.pair=n;s.hoverPair=null;s.combine=false;s.stage=4}
    else if(act==='stage'){s.stage=n;s.combine=false}
    else if(act==='reveal'){s.combine=false;s.stage=motion.matches?4:0;reveal=motion.matches?0:performance.now()}
    else if(act==='tempo')s.rate=[.1,.5,1,2][n];
    else if(act==='parts'){
      const extra=q('.ll-extras');extra.hidden=!extra.hidden;
      lab.classList.toggle('ll-expanded',!extra.hidden);
      b.setAttribute('aria-expanded',!extra.hidden);
      if(extra.hidden){s.assembly=0;s.part=0}
    }
    else if(act==='tour'){travel=travel?0:.001;s.offset=0;s.part=s.assembly=0}
    else if(act==='locate'){[s.offset,s.probe]=[[0,0],[.9,-1.5],[.9,1.5],[9.4,0],[11,0]][n];s.part=s.assembly=0}
    else if(act==='kind'){s.kind=n;s.part=0;s.assembly=0;s.kit=true}
    else if(act==='part'){s.part=n;s.kit=true}
    else if(act==='followLine'){s.followLine=!s.followLine;s.part=s.assembly=0;s.lines=true}
    else if(act==='reset'){if(s.lesson>=0)lesson(s.lesson);else{Object.assign(s,initial,{tab:s.tab});turn=null;choose(s.tab)}}
    else if(act==='invert')s.amps=-s.amps;
    else if(act==='turnCount')s.turns=[1,12,240][n];
    else if(act==='best'&&viewData?.focus)s.sample=Math.max(410,Math.min(570,viewData.focus.i));
    else if(act==='move'){
      if(n===2){playing=!playing;if(playing&&s.step>=(s.tool?(viewData?.beam?.rays[0].count??581)-1:E.steps))s.step=0}
      else s.step=[0,Math.max(0,s.step-1),0,Math.min(E.steps,s.step+1),viewData?.focus?.i??s.step][n];
    }else if(act==='milestone'){
      s.radius=n===0?0:s.radius||.88;s.pair=[6,1,4,6,6][n];s.stage=4;s.combine=false;
      if(n===4)viewData=compute();
      s.step=[220,260,290,360,viewData?.focus?.i??E.steps][n];
      s.drift=n===3;s.closeUp=n<3;
    }else if(act==='start'){
      Object.assign(s,{challenge:true,amps:1.35,kv:15,bore:3.2,gap:2.4,sample:450+Math.floor(Math.random()*91)});
      controls();
    }else if(act==='answer'||act==='quit'){
      const d=compute(),delta=d.focus?Math.abs(s.sample-d.focus.i)*E.dz:Infinity;
      s.challenge=false;controls();
      if(act==='answer'){
        const result=document.createElement('p');result.className='ll-result';result.setAttribute('role','status');
        result.textContent=(delta<=.25?'合焦成功':'再试一次')+' · '+(isFinite(delta)?'偏差 '+num(delta)+' mm':'窗口内无束腰')+'，目标 ≤ 0.25 mm';
        q('.ll-controls').append(result);
      }
    }else if(typeof s[act]==='boolean')s[act]=!s[act];
    else s[act]=n;
    request();
  };
  lab.onpointerover=e=>{
    if(e.pointerType==='touch'||s.tab!==2||s.tool!==1||s.combine)return;
    const cell=e.target.closest('.ll-cell[data-act="pair"]');
    if(!cell)return;
    const n=+cell.dataset.v;
    if(s.hoverPair!==n){s.hoverPair=n;request(true)}
  };
  lab.onpointerout=e=>{
    if(s.hoverPair===null)return;
    const from=e.target.closest('.ll-cell[data-act="pair"]');
    const to=e.relatedTarget?.closest?.('.ll-cell[data-act="pair"]');
    if(from&&from!==to&&!to){s.hoverPair=null;request(true)}
  };
  lab.oninput=e=>{
    const k=e.target.dataset.var;if(!k)return;
    s[k]=+e.target.value;travel=0;auto=false;if(k==="assembly")s.kit=true;
    if(k==='step')playing=false;
    q('.ll-result')?.remove();
    request();
  };
  const resize=new ResizeObserver(()=>request());
  lab.onclose=()=>{if(lab.open)return;playing=false;auto=false;travel=reveal=0;turn=null;cancelAnimationFrame(frame);frame=0;s.hoverPair=null;resize.disconnect()};
  function open(tab){
    const css=getComputedStyle(document.body),color=k=>css.getPropertyValue('--'+k).trim();
    const gold=color('beam'),green=color('field'),blue=state.light?'#215bb7':'#86baff',red=state.light?'#bc264d':'#ff829a';
    colors={gold,green,blue,red,ink:color('text'),soft:color('soft'),bg:color('ink'),series:[green,gold,blue,red,state.light?'#7a3ab9':'#c69cff']};
    s.amps=tab===1?state.coilsSolI:state.amps;s.kv=tab===1?15:state.kv;
    s.kind=tab===1&&!state.coilsSolIron?0:2;
    if(tab===2)s.radius=state.track?Math.min(1.15,state.offset):initial.radius;
    s.lesson=-1;choose(tab);lab.showModal();
    renderer??=lensScene(host,orbit,i=>{auto=playing=false;if(!s.tab)s.azimuth=i;else s.step=i;request()},id=>{
      auto=false;travel=0;s.part=s.part===id?0:id;
      q('.ll-extras').hidden=false;lab.classList.add('ll-expanded');
      q('[data-act=parts]').setAttribute('aria-expanded','true');request();
    });
    resize.observe(host);resize.observe(panel);
    viewData=compute();sync();describe(viewData);request(true);
  }
  document.getElementById('solDeep').onclick=()=>open(1);
  document.getElementById('lensDeep').onclick=()=>open(2);
})();
