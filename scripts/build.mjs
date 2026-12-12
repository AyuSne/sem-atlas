import {readFileSync,writeFileSync,cpSync} from 'node:fs';
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {alloy} from './alloy.mjs';
import {guides} from './guides.mjs';
import {devices,deviceAsset} from './devices.mjs';
import {studio} from './studio.mjs';
import {book} from './book.mjs';
process.chdir(fileURLToPath(new URL('../',import.meta.url)));
const lessons=[],groups=[];
for(const file of ['basics','imaging','practice']){
 const text=readFileSync('content/'+file+'.md','utf8');
 const chapters=text.trim().split(/^# /m).filter(Boolean);
 assert.equal(chapters.length,5);
 for(const chapter of chapters){
   const [name,...units]=chapter.trim().split(/^## /m);
   const section=name.trim();
   groups.push(section);
   assert.equal(units.length,4,section);
   for(const raw of units){
     const [title,...lines]=raw.trim().split(/\n+/g);
     const parts=[],sources=[];
     let q;
     for(const line of lines){
       if(line.startsWith('### '))parts.push([line.slice(4)]);
       else if(line.startsWith('> '))q=line.slice(2).split('｜').map(x=>x.trim());
       else if(line.startsWith('[')){
         const refs=Array.from(line.matchAll(/\[([^\]]+)\]\((https:\/\/[^\s]+?)\)(?=\s|$)/g));
         assert(refs.length>0,line);
         for(const [,name,url] of refs){new URL(url);sources.push([name,url])}
       }else {assert(parts.length,line);parts.at(-1).push(line)}
     }
     assert(q?.length===6&&['1','2','3'].includes(q[4])&&q.every(Boolean),title);
     assert(parts.length>=2&&parts.every(p=>p.length>=2)&&sources.length>0,title);
     lessons.push({id:lessons.length+1,section,title,parts,sources,q});
   }
 }
}
cpSync('site','dist',{recursive:true,filter:f=>deviceAsset(f.replaceAll('\\','/'))&&!f.includes('/physics')&&!/\/studio\/\w+\.js$/.test(f)&&!f.includes('.DS_Store')});
devices();
for(const name of ['LICENSE','NOTICE.md'])cpSync(name,'dist/'+name);
writeFileSync('dist/.nojekyll','');
writeFileSync('dist/alloy.js',alloy());
const guidesLab=guides(),labData=studio(lessons,guidesLab);
writeFileSync('dist/index.html',labData.index);
writeFileSync('dist/studio.js',labData.source);
writeFileSync('dist/guides.js','const guidesLab='+JSON.stringify(guidesLab)+';');
writeFileSync('dist/material.js','const lessons='+JSON.stringify(lessons)+',groups='+JSON.stringify(groups)+';');
writeFileSync('dist/book.html',book(lessons,groups,labData));
console.log(groups.length+' 篇 / '+lessons.length+' 课 / '+lessons.reduce((s,l)=>s+l.sources.length,0)+' 处引用 / '+labData.labs.length+' 项引导实验 / '+labData.labs.reduce((s,l)=>s+l.guide.steps.length,0)+' 步');
