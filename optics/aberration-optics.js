'use strict';

// 三阶横向像差。u、v 为单位圆瞳坐标，x、y 是以半幅宽为单位的扫描指令。
const aberrationOptics=(()=>{
  const R=5.2, lensY=4, distance=14, sampleY=lensY-distance;
  const focusScale=.32;
  const scales={sphere:.32,energy:.24,astig:.16,coma:.115,curve:.19,distort:.15};
  const offAxis=kind=>['coma','curve','distort'].includes(kind);
  function settings(s,ideal=false){
    const kind=s.abKind, varied=offAxis(kind);
    const sign=kind==='distort'&&s.abPin?-1:1;
    return {kind,amp:ideal?0:sign*scales[kind]*s.abStrength/100,
      focus:ideal?0:s.abFocus*focusScale/100,x:varied?s.abX:0,y:varied?s.abY:0};
  }

  // 落点是扫描坐标的多项式。三维射线、束斑和整幅图像共用每条射线的系数。
  function coefficients(model,u,v,energy=0){
    const {kind,amp:a,focus}=model;
    const r2=u*u+v*v;
    let ax=focus*u,ay=focus*v,xx=1,xy=0,yy=1,bx=0,by=0,c=0;
    switch(kind){
      case 'sphere':ax-=a*r2*u;ay-=a*r2*v;break;
      case 'energy':ax+=a*energy*u;ay+=a*energy*v;break;
      case 'astig':ax-=a*u;ay+=a*v;break;
      case 'coma':
        // 扣除均匀圆瞳的质心平移，保留随场高与孔径方向变化的非对称项。
        xx+=a*(r2+2*u*u-1);yy+=a*(r2+2*v*v-1);xy=2*a*u*v;
        break;
      case 'curve':bx=-a*u;by=-a*v;break;
      case 'distort':c=a;break;
    }
    return {u,v,energy,ax,ay,xx,xy,yy,bx,by,c};
  }
  function hit(ray,x,y){
    const r2=x*x+y*y;
    return [ray.ax+ray.xx*x+ray.xy*y+(ray.bx+ray.c*x)*r2,
      ray.ay+ray.xy*x+ray.yy*y+(ray.by+ray.c*y)*r2];
  }

  // 盘面等面积分层取样。色差用三档相对能量，三档共享相同瞳坐标。
  function samples(model,count){
    const result=[],chromatic=model.kind==='energy';
    for(let i=0;i<count;i++){
      const radius=Math.sqrt((i+.5)/count),angle=i*2.399963229728653;
      const u=radius*Math.cos(angle),v=radius*Math.sin(angle);
      if(chromatic)result.push(coefficients(model,u,v,-1),coefficients(model,u,v,1));
      result.push(coefficients(model,u,v));
    }
    return result;
  }
  function group(kind,u,v,energy){
    switch(kind){
      case 'energy':return energy<0?1:energy>0?0:2;
      case 'astig':return Math.abs(u)>Math.abs(v)?1:0;
      default:return u*u+v*v>.5?1:0;
    }
  }
  const bending=t=>t<=-.12?0:t>=.12?t:(t+.12)**2/.48;
  function spot(model,t=1){
    const {kind,x,y}=model;
    const g=bending(t);
    const rays=samples(model,kind==='energy'?1024:3072);
    let mx=0,my=0;
    const dots=rays.map(ray=>{
      const [px,py]=hit(ray,x,y);
      const dx=(1-g)*ray.u+g*(px-x),dy=(1-g)*ray.v+g*(py-y);
      mx+=dx;my+=dy;
      return {x:dx,y:dy,group:group(kind,ray.u,ray.v,ray.energy)};
    });
    mx/=dots.length;my/=dots.length;
    let sum=0;
    for(const p of dots)sum+=(p.x-mx)**2+(p.y-my)**2;
    return {t,dots,mx,my,rms:Math.sqrt(sum/dots.length),shift:Math.hypot(mx,my)};
  }
  // 物镜把方向变化分布到主平面附近的短区间，区间两侧保持直线传播。
  function point(model,ray,t){
    const {x,y}=model,[tx,ty]=hit(ray,x,y);
    const g=bending(t);
    return [R*(ray.u+t*x+g*(tx-x-ray.u)),lensY-distance*t,
      R*(ray.v+t*y+g*(ty-y-ray.v))];
  }
  function bundle(model){
    const result=[],kind=model.kind;
    const levels=kind==='energy'?[[.85,-1],[.85,0],[.85,1]]:[[.38,0],[.66,0],[.97,0]];
    for(const [r,e] of levels)for(let j=0;j<16;j++){
      const a=j*Math.PI/8,u=r*Math.cos(a),v=r*Math.sin(a);
      const ray=coefficients(model,u,v,e);
      result.push({ray,group:group(kind,u,v,e)});
    }
    return result;
  }
  function compute(s){
    const model=settings(s,s.abIdeal);
    const surface=spot(model);
    return {model,surface,spot:s.abPlane===100?surface:spot(model,s.abPlane/100),rays:bundle(model)};
  }
  return {compute,offAxis,settings,scales,focusScale,coefficients,hit,point,samples,R,lensY,sampleY,distance};
})();
