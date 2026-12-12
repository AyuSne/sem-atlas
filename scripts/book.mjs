const fmt=s=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replace(/\*\*(.+?)\*\*/g,'<b>$1</b>');
const no=i=>('0'+i).slice(-2);
export function book(lessons,groups,{labs,linksLab}){
 const directory=[...new Set(labs.map(l=>l.group))].map(group=>`<div><h3>${group}</h3>${labs.map((l,i)=>l.group===group?'<a href="#lab-'+l.id+'">'+no(i+1)+'　'+fmt(l.title)+'</a>':'').join('')}</div>`).join('');
 const manual=labs.map(({group,id,title,limit,lesson,guide:{text,steps,q,refs}},i)=>`<section class="manual" id="lab-${id}">
 <header><a href="#manual">实验手册　/　${group}</a><a href="https://ayusne.github.io/sem-atlas/#lab/${id}">在线实验 ${no(i+1)} ↗</a></header>
 <h2>${fmt(title)}</h2><p>${fmt(text)}</p>
 <div class="plate"><canvas aria-label="${fmt(title)}"></canvas><p></p></div>
 <h3>观察步骤</h3><ol>${steps.map(t=>'<li>'+fmt(t)+'</li>').join('')}</ol>
 <p class="boundary"><b>读图提示　</b>${fmt(limit)}</p>
 <div class="q"><b>${fmt(q[0])}</b><br>${q.slice(1,4).map((t,j)=>'﹙'+(j+1)+'﹚'+fmt(t)).join('　')}<br><em>选 ${q[4]}　</em>${fmt(q[5])}</div>
 <footer><a href="#lesson${lesson}">原理课 ${no(lesson)}</a> · ${refs.map(([t,u])=>'<a href="'+u+'">'+fmt(t)+'</a>').join(' · ')}</footer>
 </section>`).join('');

 const pages=lessons.map(({id,title,section,parts,sources,q})=>`<section id="lesson${id}">
 <header><a href="#cover">SEM Atlas　/　${section}</a><a href="#lab-${linksLab[id-1]}">配套实验</a><a href="https://ayusne.github.io/sem-atlas/#learn/${id}">第 ${no(id)} 课</a></header>
 <h2>${fmt(title)}</h2>
 ${parts.map(part=>`<h3>${fmt(part[0])}</h3>${part.slice(1).map(t=>'<p>'+fmt(t)+'</p>').join('')}`).join('')}
 <figure><canvas aria-label="模型示意"></canvas><figcaption></figcaption></figure>
 <div class="q"><b>${fmt(q[0])}</b><br>${q.slice(1,4).map((t,i)=>'﹙'+(i+1)+'﹚'+fmt(t)).join('　')}<br><em>选 ${q[4]}　</em>${fmt(q[5])}</div>
 <footer>${sources.map(([t,u])=>' <a href="'+u+'">'+fmt(t)+'</a>').join(' · ')}</footer>
 </section>`).join('');
 return `<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><link rel="icon" type="image/svg+xml" href="atlas.svg"><meta name="viewport" content="width=device-width,initial-scale=1"><title>SEM Atlas · 扫描电子显微镜</title>
<style>
*{box-sizing:border-box}
body{margin:0;background:#eaf0f2;color:#122c38;font:15px/1.72 system-ui,"PingFang SC",sans-serif}
section{margin:18px auto;max-width:820px;background:white;padding:clamp(20px,5vw,54px);break-after:page}
section:last-child{break-after:auto}
header,footer{font-size:.86em;color:#40606b}header{display:flex;justify-content:space-between;padding-bottom:10px;border-bottom:1px solid #aac6cc}
footer{margin-top:14px}h1{font-size:3em;line-height:1.25;margin:1em 0 .5em}h2{font-size:1.8em;line-height:1.35;margin:.6em 0}h3{font-size:1.16em;margin:1em 0 .4em;color:#006a5d}p{margin:.44em 0}b{font-weight:650}
em,a{color:#006b62;font-style:normal;text-underline-offset:3px}
.q{background:#eef5f4;padding:12px 15px}
figure{display:flex;align-items:center;margin:16px 0;gap:22px;font-size:.9em}
canvas{width:50%;height:176px;flex:none;border-radius:8px}figcaption{color:#304d5b}
.cover div{margin:32px 0}.cover div nav{display:flex;justify-content:space-between;align-items:center;gap:20px;padding:9px 0;border-top:1px solid #cdd;line-height:1.45;text-decoration:none}
.cover div nav:last-child{border-bottom:1px solid #cdd}.cover nav a{text-decoration:none}.cover nav span{display:flex;gap:clamp(8px,2vw,22px);font-variant-numeric:tabular-nums}.cover p{max-width:34em}
.manual ol{margin:.25em 0 .8em;padding-left:1.6em}.manual h3{margin-top:.55em}.plate{margin-top:1em}
.plate canvas{display:block;width:100%;height:330px}.plate p,.boundary{font-size:.94em;color:#304d5b;line-height:1.6}
.boundary{margin:1em 0}.contents{columns:2;column-gap:28px}.contents div{break-inside:avoid}.contents a{display:block;margin-top:.3em;text-decoration:none}.contents h3{margin:.6em 0}
@media screen and (max-width:650px){.contents{columns:1}.plate canvas{height:440px}figure{display:block}canvas{width:100%}section{margin:6px auto}h1{font-size:2em}}
@page{size:A4;margin:0}
@media print{*{-webkit-print-color-adjust:exact;print-color-adjust:exact}body{background:white;font-size:14.2px;line-height:1.64}section{width:210mm;padding:12mm 15mm;margin:0}h1{font-size:52px}.cover{font-size:15px}.cover div{margin:18px 0}.cover div nav{padding:8px 0}.manual{font-size:14px}.manual footer{margin-top:.9em}.contents{font-size:15px}.q{font-size:.94em}}
</style></head>
<body><section class="cover" id="cover"><header>SEM Atlas<a href="https://ayusne.github.io/sem-atlas/">进入交互版</a></header>
<h1>扫描电子显微镜</h1><p>沿着一束电子从阴极走向样品，再从一幅图像反推它的形成过程。每课附一个静态实验切片，点课号可到线上调整条件。图中数据来自教学模型，实机操作遵循所在平台规程。</p>
<div>${groups.map((t,i)=>`<nav><a href="#lesson${i*4+1}"><b>${no(i+1)}　${t}</b></a><span>${[1,2,3,4].map(n=>'<a href="#lesson'+(i*4+n)+'">'+no(i*4+n)+'</a>').join('')}</span></nav>`).join('')}</div>
<p><a href="#manual"><b>实验手册　40 个实验与 120 个观察步骤 →</b></a></p><p>先独立预测，再看解答。问自己，还能设计什么对照来推翻自己的判断？</p></section>${pages}
<section id="manual"><header><a href="#cover">SEM Atlas　/　返回总目录</a><a href="https://ayusne.github.io/sem-atlas/#lab">进入实验室 ↗</a></header>
<h2>实验手册</h2><p>每张图都截取自实验的初始条件。点右上角的实验编号，在线改变条件，检验自己的预测。离线时打开同目录下的 index.html，按路线和标题查找。</p>
<div class="contents">${directory}</div></section>${manual}
<script src="core.js"></script><script src="alloy.js"></script><script src="samples.js"></script><script src="experiments.js"></script><script src="optics/devices/catalog.js"></script><script src="labs.js"></script><script src="studio.js"></script>
<script>
function paintBook(){
 document.querySelectorAll('figure').forEach((el,i)=>{
 const id=chapterTools[i],e=experiments[id],args=e[2].map(a=>a[3]);
 const result=renderExperiment(el.firstChild,id,args,0);
 el.lastChild.textContent=e[0]+'　'+(e[5]?.[0]||'')+' '+e[2].map(a=>a[0]+' '+a[3]+a[5]).join('，')+'。'+result
 });
 document.querySelectorAll('.manual').forEach(el=>{
   const lab=workshop[el.id.slice(4)],canvas=el.querySelector('canvas');
   const state={...lab.defaults,t:lab.start??.54,yaw:lab.yaw??.37,pitch:lab.pitch??.38,memo:Studio.memo()};
   canvas.nextSibling.textContent=lab.draw(Studio.paint(canvas),state)
 })
}
paintBook();window.addEventListener('beforeprint',paintBook);
</script></body></html>`
}
