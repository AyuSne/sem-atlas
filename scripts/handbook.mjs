
const esc=t=>t.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const no=n=>String(n+1).padStart(2,'0');
const base='https://ayusne.github.io/sem-atlas/';
export function handbook(list,notes,bench){
 const devices=Object.values(list);
 const toc=Array.from(new Set(devices.map(d=>d.category))).map(category=>`<div><h3>${category}</h3>${devices.map((d,i)=>category===d.category?`<a href="#${d.id}">${no(i)}　${d.title}</a>`:'').join('')}</div>`).join('');
 const pages=devices.map((d,i)=>{
   const n=notes[d.id],route=base+'#lab/d-'+d.id;
   return `<section id="${d.id}">
    <header><a href="#toc">SEM Atlas　/　${d.category}</a><a href="${route}">进入三维实验 ↗</a></header>
    <h2>${no(i)}　${d.title} <small>${d.en}</small></h2>
    <h3>${esc(n.title)}</h3><p>${esc(n.text)}</p>
    <figure><canvas width="1360" height="626" aria-label="${d.title}剖视图"></canvas><figcaption></figcaption></figure>
    <p class="settings"></p><h3>动手验证</h3><ol>${n.steps.map(text=>'<li>'+esc(text)+'</li>').join('')}</ol>
    <p>${esc(n.scope)}</p><p class="limit"></p>
    <footer><a href="${base}#learn/${d.lesson}">配套原理课</a> · ${n.sources.map(([name,url])=>`<a href="${esc(url)}">${esc(name)}</a>`).join(' · ')}</footer>
   </section>`
 }).join('');
 const modules=Array.from(bench.matchAll(/<script src="([^"]+\.js)"><\/script>/g)).filter(([,file])=>!['devices/main.js','devices/stage.js','devices/controls.js','devices/chrome.js','devices/manuals.js'].includes(file)).map(([tag])=>tag).join('\n');
 return `<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><link rel="icon" type="image/svg+xml" href="../atlas.svg"><meta name="viewport" content="width=device-width,initial-scale=1"><title>SEM Atlas · 三维设备观察手册</title>
<style>
*{box-sizing:border-box}
body{margin:0;background:#ebf1f5;color:#102633;font:15px/1.68 system-ui,"PingFang SC",sans-serif}
section{background:#fff;max-width:810px;margin:20px auto;padding:clamp(18px,4.7vw,54px);break-after:page}
section:last-of-type{break-after:auto}
header{display:flex;justify-content:space-between;border-bottom:1px solid #a9bbbb;padding-bottom:10px;font-size:.92em}
h1,h2,h3,p,ol{margin:.45em 0}h1{font-size:2.65em;line-height:1.32;margin:.6em 0 .36em}h2{font-size:1.96em;line-height:1.34;margin-top:.68em}
h2 small{font-size:.52em;font-weight:460;letter-spacing:.015em;color:#456378}
h3{color:#006d60;font-size:1.19em;margin:.72em 0 .26em}
a{color:#00685e;text-underline-offset:.25em}
header a{text-decoration:none}ol{padding-left:1.45em}
figure{margin:1em 0 .7em}canvas{width:100%;display:block;background:#ecf3f8;border-radius:10px}
figcaption{color:#255366;background:#edf4f5;padding:9px 13px;font-size:.95em;border-bottom:2px solid #d0e1e5}
.settings{font-size:.94em;color:#335568}.limit{font-size:.91em;color:#405d70;padding-left:13px;border-left:3px solid #5cae9a;margin-top:12px}
footer{font-size:.85em;color:#4b6476;padding-top:9px;margin-top:15px;border-top:1px solid #d8e3e5}
nav{columns:2;column-gap:36px;margin-bottom:20px}nav div{break-inside:avoid}
nav a{display:block;font-variant-numeric:tabular-nums;text-decoration:none;padding:.1em 0}
nav h3{font-size:1.05em;border-bottom:1px solid #d8e3e5;padding-bottom:3px}
@media(max-width:550px){nav{columns:1}h2 small{display:block}h1{font-size:2em}}
@page{size:A4;margin:0}
@media print{*{print-color-adjust:exact;-webkit-print-color-adjust:exact}body{background:white;font-size:14.7px;line-height:1.65}section{margin:0;padding:12mm 15mm;width:210mm}#toc{font-size:15px}nav{line-height:1.55}nav a{padding:.12em 0}}
</style></head><body>
<section id="toc"><header>SEM Atlas　/　设备卷<a href="${base}#lab">实验室 ↗</a></header>
<h1>扫描电镜三维设备观察手册</h1>
<p>先从一个器件出发，再把它放回镜筒。每页记录一组初始条件，配两项观察实验。点右上角进入线上实验，或在离线包打开 index.html，选择「实验室」里的「按设备查找」。</p>
<nav>${toc}</nav>
<p class="limit">图中金色代表入射电子，青色用于返回信号或磁场，蓝色用于电场或光子。剖面与粒子轨迹由三维实验程序计算。器件尺寸、运动与读数用于学习，实际结构和标定以具体机型为准。</p>
</section>${pages}
${modules}
<script src="devices/plates.js"></script></body></html>`
}
