'use strict';
// mm 为长度单位。轴向 +z 指向镜筒下游。
const optics = (() => {
  const rest = 510998.95, c = 299792458;
  function sample(table, r, z) {
    const x = Math.min(table.length-1.00001, r*10), y = Math.min(299.99999, Math.max(0, z*10+150));
    const i = Math.floor(x), j = Math.floor(y), a=x-i, b=y-j;
    return (1-a)*((1-b)*table[i][j]+b*table[i][j+1])+a*((1-b)*table[i+1][j]+b*table[i+1][j+1]);
  }
  function fieldAt(x,y,z,out=[0,0,0]) {
    const r=Math.hypot(x,y);
    const br=sample(LENS.br,r,z)/Math.max(1e-10,r);
    out[0]=x*br;out[1]=y*br;out[2]=sample(LENS.bz,r,z);return out;
  }
  // 以路径弧长作为自变量，四阶 Runge–Kutta 积分相对论洛伦兹方程。
  function trace(radius, current, kv, record=false) {
    const voltage = kv*1000;
    const k = -current*.001*c/Math.sqrt(voltage*(voltage+2*rest));
    const state=[radius,0,-14.5,0,0,1],field=[0,0,0];
    const a=new Float64Array(6),b=new Float64Array(6),d=new Float64Array(6),e=new Float64Array(6);
    function slope(out,delta,scale){
      fieldAt(state[0]+scale*delta[0],state[1]+scale*delta[1],state[2]+scale*delta[2],field);
      const u=state[3]+scale*delta[3],v=state[4]+scale*delta[4],w=state[5]+scale*delta[5];
      out[0]=u;out[1]=v;out[2]=w;
      out[3]=k*(v*field[2]-w*field[1]);out[4]=k*(w*field[0]-u*field[2]);out[5]=k*(u*field[1]-v*field[0]);
    }
    let best=radius, focus=null, error=0;
    const points=[], h=.04, samples=[];
    let intercepted=false;
    for (let i=0;i<=850;i++) {
      const [x,y,z,u,v,w]=state, r=Math.hypot(x,y);
      if(z>14.5)break;
      if(Math.abs(z)<=5.6 && r>=1.6){intercepted=true;break}
      if(record)samples.push(state.slice());
      else if(i%2===0) points.push([x,y,z]);
      if(z>0 && r<best) { best=r; focus=z; }
      error=Math.max(error,Math.abs(1-Math.hypot(u,v,w)));
      slope(a,state,0);slope(b,a,h/2);slope(d,b,h/2);slope(e,d,h);
      for(let j=0;j<6;j++)state[j]+=(a[j]+2*b[j]+2*d[j]+e[j])*h/6;
    }
    if(record){
      const speed=c*Math.sqrt(1-(1+voltage/rest)**-2);
      const stepPs=1e9*h/speed;
      return {samples,speed,stepPs,current,intercepted,duration:(samples.length-1)*stepPs};
    }
    return {points,focus: radius>0 && best<.025 && focus<14.43 ? focus : null,error};
  }
  function particleAt(flight,timePs) {
    const {samples,speed,stepPs,current}=flight;
    const t=Math.max(0,Math.min(samples.length-1,timePs/stepPs));
    const i=Math.min(Math.floor(t),samples.length-2);
    const [x,y,z,u,v,w]=samples[i].map((a,j)=>a+(samples[i+1][j]-a)*(t-i));
    const [bx,by,bz]=fieldAt(x,y,z).map(b=>b*current);
    const norm=Math.hypot(u,v,w);
    const velocity=[u/norm,v/norm,w/norm];
    const force=[v*bz-w*by,w*bx-u*bz,u*by-v*bx].map(f=>-1.602176634e-7*speed*f/norm);
    return {position:[x,y,z],velocity,field:[bx,by,bz],force};
  }
  // 随电子位置转动的右手正交基。输出依次为 z、r、φ，单位为 mT、10⁶ m/s、pN。
  function cylindrical(point,speed) {
    const [x,y]=point.position, r=Math.hypot(x,y);
    const c=r?x/r:1, s=r?y/r:0;
    const basis=[[0,0,1],[c,s,0],[-s,c,0]];
    const project=([a,b,d],scale)=>[d*scale,(a*c+b*s)*scale,(b*c-a*s)*scale];
    const B=project(point.field,1000);
    if(Math.abs(B[2])<1e-12)B[2]=0;
    return {r,basis,B,v:project(point.velocity,speed/1e6),F:project(point.force,1)};
  }
  function configuration(s, alternate=false) {
    const cup=s.compare==='cup' ? !alternate : s.cup;
    const anode=s.compare==='anode' ? !alternate : s.anode;
    return {cup,anode,...GUN[Number(cup)+''+Number(anode)+'-'+(cup?s.bias:0)]};
  }
  function compute(s) {
    if(s.mode==='aberration')return {aberration:aberrationOptics.compute(s)};
    if(s.mode==='sampling')return {sampling:true};
    if(s.mode==='coils')return {coils:true};
    if(s.mode==='scan')return {scan:true};
    if (s.mode==='lens') {
      if(s.track)return {flight:trace(s.offset,s.amps,s.kv,true)};
      const rays=[.28,.64,1.14].map(r=>trace(r,s.amps,s.kv));
      return {rays, focus:rays[0].focus, profile:LENS.bz[0].map(x=>x*s.amps*1000), range:[-15,15]};
    }
    if(s.mode==='coil') {
      const turn=s.single?COIL.turns[s.turn-1]:null;
      const scale=x=>x*s.coilA*1000;
      return {turn,profile:(turn||COIL).profile.map(scale),total:turn?COIL.profile.map(scale):null,
        range:[-10,10]};
    }
    const gun=configuration(s);
    return {gun,alt:configuration(s,true),profile:gun.profile.map(x=>x/1000),range:[-4,12]};
  }
  return {compute,trace,particleAt,cylindrical,fieldAt};
})();

// 按磁轭外轮廓分段，透明度只区分外部漏磁与主磁路，不表示定量场强。
const coilsIronLines = LENS.paths.map(path => {
  const runs = [];
  for (let i = 1; i < path.length; i++) {
    const [r, z] = path[i];
    const outside = r > 10 || Math.abs(z) > 5.6;
    if (runs.at(-1)?.outside !== outside) {
      runs.push({ outside, points: [path[i - 1]] });
    }
    runs.at(-1).points.push(path[i]);
  }
  return runs;
});
