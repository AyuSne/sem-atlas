'use strict';
// 时间单位 µs。指令在每一段内线性变化，一阶响应按段解析求解。
const scanTiming=(()=>{
  const {rows,steps:cols,sweep,trace}=scanOptics;
  const dwells=[.05,.1,.2,.5,1,2,5,10,20],tau=.18,adcMHz=20;
  const stripeWidth=.62,pathSteps=cols*4;
  const signal=x=>Math.floor(x/stripeWidth+.5)%2===0?.84:.16;
  function response(start,cmd,slope,time,delay=tau){
    return cmd+slope*time+(start-cmd)*Math.exp(-time/delay)+slope*delay*Math.expm1(-time/delay);
  }
  function clock(state){
    const peak=state.scanPeak,dwell=dwells[state.scanDwell],stair=state.scanStair,lag=state.scanLag;
    const active=cols*dwell,line=active/sweep,fly=line-active,frame=line*rows;
    const segments=[],delta=2*peak/cols;
    const x0=-peak+(stair?delta/2:0);
    const Y=r=>peak*.75*(2*r/(rows-1)-1);
    let ix=x0,iy=Y(0);
    function segment(x,y,dx,dy,span){
      const piece={x,y,dx,dy,ix,iy,span};
      ix=response(ix,x,dx,span);iy=response(iy,y,dy,span);
      return piece;
    }
    // 周期稳态，末行回扫的残余电流带入第一行。
    for(let pass=0;pass<2;pass++){
      for(let r=0;r<rows;r++){
        const y=Y(r),pieces=[];
        for(let c=0;c<cols;c++)pieces.push(segment(x0+c*delta,y,stair?0:delta/dwell,0,dwell));
        pieces.push(segment(-x0,y,2*x0/fly,(Y((r+1)%rows)-y)/fly,fly));
        segments[r]=pieces;
      }
    }
    function read(row,col,u){
      const p=segments[row][col],t=p.span*u,x=p.x+p.dx*t,y=p.y+p.dy*t;
      return {x,y,ix:lag?response(p.ix,p.x,p.dx,t):x,iy:lag?response(p.iy,p.y,p.dy,t):y};
    }
    function at(phase){
      const v=phase*rows,row=Math.min(rows-1,Math.floor(v+1e-12)),part=Math.max(0,v-row);
      const pixels=part*cols/sweep,back=pixels>=cols-1e-10,progress=back?1:part/sweep;
      const col=back?cols:Math.floor(pixels+1e-10),u=Math.max(0,back?(part-sweep)/(1-sweep):pixels-col);
      return {row,col,u,back,progress,part,...read(row,col,u)};
    }
    return {dwell,active,line,fly,frame,at,read,stair,lag,peak};
  }

  // 对静态轨迹积分结果做双线性插值，供密集采样与波形使用。当前束路逐帧完整积分。
  function landing(kv){
    const n=24,grid=Array.from({length:n+1},(_,j)=>Array.from({length:n+1},(_,i)=>trace((i-12)/4,(j-12)/4,kv)));
    return (ix,iy)=>{
      const a=12+4*ix,b=12+4*iy,i=Math.max(0,Math.min(n-1,Math.floor(a))),j=Math.max(0,Math.min(n-1,Math.floor(b)));
      const u=a-i,v=b-j;
      function mix(k){
        return (1-v)*((1-u)*grid[j][i][k]+u*grid[j][i+1][k])+v*((1-u)*grid[j+1][i][k]+u*grid[j+1][i+1][k]);
      }
      return {x:mix('x'),y:mix('y')};
    };
  }
  function acquire(clock,spot){
    const samples=Math.round(clock.dwell*adcMHz),pixels=[],paths=[];
    let seed=19;
    const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)+.5)/4294967296;
    for(let row=0;row<rows;row++){
      const points=[];
      for(let col=0;col<cols;col++){
        const adc=[],prefix=[0];
        let ideal=0;
        for(let i=0;i<samples;i++){
          const {ix,iy,x,y}=clock.read(row,col,(i+.5)/samples);
          ideal+=signal(spot(x,y).x);
          const level=signal(spot(ix,iy).x);
          // 每次采样满标平均 16 个计数，泊松散粒噪声使用固定种子。
          const threshold=Math.exp(-level*16);
          let product=random(),count=0;
          while(product>threshold){count++;product*=random()}
          adc.push(count/16);prefix.push(prefix[i]+count/16);
        }
        pixels.push({adc,prefix,ideal:ideal/samples,gray:prefix[samples]/samples});
        for(let j=0;j<pathSteps/cols;j++){
          const p=clock.read(row,col,j*cols/pathSteps);
          points.push(spot(p.ix,p.iy));
        }
      }
      const end=clock.read(row,cols-1,1);
      points.push(spot(end.ix,end.iy));paths.push({points});
    }
    return {samples,pixels,paths};
  }
  return {pathSteps,response,clock,landing,acquire,dwells,tau,adcMHz,stripeWidth,signal};
})();
