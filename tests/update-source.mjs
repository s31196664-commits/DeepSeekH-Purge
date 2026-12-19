import fs from 'node:fs';import vm from 'node:vm';import assert from 'node:assert/strict';
const text=fs.readFileSync(new URL('../lib/update.js',import.meta.url),'utf8');
const declarations=text.match(/const (?:REPO|STABLE_REF) = .*;/g).join('\n');
const take=name=>{const start=text.indexOf('function '+name+'(');return text.slice(start,text.indexOf('\n}',start)+2);};
const c={};vm.createContext(c);vm.runInContext(declarations+'\n'+take('archiveZipUrl')+'\n'+take('archiveTarballUrl')+'\nthis.zip=archiveZipUrl;this.tar=archiveTarballUrl;',c);
const base='https://codeload.github.com/s31196664-commits/DeepSeekH-Purge/';
for(const [type,method] of [['zip','zip'],['tar.gz','tar']]){
  assert.equal(c[method](),base+type+'/refs/heads/main');
  assert.equal(c[method]('v1.1.78-dsh030rc4.1'),base+type+'/refs/tags/v1.1.78-dsh030rc4.1');
  assert.equal(c[method]('a'.repeat(40)),base+type+'/'+'a'.repeat(40));
}
console.log('Maintained fork update URLs: branch, tag and pinned revision passed');
