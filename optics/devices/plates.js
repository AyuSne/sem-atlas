'use strict';
(()=>{
 const T=THREE,h=626,w=1360,pane=new Viewer.Pane();
 const target=document.createElement('canvas');
 let renderer;
 try{
   renderer=new T.WebGLRenderer({canvas:target,antialias:true,alpha:true,preserveDrawingBuffer:true});
   renderer.localClippingEnabled=true;renderer.setSize(w,h,false)
 }catch{}
 const settings={play:false,yaw:0,pitch:0,t:.37,rate:1,pan:[0,0,0],zoom:1,field:true,beam:true,single:false,track:0,eye:0,cut:true,clip:false,cutAt:0,cutAz:0,cutEl:0,probe:false,slice:false,xyz:[0,0,0],level:.5,explode:0,opacity:1};
 let count=0;
 for(const sec of document.querySelectorAll('section:not(#toc)')){
   const spec=Lab.D[sec.id],s=Lab.initial(spec),m=Lab.solve(spec,s);
   const v={...settings,yaw:spec.yaw,pitch:spec.pitch,zoom:1.27,t:m.sampleAt??.37};
   const c=sec.querySelector('canvas'),g=c.getContext('2d');
   g.fillStyle='#eff5f8';g.fillRect(0,0,w,h);
   if(renderer){
     pane.clear();pane.load(m,v,true);const camera=pane.render(v,w,h);
     renderer.render(pane.scene,camera);g.drawImage(target,0,0);
     for(const side of [-1,1]){
       const entries=m.notes.filter(n=>n.side===side).map(n=>{
         const pos=typeof n.point==='function'?n.point(v.t):n.point;
         return [n.name,...pane.project(pos)]
       }).filter(([,x,y])=>x>10&&x<w-10&&y>15&&y<h-15).sort((a,b)=>a[2]-b[2]).slice(0,7);
       let last=0;
       entries.forEach(([label,x,y],i)=>{
         const Y=Lab.clamp(y,last+54,h-46-(entries.length-1-i)*54);last=Y;
         const X=side===1?w-30:30;
         g.font='550 24px system-ui,sans-serif';
         const lineEnd=X-side*(Math.min(230,g.measureText(label).width)+14);
         Plots.line(g,[x,y],[lineEnd,Y],'#6f8e9f',1.7);
         Plots.dot(g,x,y,'#007563',4.8);
         Plots.text(g,label,X,Y,side<0?'left':'right','#17384b',24,230)
       })
     }
     count++
   }else{
     const plot=Plots.graph(m.charts[0]);
     g.drawImage(plot,40,40,980,500);Plots.text(g,'模拟曲线',1180,270,'center','#27495b',30,240)
   }
   Plots.text(g,'模拟',w-36,h-27,'right','#416073',20);
   sec.querySelector('figcaption').textContent=m.values.slice(0,3).map(x=>x.label+' '+Lab.value(x)).join('　·　');
   sec.querySelector('.settings').textContent='起始条件　'+spec.params.filter(p=>!p.visible||p.visible(s)).slice(0,6).map(p=>p.label+' '+(p.items?p.items[s[p.key]]:s[p.key]+(p.unit?' '+p.unit:''))).join('，')+'。';
   sec.querySelector('.limit').textContent=m.explain
 }
 pane.clear();renderer?.dispose();
 document.documentElement.dataset.plates=count;
 if(count!==39&&location.search==='?print')document.body.replaceChildren()
})();
