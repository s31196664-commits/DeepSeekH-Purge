import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
for(const platform of ['windows','linux']){
  const source=fs.readFileSync(new URL(platform==='windows'?'../installer/windows/engine.mjs':'../installer/linux/linux-installer.mjs',import.meta.url),'utf8');
  const start=source.indexOf('async function diskStatus(core)');
  const end=source.indexOf('\n}',start)>=0&&platform==='windows'?source.indexOf('\n}',start)+2:source.indexOf('\n',start);
  const context={exists:()=>false,asar:'test.asar',ai:'test-base'};
  vm.createContext(context);vm.runInContext(source.slice(start,end)+';this.diskStatus=diskStatus',context);
  const result=await context.diskStatus({gatherState:async()=>({display_applied:64,display_skipped:2,display_pending:0,display_unmatched:0,display_total:66,display_ready:66}),hostCleanMarkersPresent:()=>true});
  assert.equal(result.applied,64,platform+' must report actual applications');
  assert.equal(result.skipped,2,platform+' must report skips separately');
  assert.equal(result.unmatched,0);
}
console.log('Both installers report applied/skipped/unmatched separately');
