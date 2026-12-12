'use strict';
const sampleTypes=['镀膜微球','抛光合金','硅片线阵'];
const channels=['侧置 SE','镜筒内 SE','背散射 BSE'];
const phantomSize=1024;
const phantomCache=[];
function randomSource(seed){
 return ()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296};
}
function makeSample(id){
 if(phantomCache[id])return phantomCache[id];
 const n=phantomSize,size=n*n,rng=randomSource(1758+id);
 const relief=new Float32Array(size),material=new Float32Array(size),fine=new Float32Array(size);
 material.fill(.5);
 function particle(cx,cy,r,a,composition){
   for(let y=Math.max(0,Math.floor(cy-r));y<=Math.min(n-1,cy+r);y++){
    const v=(y-cy)/r;
    for(let x=Math.max(0,Math.floor(cx-r));x<=Math.min(n-1,cx+r);x++){
      const h=1-v*v-((x-cx)/r)**2,i=y*n+x;
      if(h<=0)continue;
      const newZ=a*Math.sqrt(h);
      if(newZ>=relief[i]){relief[i]=newZ;material[i]=composition}
    }
   }
 }
 if(id===0){
  const centers=[];
  for(let k=0;k<1800;k++){
   const x=rng()*n,y=rng()*n,r=3+52*rng()**3;
   if(centers.some(p=>(x-p.x)**2+(y-p.y)**2<((r+p.r)*.94)**2))continue;
   centers.push({x,y,r});particle(x,y,r,r,.51);
  }
  for(let k=0;k<1800;k++){
    const x=rng()*n,y=rng()*n,r=1+rng()*2;
    const j=Math.floor(y)*n+Math.floor(x);
    if(relief[j]<1)particle(x,y,r,r,.5);
    else fine[j]=.08;
  }
 }else if(id===1){
  const seeds=Array.from({length:95},()=>[rng()*n,rng()*n,.32+.38*rng()]);
  for(let y=0;y<n;y++){
   for(let x=0;x<n;x++){
     let min=Infinity,next=Infinity;
     const u=x+Math.sin(y*.033+x*.061)*4,v=y+Math.cos(y*.072+x*.031)*4;
     for(const [cx,cy,c] of seeds){
        const d=(cx-u)**2+(cy-v)**2;
        if(d<min){next=min;min=d;material[y*n+x]=c}else if(d<next)next=d;
     }
     relief[y*n+x]=-.6*Math.exp(-(next-min)/220);
   }
  }
  for(let k=0;k<250;k++)particle(n*rng(),n*rng(),2+12*rng()**2,.2,k%3?.18:.86);
 }else{
   for(let y=0;y<n;y++)for(let x=0;x<n;x++){
     const j=y*n+x;
     const pitch=Math.floor(y/180)%2?18:36;
     let d=Math.min((x+2)%pitch,pitch-(x+2)%pitch)-pitch*.245;
     d=Math.max(d,Math.abs(y%180-90)-75);
     const h=1/(1+Math.exp(d*2));
     relief[j]=h*2;material[j]=.29+.47*h;
   }
   for(let k=0;k<60;k++)particle(n*rng(),n*rng(),2+rng()*6,4,.9);
 }
 const fields=[new Float32Array(size),new Float32Array(size),new Float32Array(size)];
 for(let i=n+1;i<size-n-1;i++){
  const x=(relief[i+1]-relief[i-1])/2,y=(relief[i+n]-relief[i-n])/2;
  const z=relief[i],m=material[i],h=Math.hypot(x,y,1),edge=1-1/h;
  const t=(rng()-.5)*.05+fine[i];
  fields[0][i]=.18+.14*m+Math.min(.31,z*.045)+.42*edge+.235*x/h-.105*y/h+t;
  fields[1][i]=.14+.33*m+Math.min(.24,z*.04)+.72*edge+t;
  fields[2][i]=m+.07*edge+t*.4;
 }
 return phantomCache[id]={fields,relief,material};
}
function boxPass(src,tmp,w,h,r,stride){
 if(r<.04)return;
 const len=stride===1?w:h,lines=stride===1?h:w;
 const n=Math.floor(r),a=r-n,denom=1+2*r;
 for(let line=0;line<lines;line++){
   const off=stride===1?line*w:line;
   let acc=src[off]*(n+1);
   for(let j=1;j<=n;j++)acc+=src[off+j*stride];
   for(let j=0;j<len;j++){
     const lo=off+Math.max(0,j-n-1)*stride,hi=off+Math.min(len-1,j+n+1)*stride;
     tmp[off+j*stride]=(acc+a*(src[lo]+src[hi]))/denom;
     acc+=src[hi]-src[off+Math.max(0,j-n)*stride];
   }
 }
 src.set(tmp);
}
const instrumentDefault={sample:0,channel:0,kv:10,current:100,wd:8,zoom:2,focus:0,stigma:0,angle:0,dwell:1,gain:110,offset:2,x:50,y:50,fault:0};
function viewStats(s,w,h){
 const fov=24/s.zoom;
 const incident=s.current*s.dwell/0.1602176634;
 const pitch=fov*1000/w;
 const sizeFactor=w/512;
 const focus=s.focus+.23*(s.wd-8);
 const ax=Math.hypot(s.stigma,s.angle);
 const probe=(.16+.022*s.wd+.5/s.kv+.16*Math.sqrt(s.current/100));
 const spread=(s.channel===2?.19:s.channel===1?.016:.05)*s.kv**1.28;
 const r1=Math.hypot(probe+spread,focus+ax)*sizeFactor*s.zoom/2;
 const r2=Math.hypot(probe+spread,focus-ax)*sizeFactor*s.zoom/2;
 return {fov,pitch,incident,time:w*h*s.dwell/1e6,fluence:incident/pitch**2,r1,r2};
}
function scanFrame(s,w=512,h=360,tick=0){
 const {fields,relief,material}=makeSample(s.sample);
 const stats=viewStats(s,w,h);
 const {incident,r1,r2}=stats;
 const image=new ImageData(w,h);

 const n=phantomSize,step=n/(w*s.zoom);
 const ang=s.angle||s.stigma?Math.atan2(s.angle,s.stigma)*.5:0;
 const sin=Math.sin(ang),cos=Math.cos(ang);
 const W=2*Math.ceil((Math.abs(w*cos)+Math.abs(h*sin))/2),H=2*Math.ceil((Math.abs(h*cos)+Math.abs(w*sin))/2);
 const raw=new Float32Array(W*H),temp=new Float32Array(W*H),loc=new Uint32Array(W*H);
 const gain=s.gain/100,offset=s.offset/100;
 const rng=randomSource(123+tick);
 const noise=.96/Math.sqrt(incident*[.16,.21,.14][s.channel]);
 for(let y=0,i=0;y<H;y++){
   const t=(y/H+tick)*s.dwell;
   const shift=s.fault===1?6*Math.sin(t*22):s.fault===2?5*t:s.fault===3?Math.sin(Math.floor(t*18)*9)*6:0;
   for(let x=0;x<W;x++,i++){
    const dx=x-W*.5,dy=y-H*.5;
    const u=clamp(n*s.x/100+(cos*dx-sin*dy+shift)*step,1,n-3);
    const v=clamp(n*s.y/100+(sin*dx+cos*dy)*step,1,n-3);
    const ix=u|0,iy=v|0,idx=iy*n+ix,du=u-ix,dv=v-iy,f=fields[s.channel];
    loc[i]=idx;
    raw[i]=(1-dv)*((1-du)*f[idx]+du*f[idx+1])+dv*((1-du)*f[idx+n]+du*f[idx+n+1]);
   }
 }
 for(let k=0;k<2;k++){boxPass(raw,temp,W,H,Math.min(r1,45),1);boxPass(raw,temp,W,H,Math.min(r2,45),W)}
 const readout=new Float32Array(w*h);
 for(let y=0,i=0;y<h;y++)for(let x=0;x<w;x++,i++){
   const dx=x-w*.5,dy=y-h*.5;
   const j=Math.round(clamp(dx*cos+dy*sin+W*.5,0,W-1))+W*Math.round(clamp(dy*cos-dx*sin+H*.5,0,H-1));
   const bright=s.fault===3?.75*Math.exp(-((dx/w-.13)**2+(dy/h)**2)*28)*(.7+.55*Math.sin(y*.18+tick)):0;
   const mean=raw[j]+bright;
   const v=(mean+(rng()+rng()+rng()-1.5)*2*noise*Math.sqrt(Math.max(0,mean)))*gain+offset;
   readout[i]=mean;
   image.data[4*i]=image.data[4*i+1]=image.data[4*i+2]=v*255;image.data[4*i+3]=255;
 }
 function trace(x,y){
   const k=y*w+x,dx=x-w*.5,dy=y-h*.5;
   const j=Math.round(clamp(dx*cos+dy*sin+W*.5,0,W-1))+W*Math.round(clamp(dy*cos-dx*sin+H*.5,0,H-1));
   const pos=loc[j];
   return {value:image.data[k*4],signal:readout[k],u:(pos%n)*24/n,v:Math.floor(pos/n)*24/n,depth:relief[pos],yield:material[pos]};
 }
 return {image,stats,trace};
}
