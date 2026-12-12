'use strict';
const missions=[
 ['暗斑是夹杂物吗？','真实钢材盲判','每个候选先看背散射图，再比对能谱，最后看研究者的标注。'],
 ['图像为什么一直晃？','模拟诊断','一段周期性波纹，两个可能的运动来源。'],
 ['调焦之后还有拖影','模拟诊断','横向模糊变成纵向模糊，哪项校正值得试？'],
 ['哪里来的白斑？','模拟诊断','分辨形貌、材料差异与随时间变化的荷电。'],
 ['未知样品的验收报告','综合实训','选取最少的额外证据，写出能复核的判断。']
];
const puzzles=[
 {n:51,states:[{sample:2,fault:1},{sample:2,fault:1,dwell:.6},{sample:2,fault:1,dwell:.6,channel:2}],
  labels:['原始帧','改行周期','同步 BSE'],
  facts:['线阵边缘呈周期性起伏。只能看到一条信号。','减短行周期后，一个周期覆盖的扫描行数增加。','同步的另一通道也出现位置起伏，两路信号共用扫描轨迹。'],
  q:['这些图能定位到哪一步？','一定是样品在振动','一定有工频杂散场','相对落点受到周期性干扰，来源待查',3,'改变行周期可暴露时间特征。仅凭两路图仍无法区分样品运动和束偏转，需要独立的位置或环境记录。']},
 {n:22,states:[{focus:-1.9,stigma:2},{focus:1.9,stigma:2},{focus:0,stigma:0}],
  labels:['焦点一侧','焦点另一侧','方向补偿后'],
  facts:['注意微球的轮廓向哪个方向拉长。','越过焦点，拖尾的主方向转过约 90°。','在模型中补偿两个方向的焦距差，再调焦，颗粒恢复圆整。'],
  q:['最能解释三次观察的是哪一项？','普通离焦','二重像散','放大倍率不足',2,'二重像散会分开两条焦线。两个方向先后收窄，改变焦点时模糊长轴可以转过直角。']},
 {n:49,states:[{sample:1,fault:3},{sample:1,fault:3},{sample:1,fault:0}],
  labels:['首帧','稍后','消除附加电场'],
  facts:['亮区伴有局部异常，单张图不够判定材料。','同一视场稍后再看，亮度和条纹都变了。','在模拟器里只关闭荷电扰动，亮斑和跳行同时消失。'],
  q:['最符合该受控对照的解释是什么？','表面电荷影响入射束与收集','发现一块新相','表面有固定的凸起',1,'关闭荷电变量后伪影消退。真实材料还需核对接地、采集历史、形貌及其他通道。']},
 {n:52,states:[{sample:1},{sample:1,channel:2},{sample:1,channel:1}],
  labels:['侧置 SE','同处 BSE','镜筒内 SE'],
  facts:['先记录特征位置、轮廓和灰度。此时材料和几何都未知。','视场和束流保持一致。背散射通道中部分区域的明暗差异明显增大。','表面边界与材料反差的空间分布不同。没有能谱，仍需给结论留出余地。'],
  q:['哪条判断可以写进报告？','最亮处就是金','此处存在 BSE 反差，成分解释需要补证','相差的灰度就是高度差',2,'接下来可比较界面两侧与空白处的能谱，必要时再检验取向。模型隐藏样品为抛光合金。']}
];
function challenges(key){
 const k=Number(key);
 if(!key||!Number.isInteger(k)||!missions[k]){
  main.innerHTML=`<div class="wrap challenges">${heading('案例挑战','先记录观察，再选下一条证据。证据不足也可以是一项好判断。')}
  <div class="casesList">${missions.map(([title,type,detail],i)=>`<a href="#cases/${i}">${i?'<canvas width="300" height="174" aria-hidden="true"></canvas>':'<img src="art/528.png" alt="钢中近圆形暗斑">'}<div><small>${type}</small><h2>${title}</h2><p>${detail}</p></div>${icon('ArrowRight')}</a>`).join('')}</div></div>`;
  $$('canvas',main).forEach((c,i)=>c.getContext('2d').putImageData(scanFrame({...instrumentDefault,...puzzles[i].states[0]},300,174).image,0,0));
  return;
 }
 main.innerHTML=`<div class="wrap test"><a class="back" href="#cases">${icon('ChevronLeft',16)}案例挑战</a>${heading(missions[k][0],missions[k][2])}<div id="caseBody"></div></div>`;
 if(!k)return steel();
 const puzzle=puzzles[k-1];
 $('#caseBody').innerHTML=`<div class="questionView"><div><canvas width="512" height="360" role="img" aria-label="合成诊断实验图"></canvas>${tabs(puzzle.labels.map((v,i)=>[i,v]),'clue',0,'查看证据')}<p id="story" aria-live="polite"></p></div>
 <div><div class="quiz panel" id="caseQuiz"></div>${jump('#learn/'+puzzle.n,'查看相关原理','ghost','BookOpen')}</div></div>
 ${k===4?`<h2>交一份观察记录</h2><p>记录现象、备选解释、已做对照、下一步和局限。草稿保存在本机。</p><textarea rows="6" id="notes" aria-label="观察记录"></textarea><button id="saveNotes" class="btn primary">${icon('Download')}导出报告</button>`:''}`;
 if(k===4){
  const field=$('#notes');field.value=store.read('report','');
  field.oninput=()=>store.set('report',field.value);
  $('#saveNotes').onclick=()=>downloadText('SEM-Atlas-观察记录.md','# '+missions[k][0]+' · 合成样品\n\n'+puzzle.labels.map((l,i)=>l+'　'+puzzle.facts[i]).join('\n\n')+'\n\n'+field.value);
 }
 function reveal(i){
   selectIn(main,'clue',i);
   const field=$('canvas',main);
   field.getContext('2d').putImageData(scanFrame({...instrumentDefault,...puzzle.states[i]},512,360,k===3?i:0).image,0,0);
   $('#story').textContent=puzzle.facts[i];appear($('#story'));
 }
 choices(main,'clue',n=>reveal(+n));reveal(0);
 quiz($('#caseQuiz'),null,puzzle.q,false);
}
function steel(){
 const names=['倾向排除','倾向计入','证据不足'];
 let index=store.read('steelIndex',0);
 const states=store.read('steelAnswers',specimens.map(()=>({stage:0,votes:[]})));
 $('#caseBody').innerHTML=`<div class="questionView">
 <div><figure id="raw"><strong id="caseId"></strong><div class="holder"><img id="steel" alt=""></div><div><i></i> 5 µm</div></figure>
 <p class="small">抛光钢材 · 实测 BSE · 0.33 µm/像素。全组保持同一比例。</p></div>
 <div><div class="between"><strong>候选区域</strong>${tabs(specimens.map((v,i)=>[i,i+1]),'region',0,'选择题目')}</div>
 <p id="instruction"></p>${tabs(names.map((v,i)=>[i,v]),'vote',-1,'选择你的判断')}
 <div id="evidence" aria-live="polite"></div><button class="btn primary" id="reveal"></button></div></div>
 <details class="sources"><summary>原图、数据与参考答案</summary>
 <p>Robert Musi、Kathrin Thiele、Susanne Michelic 的 Ti-ULC 钢夹杂物数据集 1.0.0，CC BY 4.0。测试集中精选六组原始 16 位 PNG。JEOL JSM-7200F，15 kV，400×，EDS 每处 1 至 3 秒。成分只列非零项，显示到小数点后两位。未提供每处的原始谱。研究者综合形貌与成分判别，排除了等效圆直径小于 2 µm 的对象。这里的类别比例与整批材料无关。</p>
 ${outside('https://zenodo.org/records/20758431','原始数据')}${outside('https://link.springer.com/article/10.1007/s00501-026-01752-3','研究方法')}${outside('https://creativecommons.org/licenses/by/4.0/','许可说明')}</details>`;
 function update(){
   const {stage,votes}=states[index],s=specimens[index],el=$('#steel');
   store.set('steelIndex',index);store.set('steelAnswers',states);
   el.src='art/'+s.id+'.png';el.style.width=s.w+'%';el.alt=clues[index][0];
   $('#caseId').textContent='test_'+String(s.id).padStart(6,'0')+'　·　'+s.w+' × '+s.h+' px';
   selectIn(main,'region',index);selectIn(main,'vote',votes[stage]??-1);
   $('[data-vote]').parentElement.hidden=stage===2;
   $('#instruction').textContent=['先凭形貌决定，是否把它计入钢中的非金属夹杂物？','对照成分表，可以重新判断。','回看两次判断，哪一条证据最有价值？'][stage];
   const e=Object.entries(s.eds).filter(([,c])=>c>0).sort((a,b)=>b[1]-a[1]);
   $('#evidence').innerHTML=stage?`<div class="explain">${['看图','看成分'].slice(0,stage).map((name,i)=>name+'　'+(names[votes[i]]||'未答')).join('　/　')}</div>
    <strong>EDS 质量百分比</strong><div class="elements">${e.map(([t,c])=>`<span>${t} ${c.toFixed(2)}%</span>`).join('')}</div>${stage===2?`<h3>研究者标注 · ${s.label?'计入':'排除'}</h3><p>${clues[index][1]}</p>`:''}`:'';
   $('#reveal').textContent=['查看 EDS 成分','揭示研究者标注','重新判断'][stage];
 }
 choices(main,'region',n=>{index=+n;update();appear($('#steel'))});
 choices(main,'vote',n=>{const {stage,votes}=states[index];votes[stage]=votes[stage]===+n?null:+n;update()});
 $('#reveal').onclick=()=>{
   const state=states[index];state.stage=(state.stage+1)%3;if(!state.stage)state.votes=[];update();appear($('#evidence'))
 };update();
}
