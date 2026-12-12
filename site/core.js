'use strict';
const $=(selector,root=document)=>root.querySelector(selector);
const $$=(selector,root=document)=>Array.from(root.querySelectorAll(selector));
const main=$('#content'), drawer=$('#drawer'), body=$('#drawerBody');
const reduced=matchMedia('(prefers-reduced-motion: reduce)'), dark=matchMedia('(prefers-color-scheme: dark)');
const clamp=(n,l,h)=>Math.max(l,Math.min(n,h));
const pad=n=>String(n).padStart(2,'0');
const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const icon=(id,size=19)=>`<svg width="${size}" height="${size}" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round">${icons[id]}</svg>`;
const jump=(href,text,kind='primary',i='ArrowRight')=>`<a class="btn ${kind}" href="${href}">${text}${i?icon(i,17):''}</a>`;
const tool=(id,name,i)=>`<button id="${id}" class="square" aria-label="${name}" title="${name}">${icon(i)}</button>`;
const listen=(el,event,fn,opts={})=>el.addEventListener(event,fn,{...opts,signal:life.signal});
let life=new AbortController();
function onEnd(fn){life.signal.addEventListener('abort',fn,{once:true})}
function watch(el,fn){const ro=new ResizeObserver(fn);ro.observe(el);onEnd(()=>ro.disconnect())}
function selectIn(el,key,v){for(const b of $$('.option',el))b.setAttribute('aria-pressed',String(b.dataset[key]===String(v)))}
function tabs(items,key,now,label){
 return `<div class="seg" role="group" aria-label="${label}">${items.map(([id,name])=>`<button class="option" data-${key}="${id}" aria-pressed="${id===now}">${name}</button>`).join('')}</div>`;
}
function fillSlider(input){
 input.style.setProperty('--fill',100*(Number(input.value)-Number(input.min))/(Number(input.max)-Number(input.min))+'%');
}
function range(id,title,value,min,max,step,unit='',format=null){
 return `<div class="range"><label for="${id}">${title}<output id="${id}Out" for="${id}">${format?format(value):value+unit}</output></label><input type="range" style="--fill:${(value-min)*100/(max-min)}%" min="${min}" max="${max}" step="${step}" id="${id}" value="${value}"></div>`;
}
const store={
 memory:new Map(),
 read(k,f=null){
   try{return JSON.parse(store.memory.get(k)??localStorage.getItem('atlas.'+k))??f}catch{return f}
 },
 set(k,v){
   const value=JSON.stringify(v);
   store.memory.set(k,value);
   try{localStorage.setItem('atlas.'+k,value)}catch{if(!store.warned){store.warned=true;notify('无法写入本机，进度仅在此页保留')}}
 }
};
let toastTimeout;
function notify(s){const el=$('#notice');clearTimeout(toastTimeout);el.textContent=s;el.classList.add('show');toastTimeout=setTimeout(()=>el.classList.remove('show'),2400)}
function animate(el,frames,time=225){
 if(!el||reduced.matches)return;
 el.getAnimations().forEach(a=>a.cancel());
 return el.animate(frames,{duration:time,easing:'cubic-bezier(.2,.78,.2,1)'});
}
const appear=(el,dy=5)=>animate(el,[{opacity:.78,transform:'translateY('+dy+'px)'},{opacity:1,transform:'none'}]);
function dismiss(){
 if(!drawer.open)return;
 const effect=animate(drawer,[{transform:'none',opacity:1},{transform:'translateX(20px)',opacity:.2}],145);
 if(!effect)drawer.close();
 else effect.onfinish=()=>drawer.close();
}
function popup(title,html){
 drawer.getAnimations().forEach(a=>a.cancel());$('#drawerTitle').textContent=title;body.innerHTML=html;
 if(!drawer.open)drawer.showModal();
 body.scrollTop=0;
 animate(drawer,[{transform:'translateX(28px)',opacity:.65},{transform:'none',opacity:1}]);
}
function download(name,href){const a=document.createElement('a');a.download=name;a.href=href;a.click()}
function downloadText(name,text){
 const url=URL.createObjectURL(new Blob([text],{type:'text/plain;charset=utf-8'}));download(name,url);setTimeout(()=>URL.revokeObjectURL(url),5000)
}
const choices=(root,attr,cb)=>listen(root,'click',e=>{const b=e.target.closest('[data-'+attr+']');if(b)cb(b.dataset[attr],b)});
function heading(title,sub,extra=''){return `<div class="heading"><div><h1>${title}</h1><p>${sub}</p></div>${extra}</div>`}
const navigation={explore:'整机探索',learn:'系统教程',lab:'实验室',scope:'虚拟电镜',cases:'案例挑战',library:'百科'};
let route='',topic='',themeEffect=null;
function isDark(){return document.documentElement.dataset.theme==='dark'}
function applyTheme(theme){
 document.documentElement.dataset.theme=theme;
 const b=$('#theme');b.innerHTML=icon(isDark()?'Sun':'Moon');b.setAttribute('aria-label','切换到'+(isDark()?'浅':'深')+'色');
 themeEffect?.();
}
function outside(url,name){return `<a href="${esc(url)}" target="_blank" rel="noopener noreferrer">${esc(name)}${icon('ArrowUpRight',14)}</a>`}
function md(text){
 return esc(text).replace(/\*\*(.+?)\*\*/g,'<strong>$1</strong>').replace(/\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)/g,'<a href="$2" target="_blank" rel="noopener noreferrer">$1</a>');
}
