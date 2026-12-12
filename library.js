'use strict';
const glossary=`扫描电子显微镜|SEM · Scanning Electron Microscope|用聚焦电子束扫描样品，以各通道测到的信号建立空间分布图。|1
分辨率|Resolution|在指定样品、信号和判据下分开相邻细节的能力。需要看边界与噪声。|2
倍率|Magnification · Mag|显示宽度除以实际扫描宽度。同一张图换屏幕时优先看标尺。|3
像素|Pixel|按采样时序写入图像的一个格子。不同位置发出的信号可能共同贡献一个格子。|4
电势|Potential|单位正电荷的电势能。负电子移向更高电势时，电势能下降。|5
功函数|Work function|把电子从费米能级移到表面外真空能级所需的最小能量。|6
洛伦兹力|Lorentz force|带电粒子在电磁场中的受力。静磁场部分垂直于瞬时速度，能改变方向。|7
量子隧穿|Tunneling|粒子有机会穿过经典条件下无法越过的有限势垒。|8
电子光学镜筒|Column|把电子源、透镜、光阑和偏转器沿电子传播路径组织在一起的系统。|9
同步|Synchronization|把一段采集时间对准一个扫描位置。带宽不够时前一格的响应会拖到下一格。|10
漂移|Drift|样品和束的相对位置缓慢变化，可能在一帧之内把结构拉斜。|51
衬度|Contrast · 反差|不同区域的信号差异。材料、坡向和收集几何都可能改变明暗。|12
热发射|Thermionic · W · LaB₆|加热提高了能越过表面势垒的电子比例。|13
韦内尔特杯|Wehnelt|包围灯丝的控制电极。偏压与几何形状一起影响发射区和初步聚焦。|14
交叉点|Crossover|电子束第一次会聚的有限束腰，后面的透镜可以对它缩小成像。|14
场发射|FEG · Schottky|强电场改变势垒。冷场源依靠隧穿，肖特基源还借助热激发和势垒降低。|15
亮度|Brightness · 电子源|每单位面积、每单位立体角里的电流。显示器上的亮度调节另有含义。|16
探针电流|Probe current · 束流|实际到达样品的电子电流。由电流和时间可估计平均入射电子数。|16
磁轭|Yoke|软磁材料提供低磁阻返回路径，使更多磁通沿设计的磁路闭合。|17
极靴|Pole piece|靠近束路的磁路端部。通孔、端面与间隙决定聚焦场的空间形状。|17
磁通量|Magnetic flux|穿过指定面积的磁感应强度法向分量的积分。|17
电磁透镜|Magnetic lens|以非均匀磁场使电子先获得环向运动，再向光轴会聚。|18
聚光镜|Condenser|改变电子源像的缩小倍率和进入光阑的束流条件。|19
光阑|Aperture|限制可通过的电子与角度。孔径太小时，衍射和信号不足会限制细节。|19
物镜|Objective lens|电子束抵达样品之前的最终聚焦元件。|20
工作距离|WD · Working distance|物镜下端参考面到聚焦表面的轴向距离，影响像差、景深和探测几何。|20
景深|DOF · Depth of field|在指定清晰度判据下允许的样品高度变化范围。|20
球差|Spherical aberration|相同能量、不同入射半径的电子有不同焦点。普通正球差下外圈先会聚。|21
色差|Chromatic aberration|能量不同的电子经过同一透镜时，偏转和会聚位置不同。|21
像散|Astigmatism · Stigma|两个正交方向会聚位置分开。穿过焦点时模糊主轴可能转过直角。|22
彗差|Coma|倾斜或离轴束的孔径相关误差产生非对称拖尾。|23
场曲|Field curvature|不同扫描位置的最佳聚焦点构成曲面，平面样品可能中心与边缘先后清晰。|23
畸变|Distortion|实际落点相对指令产生非线性位置偏差。点很精细，网格仍可能弯曲。|23
对中|Alignment|让电子束与电子光学系统的参考轴、光阑或支点满足预期几何关系。|24
扫描支点|Pivot point|不同扫描轨迹接近共同交点的位置。双级偏转可同时约束束位置与角度。|25
光栅扫描|Raster scan|快轴往复扫线、慢轴逐行前进的常见采集方式。|26
驻留时间|Dwell time|分配给一个像素的信号采集时间。正扫时间还需乘上像素数。|27
电子注量|Fluence · Dose|单位面积累计入射的电子数。相同注量也可能有不同时间结构。|28
散射|Scattering|电子在样品中改变方向或转移能量。一个电子可能多次散射。|29
相互作用体积|Interaction volume|许多入射电子在固体中传播、散射和沉积能量涉及的空间范围。|30
二次电子|SE · SE1 · SE2 · SE3|激发后逸出的低能电子。产生位置与激发它的电子历史影响有效信息。|31
特征 X 射线|Characteristic X-rays|原子内层空位被填补时可能发出的光子，能量与能级差有关。|32
侧置探测器|ET · Everhart–Thornley|常用栅网、闪烁体、光导管和光电倍增管收集并放大信号。|33
镜筒内探测器|In-lens · InLens|利用镜筒内的电子光学系统收集信号，具有能量和方向选择性。|33
背散射电子|BSE · Backscattered electrons|经散射重新逸出的入射电子。产额与平均原子序数、角度和晶体取向等有关。|34
半导体探测器|Solid-state detector|在半导体内产生并收集电子与空穴，把能量沉积转换成电信号。|35
信噪比|SNR · Shot noise|有用信号与噪声的比。在独立计数模型下，计数涨至四倍，信噪比才翻倍。|36
差分抽气|Differential pumping|通过限流和分区抽气，让不同腔室维持不同的压力。|37
真空计|Vacuum gauge|测量所在位置的压力。不同原理的量程和气体依赖性不同。|38
共心高度|Eucentric height|观察点接近倾转轴的高度，改变倾角时目标的横向位移较小。|39
杂散场|Stray field|额外的电磁场可能扰动电子轨迹，需要结合独立记录识别来源。|40
代表性|Sampling|所选样品与区域反映目标总体的程度。漂亮视场容易被过度选择。|41
导电镀层|Coating|帮助电荷导走，也可能改变表面轮廓与元素信号。|42
制样伪影|Preparation artifact|固定、切割、抛光和镀层等改变样品所产生的表观结构。|43
低真空|Variable pressure|允许在较高的样品室气压下观察。气体既可帮助中和电荷，也会造成散射。|44
视场|FOV · Field of view|扫描实际覆盖的样品范围。特定视场宽度和像素数共同决定采样间距。|45
调焦|Focus|移动最佳束腰位置，让样品表面的探针尽可能小。|46
着陆能量|Landing energy|电子实际抵达样品时的能量，受加速电压和样品电势等影响。|47
帧平均|Frame averaging|多帧取平均以减弱独立噪声，漂移时应先检查配准。|48
荷电|Charging · 充电 · 放电|净电荷积累形成局部电场，可能改变入射轨迹、二次电子逸出与收集。|49
污染|Contamination|受照区域可能形成含碳沉积，留下扫描框并改变细节。|50
通道衬度|Channeling|晶体取向改变入射电子在晶格中的传播与散射，成分相同也可能有明暗差。|52
能谱|EDS · EDX · WDS|EDS 按 X 射线光子能量分析。WDS 按波长分辨，可帮助检查部分谱线重叠。|53
电子背散射衍射|EBSD · 菊池带|用衍射花样和候选晶体结构推断晶体取向和相。|54
不确定度|Uncertainty · 标定|表征根据现有信息归属于被测量的量值分散程度。标尺和判边都是来源。|55
等效圆直径|ECD · 粒径|面积相同的圆的直径。对狭长或团聚颗粒需同时说明形状和分割规则。|56
减速成像|Beam deceleration|电子在镜筒内维持较高能量，在样品前减速到较低着陆能量。|57
双束显微镜|FIB-SEM|聚焦离子束与电子束结合，可从连续截面构建三维数据。|58
阴极发光|CL · EBIC|CL 记录电子激发产生的光。EBIC 测量电子束感生电流，两者都可与形貌配准。|59
自动采集|Automation · AI|把定位、调参、判定与保存连起来。独立复核和失败记录决定可信范围。|60`.split('\n').map((line,i)=>{const [word,en,desc,n]=line.split('|');return {i,word,en,desc,n:+n}});
const fold=s=>s.toLowerCase().replace(/[^\p{L}\p{N}]/gu,'');
const lookup=[...Object.entries(workshop).map(([k,e])=>[e.title,e.desc+' '+guidesLab[k].text+' '+e.parts.map(p=>p.name+' '+(p.items||[]).join(' ')).join(' '),'#lab/'+k,'实验']),...glossary.map(t=>[t.word,t.en+' '+t.desc,'#library/'+t.i,'术语']),...lessons.map(l=>[l.title,l.section+' '+l.parts.flat().join(' '),'#learn/'+l.id,'课文']),...Object.entries({...experiments,...opticsList}).map(([k,v])=>[v[0],v[1],'#lab/'+k,'实验']),...missions.map(([t,,p],i)=>[t,p,'#cases/'+i,'案例'])].map(r=>[...r,fold(r[0]),fold(r[1])]);
function findItems(input){
 const q=fold(input);
 if(!q)return [];
 return lookup.map(([title,desc,url,tag,t,d])=>{
  let score=(t===q?120:t.includes(q)?60:0)+(d.includes(q)?15:0);
  if(q.length>1)for(let i=0;i<q.length-1;i++)score+=t.includes(q.slice(i,i+2))?4:d.includes(q.slice(i,i+2))?1:0;
  return {score,title,desc,url,tag};
 }).filter(r=>r.score).sort((a,b)=>b.score-a.score);
}
function searchDrawer(){
 popup('搜索',`<input id="query" type="search" placeholder="输入工作距离、BSE、晃动…" aria-label="输入关键词" maxlength="100"><div id="results"></div>`);
 const input=$('#query');
 function find(){
  const rows=findItems(input.value).slice(0,18);
  $('#results').innerHTML=!input.value?'<p>常用主题</p>'+['加速电压','像散','电子束','荷电','视场','分辨率'].map(t=>`<button class="btn" data-term="${t}">${t}</button>`).join(''):rows.map(r=>`<a href="${r.url}" class="related"><span>${r.title}</span><small>${r.tag}</small></a>`).join('')||'<p>没有匹配项。试试中文全名、英文缩写或更短的词。</p>';
  $$('[data-term]',body).forEach(b=>b.onclick=()=>{input.value=b.dataset.term;find();input.focus()});
 }
 input.oninput=find;input.onkeydown=e=>{if(e.key==='Enter'&&!e.isComposing)$('#results a')?.click()};find();input.focus();
}
function library(key){
 const term=key!==''?glossary.find(t=>String(t.i)===key):null;
 if(term){
   const l=lessons[term.n-1];
   main.innerHTML=`<div class="wrap definition"><a class="back" href="#library">${icon('ChevronLeft',16)}知识百科</a>
    <h1>${term.word}</h1><p>${term.en}</p><p class="meaning">${term.desc}</p>
    <div id="widget" class="panel"></div><h2>进入课程</h2>${jump('#learn/'+l.id,l.title,'ghost')}
    <h2>相关术语</h2><div class="row">${glossary.filter(t=>t.i!==term.i&&Math.abs(t.n-term.n)<=2).map(t=>jump('#library/'+t.i,t.word,'','')).join('')}</div></div>`;
   mini($('#widget'),chapterTools[term.n-1],true);
   return;
 }
 main.innerHTML=`<div class="wrap glossary">${heading('知识百科',glossary.length+' 个术语，按课程顺序排列。','<input type="search" aria-label="查找术语" id="filter" placeholder="中文、英文或缩写" maxlength="60">')}<div class="dictionary"></div></div>`;
 const filter=$('#filter');
 filter.value=store.read('filter','');
 function paint(){
   const q=fold(filter.value);
   const filtered=glossary.filter(t=>fold(t.word+t.en+t.desc).includes(q));
   $('.dictionary').innerHTML=filtered.map(t=>`<a href="#library/${t.i}"><div><strong>${t.word}</strong><small>${t.en}</small></div><p>${t.desc}</p>${icon('ChevronRight')}</a>`).join('')||'<p>没有匹配项。试试更短的词或英文缩写。</p>';
 }
 filter.oninput=()=>{store.set('filter',filter.value);paint()};paint();
}
