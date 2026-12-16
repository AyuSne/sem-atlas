'use strict';
(()=>{
  const {names,build,mul,length,sum}=saddleField;
  const tabs=['绕线结构','单段生磁','磁场叠加','空间磁场','电子偏转'];
  const defaults={tab:1,index:4,pos:50,expand:true,projection:1,mask:48,result:true,contributions:true,
    radius:6.5,half:4.9,angle:80,current:2,turns:40,winding:3,space:0,density:3,plane:0,component:3,
    x:0,y:0,z:0,kv:15,bundle:false,source:255,step:48,yaw:.86,pitch:.24,zoom:1};
  const s={...defaults};
  const lab=document.createElement('dialog');
  lab.id='saddleLab';lab.setAttribute('aria-label','鞍形线圈磁场解剖');
  document.body.append(lab);
  const find=sel=>lab.querySelector(sel);
  const button=(label,key,value,active)=>'<button data-key="'+key+'" data-n="'+value+'"'+(active===undefined?'':' aria-pressed="'+active+'"')+'>'+label+'</button>';
  const group=(key,list)=>'<div class="sd-tools">'+list.map((title,i)=>button(title,key,i,s[key]===i)).join('')+'</div>';
  const range=(key,title,min,max,step=1,unit='')=>'<label><span class="sd-name">'+title+'<output></output></span><input type="range" data-param="'+key+'" aria-label="'+title+'" min="'+min+'" max="'+max+'" step="'+step+'" data-unit="'+unit+'"></label>';
  const flag=(key,title)=>button(title,key,0,s[key]);
  const fmt=(x,d=2)=>Math.abs(x)<.5*10**-d?(0).toFixed(d):x.toFixed(d);
  const vec=(v,d=2)=>'('+v.map(x=>fmt(x,d)).join(', ')+')';
  const math=str=>'<div class="sd-math">'+str+'</div>';
  const note=str=>'<div class="sd-note">'+str+'</div>';
  const namesXYZ=['x','y','z'];
  function table(rows,units='mT',digits=3){
    return '<table><thead><tr><th>'+units+'</th><th>x</th><th>y</th><th>z</th></tr></thead><tbody>'+
      rows.map(([name,v])=>'<tr><td>'+name+'</td>'+v.map(n=>'<td>'+fmt(n,digits)+'</td>').join('')+'</tr>').join('')+'</tbody></table>';
  }
  lab.innerHTML='<div class="sd-head"><strong>鞍形线圈 · 磁场解剖</strong><div class="sd-strip"></div><div class="sd-tools">'+
    button('复位','reset',0)+button('返回实验 ×','close',0)+'</div></div>'+
    '<div class="sd-body"><div class="sd-left"><div class="sd-bar">'+
    ['正面','斜看','侧面','俯视','−','＋'].map((v,i)=>button(v,'view',i)).join('')+
    '</div><div class="sd-stage"><canvas role="img" aria-label="可拖动旋转的线圈和空间向量"></canvas></div>'+
    '<div class="sd-footer"><div class="sd-caption"></div><div class="sd-proj"></div></div></div><div class="sd-panel"><div></div><details><summary>线圈尺寸与模型范围</summary>'+
    range('radius','半径 R',5,9,.1,' mm')+range('half','轴向半长 L',3,8,.1,' mm')+range('angle','单弧张角',45,135,1,'°')+
    range('turns','每侧匝数',1,48)+note('独立教学参数。直边精确积分，圆弧分成 41 条弦。计算用 N 匝重合的空芯细线，绕线图分开画出各匝。只计算第一对绕组的场。')+
    '</details></div></div>';
  const panel=find('.sd-panel>div'),host=find('.sd-stage');
  let scene,palette,model,modelKey,cache={},frame=0,transition=null,animation=null,joined=0,playing=false,lastTime=0;
  const probe=()=>'<div class="sd-line"><b>观察点 P</b><div class="sd-tools">'+['中心','入口','出口','偏轴'].map((v,i)=>button(v,'point',i)).join('')+'</div></div>'+
    '<details class="sd-custom"><summary>移动 P · 毫米</summary>'+(s.tab===3?['x','y']:namesXYZ).map((k,i)=>range(k,k.toUpperCase(),i===2?-17:-8,i===2?17:8,.1)).join('')+'</details>';
  const current=()=>'<div class="sd-line">'+range('current','线圈电流',-3,3,.1,' A')+button('反向通电','reverse',0)+'</div>';
  function controls(){
    find('.sd-strip').innerHTML=tabs.map((v,i)=>button(v,'tab',i,s.tab===i)).join('');
    const plot='<canvas class="sd-plot" role="img" aria-label="向量投影或读数曲线"></canvas>';
    const projection='<div class="sd-plot-title">向量投影'+group('projection',['XY','ZY','XZ'])+'</div>'+plot;
    const read='<div class="sd-read"></div>';
    find('.sd-proj').innerHTML=[1,2].includes(s.tab)?projection:'';
    const grid='<div class="sd-grid">'+names.map((name,i)=>button((i+1)+'　'+name,s.tab===2?'mask':'index',i,s.tab===2?!!(s.mask&(1<<i)):s.index===i)).join('')+'</div>';
    const presets=(key,list)=>'<div class="sd-tools">'+list.map(([name,v])=>button(name,key,v,(key==='source'?s.source:s.mask)===v)).join('')+'</div>';
    const groups=[['直边',15],['弧线',240],['全部',255]];
    const animate=button(playing?'暂停':'播放','play',0);
    switch(s.tab){
      case 0:panel.innerHTML=range('winding','绕制过程',0,5,.01)+
        '<div class="sd-tools">'+animate+['直线','线框','弯曲','对称','多匝','正交'].map((v,i)=>button(v,'winding',i)).join('')+'</div>'+read+current();break;
      case 1:panel.innerHTML='<div class="sd-line"><b>选择导线</b>'+flag('expand','展开叉乘')+'</div>'+grid+range('pos','A 在导线上的位置',0,100,1,'%')+
        probe()+read+current();break;
      case 2:panel.innerHTML=presets('preset',[['入口双弧',48],...groups,['清空',0]])+grid+
        '<div class="sd-tools">'+flag('contributions','各段贡献')+flag('result','合磁场')+button(joined?'回到共起点':'首尾相接','join',0)+'</div>'+probe()+read+current();break;
      case 3:panel.innerHTML=group('space',['磁感线','箭头阵列','切片','轴线曲线'])+
        (s.space===2?group('plane',['XY','XZ','YZ'])+group('component',['Bx','By','Bz','|B|']):s.space<2?range('density','显示密度',1,5):'')+
        range('z','沿光轴移动 P',-17,17,.1,' mm')+(s.space===3?'':probe())+read+
        '<div class="sd-plot-title">光轴上的 By · mT <span style="color:var(--sky)">直边</span><span style="color:var(--beam)">弧线</span><span style="color:var(--accent)">合场</span></div>'+plot+current();break;
      case 4:panel.innerHTML='<b>磁场来源对照</b>'+presets('source',groups)+current()+range('kv','加速电压',8,30,1,' kV')+
        range('step','电子位置',0,96)+'<div class="sd-tools">'+animate+flag('bundle','加上 12 颗环形入射电子')+'</div>'+read+
        '<b>下游截面 · 沿束观察</b>'+plot+note('中心十字为光轴，范围自动适配。前后两截面距最近端面各一个半径。');break;
    }
  }
  function clampProbe(){
    const lim=s.half+s.radius;
    s.z=Math.max(-lim,Math.min(lim,s.z));
    const r=Math.hypot(s.x,s.y);
    if(r>s.radius*.92){
      const k=s.radius*.92/r;s.x=Math.trunc(s.x*k*10)/10;s.y=Math.trunc(s.y*k*10)/10;
    }
  }
  function sync(){
    lab.querySelectorAll('input').forEach(input=>{
      const k=input.dataset.param;
      if(k==='z'){input.max=s.half+s.radius;input.min=-input.max}
      if(k==='step')input.max=cache.rays?.[0].count-1||96;
      if(k==='x'||k==='y'){input.max=Math.floor(s.radius*9.2)/10;input.min=-input.max}
      input.value=s[k];
      input.style.setProperty('--fill',100*(+input.value-input.min)/(input.max-input.min)+'%');
      input.parentNode.querySelector('output').textContent=input.value+input.dataset.unit;
    });
  }
  function compute(){
    const key=[s.radius,s.half,s.angle,s.turns,s.current].join('/');
    if(key!==modelKey){modelKey=key;model=build(s);cache={}}
    clampProbe();
    const P=[s.x,s.y,s.z],data={model,P};
    if(s.tab===1)data.el=model.element(s.index,s.pos/100,P);
    if(s.tab===2){
      data.terms=names.map((_,i)=>model.field(P,s.mask&(1<<i)));
      data.total=sum(data.terms);
    }
    if(s.tab===3){
      if(s.space===2)data.slice=saddleSlice(model,s,P);
      const lim=model.R+model.L;
      cache.curves??=[15,240,255].map(mask=>Array.from({length:81},(_,i)=>model.field([0,0,lim*(1-i/40)],mask)[1]));
      data.curves=cache.curves;
    }
    if(s.tab===4){
      const rayKey=[s.kv,s.source,s.bundle].join('/');
      if(rayKey!==cache.rayKey){cache.rayKey=rayKey;cache.rays=model.trace(s.source,s.kv,s.bundle)}
      data.rays=cache.rays;
      data.step=s.step=Math.min(s.step,data.rays[0].count-1);
    }
    return data;
  }
  function explain(data){
    const {P,el,total,terms}=data;
    let caption='',read='';
    if(s.tab===0){
      const stages=['直导线','平面线框','弯成鞍形','对面加一组','多匝绕组','正交扫描'];
      const index=Math.ceil(s.winding);
      caption=['左上直边沿镜筒延伸。','用两条端线连接左右长边，形成闭合线框。','把线框弯贴在筒壁，留出中央通道。','对侧线框与第一组共同产生横向磁场。','同向绕制多匝，各匝产生的磁场叠加。','金色绕组绕光轴转过 90°，控制另一个偏转方向。'][index];
      read=math(stages[index])+note('移动亮点表示传统电流方向。绕制过程只展示结构，完整回路通电后才有持续电流。');
    }else if(s.tab===1){
      const {r,dl,b,parts,A}=el;
      const direction=v=>v.map((value,j)=>Math.abs(value)>1e-9?(value>0?'+':'−')+'xyz'[j]:'').join('');
      const axis=direction(dl);
      const used=parts.map((v,i)=>{
        if(length(v)<1e-10)return '';
        const term=(r[i]>0?'+':'−')+'xyz'[i];
        return '①②③'[i]+' '+(axis.length===2?axis+' × '+term+' → '+direction(v):'dℓ × ('+term+')');
      }).filter(Boolean);
      caption=math('dB ∝ |I| (dℓ × r) / |r|³')+'从橙点 A 沿虚线走到 P。右手食指顺电流，中指沿 r，大拇指指向青色 dB。'+
        (s.expand?' 沿蓝色虚线看各项首尾相接，起点到终点就是 dB。':'')+
        note('拖动 A 沿导线移动，拖空白旋转。⊙ 朝你，⊗ 远离你。箭头示方向，读数给大小。');
      if(s.expand&&used.length)caption+=math(used.join('　'));
      if(!s.current)caption='电流为零，导线在 P 点的磁场贡献为零。拖动电流滑块即可恢复叉乘演示。';
      else if(s.index===4&&s.pos===50&&length(P)<.001)caption+=note('C 是入口圆心。切到侧面看，A → C → P 对应 r 的 −y 和 −z 分量。');
      read=note('A '+vec(A,1)+' → P '+vec(P,1)+' mm')+note('电流方向 '+vec(dl)+'　r '+vec(r,1))+
        table([...(s.expand?parts.map((v,i)=>['①②③'[i]+' r'+'xyz'[i],mul(v,1000)]):[]),['dB',mul(b,1000)]],'µT',2)+
        note('取约 '+fmt(el.size)+' mm 小段，按 '+s.turns+' 匝计。'+(!s.current?'电流为零。':''));
    }else if(s.tab===2){
      const straight=sum(terms.slice(0,4)),arc=sum(terms.slice(4));
      read=note('P '+vec(P,1)+' mm')+table([['直边',straight],['弧线',arc],['Σ B',total]])+
        note(Math.abs(total[1])<1e-8?'By 为零，贡献比例无定义。':'By 有符号占比　直边 '+fmt(100*straight[1]/total[1],1)+'%　弧线 '+fmt(100*arc[1]/total[1],1)+'%');
      caption=math('B = Σ Bᵢ')+(s.mask===48&&length(P)<1e-8&&s.current?'入口两弧的 Bz 等大反向，By 同向。点「首尾相接」看两根斜箭头怎样合成一根竖箭头。':'选择任意导线，比较直边与弧线在同一点的贡献。')+
        note('蓝色为直边，橙色为弧线，青色为合场。点选只分解完整回路的贡献，单段不独立通电。');
    }else if(s.tab===3){
      const v=model.field(P),u=model.field([0,0,P[2]],15),a=model.field([0,0,P[2]],240);
      read=note('P '+vec(P,1)+' mm')+table([['P 点',v]])+note('同一 z 的轴上 By　直边 '+fmt(u[1])+'　弧线 '+fmt(a[1])+' mT');
      caption=['沿局部 B 的方向追踪场线。箭头标方向，线数由显示密度决定。','箭头长度与场强成正比。相对中心，蓝色低于 65%，橙色高于 110%，青色居中。','切片经过 P，青色为正，蓝色为负，颜色越深幅值越大。','沿光轴从入口移向出口，对比两端弧线和四条直边的贡献。'][s.space];
      if(data.slice)read+=note('切片法向 '+namesXYZ[data.slice.c]+'　色标最大幅值 '+fmt(data.slice.max,4)+' mT');
      caption+=note('坐标原点在筒心，入口为 +z。场图限于筒内，曲线从左向右沿 −z。');
    }else{
      const ray=data.rays[0],p=ray.p[s.step],end=ray.p.at(-1);
      read=table([['局部 B',model.field(p)]])+note('中心电子位置 '+vec(p)+' mm')+
        note('末端 x / y　'+vec(end.slice(0,2),3)+' mm　偏转角 '+fmt(Math.acos(Math.min(1,-ray.v.at(-1)[2]))*1000,1)+' mrad');
      if(data.rays.some(r=>r.clipped))read+=note('部分轨迹到达筒壁，截面仅显示通过的电子。');
      caption=math('F = −e (v × B)')+'右手食指沿橙色速度，中指沿青色磁场。蓝色虚线是叉乘方向，电子带负电，红色受力恰好反向。'+
        note('箭头按方向展示。播放按轴向位置步进。局部导线组合只作数学对照。');
    }
    find('.sd-caption').innerHTML=caption;find('.sd-read').innerHTML=read;
  }
  let data,dirty=true,elapsed=0;
  const reduce=matchMedia('(prefers-reduced-motion: reduce)');
  function request(change=true){
    dirty||=change;
    if(!frame&&lab.open)frame=requestAnimationFrame(render);
  }
  function render(now){
    frame=0;if(!lab.open)return;
    const dt=Math.min(80,now-lastTime);lastTime=now;
    if(transition){
      const t=reduce.matches?1:Math.min(1,(now-transition.start)/550);
      const f=t*t*(3-2*t);
      s.yaw=transition.yaw+transition.dy*f;s.pitch=transition.pitch+transition.dp*f;
      if(t===1)transition=null;
    }
    if(animation){
      const f=reduce.matches?1:Math.min(1,(now-animation.start)/1000);
      joined=animation.from+(animation.target-animation.from)*f;
      if(f===1)animation=null;
    }
    if(playing){
      if(s.tab===0){
        s.winding=Math.min(5,s.winding+dt/1500);
        if(s.winding===5)playing=false;
      }else{
        elapsed+=dt;s.step=Math.min(96,s.step+Math.floor(elapsed/48));elapsed%=48;
        if(s.step>=(cache.rays?.[0].count||97)-1)playing=false;
      }
      dirty=true;
      if(!playing)find('[data-key=play]').textContent='播放';
    }
    if(dirty){
      if(s.tab===4)s.step=Math.round(s.step);
      data=compute();sync();explain(data);dirty=false;
    }
    scene(s,data,palette,joined,now/1750);
    const plot=find('.sd-plot');if(plot)saddlePlot(plot,s,data,palette,joined);
    if(transition||animation||playing||s.tab===0&&!reduce.matches&&s.current&&s.winding>=1)request(false);
  }
  function view(yaw,pitch){
    transition={start:performance.now(),yaw:s.yaw,pitch:s.pitch,dy:Math.atan2(Math.sin(yaw-s.yaw),Math.cos(yaw-s.yaw)),dp:pitch-s.pitch};
  }
  function rotate(dx,dy,zoom){
    transition=null;s.yaw+=dx*.009;s.pitch=Math.max(-1.57,Math.min(1.57,s.pitch+dy*.009));s.zoom=Math.max(.5,Math.min(3,s.zoom+zoom));request(false);
  }
  function update(key,n){
    if(key==='close'){lab.close();return}
    if(key==='view'){
      if(n<4)view(...[[0,0],[.86,.24],[Math.PI/2,0],[0,Math.PI/2-.0001]][n]);
      else rotate(0,0,n===4?-.15:.15);
      request(false);return;
    }
    const panelScroll=find('.sd-panel').scrollTop,custom=find('.sd-custom')?.open;
    if(key==='tab'||key==='reset'){
      playing=false;transition=animation=null;joined=0;
      if(key==='reset')Object.assign(s,defaults,{tab:s.tab});
      else s.tab=n;
      lab.scrollTop=0;
    }else if(key==='join'){
      animation={target:(animation?animation.target:joined>.5)?0:1,from:joined,start:performance.now()};
      find('[data-key=join]').textContent=animation.target?'回到共起点':'首尾相接';
      request(false);return;
    }else if(key==='point'){
      [s.x,s.y,s.z]=[[0,0,0],[0,0,s.half],[0,0,-s.half],[2,2,Math.round(s.half*7)/10]][n];
    }else if(key==='reverse')s.current*=-1;
    else if(key==='index'){s.index=n;s.pos=50}
    else if(key==='mask')s.mask^=1<<n;
    else if(key==='preset')s.mask=n;
    else if(key==='play'){
      if(s.tab===0&&s.winding>=5)s.winding=0;
      if(s.tab===4&&s.step>=(cache.rays?.[0].count??97)-1)s.step=0;
      elapsed=0;playing=!playing;
    }else if(typeof s[key]==='boolean')s[key]=!s[key];
    else s[key]=n;
    if(key==='winding')playing=false;
    if(key==='index'&&n<4&&s.projection===1)s.projection=0;
    if(key==='index'&&n>=4&&s.projection===0)s.projection=1;
    if(s.tab===3&&s.space===3)s.x=s.y=0;
    if(key==='tab'&&n===4&&Math.abs(Math.sin(s.yaw))<.2)view(.93,.22);
    if(key==='tab'&&n===0&&Math.abs(Math.sin(s.yaw))<.2)view(.86,.24);
    if(key==='plane'||key==='space'&&n===2)view(...[[0,0],[0,Math.PI/2-.0001],[Math.PI/2,0]][s.plane]);
    if(key==='mask'||key==='preset'){animation=null;joined=0}
    controls();
    const focus=lab.querySelector('[data-key="'+key+'"][data-n="'+n+'"]');
    if(focus)focus.focus({preventScroll:true});
    if(custom&&find('.sd-custom'))find('.sd-custom').open=true;
    find('.sd-panel').scrollTop=key==='tab'?0:panelScroll;
    request();
  }
  lab.addEventListener('click',e=>{
    const b=e.target.closest('button[data-key]');
    if(b)update(b.dataset.key,+b.dataset.n);
  });
  lab.addEventListener('input',e=>{
    const k=e.target.dataset.param;
    if(k){
      if(playing&&['winding','step'].includes(k)){playing=false;find('[data-key=play]').textContent='播放'}
      s[k]=+e.target.value;request();
    }
  });
  lab.onclose=()=>{playing=false;animation=transition=null;cancelAnimationFrame(frame);frame=0};
  const observer=new ResizeObserver(()=>request(false));
  document.getElementById('saddleOpen').onclick=()=>{
    lab.showModal();
    const css=getComputedStyle(lab);
    palette=Object.fromEntries(Object.entries({ink:'text',soft:'sub',warm:'beam',green:'field',blue:'sky',red:'rose',bg:'ink'}).map(([key,v])=>[key,css.getPropertyValue('--'+v).trim()]));
    scene??=saddleScene(host,rotate,i=>update(s.tab===1?'index':'mask',i),v=>{s.pos=v;request()});
    observer.observe(host);controls();request();
  };
})();
