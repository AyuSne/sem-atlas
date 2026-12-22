'use strict';
// 教学坐标：从入口看，x 向右、y 向上、z 指向观察者。绕组用 N 匝重合的细导线近似。
const saddleField = (() => {
  const add=(a,b)=>a.map((v,i)=>v+b[i]), mul=(a,k)=>a.map(v=>v*k);
  const sub=(a,b)=>add(a,mul(b,-1)), length=a=>Math.hypot(...a);
  const unit=a=>mul(a,1/(length(a)||1));
  const cross=([x,y,z],[u,v,w])=>[y*w-z*v,z*u-x*w,x*v-y*u];
  const zero=()=>[0,0,0], sum=list=>list.reduce(add,zero());
  const names=['左上直边','右上直边','左下直边','右下直边','入口上弧','入口下弧','出口上弧','出口下弧'];
  function build({radius:R,half:L,angle,turns,current}){
    const alpha=angle*Math.PI/360;
    const xy=(a,j,z)=>[R*Math.sin(a),j*R*Math.cos(a),z];
    function point(i,t){
      const u=2*t-1;
      if(i<4){
        const k=i%2?1:-1;
        return xy(k*alpha,i<2?1:-1,-k*L*u);
      }
      const end=i<6?1:-1;
      return xy(end*alpha*u,i%2?-1:1,end*L);
    }
    // 每段有限直线积分，长度 mm，输出 mT。弧线由等角弦逼近。
    const paths=names.map((_,i)=>Array.from({length:42},(_,k)=>point(i,k/41)));
    const pieces=paths.map((path,i)=>{
      const nodes=i<4?[path[0],path.at(-1)]:path;
      return nodes.slice(1).map((b,k)=>[...nodes[k],...sub(b,nodes[k])]);
    });
    function field(p,mask=255,out=zero()){
      let bx=0,by=0,bz=0;
      for(let i=0;i<8;i++)if(mask&(1<<i)){
        for(const seg of pieces[i]){
          const x=p[0]-seg[0],y=p[1]-seg[1],z=p[2]-seg[2],u=seg[3],v=seg[4],w=seg[5];
          const a=x*x+y*y+z*z,b=(x-u)**2+(y-v)**2+(z-w)**2;
          const ab=Math.sqrt(a*b),den=ab*(ab+a-x*u-y*v-z*w);
          if(den<1e-16)continue;
          const f=(Math.sqrt(a)+Math.sqrt(b))/den;
          bx+=(v*z-w*y)*f;by+=(w*x-u*z)*f;bz+=(u*y-v*x)*f;
        }
      }
      const scale=.1*turns*current;
      out[0]=bx*scale;out[1]=by*scale;out[2]=bz*scale;
      return out;
    }
    function element(i,t,p){
      const A=point(i,t),r=sub(p,A);
      const dl=mul(unit(sub(point(i,t+.0001),point(i,t-.0001))),Math.sign(current));
      const size=(i<4?2*L:2*R*alpha)/41;
      const factor=.1*turns*Math.abs(current)*size/length(r)**3;
      const parts=r.map((v,k)=>mul(cross(dl,r.map((_,j)=>j===k?v:0)),factor));
      return {A,r,dl,parts,b:sum(parts),size};
    }
    function trace(mask,kv,bundle){
      // 绕 x 轴旋转半圈，映射至积分器的 +z 下游坐标。
      const fn=(x,y,z,out)=>{
        field([x,-y,-z],mask,out);
        out[0]*=.001;out[1]*=-.001;out[2]*=-.001;return out;
      };
      const ring=bundle?[[0,0],...coilsOptics.entranceRing(.65,'circle')]:[[0,0]];
      const limit=L+R;
      return coilsOptics.traceBundle(ring,-limit,limit,fn,kv,96,
        (x,y,z)=>Math.abs(z)<=L&&Math.hypot(x,y)>=R*.97).map(ray=>{
          const unpack=arr=>Array.from({length:ray.count},(_,k)=>[arr[3*k],-arr[3*k+1],-arr[3*k+2]]);
          return {count:ray.count,p:unpack(ray.pts),v:unpack(ray.vels),clipped:ray.clipped};
        });
    }
    return {R,L,alpha,paths,point,element,field,trace};
  }
  return {build,names,add,sub,mul,length,unit,cross,zero,sum};
})();
