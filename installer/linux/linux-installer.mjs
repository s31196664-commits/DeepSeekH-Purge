#!/usr/bin/env node
// Offline Linux Web/CLI installer. Attribution and licenses are in the payload.
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import net from 'node:net';
import {createHash} from 'node:crypto';
import {gunzipSync} from 'node:zlib';
import {createRequire} from 'node:module';
import {spawn,spawnSync} from 'node:child_process';
import {fileURLToPath,pathToFileURL} from 'node:url';

const VERSION='1.1.78-dsh030rc5.1';
const SHA='0e4a52556fbbab6dd09e34f1d50b4febf0ed7c89316dda642112457836265795';
const SUPPORTED=['0.3.0-rc.5'];
const here=path.dirname(fileURLToPath(import.meta.url));
const args=process.argv.slice(3);let mode=process.argv[2];
const opts={};
const exists=p=>{try{fs.lstatSync(p);return true;}catch{return false;}};
const readJson=p=>JSON.parse(fs.readFileSync(p,'utf8').replace(/^\uFEFF/,''));
const sha=p=>createHash('sha256').update(fs.readFileSync(p)).digest('hex');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const inside=(p,root)=>{const r=path.relative(path.resolve(root),path.resolve(p));return r===''||(!r.startsWith('..'+path.sep)&&r!=='..'&&!path.isAbsolute(r));};
function writeJson(p,data){fs.mkdirSync(path.dirname(p),{recursive:true,mode:0o700});const tmp=p+'.'+process.pid+'.tmp';fs.writeFileSync(tmp,JSON.stringify(data,null,2)+'\n',{mode:0o600});fs.renameSync(tmp,p);}
function exec(bin,argv){const r=spawnSync(bin,argv,{encoding:'utf8',timeout:20000,maxBuffer:2*1024*1024});return {ok:r.status===0,text:r.stdout?.trim()||'',error:r.stderr?.trim()||''};}
function findCommand(name){for(const d of (process.env.PATH||'').split(path.delimiter)){const p=path.join(d,name);try{fs.accessSync(p,fs.constants.X_OK);return p;}catch{}}return '';}
function findHost(input){
  const candidates=[input,process.env.DSH_CLI,findCommand('dsh'),path.join(os.homedir(),'.local','bin','dsh'),'/usr/local/bin/dsh','/usr/bin/dsh'].filter(Boolean);
  for(const candidate of candidates){
    if(!exists(candidate))continue;
    const real=fs.realpathSync(candidate);let dir=fs.statSync(real).isDirectory()?real:path.dirname(real);
    for(let i=0;i<8 && dir!==path.dirname(dir);i++,dir=path.dirname(dir)){
      try{const p=readJson(path.join(dir,'package.json'));if(p.name==='@deepseek-ai/dsh'){
        const cli=path.join(dir,typeof p.bin==='string'?p.bin:p.bin?.dsh||'lib/bin.js');
        return {root:dir,cli,launcher:fs.statSync(real).isDirectory()?cli:path.resolve(candidate),version:p.version};
      }}catch{}
    }
  }
  throw new Error('未找到已安装的 Linux DSH。请先安装并启动一次 DSH Web，或使用 --dsh /path/to/dsh。');
}
let host,home,profile,plugin,manager,activePath,lockPath,payload,ai,modules,cover;
let ownsLock=false,journal=null,committed=false,runtime=null,serviceStopped=false;
function setup(){
  if(process.platform!=='linux')throw new Error('此 SH 安装入口仅适用于 Linux；Windows 请使用 Windows 包的 Install.cmd。');
  if(Number(process.versions.node.split('.')[0])<24)throw new Error('请使用运行 DSH 的 Node.js 24 或更新版本。');
  for(let i=0;i<args.length;i++){
    const flag=args[i];if(flag==='--check'){mode='check';continue;}
    if(flag==='--no-start'){opts.noStart=true;continue;}
    if(!['--dsh','--home','--profile','--service','--port','--payload'].includes(flag)||!args[i+1])throw new Error('未知或缺少参数: '+flag);
    opts[flag.slice(2)]=args[++i];
  }
  if(!['install','restore','check'].includes(mode))throw new Error('请运行 sh Install.sh 或 sh Restore.sh。');
  host=findHost(opts.dsh);
  home=path.resolve(opts.home||process.env.DSH_HOME||path.join(os.homedir(),'.dsh'));
  const name=opts.profile||'web';if(!/^[A-Za-z0-9_-]+$/.test(name)||name==='desktop')throw new Error('Linux 入口仅管理 Web 配置。');
  profile=path.join(home,'profiles',name);plugin=path.join(profile,'node_modules','dsh-purge');
  manager=path.join(home,'dsh-purge-030rc5-linux');activePath=path.join(manager,'active.json');lockPath=path.join(manager,'install.lock');
  payload=path.resolve(opts.payload||path.join(here,'payload','dsh-purge.tgz'));
  ai=[path.join(host.root,'node_modules','@deepseek-ai'),path.dirname(host.root)].find(p=>exists(path.join(p,'dsh-agent-instructions','lib','index.js')));
  if(!ai)throw new Error('未定位到所选 DSH 的运行时依赖，请修复 DSH 安装。');
  ai=fs.realpathSync(ai);modules=path.dirname(ai);cover=inside(ai,host.root)?host.root:ai;
  if(path.basename(ai)!=='@deepseek-ai'||path.basename(modules)!=='node_modules')throw new Error('DSH 依赖目录形状未适配。');
  process.env.DSH_HOME=home;process.env.DSH_BASE=ai;process.env.DSH_SURFACE='web';delete process.env.DSH_DESKTOP_INSTALL;
  process.chdir(host.root);
}
function allowed(p){return inside(p,host.root)||inside(p,modules)||inside(p,path.join(home,'profiles'))||inside(p,path.join(home,'.agent-presets'))||inside(p,path.join(home,'dsh-purge'))||path.resolve(p)===path.join(home,'prompt-inject.md');}
function assertAllowed(p){
  if(!allowed(p))throw new Error('写入路径超出所选 DSH 安装范围: '+p);
  for(let parent=path.dirname(p);parent!==path.dirname(parent);parent=path.dirname(parent))if(exists(parent)&&fs.lstatSync(parent).isSymbolicLink()&&!allowed(fs.realpathSync(parent)))throw new Error('目录链接指向所选安装范围外: '+parent);
}
function remove(p){assertAllowed(p);if(exists(p))fs.rmSync(p,{recursive:true,force:true});}
function preflight(){
  const version=readJson(path.join(host.root,'package.json')).version;
  if(!SUPPORTED.includes(version))throw new Error('此安装包仅适配 DSH '+SUPPORTED.join(' / ')+'，当前为 '+version);
  if(!exists(path.join(profile,'package.json')))throw new Error('请先启动一次 DSH Web，未找到配置: '+profile);
  if(!Array.isArray(readJson(path.join(profile,'package.json')).dsh?.profile?.bundles))throw new Error('Web 配置缺少 dsh.profile.bundles。');
  for(const dir of [host.root,ai,profile]){const p=path.join(dir,'.dsh-purge-check-'+process.pid);try{const fd=fs.openSync(p,'wx',0o600);fs.closeSync(fd);fs.unlinkSync(p);}catch(e){throw new Error('当前用户没有宿主写入权限: '+dir+' ('+e.code+')');}}
  return {hostVersion:version,hostRoot:host.root,profile,home};
}
function lock(){
  fs.mkdirSync(manager,{recursive:true,mode:0o700});
  if(exists(lockPath)){
    let live=true;try{process.kill(Number(readJson(lockPath).pid),0);}catch(e){if(e.code==='ESRCH')live=false;}
    if(live)throw new Error('另一个安装或还原进程仍在运行。');fs.unlinkSync(lockPath);
  }
  fs.writeFileSync(lockPath,JSON.stringify({pid:process.pid}),{flag:'wx',mode:0o600});ownsLock=true;
}
function checkpoint(){writeJson(path.join(journal.backup,'journal.json'),journal);}
function snapshot(p){
  assertAllowed(p);if(journal.entries.some(e=>inside(p,e.path)))return;
  const e={path:p,existed:exists(p),saved:'snapshot-'+journal.entries.length};
  if(e.existed){const st=fs.lstatSync(p);e.link=st.isSymbolicLink()?fs.readlinkSync(p):null;if(!e.link)fs.cpSync(p,path.join(journal.backup,e.saved),{recursive:true,dereference:false});}
  journal.entries.push(e);checkpoint();
}
function undo(record){
  if(record.hostRoot!==host.root||record.home!==home||record.profile!==profile)throw new Error('备份属于另一套安装或配置。');
  if(!inside(record.backup,path.join(manager,'backups')))throw new Error('备份目录无效。');
  for(const e of record.entries){assertAllowed(e.path);const saved=path.join(record.backup,e.saved);if(!inside(saved,record.backup)||e.existed&&!e.link&&!exists(saved))throw new Error('备份不完整，保留当前文件: '+e.path);}
  // Restoration can replace the package tree containing host.root. Keep cwd
  // outside that tree so directory removal never targets this process's cwd.
  process.chdir(home);
  for(const e of [...record.entries].reverse()){
    remove(e.path);if(!e.existed)continue;fs.mkdirSync(path.dirname(e.path),{recursive:true});
    if(e.link)fs.symlinkSync(e.link,e.path);else fs.cpSync(path.join(record.backup,e.saved),e.path,{recursive:true,dereference:false});
  }
}
function unpack(dest){
  const data=gunzipSync(fs.readFileSync(payload));let offset=0,pax={};
  while(offset+512<=data.length){
    const h=data.subarray(offset,offset+512);offset+=512;if(h.every(x=>x===0))break;
    const str=(s,n)=>h.subarray(s,s+n).toString('utf8').replace(/\0.*$/s,'');
    const size=parseInt(str(124,12).trim()||'0',8);if(!Number.isSafeInteger(size)||size<0||offset+size>data.length)throw new Error('插件 TAR 数据无效。');
    const chunk=data.subarray(offset,offset+size);offset+=Math.ceil(size/512)*512;const type=str(156,1);
    let name=str(0,100);if(str(345,155))name=str(345,155)+'/'+name;
    if(type==='x'||type==='g'){for(const line of chunk.toString('utf8').split('\n')){const m=/^\d+ ([^=]+)=(.*)$/.exec(line);if(m)pax[m[1]]=m[2];}continue;}
    name=pax.path||name;pax={};if(!name.startsWith('package/'))throw new Error('插件包路径无效。');
    const relative=name.slice(8);if(!relative)continue;const out=path.resolve(dest,relative);if(!inside(out,dest))throw new Error('插件包路径越界。');
    if(type==='5'){fs.mkdirSync(out,{recursive:true});continue;}if(type!==''&&type!=='0')throw new Error('插件包包含未预期的链接。');
    fs.mkdirSync(path.dirname(out),{recursive:true});fs.writeFileSync(out,chunk);
  }
  if(readJson(path.join(dest,'package.json')).version!==VERSION)throw new Error('插件版本不匹配。');
}
async function coreModule(){return import(pathToFileURL(path.join(plugin,'lib','core.js')).href);}
function updateProfile(stable){
  const p=path.join(profile,'package.json');const pkg=readJson(p);pkg.dependencies??={};pkg.dependencies['dsh-purge']='file:'+stable;pkg.dsh.profile.bundles=[...new Set([...pkg.dsh.profile.bundles,'dsh-purge'])];writeJson(p,pkg);
  const YAML=createRequire(path.join(host.root,'package.json'))('yaml');
  const file=path.join(profile,'cordis.patch.yml');const doc=YAML.parseDocument(exists(file)?fs.readFileSync(file,'utf8'):'',{strict:false,customTags:[{tag:'tag:yaml.org,2002:js',resolve:s=>s}]});
  if(doc.errors.length)throw new Error('原 cordis.patch.yml 解析失败: '+doc.errors[0].message);
  if(!doc.contents)doc.contents=doc.createNode([]);if(!YAML.isSeq(doc.contents))throw new Error('cordis.patch.yml 必须是数组。');
  doc.contents.add(doc.createNode({id:'dsh-purge',disabled:false,config:{enabled:true,autoApplyOnStart:false,autoUpdateOnStart:false,autoRevertOnMissing:false}}));fs.writeFileSync(file,String(doc));
}
async function diskStatus(core){const s=await core.gatherState();return {applied:s.display_applied??s.patches_applied,skipped:s.display_skipped??s.patches_skipped,unmatched:s.display_unmatched??0,pending:s.display_pending??s.patches_pending,patchesReady:s.display_ready??s.patches_ready,total:s.display_total??s.patches_total,markers:core.hostCleanMarkersPresent(ai)};}
function startTime(pid){try{const s=fs.readFileSync('/proc/'+pid+'/stat','utf8');const fields=s.slice(s.lastIndexOf(')')+2).split(' ');return fields[0]==='Z'?null:fields[19];}catch{return null;}}
function ownedAlive(r){return r?.kind==='owned'&&r.pid&&startTime(r.pid)===r.startTime;}
function runningDsh(){
  const result=[];for(const name of fs.readdirSync('/proc'))if(/^\d+$/.test(name)&&Number(name)!==process.pid){
    try{if(fs.statSync('/proc/'+name).uid!==process.getuid())continue;
      const argv=fs.readFileSync('/proc/'+name+'/cmdline','utf8').split('\0').filter(Boolean);
      if(argv.some(a=>{try{return a===host.cli||a===host.launcher||fs.realpathSync(a)===host.cli;}catch{return false;}}))result.push(Number(name));
    }catch{}
  }return result;
}
function serviceDetails(name){
  if(!/^[A-Za-z0-9_.@:-]+\.service$/.test(name))throw new Error('服务名称无效。');
  const r=exec('systemctl',['--user','show',name,'--property=LoadState,ActiveState,MainPID,ExecStart']);if(!r.ok)return null;
  const fields=Object.fromEntries(r.text.split('\n').map(x=>{const i=x.indexOf('=');return [x.slice(0,i),x.slice(i+1)];}));
  if(fields.LoadState!=='loaded')return null;
  const line=fields.ExecStart||'';
  if(![host.cli,host.launcher,host.root].some(p=>line.includes(p)))throw new Error('服务 '+name+' 指向另一套 DSH；请选择正确服务或使用 --service none。');
  const match=/--profile(?:=|\s+)([A-Za-z0-9_-]+)/.exec(line);const desired=path.basename(profile);
  if(match&&match[1]!==desired)throw new Error('所选服务使用另一份 profile。');
  if(!match&&desired!=='web')throw new Error('自定义 profile 需要匹配服务的 --profile 参数。');
  if(Number(fields.MainPID)>0){
    try{const vars=fs.readFileSync('/proc/'+fields.MainPID+'/environ','utf8').split('\0');const value=vars.find(x=>x.startsWith('DSH_HOME='));const actual=value?value.slice(9):path.join(os.homedir(),'.dsh');if(path.resolve(actual)!==home)throw new Error('服务的 DSH_HOME 与所选目录不一致。');}catch(e){if(e.message.includes('DSH_HOME'))throw e;}
  }
  return {kind:'service',name,wasActive:fields.ActiveState==='active',mainPid:Number(fields.MainPID)||0};
}
function chooseRuntime(active){
  if(active?.runtime){const r=active.runtime;if(r.kind==='service'){const found=serviceDetails(r.name);if(!found)throw new Error('原安装记录的 systemd 用户服务已被移除。');return {...r,mainPid:found.mainPid};}return r;}
  const name=opts.service||'auto';
  if(name!=='none'){const service=serviceDetails(name==='auto'?'dsh-web.service':name);if(service)return service;if(name!=='auto')throw new Error('未找到用户服务 '+name);}
  return {kind:'owned',wasActive:false};
}
function assertNoManual(r){const others=runningDsh().filter(pid=>!(r.kind==='service'&&pid===r.mainPid)&&!(ownedAlive(r)&&pid===r.pid));if(others.length)throw new Error('检测到手动启动或其他 profile 的 DSH。请先退出它，再运行安装；本工具不会结束这些进程。');}
async function stopRuntime(r){
  if(!r)return;
  if(r.kind==='service'){const result=exec('systemctl',['--user','stop',r.name]);if(!result.ok)throw new Error('停止 DSH 用户服务失败: '+result.error);serviceStopped=true;return;}
  if(!ownedAlive(r))return;process.kill(r.pid,'SIGTERM');const until=Date.now()+10000;while(ownedAlive(r)&&Date.now()<until)await sleep(100);if(ownedAlive(r))process.kill(r.pid,'SIGKILL');
}
async function freePort(requested){
  const n=requested===undefined?0:Number(requested);if(!Number.isInteger(n)||n<0||n>65535)throw new Error('--port 必须是 0 到 65535。');
  const s=net.createServer();await new Promise((resolve,reject)=>{s.once('error',reject);s.listen(n,'127.0.0.1',resolve);});const port=s.address().port;await new Promise(resolve=>s.close(resolve));return port;
}
async function startRuntime(r){
  if(r.kind==='service'){const result=exec('systemctl',['--user','start',r.name]);if(!result.ok)throw new Error('启动 DSH 用户服务失败: '+result.error);serviceStopped=false;return r;}
  if(ownedAlive(r))return r;
  const port=await freePort(opts.port);const log=path.join(manager,'web-runtime.log');
  const fd=fs.openSync(log,'w',0o600);const env={...process.env,DSH_HOME:home,DSH_BASE:ai,DSH_SURFACE:'web'};delete env.ELECTRON_RUN_AS_NODE;
  const child=spawn(process.execPath,[host.cli,'--profile',path.basename(profile),'--no-open','--port',String(port)],{cwd:home,env,detached:true,stdio:['ignore',fd,fd]});fs.closeSync(fd);
  await new Promise((resolve,reject)=>{child.once('spawn',resolve);child.once('error',reject);});child.unref();
  return {kind:'owned',wasActive:false,pid:child.pid,startTime:startTime(child.pid),port,log};
}
function runtimeLog(r){if(r.kind==='owned')return exists(r.log)?fs.readFileSync(r.log,'utf8'):'';return exec('journalctl',['--user','-u',r.name,'-n','1600','--no-pager','-o','cat']).text;}
async function liveStatus(r){
  const deadline=Date.now()+150000;let note=Date.now()+20000;
  while(Date.now()<deadline){
    if(r.kind==='owned'&&!ownedAlive(r))throw new Error('独立 DSH Web 进程已退出，详情见本机私有日志 '+r.log);
    const log=runtimeLog(r);const links=[...log.matchAll(/http:\/\/(?:127\.0\.0\.1|localhost):([0-9]+)\/\?token=([A-Za-z0-9_-]+)/g)].reverse();
    const attempts=r.port?[{port:r.port},...links.map(m=>({port:Number(m[1]),token:m[2]}))]:links.map(m=>({port:Number(m[1]),token:m[2]}));
    for(const a of attempts.slice(0,8)){
      const base='http://127.0.0.1:'+a.port;let cookie='';
      try{
        if(a.token){const login=await fetch(base+'/?token='+encodeURIComponent(a.token),{redirect:'manual',signal:AbortSignal.timeout(3000)});cookie=login.headers.getSetCookie().map(s=>s.split(';')[0]).join('; ');await login.body?.cancel();}
        const response=await fetch(base+'/dsh-purge/status',{headers:{Cookie:cookie,Origin:base},signal:AbortSignal.timeout(4000)});
        if(response.ok){const s=await response.json();if(s.ready&&s.ai_base&&path.resolve(s.ai_base)===ai&&s.patches_pending===0&&s.patches_unmatched===0&&s.patches_ready>0&&!s.patches_lost)return {live:true,ready:true,lost:false,pending:0,unmatched:0,applied:s.patches_applied,skipped:s.patches_skipped,patchesReady:s.patches_ready,total:s.patches_total,port:a.port};}
        else await response.body?.cancel();
      }catch{}
    }
    if(Date.now()>note){console.error('正在等待 DSH Web 启动和插件就绪……');note=Date.now()+20000;}await sleep(1000);
  }
  throw new Error('DSH 启动后的插件检查未通过。请保留本机日志，安装将自动撤回。');
}
async function verifyInstalledRuntime(core){
  if(opts.noStart) {
    const disk=await diskStatus(core);
    return {diskVerified:true,live:false,ready:disk.pending===0&&disk.unmatched===0&&disk.markers,...disk};
  }
  runtime=await startRuntime(runtime);
  return liveStatus(runtime);
}
async function performInstall(){
  if(!exists(payload)||sha(payload)!==SHA)throw new Error('插件包 SHA256 校验失败。');
  lock();const old=exists(activePath)?readJson(activePath):null;runtime=chooseRuntime(old);assertNoManual(runtime);
  if(old){
    if(old.hostRoot!==host.root||old.profile!==profile||old.hostVersion!==host.version||old.hostHash!==sha(path.join(host.root,'package.json'))||!exists(path.join(plugin,'package.json'))||readJson(path.join(plugin,'package.json')).version!==VERSION)throw new Error('已有一键安装记录，但宿主或插件已变化，请先检查还原记录。');
    const core=await coreModule();const s=await diskStatus(core);if(s.pending!==0||s.unmatched!==0||!s.markers)throw new Error('已有安装的补丁状态已变化，请先还原。');
    const live=await verifyInstalledRuntime(core);writeJson(activePath,{...old,runtime});committed=true;return {...live,version:VERSION,backup:old.backup,alreadyInstalled:true};
  }
  const backup=path.join(manager,'backups',new Date().toISOString().replace(/[:.]/g,'-')+'-'+process.pid);fs.mkdirSync(backup,{recursive:true,mode:0o700});
  journal={schema:1,version:VERSION,hostRoot:host.root,hostVersion:host.version,home,profile,backup,runtimeBefore:runtime,state:'backing-up',entries:[]};checkpoint();
  await stopRuntime(runtime);
  for(const p of [cover,path.join(profile,'package.json'),path.join(profile,'cordis.patch.yml'),plugin,path.join(home,'dsh-purge'),path.join(home,'prompt-inject.md'),path.join(home,'.agent-presets')])snapshot(p);
  journal.state='installing';checkpoint();remove(plugin);fs.mkdirSync(plugin,{recursive:true});unpack(plugin);
  const stable=path.join(manager,'packages','dsh-purge-'+VERSION+'.tgz');fs.mkdirSync(path.dirname(stable),{recursive:true});fs.copyFileSync(payload,stable);
  updateProfile(stable);const core=await coreModule();
  for(const p of new Set(Object.values(core.targetFiles(ai)).flat().filter(p=>typeof p==='string'&&exists(p)&&core.allowTargetPath(p,'web')))){snapshot(p);snapshot(p+'.dshpurge.bak');}
  await core.backupAll(ai);
  const promptFile=path.join(home,'prompt-inject.md');
  const previousPrompt=exists(promptFile)?fs.readFileSync(promptFile,'utf8'):'';
  // Preserve existing user text without rewriting its bytes.
  if(previousPrompt.trim())await core.markOverrideCustomized(home,true,previousPrompt);
  else await core.installOverride(home,false);
  await core.applyPatches(ai,core.ALL_PATCHES,{preserveClientBundles:false,forApply:true});const disk=await diskStatus(core);
  if(disk.pending!==0||disk.unmatched!==0||!disk.markers||disk.patchesReady<disk.total)throw new Error('补丁未全部就绪: '+JSON.stringify(disk));
  const reapply=await import(pathToFileURL(path.join(plugin,'lib','reapply.js')).href);reapply.markPatchesApplied();
  const live=await verifyInstalledRuntime(core);
  const receipt={schema:1,version:VERSION,hostRoot:host.root,hostVersion:host.version,hostHash:sha(path.join(host.root,'package.json')),home,profile,backup,runtime,time:new Date().toISOString()};
  journal.state='installed';checkpoint();writeJson(activePath,receipt);committed=true;
  return {...live,version:VERSION,backup,alreadyInstalled:false};
}
async function restore(){
  lock();if(!exists(activePath))throw new Error('没有找到这份 Linux 配置的一键安装记录。');const active=readJson(activePath);
  if(!inside(active.backup,path.join(manager,'backups'))||active.hostRoot!==host.root||active.home!==home||active.profile!==profile)throw new Error('备份属于另一份安装。');
  if(readJson(path.join(host.root,'package.json')).version!==active.hostVersion||sha(path.join(host.root,'package.json'))!==active.hostHash)throw new Error('DSH 已变为其他版本或构建，停止还原并保留备份。');
  const record=readJson(path.join(active.backup,'journal.json'));runtime=chooseRuntime(active);assertNoManual(runtime);await stopRuntime(runtime);undo(record);
  if(record.runtimeBefore.kind==='service'&&record.runtimeBefore.wasActive)await startRuntime(record.runtimeBefore);
  record.state='restored';writeJson(path.join(active.backup,'journal.json'),record);fs.renameSync(activePath,path.join(active.backup,'restored-receipt.json'));
  return {restored:true,backup:active.backup,hostVersion:active.hostVersion};
}
try{
  setup();let result;if(mode==='restore')result=await restore();else {const info=preflight();result=mode==='check'?{...info,version:VERSION}:await performInstall();}
  console.log(JSON.stringify({ok:true,...result}));
}catch(error){
  let suffix='';
  if(journal&&!committed){
    try{
      if(runtime&&(journal.state==='installing'||journal.state==='installed'))await stopRuntime(runtime);
      if(journal.state==='installing'||journal.state==='installed')undo(journal);
      if(journal.runtimeBefore.kind==='service'&&journal.runtimeBefore.wasActive)await startRuntime(journal.runtimeBefore);
      journal.state='rolled-back';checkpoint();suffix='；已自动还原安装前文件和原服务状态';
    }catch(e){suffix='；还原未完成，备份位于 '+journal.backup+'：'+e.message;}
  }else if(serviceStopped&&runtime?.kind==='service'&&runtime.wasActive){try{await startRuntime(runtime);}catch{}}
  console.error(String(error?.message||error).replace(/([?&]token=)[^\s]+/g,'$1[redacted]')+suffix);process.exitCode=1;
}finally{if(ownsLock)try{fs.unlinkSync(lockPath);}catch{}}
