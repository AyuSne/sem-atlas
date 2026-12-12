import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {mkdtempSync,readFileSync,rmSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';

const chrome=process.env.CHROME_PATH || ({
  darwin:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  win32:'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe'
}[process.platform] || 'google-chrome');
const devices=process.argv.includes('--equipment');
const source=new URL(devices?'../dist/optics/equipment.html?print':'../dist/book.html',import.meta.url);
const profile=mkdtempSync(join(tmpdir(),'sem-atlas-print-'));
try{
 const output=join(profile,'book.pdf');
 const proc=spawnSync(chrome,[
   '--headless','--enable-unsafe-swiftshader','--disable-background-networking','--disable-extensions','--no-pdf-header-footer',
   '--user-data-dir='+profile,'--print-to-pdf='+output,source.href
 ],{timeout:90000,encoding:'utf8'});
 if(proc.error)throw proc.error;
 if(proc.status!==0)throw new Error(proc.stderr);
 const data=readFileSync(output);
 assert(data.slice(0,5).toString()==='%PDF-','PDF 生成失败');
 assert(!data.includes('file:///'),'请检查 PDF 中的本地链接');
 const pages=data.toString('latin1').match(/\/Type\s*\/Page\b/g)?.length;
 assert.equal(pages,devices?40:102,'请核实中文字体和分页');
 const destination=fileURLToPath(new URL(devices?'../dist/SEM-Atlas-equipment.pdf':'../dist/SEM-Atlas.pdf',import.meta.url));
 writeFileSync(destination,data);
 console.log('已生成 '+pages+' 页，'+data.byteLength+' 字节。');
}finally{
 rmSync(profile,{force:true,recursive:true});
}
