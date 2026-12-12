'use strict';

// 共用时间轴，各曲线按本分量在透镜区的峰值归一化。
function createTrend(seek){
  const block=document.getElementById('trend');
  const chart=block.querySelector('svg'), slider=document.getElementById('trendScrub');
  const narrow=matchMedia('(max-width: 969px)');
  function place(){
    document.getElementById(narrow.matches?'flightInfo':'stage').append(block);
  }
  narrow.addEventListener('change',place);
  place();

  const channels=[['F',2,'环向力'],['v',2,'环向速度'],['F',1,'径向力'],['v',1,'径向速度']];
  const rows=channels.map(([key,j,title],i)=>{
    const label=document.createElement('span');
    label.innerHTML=key+'<sub>'+(j===2?'φ':'r')+'</sub>';
    label.title=title;
    label.className=key==='F'?'force':'beam';
    label.style.top=(i*25+12.5)+'%';
    chart.parentElement.appendChild(label);
    return {key,j,label,y:i*41+20.5};
  });
  chart.innerHTML=rows.map(({y,label})=>'<g class="'+label.className+'"><line x2="140" y1="'+y+'" y2="'+y+'"/><path/><circle r="3.1"/></g>').join('')+
    '<line y2="164" id="trendCursor"/>';
  const cursor=chart.lastElementChild;
  rows.forEach((row,i)=>{
    row.path=chart.children[i].querySelector('path');
    row.dot=chart.children[i].querySelector('circle');
  });
  let first,last;
  slider.oninput=()=>seek(+slider.value);
  function load(flight,series){
    const {samples,stepPs}=flight;
    first=samples.findIndex(p=>p[2]>=-4);
    last=samples.findLastIndex(p=>p[2]<=4);
    slider.min=first;slider.max=last;
    const ticks=[first,(first+last)/2,last].map(n=>Math.round(n*stepPs));
    document.getElementById('trendTicks').innerHTML=ticks.map(t=>'<span>'+t+'</span>').join('');
    for(const row of rows){
      const values=series.slice(first,last+1).map(p=>p[row.key][row.j]);
      const max=Math.max(...values.map(Math.abs));
      row.scale=max?16/max:0;
      row.path.setAttribute('d',values.map((v,i)=>
        (i?'L':'M')+(140*i/(last-first)).toFixed(2)+' '+(row.y-v*row.scale).toFixed(2)).join(''));
    }
  }
  function update(local,index,ps){
    const inside=index>=first && index<=last;
    block.classList.toggle('outside',!inside);
    slider.value=index;
    slider.setAttribute('aria-valuetext',inside?ps:'当前电子位于图示时间段外');
    if(!inside)return;
    const x=140*(index-first)/(last-first);
    cursor.setAttribute('x1',x);cursor.setAttribute('x2',x);
    for(const row of rows){
      row.dot.setAttribute('cx',x);
      row.dot.setAttribute('cy',row.y-row.scale*local[row.key][row.j]);
    }
  }
  return {load,update};
}
