'use strict';
const spectrumKeys=['Ka1','Ka2','Kb1','La1','Lb1','Ma'],spectrumLabels=['Kα₁','Kα₂','Kβ₁','Lα₁','Lβ₁','Mα'];
function mountElements(state,change){
 const symbols=Object.keys(lineDB);
 const rows=['H . . . . . . . . . . . . . . . . He',
 'Li Be . . . . . . . . . . B C N O F Ne',
 'Na Mg . . . . . . . . . . Al Si P S Cl Ar',
 'K Ca Sc Ti V Cr Mn Fe Co Ni Cu Zn Ga Ge As Se Br Kr',
 'Rb Sr Y Zr Nb Mo Tc Ru Rh Pd Ag Cd In Sn Sb Te I Xe',
 'Cs Ba 57–71 Hf Ta W Re Os Ir Pt Au Hg Tl Pb Bi Po At Rn',
 'Fr Ra 89–103 Rf Db Sg Bh Hs Mt Ds Rg Cn Nh Fl Mc Lv Ts Og',
 '. . La Ce Pr Nd Pm Sm Eu Gd Tb Dy Ho Er Tm Yb Lu .',
 '. . Ac Th Pa U Np Pu Am Cm Bk Cf Es Fm Md No Lr .'];
 const fields=rows.flatMap(row=>row.split(' ')).map(symbol=>{
   const idx=symbols.indexOf(symbol);
   if(idx<0)return '<span>'+(symbol==='.'?'':symbol)+'</span>';
   const z=lineDB[symbol].Z;
   return '<button data-atom="'+idx+'" aria-label="'+symbol+'，原子序数 '+z+'"><small>'+z+'</small>'+symbol+'</button>'
 }).join('');
 $('[data-field=element]').insertAdjacentHTML('afterend',`<div class="elementPick"><button id="elements" aria-haspopup="dialog">在元素周期表中选择</button>
 <dialog id="periodic" aria-labelledby="periodicTitle"><div class="between"><h2 id="periodicTitle">元素周期表</h2>${tool('doneElement','关闭周期表','X')}</div>
 <p id="edgeGuide"></p><div class="elementsScroll"><div class="elementsGrid">${fields}</div></div>
 <p>方格中为可选元素，青色表示入射能量超过当前谱线的吸收边。超过阈值仍需足够的计数才能观察到峰。</p></dialog></div>`);
 const dialog=$('#periodic'),buttons=$$('[data-atom]',dialog);
 $('#elements').onclick=()=>{
   dialog.showModal();
   $('[aria-pressed=true]',dialog).focus({preventScroll:true});
   $('[aria-pressed=true]',dialog).scrollIntoView({block:'nearest',inline:'center'})
 };
 $('#doneElement').onclick=()=>dialog.close();
 for(const b of buttons)b.onclick=()=>{
    const element=+b.dataset.atom,atom=lineDB[symbols[element]];
    const line=atom[spectrumKeys[state.line]]?state.line:spectrumKeys.findIndex(k=>atom[k]);
    change({element,line});dialog.close()
 };
 return ()=>{
    $('#edgeGuide').textContent=state.energy+' keV · '+spectrumLabels[state.line]+'　已选 '+symbols[state.element];
    for(const b of buttons){
      const atom=lineDB[symbols[+b.dataset.atom]],edge=atom[spectrumKeys[state.line]]?.[1];
      b.classList.toggle('excited',state.energy*1000>edge);
      b.title=edge?'吸收边 '+edge+' eV':'该谱线未收录';
      b.setAttribute('aria-pressed',String(+b.dataset.atom===state.element));
    }
    const atom=lineDB[symbols[state.element]];
    [...$('#p-line').options].forEach((opt,i)=>opt.textContent=spectrumLabels[i]+(atom[spectrumKeys[i]]?'':' · 未收录'))
 }
}
(()=>{
 const {T,B,M,P,C,G,R,tau,rad,fixed,sq,pixels}=Studio;
 const elements=Object.keys(lineDB);
 const lines=spectrumKeys,labels=spectrumLabels;
 const gaussian=(E,E0,fwhm)=>Math.exp(-.5*sq((E-E0)*2.355/fwhm));
 register('spectra','特征线与伪峰',53,'跨过吸收边，辨认连续谱、和峰与逃逸峰。',[
 ['element','元素 · 按原子序数',elements.map(e=>lineDB[e].Z+'　'+e),elements.indexOf('Fe')],
 ['line','目标谱线',labels],['energy','着陆能量',.5,30,12,.1,' keV'],
 ['resolution','半高全宽',8,220,100,2,' eV'],['pile','脉冲堆积',0,45,12,1,'%'],
 ['escape','硅逃逸峰',['隐藏','显示'],1],['zoom','观察',['全谱','目标峰附近']],['rate','输入率',1,150,40,1,' kcps']
 ],(g,s)=>{
  const symbol=elements[s.element],atom=lineDB[symbol],beam=s.energy*1000;
  const l=lines[s.line],target=atom[l];
  const [a,b]=g.split(.39),area=g.panel(a,symbol+'　·　能级跃迁','点为示意，非实际电子排布');
  const [x,y,w,h]=area,u=x+w/2,v=y+h/2,d=Math.min(w,h)/9;
  g.ball(u,v,.46*d,R);
  for(let i=1;i<=4;i++){
    g.dot(u,v,d*i,M,.8);
    const n=Math.min([0,2,8,12,16][i],Math.max(0,atom.Z-[0,0,2,10,22][i]));
    for(let j=0;j<n;j++)g.dot(u+d*i*Math.cos(tau*j/n),v+d*i*Math.sin(tau*j/n),2.3,P);
    g.text(u-d*i*.72,v+d*i*.72,'KLMN'[i-1],C)
  }
  const start=[2,2,3,3,3,4][s.line],end=[1,1,1,2,2,3][s.line];
  const active=target&&beam>target[1],phase=s.t;
  if(active){
    g.arrow(u+d*start,v,u+d*end,v,B);
    g.ball(u+d*(start-(start-end)*Math.min(1,phase*2)),v,4,T);
    if(phase>.5)g.path(Array.from({length:40},(_,i)=>[u+end*d+i*d/35,v-i*d*(phase-.5)*.14+3*Math.sin(i*.9)]),B,1.5)
  }
  const e=target?.[0]||0,window=s.zoom?Math.max(170,2.25*s.resolution):0;
  const lo=window?Math.max(0,e-window):0,hi=window?e+window:Math.max(beam*1.1,active?2.16*e:e*1.08);
  const plot=g.axes(b,'光子能谱 · 相对计数',fixed(lo/1000,3)+' 到 '+fixed(hi/1000,3)+' keV');
  const peaks=[];
  lines.forEach((k,j)=>{
   if(!atom[k]||beam<=atom[k][1])return;
   const [E,edge]=atom[k];
   const weight=(j===s.line?1:[.72,.36,.15,.42,.16,.22][j])*Math.min(1,Math.log(beam/edge)*2);
   peaks.push([E,weight,j===s.line?B:T,labels[j]]);
   if(E>1839&&s.escape)peaks.push([E-1739.8,weight*.078,P,'逸出']);
   if(s.pile)peaks.push([E*2,weight*s.pile/100,R,'和峰'])
  });
  const full=energy=>.12*Math.max(0,1-energy/beam)/(1+energy/1500);
  const lineY=E=>peaks.reduce((sum,[p,wt])=>sum+wt*gaussian(E,p,s.resolution),full(E));
  const max=Math.max(.25,...peaks.map(([E])=>lineY(E)*1.18));
  g.graph(plot,t=>full(lo+t*(hi-lo))/max,M);
  g.graph(plot,t=>lineY(lo+t*(hi-lo))/max,T,1.6,Math.min(1600,Math.max(400,(hi-lo)/s.resolution*3)));
  for(const [k,amp,col,title] of peaks){
   if(k<lo||k>hi)continue;
   const x=plot[0]+plot[2]*(k-lo)/(hi-lo),y=plot[1]+plot[3]*(1-lineY(k)/max);
   g.dot(x,y,2.7,col);if(k===e||title==='和峰'&&k===2*e)g.text(x,y-11,title,col)
  }
  const recorded=s.rate/(1+s.rate*.004);
  return target?`${symbol} ${labels[s.line]} · ${e} eV，吸收边 ${target[1]} eV，过压比 ${fixed(beam/target[1],2)}，${active?'可激发':'未越过阈值'}。示例死时间下输出 ${fixed(recorded)} kcps。`:'此元素没有收录所选谱线，请换壳层。图中保留可激发的其他谱线。'
 },{time:'跃迁',limit:'XrayDB 10.0 提供线能量与吸收边。峰形为高斯，谱高为相对值，蓝点为硅逃逸峰，红点为同能和峰，仅画所选能窗。另用 4 µs 非延长型死时间估计总输出率。谱图不能直接给出元素浓度。'});
 let imageBox;
 register('datacube','像素背后的整张谱',53,'沿能量方向切开数据立方体，追踪亮斑的谱线。',[
 ['x','列',0,63,22],['y','行',0,47,23],['center','能窗中心',2200,2460,2310,2,' eV'],['width','能窗全宽',6,180,30,2,' eV'],
 ['absorb','吸收',0,100,15,1,'%'],['resolution','半高全宽',8,120,62,2,' eV']
 ],(g,q)=>{
   const boxes=g.split(.52),area=g.panel(boxes[0],'模拟切片 · 局部计数图','点选图像，取出该像素的谱');
   const {cube,img}=q.memo('spectra',[q.absorb,q.resolution,q.center,q.width],()=>{
     const cube=new Float32Array(64*48*131);
     const a=Array.from({length:131},(_,i)=>gaussian(2200+2*i,lineDB.S.Ka1[0],q.resolution));
     const b=Array.from({length:131},(_,i)=>gaussian(2200+2*i,lineDB.Pb.Ma[0],q.resolution));
     const img=pixels(64,48,(x,y,j)=>{
       const A=90*Math.exp(-(sq(x-22)+sq(y-20))/125)*Math.exp(-q.absorb/55),B=83*Math.exp(-(sq(x-42)+sq(y-27))/128)*Math.exp(-q.absorb/105);
       let sum=0,k=0;
       for(let t=0;t<131;t++){
        const n=3+A*a[t]+B*b[t];cube[j*131+t]=n;
        if(Math.abs(2200+2*t-q.center)<=q.width/2){sum+=n;k++}
       }
       return sum/Math.max(1,k)/92;
     });
     return {cube,img}
   });
   const [x,y,w,h]=area,L=Math.min(w/64,h/58),left=x+(w-64*L)/2,top=y+(h-48*L)/2;
   const dh=(q.center-2200)/260;
   for(let k=3;k>0;k--)g.rect(left+k*L,top-k*L,64*L,48*L,'#3a5977');
   g.line(left,top-3*L*dh,left+64*L,top-3*L*dh,B,1.5);
   imageBox=g.image([left,top,64*L,48*L],img);
   g.cross(left+(q.x+.5)*L,top+(q.y+.5)*L,7,T);
   const plot=g.axes(boxes[1],'S Kα₁ 与 Pb Mα','2.20 到 2.46 keV · 131 道');
   const start=(q.y*64+q.x)*131,signal=cube.subarray(start,start+131);
   const min=Math.max(0,(q.center-q.width/2-2200)/260),max=Math.min(1,(q.center+q.width/2-2200)/260);
   g.rect(plot[0]+min*plot[2],plot[1],plot[2]*(max-min),plot[3],B+'35');
   g.graph(plot,(_,i)=>signal[i]/108,T,1.8,130);
   const integral=signal.reduce((s,c,i)=>s+(i/130>=min&&i/130<=max?c:0),0);
   return `像素 (${q.x}, ${q.y}) · 窗内期望计数 ${fixed(integral)}。两峰相距 ${fixed(lineDB.Pb.Ma[0]-lineDB.S.Ka1[0])} eV。逐渐加宽能窗，找出邻峰混入的区域。`
 },{touch:(x,y)=>{const [u,v,w,h]=imageBox;if(x>=u&&x<u+w&&y>=v&&y<v+h)return {x:Math.floor((x-u)*64/w),y:Math.floor((y-v)*48/h)}},hint:'图上点选或调整行列。',limit:'64 × 48 × 131 个合成期望计数。采用 XrayDB 线能量，两个区域的自吸收权重分别设置。亮度按窗内每道平均计数显示，数值报告总和，窗口在谱段边缘截断。'});
 register('kikuchi','晶体与菊池带',54,'转动晶格，让预测条带与未知花样重合。',[
 ['theta','绕轴转角',-90,90,12,1,'°'],['tilt','晶体俯仰',-65,65,16,1,'°'],['spacing','所选晶面间距',.1,.4,.2,.01,' nm'],['energy','着陆能量',5,30,20,.5,' keV'],
 ['what','观察',['自由旋转','取向匹配','相似结构','结合 EDS']],['candidate','候选相',['含铁相','含铌相'],0,s=>s.what>=2],
 ['use','标记晶面族',['100','110','111']]
 ],(g,s)=>{
   const [a,b]=g.split(.42),v=g.view(g.panel(a,'立方晶格','青色标出所选晶面上的点'),s.theta*rad,s.tilt*rad,4,4);
   const miller=[[1,0,0],[1,1,0],[1,1,1]][s.use];
   const pts=[];
   for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++)for(let k=-1;k<=1;k++){
    const p=[i,j,k],q=v.pt(...p);
    pts.push([q,p.reduce((u,x,i)=>u+x*miller[i],0)]);
    for(let axis=0;axis<3;axis++)if(p[axis]<1){const o=p.slice();o[axis]++;v.line3(p,o,G)}
   }
   pts.sort((a,b)=>a[0][2]-b[0][2]).forEach(([[x,y],d])=>g.ball(x,y,d===0?4:2.8,d===0?T:M));
   const [x,y,w,h]=g.panel(b,'衍射屏 · 几何投影',s.what?'橙线目标 · 青色预测':'带宽随晶面间距而变');
   const cx=x+w/2,cy=y+h/2,S=Math.min(w,h)/2;
   const normals=[[1,0,0],[0,1,0],[0,0,1],[1,1,0],[1,-1,0],[0,1,1],[1,0,1],[1,1,1],[1,-1,1],[1,1,-1]];
   const wavelength=1.2264/Math.sqrt(s.energy*1000*(1+s.energy/1022));
   const lattice=s.spacing*Math.hypot(...miller);
   const bragg=n=>Math.asin(wavelength*Math.hypot(...n)/(2*lattice));
   const theta=bragg(miller);
   g.clip([x,y,w,h],()=>{
     function pattern(yaw,pitch,ref){
       const p=g.view([0,0,2,2],yaw*rad,pitch*rad,2,2);
       for(const n of normals){
        const [xx,yy,z]=p.pt(...n),X=xx-1,Y=yy-1,l=Math.hypot(X,Y);
        if(l<.01)continue;
        const dx=X/l,dy=Y/l,dist=-z*S*.86/l;
        const mx=cx+dx*dist,my=cy+dy*dist;
        const highlight=miller.join()===n.join();
        const color=ref?B:highlight?T:P;
        const width=bragg(n)*S*2*Math.hypot(1,z/l);
        g.line(mx-4*S*dy,my+4*S*dx,mx+4*S*dy,my-4*S*dx,color+(ref?'cc':'40'),ref?1.4:Math.max(2,width));
        if(!ref)for(const j of [-.5,.5])g.line(mx-4*S*dy+dx*width*j,my+4*S*dx+dy*width*j,mx+4*S*dy+dx*width*j,my-4*S*dx+dy*width*j,color+'aa',.8)
       }
     }
     pattern(s.theta,s.tilt,false);
     if(s.what)pattern(26,18,true);
   });
   const aligned=s.theta===26&&s.tilt===18;
   return `波长 ${fixed(wavelength*1000,2)} pm，所选晶面布拉格半角约 ${fixed(theta/rad,2)}°。${s.what?(aligned?'满足本例目标角度。':'目标 26°、18°，逐组核对。'):''}${s.what===3?(s.candidate?'BSE 亮区伴随 Nb 峰，支持含铌候选。':'本例 EDS 指向富铌区，需复核含铁相。'):s.what===2?'两种候选共享几何花样。试试结合 EDS。':''}`
 },{limit:'以立方晶面法向在平面投影屏上构造带中心，按相对论电子波长、指定晶面间距与一级布拉格条件估计带宽。每次换晶面族时保持指定间距，用它反推晶格常数。忽略动力学强度、晶体等价取向与真实仪器几何。EDS 为设定的互补证据。'});
})();
