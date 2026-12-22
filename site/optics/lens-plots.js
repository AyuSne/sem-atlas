'use strict';
const lensPlots=(()=>{
  const E=lensExperiment;
  function surface(canvas){
    const w=canvas.clientWidth,h=canvas.clientHeight,ratio=Math.min(2,devicePixelRatio);
    canvas.width=w*ratio;canvas.height=h*ratio;
    const g=canvas.getContext('2d');g.scale(ratio,ratio);
    g.font='12px system-ui';g.textAlign='center';
    function line(pts,color,width=1.5,dash=[]){
      g.beginPath();g.strokeStyle=color;g.lineWidth=width;g.setLineDash(dash);
      pts.forEach(p=>g.lineTo(...p));g.stroke();g.setLineDash([]);
    }
    function dot(x,y,col,r=3){g.beginPath();g.arc(x,y,r,0,2*Math.PI);g.fillStyle=col;g.fill()}
    function text(x,y,t,col){g.fillStyle=col;g.fillText(t,x,y)}
    return {g,w,h,line,dot,text};
  }
  function graph(canvas,s,d,c){
    const {g,w,h,line,dot,text}=surface(canvas);
    const axis=s.tab<=1;
    const z=axis?s.probe:E.zAt(s.tab>=4?s.sample:s.step);
    const X=v=>20+(w-40)*(v+14.5)/29;
    if(s.tab===2&&s.tool!==3){
      for(const [z0,z1,col,al] of [[-3.8,-.6,c.red,.1],[-.6,.6,c.green,.15],[.6,3.8,c.blue,.1]]){
        g.fillStyle=col;g.globalAlpha=al;g.fillRect(X(z0),6,X(z1)-X(z0),h-24);
      }
      g.globalAlpha=1;
    }
    const curves=s.tab===0?[d.loop.axis]:s.tab===1?d.comparison.map(m=>v=>m.model.field(0,0,v)[2]*1000*s.amps):
      d.beam.rays.map(ray=>v=>{
        const i=Math.round((v+14.5)/E.dz);
        return i<ray.count?E.radius(ray,i):NaN;
      });
    const series=curves.map(fn=>Array.from({length:291},(_,i)=>fn((i-145)/10)));
    const max=Math.max(.001,...series.flat().filter(Number.isFinite).map(Math.abs));
    const Y=v=>s.amps<0&&axis?14-(h-35)*v/max:h-21-(h-35)*v/max;
    line([[X(-14.5),Y(0)],[X(14.5),Y(0)]],c.soft,1,[2,4]);
    line([[X(z),6],[X(z),h-18]],c.soft,1,[4,3]);
    series.forEach((arr,j)=>{
      const color=axis&&s.tab===1?[c.gold,c.blue,c.green][j]:s.tab>=4?c.series[j]:c.green;
      line(arr.filter(Number.isFinite).map((v,i)=>[X((i-145)/10),Y(v)]),color,axis&&s.tab===1&&j!==s.kind?1.25:2.3);
      if(Number.isFinite(curves[j](z)))dot(X(z),Y(curves[j](z)),color);
    });
    text(23,h-4,'入口',c.soft);text(w/2,h-4,'z = 0',c.soft);text(w-23,h-4,'出口',c.soft);
    text(38,12,((axis&&s.amps<0?-1:1)*max).toFixed(2),c.ink);
  }
  function section(canvas,s,d,c){
    const {g,w,h,line,dot,text}=surface(canvas);
    const a=w/2,b=h/2,lim=Math.min(a,b)-13;
    if(s.tab===1){
      const k=Math.min(w/27,h/16);
      const image=g.createImageData(Math.ceil(26*k),Math.ceil(15*k));
      for(let y=0;y<image.height;y++)for(let x=0;x<image.width;x++){
        const r=(x-image.width/2)/k,z=(y-image.height/2)/k;
        const field=d.model.field(r,0,z),v=Math.hypot(...field)*Math.abs(s.amps);
        const t=Math.min(1,Math.sqrt(v/.32)),i=4*(y*image.width+x);
        image.data.set([20+220*t**3,72+145*t,130+35*t,255],i);
      }
      const tmp=document.createElement('canvas');tmp.width=image.width;tmp.height=image.height;
      tmp.getContext('2d').putImageData(image,0,0);
      g.drawImage(tmp,a-13*k,b-7.5*k,26*k,15*k);
      if(Math.abs(s.probe)<7.5)dot(a+s.offset*k,b+s.probe*k,c.ink,3);
      return;
    }
    const top=s.tab===0?6.8:s.tab>=4?Math.max(.05,...d.beam.passed.map(ray=>E.radius(ray,s.sample)))*1.12:
      Math.max(.1,s.radius,E.radius(d.beam.rays[0],s.step));
    if(s.tab>=4)text(36,h-5,'±'+top.toFixed(2)+' mm',c.soft);
    const scale=lim/top;
    line([[a-lim,b],[a+lim,b]],c.soft,1,[2,4]);
    line([[a,b-lim],[a,b+lim]],c.soft,1,[2,4]);
    text(a+lim+8,b+3,'x',c.soft);text(a,b+lim+10,'y',c.soft);
    if(s.tab===0){
      g.strokeStyle=c.gold;g.lineWidth=3;g.beginPath();g.arc(a,b,6.4*scale,0,2*Math.PI);g.stroke();
      dot(a+d.loop.A[0]*scale,b+d.loop.A[1]*scale,c.blue,5);dot(a+s.offset*scale,b,c.green,4);
      return;
    }
    const idx=s.tab>=4?s.sample:s.step;
    function show(ray,col,orbit){
      if(idx>=ray.count)return;
      const x=a+ray.pts[3*idx]*scale,y=b+ray.pts[3*idx+1]*scale;
      if(orbit)line(Array.from({length:idx+1},(_,i)=>[a+ray.pts[3*i]*scale,b+ray.pts[3*i+1]*scale]),col,2);
      else{g.strokeStyle=col;g.beginPath();g.arc(a,b,E.radius(ray,idx)*scale,0,Math.PI*2);g.stroke()}
      dot(x,y,col,3);
    }
    d.beam.rays.forEach((ray,i)=>show(ray,s.tab>=4?c.series[i]:c.gold,s.tab<4));
    if(s.tab===3)show(d.reverse.rays[0],c.blue,true);
    if(s.tab===2&&s.tool>=1&&d.particle&&idx<d.beam.rays[0].count){
      const x=a+d.beam.rays[0].pts[3*idx]*scale,y=b+d.beam.rays[0].pts[3*idx+1]*scale;
      const dist=Math.hypot(x-a,y-b);
      if(dist>2)line([[a,b],[x,y]],c.soft,1,[2,3]);
      const rx=dist>1?(x-a)/dist:1,ry=dist>1?(y-b)/dist:0,px=-ry,py=rx;
      const Fr=d.particle.F[1],Fphi=d.particle.F[2],vphi=d.particle.v[2];
      const peak=Math.max(Math.hypot(Fr,Fphi),.12),maxL=Math.max(18,lim*.52);
      const active=s.hoverPair??s.pair,filtering=s.tool===1&&!s.combine&&active<6;
      const placed=[[a+lim+8,b+3],[a,b+lim+10]];
      function vec(dx,dy,mag,col,label,bright){
        const len=Math.max(13,maxL*Math.min(1,Math.sqrt(mag/peak)));
        const ex=x+dx*len,ey=y+dy*len;
        g.save();g.globalAlpha=bright?1:.38;g.strokeStyle=g.fillStyle=col;g.lineWidth=bright?2.3:1.5;
        g.beginPath();g.moveTo(x,y);g.lineTo(ex,ey);g.stroke();
        const l=6.5;g.beginPath();
        g.moveTo(ex-l*(dx-dy*.5),ey-l*(dy+dx*.5));g.lineTo(ex,ey);
        g.lineTo(ex-l*(dx+dy*.5),ey-l*(dy-dx*.5));g.stroke();
        let lx=Math.max(26,Math.min(w-26,ex+dx*14)),ly=Math.max(12,Math.min(h-9,ey+dy*12));
        for(let t=0;t<4&&placed.some(([ux,uy])=>Math.abs(lx-ux)<34&&Math.abs(ly-uy)<13);t++){
          ly=Math.max(12,Math.min(h-9,ly+(dy<=0?-12:12)));
        }
        placed.push([lx,ly]);
        g.font=(bright?'600 ':'')+'11px system-ui';
        g.lineWidth=3;g.strokeStyle=c.bg;g.strokeText(label,lx,ly);g.fillText(label,lx,ly);
        g.restore();
      }
      let tipP=null,tipR=null;
      if(Math.abs(Fphi)>.003){
        const sg=Math.sign(Fphi),braking=Math.abs(vphi)>1e-3&&Fphi*vphi<0;
        const bright=!filtering||active===1||active===2;
        const len=Math.max(13,maxL*Math.min(1,Math.sqrt(Math.abs(Fphi)/peak)));
        tipP=[x+px*sg*len,y+py*sg*len];
        vec(px*sg,py*sg,Math.abs(Fphi),braking?c.blue:c.red,braking?'Fφ 减旋':'Fφ 起旋',bright);
      }
      if(Math.abs(Fr)>.003){
        const sg=Math.sign(Fr),bright=!filtering||active===4;
        const len=Math.max(13,maxL*Math.min(1,Math.sqrt(Math.abs(Fr)/peak)));
        tipR=[x+rx*sg*len,y+ry*sg*len];
        vec(rx*sg,ry*sg,Math.abs(Fr),c.green,Fr<0?'Fr 聚焦':'Fr 离轴',bright);
      }
      if(tipP&&tipR&&s.ctxF){
        const sum=[tipP[0]+tipR[0]-x,tipP[1]+tipR[1]-y];
        g.save();g.globalAlpha=.42;
        line([tipP,sum,tipR],c.red,1,[2,2]);
        line([[x,y],sum],c.red,1.4,[3,2]);
        g.restore();
      }
      dot(x,y,c.gold,3.5);
    }
  }
  // 以束斑的二阶矩匹配高斯模糊。固定合成样品，便于比较细节。
  let texture;
  function specimen(){
    const canvas=document.createElement('canvas');canvas.width=480;canvas.height=320;
    const g=canvas.getContext('2d');
    g.fillStyle='#33383b';g.fillRect(0,0,480,320);
    let seed=43;
    const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)+.5)/4294967296;
    for(let j=0;j<210;j++){
      const x=480*rand(),y=320*rand(),r=3+rand()**3*28;
      const grad=g.createRadialGradient(x-r*.35,y-r*.4,0,x,y,r);
      for(const [p,col] of [[0,'#f6f7f7'],[.62,'#92999b'],[.94,'#44494c'],[1,'#dee2e4']])grad.addColorStop(p,col);
      g.fillStyle=grad;g.beginPath();g.arc(x,y,r,0,2*Math.PI);g.fill();
    }
    for(let i=0;i<10;i++){
      g.fillStyle='#182029';g.fillRect(318+i*12,185,9,98);
      g.fillStyle='#e0e4e6';g.fillRect(318+i*12,185,2,98);
    }
    return canvas;
  }
  function focus(canvas,r){
    texture??=specimen();
    canvas.width=360;canvas.height=224;
    const g=canvas.getContext('2d');
    if(r===null)return;
    g.filter='blur('+Math.min(36,r*48/Math.SQRT2)+'px)';
    g.drawImage(texture,-60,-48);
  }
  return {graph,section,focus};
})();
