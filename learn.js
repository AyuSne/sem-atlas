'use strict';
const answered=store.read('answered',{});
function quiz(el,id,q,save=true){
 const [title,a,b,c,solution,explanation]=q;
 let choice=save?answered[id]:null;
 el.innerHTML=`<h3>${title}</h3><div class="quizchoices">${[a,b,c].map((t,i)=>`<button data-answer="${i+1}"><span>${String.fromCharCode(65+i)}</span>${esc(t)}</button>`).join('')}</div><div class="verdict" aria-live="polite"></div>`;
 function paint(){
   const correct=+solution===choice;
   $$('button',el).forEach(b=>{
    const on=choice===+b.dataset.answer;
    b.setAttribute('aria-pressed',on);b.classList.toggle('wrong',on&&!correct);
   });
   const box=$('.verdict',el);
   box.hidden=!choice;box.textContent=choice?(correct?'判断正确。':'再想一想。')+explanation:'';
   if(choice)appear(box);
 }
 choices(el,'answer',v=>{
  choice=choice===+v?null:+v;
  if(save){
   if(choice)answered[id]=choice;else delete answered[id];
   store.set('answered',answered);progress();
  }
  paint()
 });
 paint();
}
function complete(n){return answered[n]===Number(lessons[n-1].q[4])}
function progress(){
 const count=lessons.filter(({id})=>complete(id)).length;
 for(const item of $$('[data-progress]'))item.textContent='已答对 '+count+' / '+lessons.length+' 课';
 for(const item of $$('[data-id] .tick')){
  const n=+item.parentElement.dataset.id;
  item.innerHTML=complete(n)?icon('CircleCheck',16):'';
 }
}
function indexOfLessons(current){
 return groups.map((name,j)=>{
   const start=j*4;
   return `<details class="courseGroup" ${current>start&&current<=start+4?'open':''}><summary><span>${pad(j+1)}</span>${name}</summary>
   ${lessons.slice(start,start+4).map(({id,title})=>`<a data-id="${id}" ${current===id?'aria-current="page"':''} href="#learn/${id}">${title}<span class="tick"></span></a>`).join('')}</details>`;
 }).join('');
}
function learn(key){
 const current=Number(key),last=store.read('last',1);
 if(!Number.isInteger(current)||current<1||current>lessons.length){
   main.innerHTML=`<div class="wrap">${heading('系统教程','从一粒粉末到一份可以复核的实验报告。',jump('#learn/'+last,store.read('last')?'继续第 '+last+' 课':'开始第一课'))}
   <div class="syllabus"><aside><strong data-progress></strong><p>选一篇，展开其中四个问题。每课都有实验、阅读材料和自测。</p>
   <div class="row"><a class="back" href="book.html">${icon('BookOpen')}图文电子书</a><a class="back" href="SEM-Atlas.pdf" download>${icon('FileDown')}PDF</a><a class="back" href="https://github.com/AyuSne/sem-atlas/releases/latest/download/SEM-Atlas-offline.zip">${icon('Download')}离线包</a></div></aside>
   <div>${indexOfLessons(last)}</div></div></div>`;
   progress();return;
 }
 const lesson=lessons[current-1],{title,section,parts,sources,q}=lesson;
 document.title=title+' · SEM Atlas';
 const posKey='reading.'+current,old=store.read(posKey,0);
 store.set('last',current);
 const link=deeper[current],linked=linksLab[current-1];
 main.innerHTML=`<div class="wrap book">
 <aside class="index"><div class="between"><a href="#learn" class="back">${icon('TableOfContents')}全部课程</a><small data-progress></small></div>${indexOfLessons(current)}</aside>
 <article>
 <div class="between readNav"><a href="#learn" class="back">${icon('BookOpen')}${section}</a><small>第 ${current} / ${lessons.length} 课</small></div>
 <h1>${title}</h1>
 ${parts.map(([t,...paragraphs],i)=>`<section><h2>${t}</h2>${paragraphs.map(p=>`<p>${md(p)}</p>`).join('')}</section>${i===0?'<div class="panel" id="activity"></div><div class="studioLink">'+labLink(linked)+'</div>':''}`).join('')}
 ${link?jump('#lab/'+link,'三维实验 · '+opticsList[link][0],'ghost','Box'):''}
 <section class="quiz panel" id="quiz"></section>
 <details class="sources"><summary>原理依据与延伸阅读</summary>${sources.map(([t,u])=>outside(u,t)).join('')}</details>
 <div class="between next">${current>1?jump('#learn/'+(current-1),'上一课','ghost','ChevronLeft'):'<span></span>'}${current===lessons.length?jump('#cases','检验学习成果'):jump('#learn/'+(current+1),'下一课')}</div>
 </article></div>`;
 mini($('#activity'),chapterTools[current-1],true);
 quiz($('#quiz'),current,q);progress();
 const index=$('.index'),item=$('[aria-current]',index);
 index.scrollTop=Math.max(0,item.offsetTop-index.clientHeight/2);
 if(old>0)window.scrollTo(0,Math.min(document.documentElement.scrollHeight-innerHeight,old));
 const record=()=>store.set(posKey,Math.round(scrollY));
 listen(window,'pagehide',record);onEnd(record);
}
