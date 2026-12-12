'use strict';
const Plots=(()=>{
 const {fix,min,max,abs,clamp,seq,hypot}=Lab;
 const grid='#496174',fg='#c7dce9',colors=['#6de5cd','#ffbc70','#83baff','#f08a86','#d9aaff','#efebad'];
 const make=(w,h)=>{
  const c=document.createElement('canvas');c.width=w;c.height=h;
  const ctx=c.getContext('2d');
  ctx.fillStyle='#102130';ctx.fillRect(0,0,w,h);
  return ctx
 };
 function text(ctx,str,x,y,align='left',color=fg,size=20,width=500){
   ctx.textAlign=align;ctx.textBaseline='middle';ctx.fillStyle=color;ctx.font=size+'px system-ui,sans-serif';ctx.fillText(str,x,y,width)
 }
 function line(ctx,a,b,col=grid,width=1){
   ctx.beginPath();ctx.moveTo(...a);ctx.lineTo(...b);ctx.strokeStyle=col;ctx.lineWidth=width;ctx.stroke()
 }
 function dot(ctx,x,y,c=colors[1],r=3){
   ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fillStyle=c;ctx.fill()
 }
 function graph(plot){
   const {series,range,mark,xlabel}=plot;
   const vals=series.flatMap(s=>Array.from(s[1])).filter(Number.isFinite);
   let [lo,hi]=range||[min(...vals),max(...vals)];
   if(!vals.length){lo=0;hi=1}
   if(hi===lo){hi+=.5;lo-=.5}
   const count=series.length,top=count>2?78:44,h=174,bottom=h+top;
   const ctx=make(560,bottom+48);
   const x=a=>94+a*443,y=a=>top+h*(1-clamp((a-lo)/(hi-lo)));
   for(let i=0;i<5;i++){
     const Y=top+h*i/4;line(ctx,[x(0),Y],[x(1),Y]);
     if(!(i%2))text(ctx,fix(hi-(hi-lo)*i/4,2),84,Y,'right',fg,18,77)
   }
   for(let i=0;i<=5;i++)line(ctx,[x(i/5),top],[x(i/5),bottom],grid+'86');
   series.forEach(([label,values],i)=>{
     const col=colors[i%colors.length],X=22+267*(i%2),Y=21+32*Math.floor(i/2);
     dot(ctx,X,Y,col,5);text(ctx,label,X+13,Y,'left',col,20,236);
     ctx.beginPath();let down=false;ctx.strokeStyle=col;ctx.lineWidth=3;ctx.lineJoin='round';
     const N=max(1,values.length-1);
     for(let j=0;j<values.length;j++){
       const v=values[j];
       if(!Number.isFinite(v)){down=false;continue}
       if(!down)ctx.moveTo(x(j/N),y(v));else ctx.lineTo(x(j/N),y(v));
       down=true;
       if(values.length<=12)dotLater(ctx,x(j/N),y(v),col)
     }
     ctx.stroke()
   });
   function dotLater(ctx,x,y,col){ctx.fillStyle=col;ctx.fillRect(x-3,y-3,6,6)}
   if(Number.isFinite(mark)){
     const f=clamp(mark);
     line(ctx,[x(f),top-2],[x(f),bottom+4],fg,1.8);
     series.forEach(([,a],i)=>{const v=a[Math.round((a.length-1)*f)];if(Number.isFinite(v))dot(ctx,x(f),y(v),colors[i],5)})
   }
   text(ctx,xlabel,280,bottom+25,'center',fg,19,524);
   return ctx.canvas
 }
 function raster(fn,ratio=1.4,width=222){
   const h=Math.round(width/ratio),ctx=make(width,h),img=ctx.createImageData(width,h);
   for(let i=0;i<width*h;i++){
     const v=fn(2*(i%width+.5)/width-1,2*(Math.floor(i/width)+.5)/h-1);
     for(let j=0;j<3;j++)img.data[4*i+j]=255*(typeof v==='number'?v:v[j]);
     img.data[i*4+3]=255
   }
   ctx.putImageData(img,0,0);return ctx.canvas
 }
 function points(pts,gridData=null,scale=null,nm=null){
   const ctx=make(500,392),maxR=scale||max(.0001,...pts.map(([x,y])=>max(abs(x),abs(y))))*1.08;
   const dx=174/maxR;
   if(gridData){
     const f=gridData.flat().filter(Number.isFinite),lo=min(...f),hi=max(...f),w=348/gridData.length;
     gridData.forEach((row,y)=>row.forEach((v,x)=>{
       if(!Number.isFinite(v))return;
       const k=Math.sqrt(clamp((v-lo)/max(1e-20,hi-lo)));
       ctx.fillStyle='rgb('+[14+k*25,34+k*94,50+k*110].join(',')+')';
       ctx.fillRect(76+w*x,12+w*y,w+1,w+1)
     }))
   }
   line(ctx,[36,186],[464,186]);line(ctx,[250,11],[250,361]);
   for(const r of [58,116,174]){
    ctx.strokeStyle='#9db6c166';ctx.beginPath();ctx.arc(250,186,r,0,Math.PI*2);ctx.stroke()
   }
   pts.forEach(([x,y,kind])=>dot(ctx,250+x*dx,186+y*dx,Viewer.color(kind,false),pts.length>700?1.8:3.4));
   text(ctx,'±'+fix(maxR*(nm||1),3)+(nm?' nm':' mm'),250,375,'center',fg,19);return ctx.canvas
 }
 function tile(root,title,canvas,caption=''){
   const b=document.createElement('button');b.className='popout';
   b.innerHTML='<span>'+title+' <i></i></span>';icon(b.querySelector('i'),'expand');
   b.append(canvas);
   if(caption){const t=document.createElement('small');t.textContent=caption;b.append(t)}
   b.onclick=()=>{
     const d=$('#detail');d.innerHTML='<div class="row"><h2>'+title+'</h2><button class="icon" aria-label="关闭"><i></i></button></div><div></div>';
     icon($('i',d),'x');d.querySelector('button').onclick=()=>d.close();
     const c=make(canvas.width,canvas.height);c.drawImage(canvas,0,0);d.lastChild.append(c.canvas);
     if(caption){const p=document.createElement('p');p.textContent=caption;d.lastChild.append(p)}
     d.showModal()
   };
   root.append(b);return b
 }
 function row(name,val){return '<div class="readVal"><span>'+name+'</span><strong>'+val+'</strong></div>'}
 function tally(m){return '<div class="tally">'+Object.entries(m.counts).map(([k,v])=>'<span>'+k+' <b>'+v+'</b></span>').join('')+'</div>'}
 function values(m,ref){
   $('#metric').innerHTML=m.values.map((v,i)=>row(v.label,(ref&&ref.values[i]?.label===v.label?'<span class="muted">'+Lab.value(ref.values[i])+' → </span>':'')+Lab.value(v))).join('')+tally(m);
   $('#limits').textContent=m.explain;
 }
 function preview(m,v,tab,ref){
   const root=$('#livePlot');
   root.hidden=!!ref||v.single||v.slice||v.probe||tab==='parts'||tab==='readings';
   if(root.hidden)return;
   const charts=[...document.querySelectorAll('#plots button')],images=[...document.querySelectorAll('#images button')];
   const targets={round:0,stopper:1,stigmator:0,errors:0,hexapole:0,knife:'chart1',ebsd:0,instrument:1,assembly:1,standard:0,sdd:'chart1',annular:1,environment:0,chamber:0,goniometer:0,axis:0,filter:'chart0',response:'chart0',scintillator:'chart1',cold:'chart1',schottky:'chart1',gaseous:'chart0'};
   const index=targets[m.spec.id];
   const b=typeof index==='string'?charts[+index.slice(-1)]:images[index];
   const button=b||charts[0]||images[0];
   if(!button){root.hidden=true;return}
   const plot=button.querySelector('canvas');
   const small=document.createElement('small');small.textContent=button.querySelector('span').textContent;
   const view=make(plot.width,plot.height);view.drawImage(plot,0,0);
   root.replaceChildren(small,view.canvas);root.onclick=()=>button.click()
 }
 function results(m,ref){
   values(m,ref);
   const charts=$('#plots'),images=$('#images');charts.replaceChildren();images.replaceChildren();
   for(const plot of m.charts)tile(charts,plot.title,graph(plot));
   if(m.points)tile(images,m.pointTitle||'末端截面',points(m.points));
   for(const {title,func,ratio} of m.images)tile(images,'模拟 · '+title,raster(func,ratio));
   if(ref){
     for(const {title,func,ratio} of ref.images.slice(0,1))tile(images,'参照 · 模拟 '+title,raster(func,ratio))
   }
 }
 return {make,text,line,dot,graph,raster,points,tile,row,tally,values,results,preview}
})();
