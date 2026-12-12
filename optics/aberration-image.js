'use strict';

// 参考样品的灰度代表局部信号产额。扫描窗外保留连续纹理，偏转越界也能取样。
const abSpecimen=(()=>{
  const size=1280,scale=320,cache=new Map();
  function build(type){
    if(cache.has(type))return cache.get(type);
    const pixels=new Uint8ClampedArray(size*size);
    let seed=594173;
    function random(){
      seed=(Math.imul(seed,1664525)+1013904223)>>>0;
      return seed/4294967296;
    }
    for(let i=0;i<pixels.length;i++)pixels[i]=22+random()*12;
    function sphere(x,y,r){
      const reach=Math.ceil(1.35*r);
      for(let j=Math.max(-reach,-y);j<=Math.min(reach,size-y-1);j++)
        for(let i=Math.max(-reach,-x);i<=Math.min(reach,size-x-1);i++){
          const n=(y+j)*size+x+i,d=Math.sqrt(i*i+j*j)/r;
          if(d<=1){
            const z=Math.sqrt(1-d*d),side=(-i*.24-j*.4)/r;
            pixels[n]=94+z*41+side*95+Math.pow(d,7)*104+random()*18;
          }else if((i-.12*r)**2+(j-.2*r)**2<r*r)pixels[n]*=.46;
        }
    }
    if(type==='beads'){
      for(let i=0;i<680;i++){
        const x=Math.floor(random()*size),y=Math.floor(random()*size);
        sphere(x,y,5+random()**2*39);
      }
    }else{
      // 等距微柱与交叉细线同时展示灰度、方向分辨率和几何形变。
      for(let y=0;y<size;y++)for(let x=0;x<size;x++){
        const a=(x+34-(size/2)%68)%68-34,b=(y+34-(size/2)%68)%68-34;
        const r=Math.hypot(a,b),n=y*size+x;
        if(r<15)pixels[n]=165+random()*19;
        if(Math.abs(r-15)<2)pixels[n]=238;
        if(Math.abs(a+30)<1.5||Math.abs(b+30)<1.5)pixels[n]=100;
      }
    }
    cache.set(type,pixels);
    return pixels;
  }
  return {build,size,scale};
})();

function createAberrationImage(canvas){
  const {size,scale,build}=abSpecimen,context=canvas.getContext('2d',{alpha:false});
  const width=canvas.width,height=canvas.height,N=width*height;
  const image=context.createImageData(width,height),sum=new Uint32Array(N);
  const coords=new Float64Array(width),radial=new Float64Array(N);
  const center=size/2+.5;
  for(let i=0;i<width;i++)coords[i]=(i+.5-width/2)*2/width;
  for(let j=0;j<height;j++)for(let i=0;i<width;i++)
    radial[j*width+i]=coords[i]**2+((j+.5-height/2)*2/width)**2;
  let previous='',request=0,cursor=0,rays,source;
  function integrate(ray){
    const {ax,ay,xx,xy,yy,bx,by,c}=ray;
    for(let j=0,k=0;j<height;j++){
      const y=(j+.5-height/2)*2/width,a=ax+xy*y,b=ay+yy*y,q=by+c*y;
      for(let i=0;i<width;i++,k++){
        const x=coords[i],r=radial[k];
        const ix=(center+scale*(a+xx*x+(bx+c*x)*r))|0;
        const iy=(center+scale*(b+xy*x+q*r))|0;
        sum[k]+=source[iy*size+ix];
      }
    }
  }
  function pass(){
    request=0;
    const end=Math.min(rays.length,cursor+(cursor?24:48));
    for(;cursor<end;cursor++)integrate(rays[cursor]);
    const pixels=image.data;
    for(let i=0;i<N;i++){
      const v=sum[i]/cursor;
      pixels[4*i]=pixels[4*i+1]=pixels[4*i+2]=v;
      pixels[4*i+3]=255;
    }
    context.putImageData(image,0,0);
    if(cursor<rays.length)request=requestAnimationFrame(pass);
  }
  function cancel(){
    cancelAnimationFrame(request);request=0;
    if(rays && cursor<rays.length)previous='';
  }
  function load(model,type){
    const key=[model.kind,model.amp,model.focus,type].join('/');
    if(key===previous)return;
    cancel();previous=key;
    source=build(type);
    const energy=model.kind==='energy';
    const ordered=aberrationOptics.samples(model,energy?96:288);
    // 交错瞳半径，让首批射线覆盖整个圆瞳。静止后继续累积到 288 条射线。
    const step=energy?3:1;
    rays=[];
    for(let batch=0;batch<12;batch++)
      for(let i=batch*step;i<ordered.length;i+=12*step)
        for(let j=0;j<step;j++)rays.push(ordered[i+j]);
    sum.fill(0);cursor=0;pass();
  }
  return {load,cancel};
}

function paintAberrationSpot(canvas,spot){
  const ctx=canvas.getContext('2d',{willReadFrequently:true}),w=canvas.width,h=canvas.height,x=w/2,y=h/2;
  const peak=spot.dots.reduce((max,p)=>Math.max(max,Math.hypot(p.x,p.y)),0);
  const interval=Math.max(10,Math.ceil(peak*100/3))/100;
  const scale=h*.44/(3*interval);
  ctx.clearRect(0,0,w,h);
  ctx.strokeStyle='#405269';ctx.lineWidth=1.5;
  ctx.beginPath();ctx.moveTo(x,10);ctx.lineTo(x,h-10);ctx.moveTo(10,y);ctx.lineTo(w-10,y);ctx.stroke();
  for(const r of [interval,2*interval,3*interval]){
    ctx.beginPath();ctx.arc(x,y,scale*r,0,2*Math.PI);ctx.stroke();
  }
  // 同一位置的电子按分组占比混色，密度压缩后映射亮度。
  const image=ctx.getImageData(0,0,w,h),pixels=image.data;
  const red=new Float32Array(w*h),green=new Float32Array(w*h),blue=new Float32Array(w*h);
  for(const p of spot.dots){
    const u=Math.round(x+scale*p.x),v=Math.round(y+scale*p.y);
    const layer=p.group===1?red:p.group===0?green:blue;
    for(let j=-6;j<=6;j++)for(let i=-6;i<=6;i++){
      const distance=i*i+j*j;
      if(distance<37)layer[(v+j)*w+u+i]+=(1-distance/37)**3;
    }
  }
  for(let k=0;k<red.length;k++){
    const a=red[k],b=green[k],c=blue[k],sum=a+b+c;
    if(!sum)continue;
    const gain=Math.min(1,.19+.68*Math.sqrt(sum))/sum;
    pixels[4*k]=(255*a+64*b+115*c)*gain;
    pixels[4*k+1]=(168*a+222*b+165*c)*gain;
    pixels[4*k+2]=(58*a+206*b+255*c)*gain;
    pixels[4*k+3]=255;
  }
  ctx.putImageData(image,0,0);
  ctx.strokeStyle='#0b131e';ctx.lineWidth=5;ctx.strokeRect(x-8,y-8,16,16);
  ctx.strokeStyle='#ecf4ff';ctx.lineWidth=2;ctx.strokeRect(x-8,y-8,16,16);
  return interval;
}
