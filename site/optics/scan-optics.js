'use strict';
// 物理坐标以 mm 计，+z 沿入射束。两对马鞍绕组绕 z 轴相差 90°。
const scanOptics=(()=>{
  const radius=6.5, entrance=-12, sample=15, turns=8, layers=5;
  const rows=12, sweep=.84, steps=24, maxCurrent=3;
  const step=.5, width=12, depth=1+sample/step;
  const paths=[];
  function saddle(side,turn){
    const inset=.24*turn, half=4.45-inset, h=4.9-inset, corner=.65;
    const points=[];
    function add(t,z){
      const a=side*Math.PI/2+t/radius;
      points.push([radius*Math.cos(a),radius*Math.sin(a),z]);
    }
    // 在展开的圆柱面上沿圆角矩形绕行，背侧绕组反向以叠加中心场。
    for(let i=0;i<4;i++){
      const x=(i===0||i===3?1:-1)*(half-corner);
      const y=(i<2?1:-1)*(h-corner);
      for(let j=0;j<=5;j++){
        const a=(i+j/5)*Math.PI/2;
        add(x+corner*Math.cos(a),y+corner*Math.sin(a));
      }
      if(i%2===0)for(let j=1;j<16;j++)add(x*(1-j/8),y+Math.sign(y)*corner);
    }
    return side===1?points:points.reverse();
  }
  for(const side of [1,-1])for(let i=0;i<turns;i++)paths.push(saddle(side,i));

  // 有限直导线的毕奥–萨伐尔积分。坐标使用 mm 时，μ₀ / (4π) 的换算系数为 10⁻⁴ T·mm/A。
  function fieldGrid(){
    const grid=new Float64Array(width*width*depth*3);
    for(const loop of paths)for(let i=0;i<loop.length;i++){
      const [ax,ay,az]=loop[i], [bx,by,bz]=loop[(i+1)%loop.length];
      const dx=bx-ax,dy=by-ay,dz=bz-az;
      let index=0;
      for(let iz=0;iz<depth;iz++)for(let iy=0;iy<width;iy++)for(let ix=0;ix<width;ix++){
        const x=ix*step-ax,y=iy*step-ay,z=iz*step-az;
        const a=x*x+y*y+z*z, b=(x-dx)**2+(y-dy)**2+(z-dz)**2;
        const ab=Math.sqrt(a*b), dot=a-x*dx-y*dy-z*dz;
        const scale=1e-4*layers*(Math.sqrt(a)+Math.sqrt(b))/(ab*(ab+dot));
        grid[index++]+=(dy*z-dz*y)*scale;
        grid[index++]+=(dz*x-dx*z)*scale;
        grid[index++]+=(dx*y-dy*x)*scale;
      }
    }
    return grid;
  }
  let grid;
  function pair(x,y,z,out){
    const a=Math.abs(x)/step,b=Math.abs(y)/step,c=Math.abs(z)/step;
    const i=Math.min(width-2,Math.floor(a)),j=Math.min(width-2,Math.floor(b)),k=Math.min(depth-2,Math.floor(c));
    const u=a-i,v=b-j,w=c-k,base=3*((k*width+j)*width+i),row=3*width,plane=row*width;
    for(let d=0;d<3;d++){
      const n=base+d,m=n+plane;
      out[d]=(1-w)*((1-v)*((1-u)*grid[n]+u*grid[n+3])+v*((1-u)*grid[n+row]+u*grid[n+row+3]))+
        w*((1-v)*((1-u)*grid[m]+u*grid[m+3])+v*((1-u)*grid[m+row]+u*grid[m+row+3]));
    }
    out[0]*=Math.sign(x*y);
    out[2]*=Math.sign(z*y);
  }
  const rotated=[0,0,0];
  function field(x,y,z,ix,iy,out){
    grid??=fieldGrid();
    pair(x,y,z,out);
    pair(y,-x,z,rotated);
    out[0]=ix*out[0]-iy*rotated[1];
    out[1]=ix*out[1]+iy*rotated[0];
    out[2]=ix*out[2]+iy*rotated[2];
    return out;
  }

  const intervals=216;
  // 以 z 为自变量积分方向余弦。磁力保持动量模长，w 取沿下游的正根。
  function trace(ix,iy,kv,points=null){
    const voltage=kv*1000, k=299792.458/Math.sqrt(voltage*(voltage+2*510998.95));
    const h=(sample-entrance)/intervals, b=[0,0,0];
    let x=0,y=0,u=0,v=0;
    for(let i=0;i<intervals;i++){
      const z=entrance+i*h;
      if(points){points[i*3]=x;points[i*3+1]=y;points[i*3+2]=z}
      field(x,y,z,ix,iy,b);
      const w=Math.sqrt(1-u*u-v*v);
      const um=u+h*.5*k*(b[1]-v*b[2]/w),vm=v+h*.5*k*(u*b[2]/w-b[0]);
      const wm=Math.sqrt(1-um*um-vm*vm);
      field(x+h*.5*u/w,y+h*.5*v/w,z+h*.5,ix,iy,b);
      x+=h*um/wm; y+=h*vm/wm;
      u+=h*k*(b[1]-vm*b[2]/wm);v+=h*k*(um*b[2]/wm-b[0]);
    }
    if(points)points.set([x,y,sample],intervals*3);
    return {x,y,angle:Math.asin(Math.hypot(u,v))*1000};
  }

  // 每帧最后一次回扫同时回到首行。回扫期间保留束位，采样轨迹只记录正扫。
  function drive(phase,peak){
    const t=Math.min(1,Math.max(0,phase))*rows, row=Math.min(rows-1,Math.floor(t));
    const part=t-row, back=part>sweep;
    const f=back?(part-sweep)/(1-sweep):part/sweep;
    const next=(row+1)%rows, line=back?row+(next-row)*f:row;
    return {row,back,progress:back?1:f,ix:peak*(back?1-2*f:2*f-1),iy:peak*.75*(2*line/(rows-1)-1)};
  }
  return {paths,radius,entrance,sample,turns,layers,field,trace,intervals,drive,rows,sweep,steps,maxCurrent};
})();
