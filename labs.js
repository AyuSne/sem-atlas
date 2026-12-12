'use strict';
const opticsList={
 gun:['热发射电子枪','开关杯极与阳极，比较穿孔射线。',14,'Zap'],
 coil:['线圈磁场','反转电流，观察磁场回路和轴向分布。',17,'Magnet'],
 lens:['电磁透镜','比较励磁和电子能量对焦点的影响。',19,'Orbit'],
 electron:['单电子追踪','在入口、透镜中心和出口分解受力。',18,'Atom'],
 scan:['双轴扫描','改变快扫电流，查看波形与落点。',25,'ScanLine'],
 aberration:['六种像差','沿束路移动截面，再对比最终成像。',21,'Aperture']
};
const chapterTools=[
 'scale','scale','scale','raster','accelerate','emit','force','tunnel',
 'raster','raster','motion','split','emit','accelerate','tunnel','aperture',
 'field','force','field','aperture','aperture','focus','width','focus',
 'pivot','raster','dose','dose','scatter','scatter','scatter','spectrum',
 'signal','split','electronics','noise','vacuum','vacuum','tilt','motion',
 'survey','charge','signal','vacuum','scale','focus','signal','noise',
 'charge','dose','motion','split','spectrum','grain','width','survey',
 'accelerate','volume','maps','survey'
];
const deeper={5:'gun',6:'gun',7:'electron',9:'lens',10:'scan',13:'gun',14:'gun',16:'lens',17:'coil',18:'electron',19:'lens',20:'lens',21:'aberration',22:'aberration',23:'aberration',24:'aberration',25:'scan',26:'scan',27:'scan',46:'aberration'};
function mini(el,key,compact=false){
 const [title,question,spec,bounds,,modes]=experiments[key];
 const prev=store.read('lab.'+key,{});
 const values=spec.map(([name,l,h,d],i)=>clamp(prev.values?.[i]??d,l,h));
 let mode=modes?.[prev.mode]?prev.mode:0;
 el.innerHTML=`<div class="exercise">
 <div class="between"><h3>${title}</h3>${compact?jump('#lab/'+key,'展开实验','ghost','Expand'):tool('revert','复位本实验','RotateCcw')}</div>
 <p>${question}</p>
 ${modes?tabs(modes.map((t,i)=>[i,t]),'mode',mode,'实验条件'):''}
 <canvas role="img" aria-label="${title}模拟"></canvas>
 <div class="read" aria-live="polite"></div>
 <div class="params">${spec.map(([name,l,h,d,j,u],i)=>range('v'+i,name,values[i],l,h,j,u)).join('')}</div>
 <details ${compact?'':'open'}><summary>模型与假设</summary><p>${bounds}</p></details></div>`;
 const canvas=$('canvas',el),result=$('.read',el);
 function render(){
   result.textContent=renderExperiment(canvas,key,values,mode);
   canvas.setAttribute('aria-label',title+'。'+result.textContent);
 }
 function apply(){
  selectIn(el,'mode',mode);
  spec.forEach(([name,l,h,d,j,u],i)=>{
   $('#v'+i,el).value=values[i];fillSlider($('#v'+i,el));$('#v'+i+'Out',el).textContent=values[i]+u;
  });
  store.set('lab.'+key,{values,mode});render();
 }
 spec.forEach((s,i)=>$('#v'+i,el).oninput=e=>{values[i]=Number(e.target.value);apply()});
 choices(el,'mode',n=>{mode=+n;apply()});
 if(!compact){
   let original;
   $('#revert').onclick=e=>{
     const undo=Boolean(original);
     const target=original||{values:spec.map(arr=>arr[3]),mode:0};
     original=undo?null:{values:values.slice(),mode};mode=target.mode;
     values.splice(0,values.length,...target.values);apply();
     e.currentTarget.innerHTML=icon(undo?'RotateCcw':'Undo2');
     e.currentTarget.title=undo?'复位本实验':'撤销复位';e.currentTarget.setAttribute('aria-label',e.currentTarget.title);
   };
 }
 watch(canvas,render);render();
}
function lab(key){
 if(Object.hasOwn(opticsList,key)){
   const theme=()=>isDark()?'dark':'light';
   main.innerHTML=`<div class="labnav"><a href="#lab">${icon('ChevronLeft')}全部实验</a><a id="readExperiment" href="#learn/${opticsList[key][2]}">${icon('BookOpen')}配套课程</a></div>
   <div class="labStage" aria-busy="true"><div class="loading" role="status"><strong>正在准备${opticsList[key][0]}…</strong><button id="reloadLab" class="btn" hidden>重新载入</button></div>
   <iframe title="三维电子光学实验室" id="optics" inert src="optics/index.html?${theme()}#${key}"></iframe></div>`;
   const frame=$("#optics");
   const status=$('.loading'),retry=$('#reloadLab');
   function delayed(){
    if(!frame.inert)return;
    $('strong',status).textContent='实验还没准备好。可以稍后再试，或先读配套课程。';
    retry.hidden=false;
   }
   const timer=setTimeout(delayed,12000);
   onEnd(()=>clearTimeout(timer));
   retry.onclick=()=>render();
   listen(frame,'error',delayed);
   themeEffect=()=>frame.contentWindow.postMessage({atlasLight:!isDark()},'*');
   listen(window,'message',e=>{
     if(e.source!==frame.contentWindow||e.data?.atlas!=='optics')return;
     const k=e.data.track?'electron':e.data.mode;
     if(!Object.hasOwn(opticsList,k))return;
     if(frame.inert){
       clearTimeout(timer);status.hidden=true;
       frame.inert=false;frame.parentElement.setAttribute('aria-busy','false');
       if(frame.src.split('?')[1].split('#')[0]!==theme())themeEffect();
       animate(frame,[{opacity:.75},{opacity:1}],165);
     }
     $('#readExperiment').href='#learn/'+opticsList[k][2];
     if(topic!==k){history.replaceState(null,'','#lab/'+k);topic=k}
   });
   return;
 }
 const groups=[['电子与透镜',['accelerate','emit','tunnel','aperture','vacuum','force','field','pivot','focus']],['从样品到信号',['scatter','signal','split','spectrum','raster','electronics']],['采集与诊断',['dose','noise','charge','motion']],['观察与测量',['scale','tilt','width','survey','grain','maps','volume']]];
 if(Object.hasOwn(experiments,key)){
   const n=experiments[key][4];
   const group=groups.find(g=>g[1].includes(key))[1];
   main.innerHTML=`<div class="wrap singleExp"><a class="back" href="#lab">${icon('ChevronLeft',17)}全部实验</a><div class="bench">
    <div id="widget" class="panel"></div>
    <aside><h2>从原理看结果</h2><a class="related" href="#learn/${n}">${lessons[n-1].title}${icon('ArrowRight')}</a>
    <h2>同组实验</h2>${group.filter(s=>s!==key).map(s=>`<a class="related" href="#lab/${s}">${experiments[s][0]}${icon('ArrowRight',16)}</a>`).join('')}
    ${jump('#scope','到虚拟电镜试一试','primary','Microscope')}</aside></div></div>`;
   mini($('#widget'),key);
   return;
 }
 main.innerHTML=`<div class="wrap experiments">${heading('物理实验室','从单个电子到整幅图像，选择一个想弄懂的现象。')}
 <div class="optical"><div><h2>三维电子光学</h2><p>剖开镜筒，停下一颗电子，看看它为什么会转弯。</p>${jump('#lab/electron','追踪一颗电子')}</div>
 <a aria-label="进入电磁透镜" href="#lab/lens"><img src="optics/previews/lens.png" alt="透镜磁场与束斑轨迹"></a></div>
 <div class="optlinks">${Object.entries(opticsList).map(([k,[t,q,,i]])=>`<a href="#lab/${k}">${icon(i,25)}<div><strong>${t}</strong><small>${q}</small></div></a>`).join('')}</div>
 ${groups.map(([title,ids])=>`<section class="shelf"><h2>${title}</h2><div>${ids.map(id=>`<a href="#lab/${id}"><div><strong>${experiments[id][0]}</strong><small>${experiments[id][1]}</small></div>${icon('ArrowRight')}</a>`).join('')}</div></section>`).join('')}</div>`;
}
