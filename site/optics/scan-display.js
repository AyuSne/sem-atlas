'use strict';
function scanDisplay(state){
  const {rows,steps:cols,sweep}=scanOptics;
  const el=id=>document.getElementById(id);
  let colors,clock,image,landing,table,cacheKey;
  function set(c,img,point){
    clock=c;image=img;landing=point;cacheKey=null;
    const style=getComputedStyle(document.body);
    colors=['--copper','--alt','--text','--line2','--accent','--sub','--panel'].map(k=>style.getPropertyValue(k).trim());
  }
  function canvas(id){
    const node=el(id),w=node.clientWidth,h=node.clientHeight,d=Math.min(devicePixelRatio,2);
    const ctx=node.getContext('2d');
    if(node.width!==Math.round(w*d)||node.height!==Math.round(h*d)){
      node.width=Math.round(w*d);node.height=Math.round(h*d);
    }
    ctx.setTransform(d,0,0,d,0,0);ctx.clearRect(0,0,w,h);
    ctx.font='12px system-ui';ctx.textBaseline='top';
    function path(points,color,width=1,dash=[]){
      ctx.beginPath();ctx.strokeStyle=color;ctx.lineWidth=width;ctx.setLineDash(dash);
      for(const [x,y] of points)ctx.lineTo(x,y);
      ctx.stroke();ctx.setLineDash([]);
    }
    function circle(x,y,r,color,hollow=false){
      ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);
      if(hollow){ctx.strokeStyle=color;ctx.setLineDash([3,2]);ctx.lineWidth=1.5;ctx.stroke();ctx.setLineDash([])}
      else{ctx.fillStyle=color;ctx.fill()}
    }
    return {ctx,w,h,path,circle};
  }
  function map(f){
    const {w,h,ctx,path,circle}=canvas('scanLanding');
    const [orange,,ink,grid,accent,soft,panel]=colors;
    const edge=state.manual?{x:4.45,y:3.55}:landing(clock.peak,clock.peak*.75);
    const scale=Math.min((w-17)/(2*edge.x),(h-17)/(2*edge.y)),X=x=>w/2+scale*x,Y=y=>h/2+scale*y;
    path([[0,h/2],[w,h/2]],grid);path([[w/2,0],[w/2,h]],grid);
    if(state.manual){ctx.fillStyle=soft;ctx.fillText('X',w-10,h/2-15);ctx.fillText('Y',w/2+4,h-14)}
    const {spot,back,row,col}=f;
    if(!state.manual){
      const start=landing(-clock.peak,-clock.peak*.75);
      const left=X(start.x),top=Y(start.y),dx=(w-2*left)/cols,dy=(h-2*top)/rows;
      ctx.fillStyle=accent;ctx.globalAlpha=.18;
      for(let j=0;j<cols;j++)ctx.fillRect(left+j*dx,top,.65,h-2*top);
      for(let j=0;j<=rows;j++)ctx.fillRect(left,top+j*dy,w-2*left,.65);
      ctx.globalAlpha=1;
      if(!back){ctx.fillRect(left+dx*col,top+row*dy,dx,dy)}
      image.paths.forEach(({points},r)=>{
        const p=points.map(q=>[X(q.x),Y(q.y)]);
        path(p,soft,.8,[2,3]);
        if(r<=row)path(r<row||back?p:[...p.slice(0,Math.floor(f.progress*scanTiming.pathSteps)+1),[X(spot.x),Y(spot.y)]],orange,1.4);
      });
      const goal=landing(f.x,f.y);
      circle(X(goal.x),Y(goal.y),7,accent,true);
    }
    circle(X(spot.x),Y(spot.y),4.5,ink);circle(X(spot.x),Y(spot.y),3.5,back?panel:orange);
  }
  function capture(f){
    const {ctx,w,h}=canvas('scanPixels'),half=(w-8)/2,dx=half/cols,dy=h/rows;
    const index=f.row*cols+f.col,count=f.back?0:Math.min(image.samples,Math.floor(f.u*image.samples+.5));
    const pixel=image.pixels[index];
    function cell(i,offset,gray){
      const value=Math.round(Math.min(1,gray)*255);
      ctx.fillStyle='rgb('+value+','+value+','+value+')';
      ctx.fillRect(offset+i%cols*dx,Math.floor(i/cols)*dy,dx+.15,dy+.15);
    }
    image.pixels.forEach((p,i)=>{
      cell(i,0,p.ideal);
      if(i<index)cell(i,half+8,p.gray);
    });
    if(!f.back){
      if(count)cell(index,half+8,pixel.prefix[count]/count);
      ctx.strokeStyle=colors[4];ctx.lineWidth=1.5;ctx.strokeRect(half+8+dx*f.col,dy*f.row,dx,dy);
    }
    el('scanWindow').textContent=f.back?'回扫 · 暂停采样':(f.u*clock.dwell).toFixed(2)+' / '+clock.dwell+' µs';
    el('scanFill').style.width=(f.back?0:f.u*100)+'%';
    return count;
  }
  function wave(f,count){
    const {ctx,w,h,path,circle}=canvas('scanWave');
    const [orange,blue,ink,grid,accent,soft]=colors;
    const mode=state.scanScale,pixel=mode===2&&!f.back,local=mode!==0;
    const key=mode+'/'+(local?f.row:'')+'/'+(mode===2?f.col:'');
    if(key!==cacheKey){
      cacheKey=key;table=[];
      const first=local?f.row:0,last=local?f.row:rows-1;
      for(let r=first;r<=last;r++){
        for(let col=mode===2?f.col:0;col<=(mode===2?f.col:cols);col++){
          const n=mode===2?100:mode===1?12:3;
          for(let j=0;j<=n;j++){
            const u=j/n,part=col===cols?sweep+u*(1-sweep):sweep*(col+u)/cols;
            const t=mode===2?u:local?part:(r+part)/rows;
            const p=clock.read(r,col,u);
            if(pixel){
              p.actual=landing(p.ix,p.iy).x;
              p.target=landing(p.x,p.y).x;
            }
            table.push({t,...p});
          }
        }
      }
    }
    const cursor=mode===2?f.u:local?f.part:(f.row+f.part)/rows;
    const xx=t=>4+(w-8)*t;
    const lanes=pixel?3:2;
    for(let i=0;i<lanes;i++){
      const top=i*h/lanes,bottom=(i+1)*h/lanes-4;
      const color=[orange,blue,accent][i];
      const [actual,cmd]=i===0?['ix','x']:pixel?['actual','target']:['iy','y'];
      const adc=i===2,px=image.pixels[f.row*cols+f.col];
      let min=-clock.peak,max=clock.peak;
      if(adc){min=0;max=Math.max(1,...px.adc)}
      else if(mode===2){
        const values=table.flatMap(p=>[p[actual],p[cmd]]);
        min=Math.min(...values);max=Math.max(...values);
        const pad=Math.max(.01,(max-min)*.12);min-=pad;max+=pad;
      }
      const yy=v=>bottom-(bottom-top-17)*(v-min)/(max-min);
      const title=adc?'ADC '+count+'/'+image.samples:pixel&&i===1?'束位 X':'XY'[i]+(i?' 慢扫':' 快扫');
      const value=adc?(count?'均值 '+(100*px.prefix[count]/count).toFixed(1)+'%':'待采集'):
        pixel&&i===1?f.spot.x.toFixed(3)+' mm':f[actual].toFixed(2)+' A';
      ctx.fillStyle=color;ctx.textAlign='left';ctx.fillText(title,0,top);
      ctx.textAlign='right';ctx.fillText(value,w,top);
      if(mode===1){
        for(let j=0;j<=cols;j++)path([[xx(j*sweep/cols),top+16],[xx(j*sweep/cols),bottom]],grid,.65);
      }
      ctx.fillStyle=f.back?soft:accent;ctx.globalAlpha=.14;
      const start=f.back?sweep:f.col*sweep/cols;
      const t=mode===2?0:local?start:(f.row+start)/rows;
      const span=mode===2?1:(f.back?1-sweep:sweep/cols)/(local?1:rows);
      ctx.fillRect(xx(t),top+16,Math.max(1,span*(w-8)),bottom-top-16);ctx.globalAlpha=1;
      if(adc){
        path(table.map(p=>[xx(p.t),yy(scanTiming.signal(p.actual))]),soft,1.2);
        for(let k=0;k<count;k++)circle(xx((k+.5)/image.samples),yy(px.adc[k]),image.samples>70?1:2,accent);
      }else{
        path(table.map(p=>[xx(p.t),yy(p[actual])]),color,1.9);
        path(table.map(p=>[xx(p.t),yy(p[cmd])]),soft,1.15,[4,3]);
        circle(xx(cursor),yy(pixel&&i===1?f.spot.x:f[actual]),3,color);
      }
      path([[xx(cursor),top+14],[xx(cursor),bottom+2]],ink,1,[2,2]);
    }
    const span=mode===0?clock.frame:mode===1?clock.line:pixel?clock.dwell:clock.fly;
    el('scanSpan').textContent=(mode===2&&f.back?'回扫 ':'0 – ')+Number(span.toFixed(2))+' µs';
  }
  function paint(f){
    map(f);
    if(!state.manual)wave(f,capture(f));
  }
  return {set,paint};
}
