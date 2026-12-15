// Local compatibility installer derived from the existing dsh-purge one-click installer.
// Plugin attribution and license are retained in the payload. No network access.
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { createHash } from 'node:crypto';
import { gunzipSync } from 'node:zlib';
import { createRequire } from 'node:module';
import { spawnSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';

process.noAsar = true;
const VERSION = '1.1.78-dsh030rc2.1';
const INSTALLER_VERSION = '1.1.78-dsh030rc2.1';
const SHA256 = '6bc276fe936445b03094da11c9656d8242be96f912aec2b037c7ea99425c2e81';
const SUPPORTED = ['0.3.0-rc.2'];
const here = path.dirname(fileURLToPath(import.meta.url));
const mode = process.argv[2];
function arg(key, fallback = '') {
  const positions = process.argv.map((x,i)=>x===key?i:-1).filter(i=>i>=0);
  return positions.length ? process.argv[positions.at(-1)+1] : fallback;
}
const exe = path.resolve(arg('--exe', process.execPath));
const install = path.dirname(exe);
const resources = path.join(install, 'resources');
const home = path.resolve(arg('--home', process.env.DSH_HOME || path.join(os.homedir(), '.dsh')));
const profile = path.join(home, 'profiles', 'desktop');
const plugin = path.join(profile, 'node_modules', 'dsh-purge');
const manager = path.join(home, 'dsh-purge-030rc2');
const activePath = path.join(manager, 'active.json');
const payload = path.resolve(arg('--payload', path.join(here,'payload','dsh-purge.tgz')));
const app = path.join(resources, 'app');
const asar = path.join(resources, 'app.asar');
let journal;
let receipt;
let receiptCommitted=false;
let ownsLock=false;
const lockPath=path.join(manager,'install.lock');

const exists = p => {try {fs.lstatSync(p);return true;}catch{return false;}};
const readJson = p => JSON.parse(fs.readFileSync(p, 'utf8').replace(/^\uFEFF/, ''));
const digest = p => createHash('sha256').update(fs.readFileSync(p)).digest('hex');
function atomicJson(p, value) {
  fs.mkdirSync(path.dirname(p), {recursive:true});
  const tmp = `${p}.${process.pid}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(value,null,2)+'\n');
  fs.renameSync(tmp,p);
}
function inside(p, root) {
  const rel = path.relative(path.resolve(root),path.resolve(p));
  return rel === '' || (!rel.startsWith('..'+path.sep) && rel !== '..' && !path.isAbsolute(rel));
}
function allowed(p) {
  const exact = [app,asar,path.join(resources,'runtime','cli','bin'),path.join(home,'prompt-inject.md'),path.join(home,'dsh-purge'),path.join(home,'desktop-install-dir')];
  return exact.some(root=>inside(p,root)) || inside(p,path.join(home,'profiles')) || inside(p,path.join(home,'.agent-presets'));
}
function assertAllowed(p) {
  if (!allowed(p)) throw new Error('目标超出本次桌面安装范围: '+p);
  // Never follow an ancestor junction out of the selected installation/home.
  for(let parent=path.dirname(p); parent!==path.dirname(parent); parent=path.dirname(parent)) {
    if(exists(parent) && fs.lstatSync(parent).isSymbolicLink()) {
      const real=fs.realpathSync(parent);
      if(!inside(real,install) && !inside(real,home)) throw new Error('路径的链接指向范围外: '+parent);
    }
  }
}
function remove(p) {
  assertAllowed(p);
  if (exists(p)) fs.rmSync(p,{recursive:true,force:true});
}
function header(archive) {
  const fd=fs.openSync(archive,'r');
  try {
    const pre=Buffer.alloc(16);
    if(fs.readSync(fd,pre,0,16,0)!==16 || pre.readUInt32LE(0)!==4) throw new Error('官方宿主归档无效');
    const size=pre.readUInt32LE(12);
    if(!size || size>268435456) throw new Error('官方宿主归档头无效');
    const buf=Buffer.alloc(size);
    if(fs.readSync(fd,buf,0,size,16)!==size) throw new Error('官方宿主归档不完整');
    return {tree:JSON.parse(buf.toString('utf8')),offset:8+pre.readUInt32LE(4)};
  } finally {fs.closeSync(fd);}
}
function archivedJson(archive, rel) {
  const h=header(archive);let item=h.tree;
  for(const part of rel.split('/')) item=item.files?.[part];
  if(!item || item.unpacked) throw new Error('官方宿主缺少 '+rel);
  const b=Buffer.alloc(Number(item.size)); const fd=fs.openSync(archive,'r');
  try {fs.readSync(fd,b,0,b.length,h.offset+Number(item.offset));}finally{fs.closeSync(fd);}
  return JSON.parse(b.toString('utf8'));
}
function hostInfo() {
  const pkg=exists(asar)?archivedJson(asar,'package.json'):readJson(path.join(app,'package.json'));
  if(pkg.name!=='@deepseek-ai/dsh-desktop') throw new Error('目标不是官方 DeepSeek Harness 桌面版');
  return {version:pkg.version,build:pkg.dshBuildCommit||'',sealed:exists(asar),exe,home};
}
function preflight() {
  if(!exists(exe)) throw new Error('未找到官方宿主程序');
  let info; try{info=hostInfo();}catch(e){throw new Error('读取官方宿主失败: '+e.message);}
  if(!SUPPORTED.includes(info.version)) throw new Error('此安装包仅适配 DSH '+SUPPORTED.join(' / ')+'，当前为 '+info.version);
  if(info.sealed) {
    const walk=(node,parts=[])=>{
      for(const [name,item] of Object.entries(node.files||{})) {
        const next=[...parts,name];
        if(item.files)walk(item,next);
        else if(item.unpacked) {
          const physical=path.join(asar+'.unpacked',...next);
          if(!inside(physical,asar+'.unpacked') || !exists(physical))
            throw new Error('官方宿主缺少外置文件，请修复 DSH 安装后再试: '+physical);
        }
      }
    };
    walk(header(asar).tree);
  }
  if(!exists(path.join(profile,'package.json'))) throw new Error('请先启动 DSH 桌面版一次，再退出并运行安装包；未找到桌面配置 '+profile);
  const pkg=readJson(path.join(profile,'package.json'));
  if(!Array.isArray(pkg.dsh?.profile?.bundles)) throw new Error('桌面 profile 缺少 dsh.profile.bundles，请先启动一次 DSH');
  for(const root of [resources,profile]) {
    const probe=path.join(root,`.dsh-oneclick-write-test-${process.pid}`);
    fs.writeFileSync(probe,'');fs.unlinkSync(probe);
  }
  return info;
}
function assertHostUnlocked() {
  if(process.platform!=='win32' || !exists(asar))return;
  const helper=path.join(here,'host-locks.ps1');
  if(!exists(helper))throw new Error('安装包不完整：缺少 host-locks.ps1，请解压整个 ZIP');
  const r=spawnSync('powershell.exe',['-NoProfile','-ExecutionPolicy','Bypass','-File',helper,'-Path',asar],{
    encoding:'utf8',windowsHide:true,timeout:15000});
  if(r.status!==0)throw new Error((r.stdout||r.stderr||r.error?.message||'无法检查宿主占用').trim());
}
function incompleteRecords() {
  const root=path.join(manager,'backups');
  if(!exists(root))return [];
  return fs.readdirSync(root,{withFileTypes:true}).filter(e=>e.isDirectory()).map(e=>{
    const folder=path.join(root,e.name),file=path.join(folder,'journal.json');
    if(!exists(file))return null;
    const record=readJson(file);
    if(path.resolve(record.exe)!==exe || path.resolve(record.home)!==home)return null;
    if(path.resolve(record.backup)!==folder)throw new Error('备份记录路径与所在目录不符');
    return ['backing-up','installing','rollback-failed'].includes(record.state)?record:null;
  }).filter(Boolean).sort((a,b)=>b.backup.localeCompare(a.backup));
}
function checkPayload() {
  if(!exists(payload) || digest(payload)!==SHA256) throw new Error('插件包 SHA256 校验失败，请重新获取完整安装包');
}
function acquireLock() {
  fs.mkdirSync(manager,{recursive:true});
  if(exists(lockPath)) {
    let live=true;
    try {const owner=readJson(lockPath);process.kill(Number(owner.pid),0);}
    catch(e) {if(e.code==='ESRCH')live=false;}
    if(live)throw new Error('另一个安装或还原程序仍在运行，请等待它完成');
    fs.unlinkSync(lockPath);
  }
  const fd=fs.openSync(lockPath,'wx');
  try{fs.writeFileSync(fd,JSON.stringify({pid:process.pid,exe,time:new Date().toISOString()}));}finally{fs.closeSync(fd);}
  ownsLock=true;
}
function unpackTarball(dest) {
  const buf=gunzipSync(fs.readFileSync(payload));
  let offset=0; let pax={};
  while(offset+512<=buf.length) {
    const hdr=buf.subarray(offset,offset+512); offset+=512;
    if(hdr.every(b=>b===0)) break;
    const str=(s,n)=>hdr.subarray(s,s+n).toString('utf8').replace(/\0.*$/s,'');
    const size=parseInt(str(124,12).trim()||'0',8);
    if(!Number.isSafeInteger(size)||size<0||offset+size>buf.length) throw new Error('插件包 TAR 数据无效');
    const data=buf.subarray(offset,offset+size); offset+=Math.ceil(size/512)*512;
    const type=str(156,1); let name=str(0,100); const prefix=str(345,155);
    if(prefix)name=prefix+'/'+name;
    if(type==='x' || type==='g') {
      for(const line of data.toString('utf8').split('\n')) {
        const m=/^\d+ ([^=]+)=(.*)$/.exec(line);if(m)pax[m[1]]=m[2];
      } continue;
    }
    name=pax.path||name;pax={};
    if(!name.startsWith('package/')) throw new Error('插件包路径无效');
    const relative=name.slice(8);if(!relative)continue;
    const out=path.resolve(dest,relative);
    if(!inside(out,dest))throw new Error('插件包路径越界');
    if(type==='5'){fs.mkdirSync(out,{recursive:true});continue;}
    if(type!=='' && type!=='0')throw new Error('插件包包含未预期的链接或条目');
    fs.mkdirSync(path.dirname(out),{recursive:true});fs.writeFileSync(out,data);
  }
  if(readJson(path.join(dest,'package.json')).version!==VERSION)throw new Error('插件版本不匹配');
}
function checkpoint() {atomicJson(path.join(journal.backup,'journal.json'),journal);}
function snapshot(p) {
  assertAllowed(p);
  // Parent snapshot already covers this path (including absence).
  if(journal.entries.some(e=>inside(p,e.path)))return;
  const entry={path:p,existed:exists(p),saved:`snapshot-${journal.entries.length}`};
  if(entry.existed) {
    const stat=fs.lstatSync(p);
    entry.link=stat.isSymbolicLink()?fs.readlinkSync(p):null;
    if(!entry.link)fs.cpSync(p,path.join(journal.backup,entry.saved),{recursive:true,dereference:false});
  }
  journal.entries.push(entry); checkpoint();
}
function undo(record) {
  if(path.resolve(record.exe)!==exe || path.resolve(record.home)!==home)throw new Error('备份对应另一套安装或用户');
  for(const entry of record.entries) {
    assertAllowed(entry.path);
    const saved=path.join(record.backup,entry.saved);
    if(!inside(saved,record.backup))throw new Error('备份路径无效');
    if(entry.existed && !entry.link && !exists(saved))throw new Error('备份不完整，保留当前文件: '+entry.path);
  }
  for(const entry of [...record.entries].reverse()) {
    // A failed rename leaves the original archive untouched. Do not delete that
    // identical file during rollback: another process may still hold it open.
    if(entry.existed && !entry.link && exists(entry.path)) {
      const current=fs.lstatSync(entry.path),saved=fs.lstatSync(path.join(record.backup,entry.saved));
      if(current.isFile() && saved.isFile() && current.size===saved.size && digest(entry.path)===digest(path.join(record.backup,entry.saved)))continue;
    }
    remove(entry.path);
    if(!entry.existed)continue;
    fs.mkdirSync(path.dirname(entry.path),{recursive:true});
    if(entry.link)fs.symlinkSync(entry.link,entry.path,'junction');
    else fs.cpSync(path.join(record.backup,entry.saved),entry.path,{recursive:true,dereference:false});
  }
}
function setEnvironment() {
  process.env.DSH_HOME=home;process.env.DSH_SURFACE='desktop';process.env.DSH_DESKTOP_INSTALL=install;
  process.chdir(install);
  process.env.DSH_BASE=path.join(app,'dsh','node_modules','@deepseek-ai');
}
function yamlRuntime() {
  const req=createRequire(path.join(app,'dsh','package.json'));
  return req('yaml');
}
function updateProfile(tgz) {
  const pp=path.join(profile,'package.json');const pkg=readJson(pp);
  pkg.dependencies??={};pkg.dependencies['dsh-purge']='file:'+tgz.replace(/\\/g,'/');
  pkg.dsh.profile.bundles=[...new Set([...pkg.dsh.profile.bundles,'dsh-purge'])];
  atomicJson(pp,pkg);
  const patchFile=path.join(profile,'cordis.patch.yml');
  const text=exists(patchFile)?fs.readFileSync(patchFile,'utf8'):'';
  const YAML=yamlRuntime();const doc=YAML.parseDocument(text,{strict:false,customTags:[{tag:'tag:yaml.org,2002:js',resolve:s=>s}]});
  if(doc.errors.length)throw new Error('原有 cordis.patch.yml 解析失败: '+doc.errors[0].message);
  if(!doc.contents)doc.contents=doc.createNode([]);
  if(!YAML.isSeq(doc.contents))throw new Error('cordis.patch.yml 不是数组');
  // Last id-targeted layer wins; retain other entries, tags and comments.
  doc.contents.add(doc.createNode({id:'dsh-purge',disabled:false,config:{enabled:true,autoApplyOnStart:false,autoUpdateOnStart:false,autoRevertOnMissing:false}}));
  fs.writeFileSync(patchFile,String(doc));
}
async function coreModule() {return import(pathToFileURL(path.join(plugin,'lib','core.js')).href);}
async function diskStatus(core) {
  const s=await core.gatherState();
  return {pending:s.display_pending??s.patches_pending,ready:s.display_ready??s.patches_ready,
    total:s.display_total??s.patches_total,markers:core.hostCleanMarkersPresent(s.ai_base),sealed:exists(asar)};
}
async function performInstall(info) {
  checkPayload();setEnvironment();
  if(exists(activePath) && exists(path.join(plugin,'package.json'))) {
    const active=readJson(activePath);
    if(active.version===VERSION && readJson(path.join(plugin,'package.json')).version===VERSION && active.exe===exe && active.home===home && active.hostVersion===info.version && active.hostBuild===info.build) {
      const core=await coreModule();const s=await diskStatus(core);
      const pkg=readJson(path.join(profile,'package.json'));
      if(s.pending===0 && s.markers && !s.sealed && pkg.dsh.profile.bundles.includes('dsh-purge'))
        return {...s,alreadyInstalled:true,backup:active.backup,version:VERSION};
    }
    throw new Error('发现已有一键安装记录但状态已变化；请先还原该记录，或检查宿主更新后重新制作安装包');
  }
  const id=new Date().toISOString().replace(/[:.]/g,'-')+'-'+process.pid;
  const backup=path.join(manager,'backups',id);
  fs.mkdirSync(backup,{recursive:true});
  journal={schema:1,exe,home,backup,hostVersion:info.version,hostBuild:info.build,version:VERSION,state:'backing-up',entries:[]};
  checkpoint();
  // All snapshots complete before any host/profile write.
  for(const p of [app,asar,path.join(resources,'runtime','cli','bin'),path.join(profile,'package.json'),
    path.join(profile,'cordis.patch.yml'),plugin,path.join(home,'dsh-purge'),path.join(home,'prompt-inject.md'),path.join(home,'desktop-install-dir'),path.join(home,'.agent-presets')])snapshot(p);
  journal.state='installing';checkpoint();
  remove(plugin);fs.mkdirSync(plugin,{recursive:true});unpackTarball(plugin);
  const core=await coreModule();
  if(info.sealed) {
    const located=await core.openSealedDesktopHost({forApply:true,upgrade:true});
    if(located.archive)core.writeUnpackedAsarStamp(located.archive);
  }
  core.resetPathMemo();
  const base=path.join(app,'dsh','node_modules','@deepseek-ai');
  if(!exists(path.join(base,'dsh-agent-instructions','lib')))throw new Error('宿主插件目录无效');
  const stablePayload=path.join(manager,'packages',`dsh-purge-${VERSION}.tgz`);
  fs.mkdirSync(path.dirname(stablePayload),{recursive:true});fs.copyFileSync(payload,stablePayload);
  updateProfile(stablePayload);
  // Track additional patch targets, including installed presets, before applying.
  for(const p of new Set(Object.values(core.targetFiles(base)).flat().filter(x=>typeof x==='string' && exists(x)))) {
    snapshot(p);snapshot(p+'.dshpurge.bak');
  }
  await core.backupAll(base);
  const promptFile=path.join(home,'prompt-inject.md');
  const previousPrompt=exists(promptFile)?fs.readFileSync(promptFile,'utf8'):'';
  if(previousPrompt.trim())await core.markOverrideCustomized(home,true,previousPrompt);
  else await core.installOverride(home,false);
  const report=await core.applyPatches(base,core.ALL_PATCHES,{preserveClientBundles:false,forApply:true});
  const errors=report.filter(r=>String(r.status).startsWith('write_error')||r.status==='read_error');
  if(errors.length)throw new Error('补丁写入失败: '+errors.map(x=>x.patch_id).join(','));
  await core.repairOfficialCliAfterUnpack(exe);
  const s=await diskStatus(core);
  if(s.pending!==0 || !s.markers)throw new Error('补丁尚未全部生效，已停止安装: '+JSON.stringify(s));
  const reapply=await import(pathToFileURL(path.join(plugin,'lib','reapply.js')).href);
  reapply.markPatchesApplied();
  if(exists(asar))fs.renameSync(asar,path.join(resources,'app.asar.rc5-'+id)); // Preserve the archive as well as its journal snapshot.
  journal.state='installed';checkpoint();
  receipt={schema:1,version:VERSION,exe,home,hostVersion:info.version,hostBuild:info.build,backup,time:new Date().toISOString()};
  atomicJson(activePath,receipt);
  receiptCommitted=true;
  return {...s,sealed:false,version:VERSION,backup,alreadyInstalled:false};
}
async function main() {
  if(mode==='probe') { const info=preflight();assertHostUnlocked();return {...info,installerVersion:INSTALLER_VERSION}; }
  if(mode==='install') {
    const info=preflight();checkPayload();assertHostUnlocked();acquireLock();
    if(incompleteRecords().length)throw new Error('检测到上次未完成的安装，请先运行 Recover.cmd 恢复，再运行 Install.cmd');
    return performInstall(info);
  }
  if(mode==='recover') {
    assertHostUnlocked();acquireLock();
    const records=incompleteRecords();
    if(exists(activePath) && records.length)throw new Error('当前存在有效安装记录，保留备份并停止自动恢复');
    const recovered=[];
    for(const record of records) {
      const now=hostInfo();
      if(now.version!==record.hostVersion || now.build!==record.hostBuild)throw new Error('DSH 已更新到其他构建，停止恢复');
      if(record.state!=='backing-up')undo(record);
      record.state='recovered';atomicJson(path.join(record.backup,'journal.json'),record);
      recovered.push(record.backup);
    }
    return {recovered:true,backups:recovered,installerVersion:INSTALLER_VERSION};
  }
  if(mode==='restore') {
    assertHostUnlocked();acquireLock();
    if(!exists(activePath))throw new Error('没有找到这台电脑的一键安装记录');
    const active=readJson(activePath);
    if(!inside(active.backup,path.join(manager,'backups')))throw new Error('安装记录中的备份路径无效');
    const record=readJson(path.join(active.backup,'journal.json'));
    const now=hostInfo();
    if(now.version!==record.hostVersion || now.build!==record.hostBuild)throw new Error('DSH 已更新到其他构建，保留备份并停止还原');
    undo(record);record.state='restored';atomicJson(path.join(active.backup,'journal.json'),record);
    fs.renameSync(activePath,path.join(active.backup,'restored-receipt.json'));
    return {restored:true,backup:active.backup,hostVersion:record.hostVersion};
  }
  throw new Error('未知操作，请使用 Install.cmd / Restore.cmd / Recover.cmd');
}
try {
  const result=await main();console.log(JSON.stringify({ok:true,...result}));
} catch(e) {
  let rollback='';
  if(journal && (journal.state==='installing' || (journal.state==='installed' && !receiptCommitted))) {
    try {undo(journal);journal.state='rolled-back';checkpoint();rollback='；已自动还原安装前文件';}
    catch(undoError){journal.state='rollback-failed';try{checkpoint();}catch{}rollback='；自动还原未完成，备份在 '+journal.backup+'：'+undoError.message;}
  }
  console.error((e?.message||String(e))+rollback);process.exitCode=1;
} finally {
  if(ownsLock)try{fs.unlinkSync(lockPath);}catch{}
}
