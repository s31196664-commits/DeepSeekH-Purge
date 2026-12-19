// Run against a separately downloaded, unpacked official desktop build.
// node tests/compat-030rc4.mjs /path/to/stock/resources/app /path/to/isolated
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
const stock=path.resolve(process.argv[2]);
const isolated=path.resolve(process.argv[3]);
assert.ok(!fs.existsSync(isolated),'Choose an unused test directory');
assert.equal(JSON.parse(fs.readFileSync(path.join(stock,'package.json'),'utf8')).version,'0.3.0-rc.4');
const app=path.join(isolated,'resources/app');
const base=path.join(app,'dsh/node_modules/@deepseek-ai');
process.env.DSH_HOME=path.join(isolated,'home');
process.env.DSH_BASE=base;
process.env.DSH_DESKTOP_INSTALL=isolated;
process.env.DSH_SURFACE='desktop';
const core=await import('../lib/core.js');
const targets=core.targetFiles(path.join(stock,'dsh/node_modules/@deepseek-ai'));
for(const file of new Set([...Object.values(targets).flat(),path.join(stock,'package.json'),path.join(stock,'dsh/package.json')])){
  if(typeof file!=='string'||!fs.existsSync(file))continue;
  const relative=path.relative(stock,file);
  if(relative.startsWith('..')||path.isAbsolute(relative))continue;
  const dest=path.join(app,relative);
  fs.mkdirSync(path.dirname(dest),{recursive:true});fs.copyFileSync(file,dest);
}
const before=await core.patchStatus(base);
const report=await core.applyPatches(base,core.ALL_PATCHES,{forApply:true,preserveClientBundles:false});
const after=await core.patchStatus(base);
const groups=core.groupPatchesForDisplay(core.ALL_PATCHES,after);
const tally=core.tallyDisplayPatches(groups);
const unresolved=core.ALL_PATCHES.filter(p=>['pending','unmatched'].includes(after[p.id])).map(p=>({id:p.id,name:p.name,status:after[p.id],file:p.file}));
const syntax=[];
for(const file of new Set(Object.values(core.targetFiles(base)).flat()))if(typeof file==='string'&&file.endsWith('.js')&&fs.existsSync(file)){
  const result=spawnSync(process.execPath,['--check',file],{encoding:'utf8',windowsHide:true});
  syntax.push({file:path.relative(app,file).replaceAll('\\','/'),ok:result.status===0,error:result.stderr});
}
fs.writeFileSync(path.join(isolated,'report.json'),JSON.stringify({before,report,after,tally,unresolved,syntax},null,2));
console.log(JSON.stringify({tally,unresolved,syntaxFiles:syntax.length,syntaxFailures:syntax.filter(x=>!x.ok)},null,2));
assert.deepEqual(unresolved,[],'Current official build has unmatched/pending patches');
assert.ok(syntax.every(x=>x.ok),'Patched host must parse');
assert.equal(tally.total,66,'Keep the original display groups');
const second=await core.applyPatches(base,core.ALL_PATCHES,{forApply:true,preserveClientBundles:false});
assert.ok(second.every(row=>row.applied===0),'Applying a second time must not rewrite settled files');
fs.writeFileSync(path.join(isolated,'report.json'),JSON.stringify({before,report,after,tally,unresolved,syntax,idempotent:true},null,2));
console.log('Official rc.4 patch integration and idempotence passed');
