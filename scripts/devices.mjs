import {readFileSync,writeFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {handbook} from './handbook.mjs';
import assert from 'node:assert/strict';
const bench=readFileSync(new URL('../site/optics/bench.html',import.meta.url),'utf8');
const region=bench.slice(bench.indexOf('<script src="devices/core.js">'),bench.indexOf('<script src="devices/plots.js">'));
const modules=Array.from(region.matchAll(/src="devices\/(\w+\.js)"/g),m=>m[1]);
export function deviceAsset(path){
 return !modules.some(name=>path.endsWith('/optics/devices/'+name))
}
export function devices(){
 const root='site/optics/devices/',src=readFileSync(root+'catalog.js','utf8');
 const code=modules.map(name=>readFileSync(root+name,'utf8')).join('\n');
 const built=bench.replace(region,'<script src="devices/models.js"></script>\n');
 const optics=['vendor/three.min.js','data/lens.js','optics.js','scan-optics.js'].map(path=>readFileSync('site/optics/'+path,'utf8')).join('\n');
 const {list,registry}=runInNewContext(optics+'\n'+src+'\n'+code+'\n;({list:equipment,registry:Lab.D})',{TextDecoder,TextEncoder});
 assert.deepEqual(Object.keys(list).sort(),Object.keys(registry).sort());
 for(const [id,spec] of Object.entries(registry)){
   assert(spec.parts.length&&spec.params.length&&spec.build&&spec.run,id);
   assert.equal(spec.params.length,Object.keys(spec.defaults).length,id);
   for(const p of spec.params){
     const step=(p.value-p.lo)/p.step;
     assert(p.lo<=p.value&&p.value<=p.hi&&Math.abs(step-Math.round(step))<1e-6,id+' '+p.key);
   }
 }
 writeFileSync('dist/optics/bench.html',built);
 writeFileSync('dist/optics/devices/models.js',code);
 const notes={};
 for(const topic of ['column','signals','machine']){
   for(const entry of readFileSync('content/devices-'+topic+'.md','utf8').split(/^## /m).slice(1)){
     const [name,text,tasks,scope,refs]=entry.trim().split(/\n\s*\n/);
     const [id,title]=name.split(' ');
     const sources=Array.from(refs.matchAll(/\[([^\]]+)\]\((https:\/\/[^\s)]+)\)/g),m=>[m[1],m[2]]);
     assert(text&&tasks&&scope&&Object.hasOwn(list,id)&&!notes[id]&&sources.length,id);
     for(const [,url] of sources)new URL(url);
     const steps=tasks.split('｜');
     assert.equal(steps.length,2,id);notes[id]={title:name.slice(id.length+1),text,steps,scope,sources}
   }
 }
 assert.equal(Object.keys(list).length,39);
 assert.deepEqual(Object.keys(notes).sort(),Object.keys(list).sort());
 writeFileSync('dist/optics/equipment.html',handbook(list,notes,built));
 writeFileSync('dist/optics/devices/manuals.js','const manuals='+JSON.stringify(notes)+';');
 console.log('三维设备 '+Object.keys(list).length+' 台 / '+Object.values(notes).reduce((n,g)=>n+g.sources.length,0)+' 处引用');
}
