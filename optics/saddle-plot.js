'use strict';
function saddleSlice(model,s,P){
  const axes=[[0,1,2],[0,2,1],[1,2,0]][s.plane];
  const [a,b,c]=axes,extent=[model.R,model.R,model.L+model.R];
  function point(i,j){
    const p=P.slice();p[a]=i*extent[a]/16;p[b]=j*extent[b]/16;return p;
  }
  const cells=[];
  let max=0;
  for(let i=-16;i<16;i++)for(let j=-16;j<16;j++){
    const p=point(i+.5,j+.5);
    if(Math.hypot(p[0],p[1])>model.R*.94)continue;
    const v=model.field(p),value=s.component===3?saddleField.length(v):v[s.component];
    max=Math.max(max,Math.abs(value));
    cells.push([[point(i,j),point(i+1,j),point(i+1,j+1),point(i,j+1)],value]);
  }
  return {cells,max,c};
}
function saddlePlot(canvas,s,data,palette,t){
  const {mul,add,length,zero}=saddleField;
  const w=canvas.clientWidth,h=canvas.clientHeight,d=Math.min(2,devicePixelRatio);
  if(!w||!h)return;
  canvas.width=w*d;canvas.height=h*d;
  const ctx=canvas.getContext('2d');
  ctx.scale(d,d);ctx.font='12px system-ui';ctx.textAlign='center';
  const {soft,ink,blue,green,warm,red}=palette;
  function line(points,color,width=1,dash=[]){
    ctx.strokeStyle=color;ctx.setLineDash(dash);ctx.lineWidth=width;ctx.beginPath();
    points.forEach(([x,y])=>ctx.lineTo(x,y));ctx.stroke();ctx.setLineDash([]);
  }
  function text(x,y,str,color=ink){ctx.fillStyle=color;ctx.fillText(str,x,y)}
  if(s.tab===3){
    const curves=data.curves,lim=data.model.R+data.model.L;
    const max=Math.max(.001,...curves.flat().map(Math.abs));
    const X=z=>15+(lim-z)/(2*lim)*(w-30),Y=v=>h/2-v/max*(h/2-23);
    line([[15,h/2],[w-15,h/2]],soft);
    for(const z of [data.model.L,-data.model.L]){
      line([[X(z),16],[X(z),h-17]],soft,1,[2,4]);text(X(z),12,z>0?'入口':'出口',soft);
    }
    curves.forEach((row,j)=>line(row.map((v,i)=>[X(lim*(1-i/40)),Y(v)]),[blue,warm,green][j],j===2?2.4:1.7));
    const x=X(data.P[2]);line([[x,16],[x,h-15]],ink,1.4);text(x,h-2,'P');
    return;
  }
  if(s.tab===4){
    const ends=data.rays.filter(r=>!r.clipped).map(r=>r.p.at(-1));
    const radius=Math.max(1,...ends.map(([x,y])=>Math.hypot(x,y)))*1.2;
    const k=(h/2-6)/radius;
    line([[6,h/2],[w-6,h/2]],soft,1,[2,4]);line([[w/2,0],[w/2,h]],soft,1,[2,4]);
    for(const [x,y] of ends){
      ctx.beginPath();ctx.arc(w/2+x*k,h/2-y*k,3,0,2*Math.PI);ctx.fillStyle=warm;ctx.fill();
    }
    text(37,14,'±'+radius.toFixed(2)+' mm',soft);return;
  }
  const single=s.tab===1;
  const list=single?data.el.parts:data.terms,total=single?data.el.b:data.total;
  const [a,b]=[[0,1],[2,1],[0,2]][s.projection];
  const vectors=[];let tail=zero();
  list.forEach((v,i)=>{
    const start=mul(tail,single?1:t);
    if(length(v)>1e-12&&(single?s.expand:s.contributions))vectors.push([start,add(start,v),single?[red,green,blue][i]:i<4?blue:warm]);
    tail=add(tail,v);
  });
  if(single||s.result)vectors.push([zero(),total,green,true]);
  const points=[zero(),...vectors.flatMap(v=>v.slice(0,2))];
  const min=j=>Math.min(...points.map(p=>p[j])),max=j=>Math.max(...points.map(p=>p[j]));
  const k=Math.min((w-78)/(max(a)-min(a)||1e-12),(h-42)/(max(b)-min(b)||1e-12));
  const X=p=>w/2+(p[a]-(min(a)+max(a))/2)*k,Y=p=>h/2-(p[b]-(min(b)+max(b))/2)*k;
  const ox=X(zero()),oy=Y(zero());
  line([[6,oy],[w-26,oy]],soft,1,[3,4]);line([[ox,6],[ox,h-6]],soft,1,[3,4]);
  text(w-12,oy+4,'+'+'xyz'[a],soft);text(ox+15,12,'+'+'xyz'[b],soft);
  for(const [p,q,c,main] of vectors){
    const x=X(q),y=Y(q),theta=Math.atan2(y-Y(p),x-X(p)),len=Math.hypot(x-X(p),y-Y(p));
    if(len<1)continue;
    line([[X(p),Y(p)],[x,y]],c,main?3:1.8);
    const head=j=>[x-Math.min(len*.4,8)*Math.cos(theta+j),y-Math.min(len*.4,8)*Math.sin(theta+j)];
    line([head(.5),[x,y],head(-.5)],c,2);
  }
  if(Math.hypot(total[a],total[b])<1e-10)text(w/2,h-2,'合矢量在此平面的投影为零',ink);
}
