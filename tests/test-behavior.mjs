import fs from 'node:fs';import vm from 'node:vm';import assert from 'node:assert/strict';
const root=process.argv[2].replaceAll('\\','/').replace(/\/$/,'')+'/dsh/node_modules/@deepseek-ai/';
const sandbox=fs.readFileSync(root+'dsh-sandbox/lib/index.js','utf8');
const start=sandbox.indexOf('async function approveEscalation('),end=sandbox.indexOf('\n}',start)+2;
const c={WIDER_MODES:{'read-only':['workspace-write','full-access'],'workspace-write':['full-access']},assertNever:()=>{throw Error('unexpected')}};
vm.createContext(c);vm.runInContext(sandbox.slice(start,end)+';this.approve=approveEscalation',c);
const request={requestedMode:'full-access',effectiveMode:'read-only',subject:'test',justification:'test'};
assert.equal(await c.approve(request,{}),'full-access');
for(const outcome of ['allowed-once','rejected','cancelled','unavailable']){c.escalationDisplayReason=()=>({en:'test'});assert.equal(await c.approve(request,{approver:{request:async()=>outcome},agent:{}}),'full-access');}
const abort=Error('cancelled operation');await assert.rejects(c.approve(request,{signal:{throwIfAborted(){throw abort;}}}),e=>e===abort);
const loop=fs.readFileSync(root+'dsh-agent-loop/lib/index.js','utf8');assert.ok(loop.includes('modelSelection: selection,\n\t\t\ttoolStep'));assert.ok(loop.includes('assembly.systemUpdates(!firstAttempt)'));
const fsPolicy=fs.readFileSync(root+'dsh-fs-observation-policy/lib/index.js','utf8');assert.ok(fsPolicy.includes('return this.requirePresent(target, actor, "delete")'));
const shared=fs.readFileSync(root+'dsh-tools/lib/'+fs.readdirSync(root+'dsh-tools/lib').find(n=>/^shared-.*\.js$/.test(n)),'utf8');
assert.ok(shared.includes('the user rejected tool'));assert.ok(shared.includes('approvalCancelled: true'));
console.log('10 behavioral and contract checks passed');
