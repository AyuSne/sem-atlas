import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';

export function guides(){
 const data={};
 for(const name of ['optics','signal','practice','extensions']){
   const doc=readFileSync('content/lab-'+name+'.md','utf8');
   for(const row of doc.split(/^## /m).slice(1)){
     const [heading,...lines]=row.trim().split(/\n+/).map(t=>t.trim());
     const [,key,title]=heading.match(/^([a-z0-9]+)\s+(.+)/)||[];
     const refs=Array.from(row.matchAll(/\[([^\]]+)\]\((https:\/\/[^)\s]+)\)/g),m=>[m[1],m[2]]);
     const q=lines.find(t=>t.startsWith('>')).slice(1).trim().split('｜').map(t=>t.trim());
     const steps=lines[1].split('｜').map(t=>t.trim());
     assert(key&&title&&!data[key]&&refs.length&&q.length===6&&[1,2,3].includes(+q[4])&&steps.length>=2,heading);
     data[key]={title,text:lines[0],steps,q,refs};
   }
 }
 assert.equal(Object.keys(data).length,40);
 return data;
}
