'use strict';
const Vacuum=(()=>{
 const {def,PI,tau,deg,clamp,sq,fix,steps,seq,cos,sin,sqrt,max,min,abs,hypot,add,mul,sub,unit,polar,on,offset,spot,part,rms,disk,exp,log,gauss,mean,lerp,random}=Lab;
 const cells=[[0,0,0],...seq(6,i=>polar(4.26,tau*i/6,0))];
 def('ionpump',{
   span:26,pitch:.61,yaw:.24,plane:0,time:'电离与俘获',duration:12,
   parts:[['shell','真空外壳'],['magnet','永磁体与磁轭'],['anode','筒形阳极阵列'],['cathode','钛阴极'],['inlet','进气法兰']],
   params:[['B','轴向磁场',0,220,98,2,'mT'],['volts','阳极电势',1,7,3.5,.25,'kV'],['pressure','压强指数 log₁₀(P/Pa)',-9,-2,-5,.25],['gas','气体',['氧气','氮气','氩气'],1],['cell','追踪单元',1,7,1],['yield','溅射权重',.1,2,1,.05]],
   shape:['cell'],
   build(g,s){
     g.part('shell',[0,-4,0],()=>{
       g.ring(0,6.62,7.28,10.28,'steel');g.torus(0,7.32,.11,'dark');
       for(const i of [-1,1])g.flange(i*4.97,6.6,7.74,.59)
     });
     g.part('magnet',[-4.1,0,0],()=>{
       for(const i of [-1,1]){
         g.ring(i*6.2,0,6.75,1.53,i===1?'enamel':'red');g.ring(i*7.1,0,7.04,.41,'dark');
         g.box([0,-6.82,i*6.81],[8.52,3.46,.64],'dark',.12)
       }
       g.box([0,-8.26,0],[8.52,.85,13.73],'steel',.14)
     });
     g.part('anode',[0,0,-3.47],()=>{
       for(const [i,[x,y]] of cells.entries()){
         if(g.cut&&y>2.5&&i!==s.cell-1)continue;
         g.ring(0,1.76,1.91,6.97,i===s.cell-1?'gold':'bright',i===s.cell-1&&g.cut,x,y);
         for(const d of [-1,1])g.torus(d*3.43,1.87,.081,'copper',i===s.cell-1&&g.cut,x,y)
       }
     });
     g.part('cathode',[0,0,3.5],()=>{
       for(const d of [-1,1]){g.ring(d*4.14,0,6.37,.39,'steel',d<0&&g.cut);g.torus(d*4.08,6.33,.105,'bright')}
     });
     g.part('inlet',[3.7,0,0],()=>Pumps.port(g,[6.75,0,0],[1,0,0],2.3,3.73))
   },
   run(m,s){
    const p=cells[s.cell-1],B=s.B*part(s,'magnet')*(1-s.loss),V=s.volts*1000*part(s,'anode')*part(s,'cathode'),P=10**s.pressure;
    const r=clamp(34/max(B,.1),.12,4),turns=max(.1,B/7),rng=random(846);
    const U=([x,y,z])=>V*clamp(1-(abs(z)/4.12)**6);
    m.field=q=>({B:[0,0,B*gauss(q[2],8)],V:U(q),E:Lab.potentialField(U,q),P});
    const path=[];
    if(V&&on(s,'inlet')){
      for(let j=0;j<=420;j++){
       const f=j/420,a=tau*turns*f,c=add(p,polar(r,a,-3.96*cos(f*tau*1.55)));
       c[0]+=s.dx+c[2]*s.tilt/1000;c[1]+=s.dy;path.push(c);
       if(hypot(c[0]-p[0],c[1]-p[1])>1.75){path.push(add(c,[0,0,.1]));break}
      }
      m.ray(path,'electrons','放电单元',{name:'电子',alpha:.96,window:[0,.44]})
    }
    const length=path.slice(1).reduce((val,q,j)=>val+hypot(...sub(q,path[j])),0);
    const prob=1-exp(-length*.001*P*2.1e-20/(1.380649e-23*300));
    const event=path[Math.floor(path.length*.43)];
    const impact=add(p,[.1,-.14,3.94]),count=V?Math.round(8*s.yield*sqrt(V/3500)):0;
    m.metric('示例电子路程',length,'mm',2);m.metric('一次电离概率',prob,'',4);
    m.metric('正离子能量上限',V/1000,'keV');m.metric('钛溅射路径',count,'条',0);
    if(m.fast)return;
    if(B)for(const c of cells)m.line([add(c,[0,0,-5.94]),add(c,[0,0,5.94])],'B',{arrows:2});
    if(event){
      m.ray([[10.88,0,.3],[6.5,0,.4],[3,-1.5,3.79],event],'gas','电离示例',{window:[0,.18],name:'气体分子'});
      m.ray([event,impact,add(impact,[0,0,.14])],'positive',s.gas===2?'埋入阴极':'撞击钛板',{window:[.18,.55],name:'正离子'});
      for(let i=0;i<count;i++){
        const end=add(p,polar(1.76,tau*rng(),lerp(-3.22,3.18,rng())));
        m.ray([impact,end],'neutral','钛膜沉积',{window:[.55,.84],name:'钛原子',alpha:.84});
        if(s.gas!==2&&i%2===0)m.ray([add(p,[0,0,.53]),end],'secondary','活性气体吸附',{window:[.82,1],name:'吸附示意'})
      }
    }
    m.chart('筒内电势 · kV',[['轴向',steps(-4.5,4.5,91,z=>U([0,0,z])/1000)]],'阴极 → 阳极区 → 阴极');
    m.image('放电单元截面',(x,y)=>{
      const d=min(...cells.map(([i,j])=>hypot(x*7-i,y*7-j)));
      if(d>1.76)return .09;
      return .16+.62*gauss(d-r,.11)*Number(!!event)
    },1);
    m.label('钛阴极',[-4,0,4.1],-1,'cathode');m.label('放电单元',p,1,'anode','beam');m.label('永磁体',[-4.1,0,-6.22],-1,'magnet');
    m.label('入口',[10.26,0,0],1,'inlet');
    m.explain='剖开时隐藏前排未选中的阳极筒。显示一次有条件发生的电离故事，未按真实概率等待。概率示例固定截面 2.1 × 10⁻²⁰ m²、300 K 和均匀数密度。回旋与反射是简化路径，吸附和埋入不代表实测抽速。'
   }
 });
 function pressure(s){
    // 300 K 氮气的分子流薄孔 C = v̄ A / 4，mm² 转换为 L/s。
    const speed=sqrt(8*8.314462618*s.temp/(PI*.0280134));
    const c=d=>speed*PI*d*d/16000;
    const lower=c(on(s,'lower')?s.lower:5),upper=c(on(s,'upper')?s.upper:5);
    const S1=part(s,'pump1')*s.pump1*(1-s.loss),S2=part(s,'pump2')*s.pump2;
    const Pe=s.inlet;
    const P1=Pe*lower/(S1+lower+upper*S2/(S2+upper)),P2=P1*upper/(upper+S2);
    return {P1,P2,Pe,lower,upper,S1,S2,flow1:lower*(Pe-P1),flow2:upper*(P1-P2)}
 }
 def('pressure',{
    span:36,pitch:.26,plane:4,shape:['upper','lower'],
    parts:[['shell','分区镜筒'],['lower','下限流孔'],['upper','上限流孔'],['pump1','中间室分子泵'],['pump2','枪室离子泵'],['source','电子束']],
    params:[['inlet','样品室压强',.01,5,.2,.01,'Pa'],['lower','下孔直径',.15,2,.85,.05,'mm'],['upper','上孔直径',.1,1.5,.35,.05,'mm'],['pump1','中间室抽速',1,180,60,1,'L/s'],['pump2','枪室抽速',1,100,26,1,'L/s'],['temp','气体温度',200,600,300,5,'K']],
    build(g,s){
       g.part('shell',[0,-4,0],()=>{
         for(let i=0;i<3;i++){
            const z=9.1*(i-1);
            g.ring(z,4.67,5.18,8.95,'steel');g.torus(z,4.71,.057,'bright');
            for(const d of [-1,1])g.flange(z+d*4.06,4.62,5.97,.54,'dark');
            g.ring(z,0,4.61,8.32,'glass')
         }
       });
       for(const [key,z] of [['upper',-4.55],['lower',4.55]])g.part(key,[0,0,z*.52],()=>{
         g.local(offset(s,z),null,g=>{
           g.ring(z,s[key]/2,4.99,.36,'dark');
           g.ring(z-.24,s[key]/2,s[key]/2+.74,.31,'gold');g.torus(z-.41,s[key]/2+.17,.043,'bright')
         })
       });
       g.part('pump1',[5,0,0],()=>{
         Pumps.port(g,[4,0,0],[1,0,0],1.85,4);
         g.local([8,0,0],[1,0,0],g=>{
           g.ring(2.33,2.32,2.61,4.62,'dark');g.rod([0,0,0],[0,0,5],.53,'bright');
           for(let i=0;i<6;i++)g.ring(.48+.69*i,.51,2.29,.26,i%2?'steel':'copper')
         })
       });
       g.part('pump2',[-4,0,0],()=>{
        Pumps.port(g,[-4,0,-9],[-1,0,0],1.72,4);
        g.box([-10.27,0,-9],[4.74,4.56,5.44],'dark',.33);
        for(let j=0;j<3;j++)g.ring(-9,.35,.67,4.28,'bright',false,-11.6+1.4*j,2.33)
       });
       g.part('source',[0,0,-3.3],()=>g.ring(-14,.22,1.48,1.12,'gold'))
    },
    run(m,s){
       const {P1,P2,Pe,lower,upper,S1,S2,flow1,flow2}=pressure(s);
       const P=z=>z< -4.55?P2:z<4.55?P1:Pe;
       m.field=p=>({P:P(p[2])});
       m.metric('枪室压强',P2,'Pa',6);m.metric('中间室压强',P1,'Pa',6);
       m.metric('下孔流导',lower,'L/s',5);m.metric('上孔流导',upper,'L/s',5);
       m.metric('下孔气流量',flow1,'Pa·L/s',5);m.metric('上孔气流量',flow2,'Pa·L/s',5);
       m.metric('中间室平衡残差',abs(flow1-flow2-S1*P1),'Pa·L/s',6);
       if(m.fast)return;
       const rng=random(198);
       for(let i=0;i<105;i++){
         const z=i<70?9.05:i<97?0:-9.05;
         const p=seq(6,()=>polar(4.35,rng()*tau,z+7*(rng()-.5)));
         m.ray(p,'gas',z?z>0?'样品室':'枪室':'中间室',{alpha:.085,name:'气体分子'})
       }
       for(let i=0;i<10;i++){
        const path=[polar(3,rng()*tau,10),add(offset(s,4.55),[0,0,4.55]),polar(2,rng()*tau,1.5)];
        if(i<4&&flow2>0)path.push(add(offset(s,-4.55),[0,0,-4.55]),[0,0,-9],[-10,0,-9]);
        else if(S1)path.push([9,0,0]);
        m.ray(path,'secondary','流向示例',{alpha:.62,name:'穿孔分子'})
       }
       if(on(s,'source')){
        const blocked=[['upper',-4.55],['lower',4.55]].find(([id,z])=>on(s,id)&&hypot(...offset(s,z))>s[id]/2);
        m.ray([[0,0,-14],[0,0,blocked?blocked[1]:14]],'electrons',blocked?'截获':'到样品',{alpha:1,copies:7});
       }
       m.line([[0,0,9],[0,0,0],[10,0,0]],'B',{arrows:3});m.line([[0,0,0],[0,0,-9],[-10,0,-9]],'B',{arrows:3});
       m.chart('压强 · log₁₀(P/Pa)',[['沿轴分布',steps(-14,14,145,z=>Math.log10(P(z)))]],'电子枪 → 样品');
       m.image('相对气体密度',(x,y)=>.09+.78*(Math.log10(P(y*14)/P2)+.01)/(Math.log10(Pe/P2)+.01)*Number(abs(x)<.8));
       m.label('枪室离子泵',[-9.8,0,-9],-1,'pump2');m.label('上限流孔',[1,0,-4.5],1,'upper');m.label('分子泵',[9.9,0,0],1,'pump1');
       m.label('下限流孔',[-2,0,4.45],-1,'lower');m.label('样品室',[3,0,9],1,'shell');
       m.explain='假设稳态氮气分子流、忽略放气，下腔为恒压源，孔流导 C = 平均热速率 × 孔面积 / 4。卸孔后以 5 mm 通道代替。分子数为分层示意，不按跨数量级压强比例抽样。'
    }
 });
 return {pressure,cells}
})();
