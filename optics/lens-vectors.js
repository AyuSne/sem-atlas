'use strict';
const lensVectors=(()=>{
  const {unit,mul,sub,add,length,cross}=saddleField;
  function train(s,c,{line,arrow,tag,dot}){
    const point=t=>lensLessons.training(s,t),t=s.step/580,p=point(t),r=unit([p[0],p[1],0]),z=[0,0,1],phi=cross(z,r);
    for(const h of [-4,4,p[2]]){
      const R=h===p[2]?Math.hypot(...p.slice(0,2)):6;
      line(Array.from({length:81},(_,i)=>[R*Math.cos(i*Math.PI/40),R*Math.sin(i*Math.PI/40),h]),c.soft,1,[3,5]);
    }
    line([[0,0,p[2]],p],c.soft,1.5,[4,4]);
    line(Array.from({length:121},(_,i)=>point(i/120)),c.soft,1,[4,4]);
    line(Array.from({length:121},(_,i)=>point(t*i/120)),c.gold,2);
    arrow(p,r,c.red,'+r',2.5);arrow(p,z,c.blue,'+z',2.5);arrow(p,phi,c.green,'+φ',2.5);
    arrow(p,add(mul(z,s.vz),add(mul(r,s.vr),mul(phi,s.vt))),c.gold,'v',3.6);
    dot(p,c.ink,5);tag([0,0,p[2]],'光轴',c.ink,-14,12);
  }
  // 以食指、中指、拇指构成的正交标架投影手掌及各指关节。
  function hand(p,u,v,n,L,c,{proj,ctx}){
    const at=(x,y,z)=>proj(add(p,mul(add(add(mul(u,x),mul(v,y)),mul(n,z)),L)));
    const width=Math.max(4,Math.hypot(...sub(at(.095,0,0),at(0,0,0))),Math.hypot(...sub(at(0,.095,0),at(0,0,0))));
    const bones=[
      [[-.55,-.2,-.05],[-.26,-.16,-.04],[-.08,-.09,0]],
      [[-.24,-.24,0],[.04,-.2,0],[.15,-.27,-.15],[.02,-.25,-.25]],
      [[-.26,-.34,0],[-.02,-.34,0],[.06,-.35,-.12],[-.06,-.34,-.2]],
      [[-.14,-.1,0],[.03,-.06,0],[.28,-.04,0],[.52,-.02,0],[.72,0,0]],
      [[-.18,-.06,0],[-.07,.13,0],[-.03,.42,0],[0,.72,0]],
      [[-.3,-.03,0],[-.13,.02,.19],[-.04,.02,.43],[0,0,.63]]
    ];
    ctx.save();ctx.lineCap='round';ctx.lineJoin='round';
    bones.forEach((bone,i)=>{
      const pts=bone.map(a=>at(...a));
      for(const j of [0,1]){
        ctx.globalAlpha=j?.68:.86;ctx.lineWidth=width*(i?1:3.4)+(j?0:2);
        ctx.strokeStyle=j?[c.soft,c.soft,c.soft,c.gold,c.green,c.blue][i]:c.bg;
        ctx.beginPath();pts.forEach(a=>ctx.lineTo(...a));ctx.stroke();
      }
    });
    ctx.restore();
  }
  function projBox(p,comps,col,alpha,L,line,ctx){
    const vs=comps.filter(o=>o.len>=L*.025).map(o=>o.vec);
    if(vs.length<2)return;
    ctx.save();ctx.globalAlpha=alpha;
    const ab=add(vs[0],vs[1]);
    line([add(p,vs[0]),add(p,ab),add(p,vs[1])],col,1,[3,3]);
    if(vs.length===3){
      const abd=add(ab,vs[2]);
      line([add(p,ab),add(p,abd),add(p,vs[2])],col,1,[3,3]);
    }
    ctx.restore();
  }
  function draw(s,d,c,L,api){
    const {arrow,line,dot,tag,ctx,proj}=api,q=d.particle,p=q.position;
    if(s.basis)q.basis.forEach((v,i)=>arrow(p,v,[c.blue,c.red,c.green][i],['+z','+r','+φ'][i],L*.48,[2,3]));
    if(s.tool===2)line(Array.from({length:d.reference.rays[0].count},(_,i)=>lensExperiment.pos(d.reference.rays[0],i)),c.soft,1.8,[5,4]);
    const active=s.hoverPair??s.pair;
    const full=s.tool!==1||s.combine,idx=full?6:active,step=full?4:s.stage;
    const {a,b,product,force}=q.pairs[idx],u=unit(a),v=unit(b),normal=unit(product);
    const hasA=length(a)>1e-8,hasB=length(b)>1e-8,hasP=length(product)>1e-8,hasF=length(force)>1e-10;
    const panorama=idx===6&&!s.combine;
    const sV=q.speed>1e-9?L/q.speed:0;
    const bMag=length(q.field)*1000,sB=bMag>1e-6?L*.94/bMag:0;
    const fMag=length(q.force),sF=fMag>1e-9?L*.92/fMag:0;
    const vComps=[0,1,2].map(j=>({k:j,vec:mul(q.basis[j],q.v[j]*sV),len:Math.abs(q.v[j])*sV,name:['vz','vr','vφ'][j]}));
    const bComps=[0,1].map(j=>({k:j,vec:mul(q.basis[j],q.B[j]*sB),len:Math.abs(q.B[j])*sB,name:['Bz','Br'][j]}));
    const fComps=[0,1,2].map(j=>({k:j,vec:mul(q.basis[j],q.F[j]*sF),len:Math.abs(q.F[j])*sF,name:['Fz','Fr','Fφ'][j]}));
    const spotV=!s.combine&&idx<6?Math.floor(idx/2):-1;
    const spotB=!s.combine&&idx<6?idx%2:-1;
    const spotF=!s.combine&&idx<6&&hasF&&step===4?[0,2,2,0,1,0][idx]:-1;
    // 上下文层：按真实矢量比例同屏保留总矢量与各分量分解盒。
    if(s.ctxV&&sV){
      projBox(p,vComps,c.gold,panorama?.42:.25,L,line,ctx);
      if(!panorama)arrow(p,q.velocity,c.gold,'总v',L,[],s.combine?.34:.48);
      for(const o of vComps)if(o.k!==spotV&&o.len>=L*.038)arrow(p,o.vec,c.gold,o.name,o.len,[],panorama?.64:.34);
    }
    if(s.ctxB&&sB&&step>=1){
      projBox(p,bComps,c.green,panorama?.44:.27,L,line,ctx);
      if(!panorama)arrow(p,q.field,c.green,'总B',L*.94,[],s.combine?.34:.48);
      for(const o of bComps)if(o.k!==spotB&&o.len>=L*.038)arrow(p,o.vec,c.green,o.name,o.len,[],panorama?.64:.34);
    }
    if(s.ctxF&&sF&&step===4&&!s.combine){
      projBox(p,fComps,c.red,panorama?.46:.28,L,line,ctx);
      if(!panorama)arrow(p,q.force,c.red,'ΣF',L*.92,[],.48);
      for(const o of fComps)if(o.k!==spotF&&o.len>=L*.038)arrow(p,o.vec,c.red,o.name,o.len,[],panorama?.66:.36);
    }
    // 聚焦层：100% 高亮当前选中项、叉乘平面与受力。
    if(s.combine&&s.tool===1){
      const terms=q.pairs.slice(0,6).map(o=>o.force);
      const scale=L*.92/Math.max(1e-10,length(force),...terms.map(length));
      let cursor=p;
      terms.forEach((f,i)=>{
        if(length(f)<1e-10)return;
        arrow(cursor,f,c.series[i%5],String(i+1),length(f)*scale,[4,3]);
        cursor=add(cursor,mul(f,scale));
      });
      arrow(p,force,c.red,'ΣF',length(force)*scale);
    }else{
      const names=panorama?['总v','总B']:lensLessons.names[idx].split(' × ');
      const parallel=s.tool===1&&idx<6&&hasA&&hasB&&!hasP;
      const shift=parallel?mul(q.basis[idx===0?2:0],L*.06):[0,0,0];
      const aTrue=panorama?L:s.ctxV&&sV?length(a)*sV:L;
      const bTrue=panorama?L*.94:s.ctxB&&sB?length(b)*sB:L*.94;
      const aLen=hasA?(panorama?L:Math.max(L*.18,aTrue)):0;
      const bLen=hasB?(panorama?L*.94:Math.max(L*.18,bTrue)):0;
      const aSpan=Math.max(aLen,L*.68),bSpan=Math.max(bLen,L*.68);
      if(step>=2&&hasP){
        const x=add(p,mul(u,aSpan)),y=add(p,mul(v,bSpan)),corner=add(x,mul(v,bSpan));
        ctx.beginPath();[p,x,corner,y].forEach(pt=>ctx.lineTo(...proj(pt)));
        ctx.fillStyle=c.green;ctx.globalAlpha=.14;ctx.fill();ctx.globalAlpha=1;
        line([x,corner,y],c.soft,1.2,[4,4]);
        if(s.hand&&s.tool===1){
          const perp=cross(normal,u);
          hand(p,u,perp,normal,L,c,api);
          if(idx===6)arrow(p,perp,c.green,'B⊥',L*.83,[3,4]);
        }
      }
      if(hasA){
        if(!panorama&&s.ctxV&&aSpan>aLen+.05&&hasP&&step>=2)line([add(p,mul(u,aLen)),add(p,mul(u,aSpan))],c.gold,1.2,[3,3]);
        arrow(add(p,shift),a,c.gold,names[0],aLen);
        if(!panorama&&s.ctxV&&aTrue<L*.18)dot(add(p,mul(u,aTrue)),c.gold,2.8);
      }
      if(step>=1&&hasB){
        if(!panorama&&s.ctxB&&bSpan>bLen+.05&&hasP&&step>=2)line([add(p,mul(v,bLen)),add(p,mul(v,bSpan))],c.green,1.2,[3,3]);
        arrow(sub(p,shift),b,c.green,names[1],bLen);
      }
      if(parallel&&step>=2){
        const same=a[0]*b[0]+a[1]*b[1]+a[2]*b[2]>0;
        tag(p,(same?'∥ 同向 0°':'∥ 反向 180°')+' · 面积=0 → F=0',c.ink,0,-24);
      }else if(s.tool===1&&idx<6&&step>=2&&(!hasA||!hasB)){
        tag(p,(!hasA?names[0]:names[1])+' = 0 → F = 0',c.ink,0,-24);
      }
      if(step>=3)arrow(p,product,c.blue,'v × B',L*.88,[5,4]);
      if(step===4&&hasF){
        let fLen=L*.92,fLabel='ΣF';
        if(s.tool===1&&idx<6){
          const it=lensLessons.analyze(q)[idx];
          fLen=s.ctxF&&sF?Math.max(L*.14,Math.min(L*1.12,it.mag*sF)):fMag>1e-10?L*(.42+.58*Math.min(1,Math.sqrt(it.mag/fMag))):L*.92;
          fLabel=['Fz','Fφ②','Fφ③','Fr','Fr⑤','Fz⑥'][idx]+' '+it.pct+'%';
        }
        arrow(p,force,c.red,fLabel,fLen);
      }
    }
    dot(p,s.hoverPair!==null&&s.tool===1?c.green:c.ink,5);
  }
  // 将相邻的等磁通线段连接为从中心面出发的折线。
  function routes(lines){
    const key=p=>p.map(v=>Math.round(v*1e6)).join(':');
    const links=new Map(),starts=[];
    for(const seg of lines)for(const [a,b] of [seg,seg.slice().reverse()]){
      const k=key(a);
      if(!links.has(k))links.set(k,[]);
      links.get(k).push(b);
      if(a[1]===0)starts.push(a);
    }
    const paths=[];
    for(const start of starts.sort((a,b)=>a[0]-b[0])){
      if(start[0]>6.4)continue;
      const pts=[start];let len=0;
      while(pts.length<lines.length){
        const p=pts.at(-1),next=links.get(key(p))?.find(v=>pts.length===1||key(v)!==key(pts.at(-2)));
        if(!next)break;
        len+=length(sub(p,next));pts.push(next);
        if(next[1]<1e-8)break;
      }
      if(pts.at(-1)[1]>1e-8||len<5)continue;
      const loop=pts.concat(pts.slice(0,-1).reverse().map(([x,z])=>[x,-z]));
      let j=0,dist=0;
      paths.push(Array.from({length:300},(_,i)=>{
        const target=i*len/150;
        while(j<loop.length-2&&dist+length(sub(loop[j+1],loop[j]))<target){
          dist+=length(sub(loop[j+1],loop[j]));j++;
        }
        const [r,z]=add(loop[j],mul(unit(sub(loop[j+1],loop[j])),target-dist));
        return [r,0,z];
      }));
    }
    return paths;
  }
  return {draw,train,routes};
})();
