import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { zstdCompressSync, zstdDecompressSync } from 'node:zlib';

const norm = p => path.resolve(p).replace(/[\\/]+$/, '').toLowerCase();
const hash = p => createHash('sha256').update(fs.readFileSync(p)).digest('hex');
function inside(p, root) {
  const rel=path.relative(path.resolve(root),path.resolve(p));
  return !rel || (rel!=='..' && !rel.startsWith('..'+path.sep) && !path.isAbsolute(rel));
}
function projectKey(cwd) {
  let out='',separator=false;
  for(let i=0;i<cwd.length;i++) {
    const c=cwd[i];
    if('/\\:'.includes(c)) {if(!separator)out+='-';separator=true;}
    else {out+=/^[A-Za-z0-9._-]$/.test(c)?c:'~'+cwd.charCodeAt(i).toString(16).toUpperCase().padStart(4,'0');separator=false;}
  }
  return '--'+(out.replace(/^-+/,'')||'root').slice(0,251)+'--';
}
function listFiles(root) {
  const out=[];
  if(!fs.existsSync(root))return out;
  const walk=dir=>{
    for(const entry of fs.readdirSync(dir,{withFileTypes:true})) {
      const fp=path.join(dir,entry.name);
      if(entry.isSymbolicLink())throw Error('迁移遇到链接，请先确认其目标: '+fp);
      if(entry.isDirectory())walk(fp);else if(entry.isFile())out.push(fp);
    }
  };
  walk(root);return out;
}
function relocateLog(file, from, target) {
  const compressed=file.endsWith('.zstd');
  if(!/session\.v4\.jsonl(?:\.zstd)?$/.test(file))throw Error('会话中存在锁文件或未知格式，请退出 DeepSeek 后重试: '+file);
  const original=fs.readFileSync(file);
  const raw=compressed?zstdDecompressSync(original,{maxOutputLength:512*1024*1024}):original;
  const nl=raw.indexOf(10);
  if(nl<0)throw Error('会话日志头不完整: '+file);
  const header=JSON.parse(raw.subarray(0,nl).toString('utf8'));
  if(header.type!=='session'||header.version!==4||norm(header.cwd)!==norm(from))throw Error('会话日志的版本或目录不匹配: '+file);
  header.cwd=target;
  const next=Buffer.concat([Buffer.from(JSON.stringify(header)+'\n'),raw.subarray(nl+1)]);
  return {originalHash:hash(file),data:compressed?zstdCompressSync(next):next};
}
export function migrationPlan({home,from,target}) {
  home=path.resolve(home);from=path.resolve(from);target=path.resolve(target);
  if(norm(from)===norm(target)||inside(target,from)||inside(from,target))throw Error('新旧工作目录必须互不包含');
  const file=path.join(home,'storages','workspace.json');
  const text=fs.readFileSync(file,'utf8').replace(/^\uFEFF/,'');
  const data=JSON.parse(text);
  const workspaces=data.tables?.workspaces;
  if(!workspaces||typeof workspaces!=='object')throw Error('不支持的 workspace.json 格式');
  const records=Object.entries(workspaces).filter(([,v])=>norm(v.path)===norm(from));
  if(!records.length&&!Object.values(workspaces).some(v=>norm(v.path)===norm(target)))throw Error('配置中没有找到原工作目录');
  const ids=records.map(([id])=>id);
  if(records.length && Object.entries(workspaces).some(([id,v])=>!ids.includes(id)&&norm(v.path)===norm(target)))
    throw Error('目标目录已注册为另一个工作区，停止合并');
  const copies=[];
  for(const source of listFiles(from)) {
    const dest=path.join(target,path.relative(from,source));
    if(!inside(dest,target))throw Error('文件路径超出目标工作目录');
    // Reject a junction in the target tree rather than writing through it.
    for(let p=dest;inside(p,target);p=path.dirname(p)) {
      if(fs.existsSync(p)&&fs.lstatSync(p).isSymbolicLink())throw Error('目标路径包含链接: '+p);
      if(p===path.dirname(p))break;
    }
    if(fs.existsSync(dest)) {
      if(!fs.statSync(dest).isFile()||hash(source)!==hash(dest))throw Error('同名文件内容不同，保留两边并停止迁移: '+dest);
    } else copies.push({source,dest});
  }
  const oldSessions=path.join(home,'sessions',projectKey(from));
  const newSessions=path.join(home,'sessions',projectKey(target));
  const sessions=records.length?listFiles(oldSessions).map(source=>({source,
    relative:path.relative(oldSessions,source),...relocateLog(source,from,target)})):[];
  if(sessions.length&&fs.existsSync(newSessions))throw Error('目标目录已有会话存储，停止合并: '+newSessions);
  return {home,from,target,file,text,data,records,copies,sessions,oldSessions,newSessions,already:!records.length};
}
export function migrateWorkspace(options) {
  const plan=migrationPlan(options);
  if(plan.already)return {already:true,target:plan.target,copied:0};
  const backup=path.join(plan.target,'_migrate','rc5-'+new Date().toISOString().replace(/[:.]/g,'-'));
  fs.mkdirSync(backup,{recursive:true});
  fs.writeFileSync(path.join(backup,'workspace.json'),plan.text);
  const created=[];
  const tmp=plan.file+'.rc5-'+process.pid+'.tmp';
  const sessionBackup=path.join(plan.home,'dsh-purge-rc5','workspace-backups',path.basename(backup),'sessions');
  let sessionsPrepared=false,sessionsMoved=false;
  try {
    for(const {source,dest} of plan.copies) {
      fs.mkdirSync(path.dirname(dest),{recursive:true});
      fs.copyFileSync(source,dest,fs.constants.COPYFILE_EXCL);created.push(dest);
      if(hash(source)!==hash(dest))throw Error('复制校验失败: '+dest);
    }
    // Detect another process changing workspace registrations since planning.
    if(fs.readFileSync(plan.file,'utf8').replace(/^\uFEFF/,'')!==plan.text)throw Error('工作区配置已变化，停止迁移');
    if(plan.sessions.length) {
      for(const item of plan.sessions)if(hash(item.source)!==item.originalHash)throw Error('会话仍在写入，请退出 DeepSeek 后重试');
      fs.mkdirSync(plan.newSessions,{recursive:false});sessionsPrepared=true;
      for(const item of plan.sessions) {
        const dest=path.join(plan.newSessions,item.relative);
        if(!inside(dest,plan.newSessions))throw Error('会话路径超出工作区');
        fs.mkdirSync(path.dirname(dest),{recursive:true});fs.writeFileSync(dest,item.data,{flag:'wx'});
      }
      fs.mkdirSync(path.dirname(sessionBackup),{recursive:true});
      fs.renameSync(plan.oldSessions,sessionBackup);sessionsMoved=true;
    }
    for(const [,record] of plan.records) {
      record.path=plan.target;record.title=path.basename(plan.target);record.updatedAt=new Date().toISOString();
    }
    fs.writeFileSync(tmp,JSON.stringify(plan.data,null,2)+'\n',{flag:'wx'});
    fs.renameSync(tmp,plan.file);
  } catch(error) {
    if(fs.existsSync(tmp))fs.unlinkSync(tmp);
    if(sessionsMoved)fs.renameSync(sessionBackup,plan.oldSessions);
    if(sessionsPrepared&&inside(plan.newSessions,path.join(plan.home,'sessions')))fs.rmSync(plan.newSessions,{recursive:true});
    for(const fp of created.reverse())if(inside(fp,plan.target))fs.unlinkSync(fp);
    throw error;
  }
  return {already:false,target:plan.target,copied:created.length,sessions:plan.sessions.length,backup,
    sessionBackup:plan.sessions.length?sessionBackup:undefined,workspaceIds:plan.records.map(([id])=>id)};
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)) {
  const args=process.argv.slice(2),arg=(key,fallback)=>{const i=args.indexOf(key);return i<0?fallback:args[i+1];};
  const options={home:arg('--home',path.join(os.homedir(),'.dsh')),
    from:arg('--from',path.join(os.homedir(),'Documents/deepseek-harness/default-workspace')),
    target:arg('--target','F:/AI/dsh')};
  try {
    const result=args.includes('--check')?migrationPlan(options):migrateWorkspace(options);
    console.log(JSON.stringify(args.includes('--check')?{ok:true,canMigrate:true,copies:result.copies.length,sessions:result.sessions.length,already:result.already}: {ok:true,...result}));
  } catch(e) {console.error(e.message);process.exitCode=1;}
}
