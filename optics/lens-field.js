'use strict';
// 轴对称磁静场。以 ψ = r Aφ 为未知量，半剖面上用线性三角形离散磁能。
// r、z 用 mm，ψ 用 T·mm²。外边界 ψ=0，中心平面镜像对称。
const lensField=(()=>{
  const pitch=.2,extent=24,mu=1000;
  const cache=new Map();
  const tip=(bore,gap,r)=>gap/2+(r-bore/2)*.5;
  function solve(kind,bore,gap){
    const h=pitch,n=Math.round(extent/h),stride=n+1,size=stride*stride;
    const array=()=>new Float64Array(size);
    const psi=array(),diag=array(),right=array(),up=array(),source=array();
    const mu0=4*Math.PI*1e-4;
    const density=mu0*240/(4*7.2);
    function edge(i,j,a,weight){
      a[i]+=weight;diag[i]+=weight;diag[j]+=weight;
    }
    function triangle(i,j,k,r,z){
      const shell=kind>0&&r<=10&&z<=5.6&&(r>=8.8||r>=3.8&&z>=4);
      const pole=kind===2&&r>=bore/2&&r<3.8&&z>=tip(bore,gap,r)&&z<=5.6;
      const w=.5/((Math.min(i,j)%stride+.5)*h*(shell||pole?mu:1));
      edge(Math.min(i,j),Math.max(i,j),right,w);
      edge(Math.min(i,k),Math.max(i,k),up,w);
      if(r>=4.4&&r<=8.4&&z<=3.6){
        const f=density*h*h/6;
        source[i]+=f;source[j]+=f;source[k]+=f;
      }
    }
    for(let j=0;j<n;j++)for(let i=0;i<n;i++){
      const a=j*stride+i,b=a+stride+1;
      triangle(a,a+1,a+stride,(i+1/3)*h,(j+1/3)*h);
      triangle(b,b-1,b-stride,(i+2/3)*h,(j+2/3)*h);
    }
    const omega=1.95;
    let residual=Infinity;
    for(let pass=0;pass<1800&&residual>2e-9;pass++){
      residual=0;
      for(let j=0;j<n;j++)for(let i=j*stride+1;i<j*stride+n;i++){
        const v=source[i]+psi[i-1]*right[i-1]+psi[i+1]*right[i]+psi[i+stride]*up[i]+(j?psi[i-stride]*up[i-stride]:0);
        const change=omega*(v/diag[i]-psi[i]);
        psi[i]+=change;residual=Math.max(residual,Math.abs(change));
      }
    }
    if(residual>1e-6)throw Error('磁场求解尚未收敛');
    const bz=array(),br=array();
    for(let j=0;j<n;j++){
      const base=j*stride;
      bz[base]=2*psi[base+1]/(h*h);
      for(let i=1;i<n;i++){
        const k=base+i;
        bz[k]=(psi[k+1]-psi[k-1])/(2*h*h*i);
        br[k]=j?(psi[k-stride]-psi[k+stride])/(2*h*h*i):0;
      }
    }
    function field(x,y,z,out=[0,0,0]){
      const r=Math.hypot(x,y),a=r/h,b=Math.abs(z)/h;
      if(a>=n-1||b>=n-1){out.fill(0);return out}
      const i=Math.floor(a),j=Math.floor(b),k=j*stride+i,u=a-i,v=b-j;
      const at=t=>(1-v)*((1-u)*t[k]+u*t[k+1])+v*((1-u)*t[k+stride]+u*t[k+stride+1]);
      const radial=Math.sign(z)*at(br)/(r||1);
      out[0]=x*radial;out[1]=y*radial;out[2]=at(bz);return out;
    }
    // 等磁通线在含光轴的剖面中与磁场相切。
    function contours(maxR=14,maxZ=14){
      const lines=[],peak=Math.max(...psi);
      for(const fraction of [.003,.012,.03,.06,.1,.16,.24,.33,.43,.54,.66,.78,.89,.96]){
        const level=fraction*peak;
        for(let j=0;j<maxZ/h;j++)for(let i=0;i<maxR/h;i++){
          const a=j*stride+i,b=a+stride,c=b+1;
          const lo=Math.min(psi[a],psi[a+1],psi[b],psi[c]),hi=Math.max(psi[a],psi[a+1],psi[b],psi[c]);
          if(lo>=level||hi<level)continue;
          for(const tri of [[a,a+1,b],[c,b,a+1]]){
            const hits=[];
            for(let k=0;k<3;k++){
              const p=tri[k],q=tri[(k+1)%3];
              if((psi[p]<level)===(psi[q]<level))continue;
              const t=(level-psi[p])/(psi[q]-psi[p]);
              hits.push([h*((p%stride)*(1-t)+(q%stride)*t),h*(Math.floor(p/stride)*(1-t)+Math.floor(q/stride)*t)]);
            }
            if(hits.length===2)lines.push(hits);
          }
        }
      }
      return lines;
    }
    const peak=field(0,0,0)[2];
    let z=0;
    while(z<20&&field(0,0,z)[2]>peak/2)z+=.01;
    return {field,peak,width:2*z,contours};
  }
  function get(kind,bore,gap){
    const key=kind===2?[kind,bore,gap].join('/'):String(kind);
    if(!cache.has(key)){
      if(cache.size>=12)cache.delete([...cache.keys()][2]);
      cache.set(key,solve(kind,bore,gap));
    }
    return cache.get(key);
  }
  return {get,tip,mu,pitch};
})();
