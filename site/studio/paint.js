'use strict';
const Studio=(()=>{
 const C='#dfedf5',T='#64efcc',B='#ffc171',M='#9bb4c7',R='#ff8a83',P='#70b9ff',G='#385268',bg='#0d1c29';
 const tau=Math.PI*2,rad=Math.PI/180;
 const fixed=(x,d=1)=>Number(x).toFixed(d);
 const lerp=(a,b,t)=>a+(b-a)*t;
 const sq=x=>x*x;
 const color=(n,a=1)=>{const k=clamp(Math.round(n*255),0,255);return 'rgba('+k+','+k+','+k+','+a+')'};
 const palette=[T,B,P,R,C];
 function paint(el){
   const c=el.getContext('2d'),w=el.clientWidth,h=el.clientHeight,d=Math.min(2,devicePixelRatio);
   if(!w||!h)return;
   if(el.width!==Math.round(w*d)||el.height!==Math.round(h*d)){el.width=w*d;el.height=h*d}
   c.setTransform(d,0,0,d,0,0);c.globalAlpha=1;c.lineJoin='round';c.lineCap='round';
   const gradient=c.createRadialGradient(w*.42,h*.43,0,w*.48,h*.5,Math.max(w,h)*.75);
   gradient.addColorStop(0,'#1c3549');gradient.addColorStop(1,'#091621');
   c.fillStyle=gradient;c.fillRect(0,0,w,h);
   function rect(x,y,a,b,col,r=0){
    c.fillStyle=col;
    if(!r){c.fillRect(x,y,a,b);return}
    c.beginPath();c.roundRect(x,y,a,b,r);c.fill()
   }
   function line(x1,y1,x2,y2,col=G,s=1){
    c.strokeStyle=col;c.lineWidth=s;c.beginPath();c.moveTo(x1,y1);c.lineTo(x2,y2);c.stroke();
   }
   function path(points,col=C,s=1,fill=false){
    if(!points.length)return;
    c.beginPath();for(const [x,y] of points)c.lineTo(x,y);
    if(fill){c.closePath();c.fillStyle=fill;c.fill()}
    if(s){c.strokeStyle=col;c.lineWidth=s;c.stroke()}
   }
   function dot(x,y,r,col=C,ring=0){
    c.beginPath();c.arc(x,y,Math.max(0,r),0,tau);
    if(ring){c.strokeStyle=col;c.lineWidth=ring;c.stroke()}else{c.fillStyle=col;c.fill()}
   }
   function ball(x,y,r,col){
    const g=c.createRadialGradient(x-.31*r,y-.34*r,.01*r,x,y,r);
    g.addColorStop(0,'#f5ffff');g.addColorStop(.32,col);g.addColorStop(1,'#112335');dot(x,y,r,g)
   }
   function text(x,y,t,col=C,align='center',sz=12,width=w-12){
    c.font='500 '+sz+'px system-ui, sans-serif';c.textAlign=align;c.textBaseline='middle';c.fillStyle=col;
    c.fillText(t,x,y,Math.max(1,width));
   }
   function arrow(x,y,u,v,col=T,th=1.6){
    const t=Math.atan2(v-y,u-x);
    line(x,y,u,v,col,th);
    if(Math.hypot(u-x,v-y)>7)for(const d of [-.52,.52])line(u,v,u-7*Math.cos(t+d),v-7*Math.sin(t+d),col,th)
   }
   function panel(box,title,caption=''){
    const [x,y,a,b]=box;
    rect(x,y,a,b,'#09172297',10);
    const compact=b<178;
    text(x+12,y+(compact?14:18),title,C,'left',12,a-24);
    if(caption)text(x+12,y+b-(compact?12:15),caption,M,'left',11,a-23);
    if(compact)return [x+12,y+26,a-24,Math.max(1,b-(caption?49:34))];
    return [x+12,y+37,a-24,b-(caption?68:49)]
   }
   function split(ratio=.53){
    if(w<530)return [[8,8,w-16,(h-24)*ratio],[8,16+(h-24)*ratio,w-16,(h-24)*(1-ratio)]];
    return [[12,12,(w-34)*ratio,h-24],[22+(w-34)*ratio,12,(w-34)*(1-ratio),h-24]];
   }
   function axes(box,title,cap){
    const [x,y,a,b]=panel(box,title,cap);
    for(let k=0;k<=4;k++)line(x,y+b*k/4,x+a,y+b*k/4,G,.55);
    line(x,y,x,y+b,G);return [x,y,a,b];
   }
   function graph(box,f,col=T,sz=1.7,steps=145){
    const [x,y,a,b]=box;
    path(Array.from({length:steps+1},(_,i)=>[x+a*i/steps,y+b*(1-clamp(f(i/steps,i),0,1))]),col,sz)
   }
   function image(box,source,fit=true){
    let [x,y,a,b]=box;
    if(fit){const f=Math.min(a/source.width,b/source.height);x+=(a-source.width*f)/2;y+=(b-source.height*f)/2;a=source.width*f;b=source.height*f}
    c.drawImage(source,x,y,a,b);return [x,y,a,b]
   }
   function cross(x,y,r=9,col=B){dot(x,y,r,col,1.4);line(x-r-4,y,x+r+4,y,col);line(x,y-r-4,x,y+r+4,col)}
   function clip(box,fn){c.save();c.beginPath();c.rect(...box);c.clip();fn();c.restore()}
   function view(box,yaw,pitch,span=2.8,vspan=span){
    const [x,y,a,b]=box,S=Math.min(a/span,b/vspan);
    const cs=Math.cos(yaw),sn=Math.sin(yaw),ct=Math.cos(pitch),st=Math.sin(pitch);
    function pt(u,v,z){
     const X=cs*u-sn*v,Y=sn*u+cs*v;
     return [x+a/2+X*S,y+b/2+(Y*st+z*ct)*S,(Y*ct-z*st)*S];
    }
    const curve=(f,n=64)=>Array.from({length:n+1},(_,i)=>pt(...f(i/n)));
    const poly=(arr,col,fill,sz=.8)=>path(arr.map(p=>pt(...p)),col,sz,fill);
    const ring=(r,z,col,s=1,x=0,y=0)=>path(curve(t=>[x+r*Math.cos(t*tau),y+r*Math.sin(t*tau),z]),col,s);
    function band(r,z,depth,hole=0,col='#86a0b2',x=0,y=0){
      const sx=pt(x,y,z)[0],sy=pt(x,y,z)[1],R=r*S;
      const g=c.createLinearGradient(sx-R,sy,sx+R,sy);
      for(const [t,k] of [[0,'#23394b'],[.19,col],[.32,'#d1e3ec'],[.53,col],[.78,'#324857'],[1,col]])g.addColorStop(t,k);
      const arc=(a,b,h,side)=>curve(t=>[x+a*Math.cos(t*side*Math.PI-yaw),y+a*Math.sin(t*side*Math.PI-yaw),z+h],b);
      const top=arc(r,32,0,1),rear=arc(r,32,0,-1),base=arc(r,32,depth,1);
      path(top.concat(base.reverse()),'#c1daec66',.65,g);
      c.beginPath();
      for(const p of top.concat(rear.reverse()))c.lineTo(p[0],p[1]);
      c.closePath();
      if(hole){const inner=arc(hole,32,0,1).concat(arc(hole,32,0,-1).reverse());c.moveTo(...inner[0].slice(0,2));for(const p of inner)c.lineTo(p[0],p[1]);c.closePath()}
      c.fillStyle=col;c.fill('evenodd');c.strokeStyle='#d6ebfb99';c.lineWidth=.8;c.stroke();
    }
    function box3(x0,y0,z,a,b,depth,col){
     const upper=[[x0,y0,z],[x0+a,y0,z],[x0+a,y0+b,z],[x0,y0+b,z]];
     const lower=upper.map(([u,v])=>[u,v,z+depth]);
     for(let i=0;i<4;i++){
       const j=(i+1)%4;
       if(pt(...upper[j])[0]>pt(...upper[i])[0])continue;
       poly([upper[i],upper[j],lower[j],lower[i]],'#abcde344',col);
       poly([upper[i],upper[j],lower[j],lower[i]],G,i%2?'#0004':'#0006',.35)
     }
     poly(upper,'#cee5f988',col)
    }
    function line3(start,end,col,s=1){path([pt(...start),pt(...end)],col,s)}
    return {pt,S,poly,curve,ring,band,box3,line3};
   }
   return {w,h,c,rect,line,path,dot,ball,text,arrow,panel,split,axes,graph,image,cross,clip,view};
 }
 function pixels(w,h,fn){
   const el=document.createElement('canvas');el.width=w;el.height=h;
   const c=el.getContext('2d'),data=c.createImageData(w,h);
   for(let j=0;j<w*h;j++){
    const v=fn(j%w,Math.floor(j/w),j);
    if(typeof v==='number')data.data[4*j]=data.data[4*j+1]=data.data[4*j+2]=v*255;
    else for(let i=0;i<3;i++)data.data[4*j+i]=255*v[i];
    data.data[4*j+3]=255;
   }
   c.putImageData(data,0,0);return el
 }
 function memo(){
   const cache=new Map();
   return (key,args,fn)=>{
     const sig=JSON.stringify(args);
     if(cache.get(key)?.sig!==sig)cache.set(key,{sig,value:fn()});
     return cache.get(key).value;
   }
 }
 return {C,T,B,M,R,P,G,bg,tau,rad,sq,lerp,fixed,color,palette,paint,pixels,memo};
})();
