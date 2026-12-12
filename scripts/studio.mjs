import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import assert from 'node:assert/strict';

export function studio(lessons,guides){
 const index=readFileSync('site/index.html','utf8');
 const entries=Array.from(index.matchAll(/<script src="(studio\/\w+\.js)"><\/script>/g),m=>m[1]);
 const source=entries.map(f=>readFileSync('site/'+f,'utf8')).join('\n');
 const info=readFileSync('site/samples.js','utf8')+'\n'+source+'\n;({workshop,linksLab,routesLab,guidedChanges})';
 const {workshop,linksLab,routesLab,guidedChanges}=runInNewContext(info,{pad:n=>String(n).padStart(2,'0')});
 const labs=routesLab.flatMap(([group,,sequence])=>sequence.split(' ').map(id=>{
   const lab=workshop[id],guide=guides[id];
   assert(lab&&guide&&lessons[lab.lesson-1],id);
   assert.equal(guide.steps.length,guidedChanges[id].length,id);
   assert.equal(lab.parts.length,Object.keys(lab.defaults).length,id);
   for(const change of [lab.defaults,...guidedChanges[id]]){
     for(const [key,v] of Object.entries(change)){
       const p=key==='t'?{min:0,max:1,step:.001}:lab.parts.find(item=>item.key===key);
       assert(p&&v>=p.min&&v<=p.max,id+' '+key);
       const index=(v-p.min)/p.step;
       assert(Math.abs(index-Math.round(index))<1e-6,id+' '+key+' '+v)
     }
   }
   return {group,...lab,guide}
 }));
 const keys=labs.map(lab=>lab.id);
 for(const data of [workshop,guides,guidedChanges])assert.deepEqual([...keys].sort(),Object.keys(data).sort());
 assert.equal(linksLab.length,lessons.length);
 assert(linksLab.every(id=>workshop[id]));
 return {labs,source,linksLab,index:index.replace(/(?:<script src="studio\/\w+\.js"><\/script>\s*)+/,'<script src="studio.js"></script>\n')};
}
