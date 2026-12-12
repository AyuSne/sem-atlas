'use strict';
const $=(selector,root=document)=>root.querySelector(selector);
const $$=selector=>[...document.querySelectorAll(selector)];
const icons={
 aberration:'M3 4L21 18M3 20L21 6M3 12H21M8 2V22M17 3V21',
 scan:'M3 8V4H7M17 4H21V8M3 16V20H7M17 20H21V16M6 9H18L6 15H18',
 rewind:'M4 5V19M19 5L8 12L19 19Z',back:'M15 5L8 12L15 19',next:'M9 5L16 12L9 19',
 vector:'M4 20L19 5M10 5H19V14M4 16V20H8',
 lens:'M3 6C3 2 21 2 21 6S3 10 3 6ZM3 18C3 14 21 14 21 18S3 22 3 18ZM3 6V18M21 6V18M12 2V22',
 coil:'M4 5C4 2 20 2 20 5S4 10 4 7S20 7 20 10S4 15 4 12S20 12 20 15S4 20 4 17S20 17 20 20M4 5V2M20 20V22',
 gun:'M7 3L12 10L17 3M4 8V13H9M20 8V13H15M3 18H9M15 18H21M12 14V22',
 book:'M12 6Q7 2 2 5V20Q7 17 12 21Q17 17 22 20V5Q17 2 12 6V21',
 sun:'M12 7A5 5 0 1 1 11.99 7M12 2V4M12 20V22M2 12H4M20 12H22M5 5L6.5 6.5M17.5 17.5L19 19M5 19L6.5 17.5M17.5 6.5L19 5',
 moon:'M20.8 14A9 9 0 0 1 10 3.2A9 9 0 1 0 20.8 14Z',
 cube:'M12 2L21 7V17L12 22L3 17V7ZM3 7L12 12L21 7M12 12V22',
 pause:'M6 4H9V20H6ZM15 4H18V20H15Z',play:'M6 3.6L20 12L6 20.4Z',
 orbit:'M5 8C-1 11 1 17 12 17C25 17 26 8 15 7M15 4L12 7L15 10M9 11V20M9 4V7',
 plus:'M5 12H19M12 5V19',minus:'M5 12H19',
 target:'M9 3H5Q3 3 3 5V9M15 3H19Q21 3 21 5V9M3 15V19Q3 21 5 21H9M15 21H19Q21 21 21 19V15M12 8A4 4 0 1 0 12.01 8',
 expand:'M4 10V4H10M14 4H20V10M20 14V20H14M10 20H4V14',
 shrink:'M4 10H10V4M14 4V10H20M20 14H14V20M4 14H10V20',
 mouse:'M5 9A7 7 0 1 1 19 9V15A7 7 0 1 1 5 15ZM12 6V10',
 sliders:'M3 6H7M11 6H21M3 12H13M17 12H21M3 18H7M11 18H21M9 4A2 2 0 1 0 9.01 4M15 10A2 2 0 1 0 15.01 10M9 16A2 2 0 1 0 9.01 16',
 undo:'M4 10A8 8 0 1 1 5 17M4 4V10H10',
 split:'M10 4H3V20H10ZM14 4H21V20H14Z',download:'M12 3V16M7 11L12 16L17 11M4 16V21H20V16',
 layers:'M2 7L12 2L22 7L12 12ZM2 12L12 17L22 12M2 17L12 22L22 17',
 wave:'M2 9C7 -1 17 19 22 9M2 15C7 5 17 25 22 15',
 ray:'M3 4L21 20M3 20L21 4M3 12H21',
 cut:'M12 2L21 7V17L12 22L3 17V7ZM3 7L12 12L21 7M12 12V22M12 2V5M12 8V9',
 tag:'M3 3H12L21 12Q22 13 21 14L14 21Q13 22 12 21L3 12ZM8 7A1 1 0 1 0 8.01 7',
 chart:'M3 3V21H22M5 17C12 17 9 5 13 5S14 17 21 17',x:'M6 6L18 18M6 18L18 6'
};
function icon(el,id){
  el.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+icons[id]+'"/></svg>';
}
$$('[data-icon]').forEach(el=>icon(el,el.dataset.icon));
const motion=matchMedia('(prefers-reduced-motion: reduce)');

function deviceMenu(current,open){
 const el=$('#families');
 const isClassic=!equipment[current];
 const thumb=(key)=>`<i data-icon="${key}"></i>`;
 const classic=Object.entries({lens:'电磁透镜',coil:'线圈磁场',gun:'热发射电子枪',scan:'扫描偏转',aberration:'像差实验'}).map(([key,t])=>[key,t]);
 const groups=[['基础观察','lens',classic],...equipmentGroups];
 const selected=isClassic?0:equipment[current].group+1;
 const pick=(id)=>{
    if(!equipment[id]&&!Object.hasOwn(classicDevices,id))return;
    if(open&&equipment[id]){open(id);return}
    if(isClassic&&!equipment[id]){$('[data-mode="'+id+'"]').click();return}
    const page=equipment[id]?'bench.html':'index.html';
    location.replace(page+(document.body.classList.contains('light')?'?light':'?dark')+'#'+id)
 };
 const names=groups.map(([t,i,list],j)=>`<button data-choose="${list[0][0]}" aria-pressed="${j===selected}">${t}</button>`).join('');
 el.innerHTML=`<button id="deviceList" aria-haspopup="dialog" title="全部三维设备">${thumb('layers')}<b>设备目录</b></button><div class="famStrip" role="group" aria-label="实验分类">${names}</div>`;
 if(!isClassic){
   $('nav').innerHTML=groups[selected][2].map(([key,name])=>`<button data-choose="${key}" aria-pressed="${current===key}">${name}</button>`).join('');
 }
 const dialog=$('#allDevices');
 dialog.innerHTML=`<div class="row"><h2>三维设备目录</h2><button id="hideDevices" class="icon" aria-label="关闭">${thumb('x')}</button></div><div class="dirBody">${groups.map(([title,ic,list])=>`<section><h3>${thumb(ic)}${title}</h3><div>${list.map(([id,t])=>`<button data-choose="${id}" aria-pressed="${current===id}">${t}</button>`).join('')}</div></section>`).join('')}</div>`;
 for(const i of [...el.querySelectorAll('[data-icon]'),...dialog.querySelectorAll('[data-icon]')])icon(i,i.dataset.icon);
 $('#deviceList').onclick=()=>dialog.showModal();
 $('#hideDevices').onclick=()=>dialog.close();
 dialog.onclick=e=>{if(e.target===dialog&&e.clientX<dialog.getBoundingClientRect().left)dialog.close()};
 $$('[data-choose]').forEach(b=>b.onclick=()=>{dialog.close();pick(b.dataset.choose)});
 const center=root=>{
   const a=root.querySelector('[aria-pressed=true]');
   if(a)root.scrollLeft+=a.getBoundingClientRect().left-root.getBoundingClientRect().left-(root.clientWidth-a.offsetWidth)/2
 };
 center($('.famStrip'));if(!isClassic)center($('nav'));
 const link=$('#deviceTwin');
 if(link){
   const id=isClassic?classicDevices[current]:Object.keys(classicDevices).find(k=>classicDevices[k]===current);
   link.hidden=!id;
   if(id){
     link.textContent=isClassic?'精细实验':'基础观察';link.onclick=()=>pick(id)
   }
 }
}
