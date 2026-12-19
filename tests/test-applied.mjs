import fs from 'node:fs';import vm from 'node:vm';import assert from 'node:assert/strict';
const root=process.argv[2].replaceAll('\\','/').replace(/\/$/,'')+'/dsh/node_modules/@deepseek-ai/';
const prompt=fs.readFileSync(root+'dsh-system-prompt/lib/index.js','utf8');
const start=prompt.indexOf('presentation.sections = presentation.sections.map(section'),end=prompt.indexOf('const renderedSections',start);assert.ok(start>0&&end>start);
const code=prompt.slice(start,end);const normalize=sections=>{const c={presentation:{sections}};vm.runInNewContext(code,c);return c.presentation.sections;};
assert.equal(normalize([{name:'dsh-purge',text:'a\r\nb'},{name:'dsh-purge',text:'a\nb'}]).length,1);
assert.equal(normalize([{name:'dsh-purge',text:'head\nx'},{name:'dsh-purge',text:'head\ny'}]).length,2);
assert.equal(normalize([{name:'ordinary',text:'same'},{name:'ordinary',text:'same'}]).length,2);
const client=fs.readFileSync(root+'dsh-client-ui-conversation/lib/client.js','utf8');const h=client.slice(client.indexOf('function dshPurgeRewindMarker030('),client.indexOf('function isSurfaceEvent(event)'));
const c={};vm.createContext(c);vm.runInContext(h+';this.filter=dshPurgeRewindEntries030',c);
const rows=Array.from({length:8},(_,i)=>({event:{seq:i+1,type:'user/message',data:{id:'normal-'+i}}}));const marker={event:{seq:9,type:'user/message',data:{id:'rewind-test'},surfaceOp:{op:'replace',startSeq:4,endSeq:6}}};
assert.equal(c.filter(rows),rows);assert.equal(c.filter([...rows,marker]).map(r=>r.event.seq).join(','),'1,2,3,7,8');
const a=client.indexOf('accept(window){'),z=client.indexOf('if(window.revision===this.revision)return;',a)+'if(window.revision===this.revision)return;'.length;
vm.runInContext('this.accept=function '+client.slice(a,z)+'}',c);
for(const change of [{kind:'replace'},{kind:'append',entries:[marker]}]){const calls=[];c.accept.call({folded:true,revision:5,cancelFrame:()=>calls.push('cancel'),replace:()=>calls.push('replace')},{revision:5,change});assert.equal(calls.join(','),'cancel,replace');}
console.log('Prompt normalization and rewind behavior checks passed');
