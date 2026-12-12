import {Buffer} from 'node:buffer';

// 固定晶粒表面先量化成 8 位相对高度与材质，压缩连续的行内片段。
export function alloy(n=1024){
 let seed=1759;
 function rng(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
 const seeds=Array.from({length:95},()=>[rng()*n,rng()*n,.32+.38*rng()]);
 const rows=[];
 let run=0,last=-1;
 for(let y=0;y<n;y++)for(let x=0;x<n;x++){
   let min=Infinity,next=Infinity,value;
   const u=x+Math.sin(y*.033+x*.061)*4,v=y+Math.cos(y*.072+x*.031)*4;
   for(const [cx,cy,c] of seeds){
      const d=(cx-u)**2+(cy-v)**2;
      if(d<min){next=min;min=d;value=c}else if(d<next)next=d;
   }
   const token=(Math.round(255*value)<<8)|Math.round(255*Math.exp(-(next-min)/220));
   if(run&&(last!==token||run===255)){rows.push(run,last>>8,last&255);run=0}
   last=token;run++
 }
 if(run)rows.push(run,last>>8,last&255);
 return 'const alloyRuns="'+Buffer.from(rows).toString('base64')+'";'
}
