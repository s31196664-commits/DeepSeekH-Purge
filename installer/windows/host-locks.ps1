param([string]$Path)
$ErrorActionPreference='Stop'
[Console]::OutputEncoding=New-Object System.Text.UTF8Encoding($false)
if(-not (Test-Path -LiteralPath $Path -PathType Leaf)){exit 0}
for($attempt=0;$attempt -lt 5;$attempt++){
 try {$stream=[IO.File]::Open($Path,[IO.FileMode]::Open,[IO.FileAccess]::Read,[IO.FileShare]::None);$stream.Dispose();exit 0}
 catch {if($attempt -lt 4){Start-Sleep -Milliseconds 250}}
}
Write-Output 'app.asar is locked. Exit the listed application(s), then retry; no installation changes have been made.'
Add-Type @'
using System;
using System.Text;
using System.Runtime.InteropServices;
public static class FileLockOwners {
 [StructLayout(LayoutKind.Sequential)] public struct UniqueProcess { public uint id; public System.Runtime.InteropServices.ComTypes.FILETIME started; }
 [StructLayout(LayoutKind.Sequential,CharSet=CharSet.Unicode)] public struct ProcessInfo {
  public UniqueProcess process;
  [MarshalAs(UnmanagedType.ByValTStr,SizeConst=256)] public string appName;
  [MarshalAs(UnmanagedType.ByValTStr,SizeConst=64)] public string serviceName;
  public uint appType, status, session;
  [MarshalAs(UnmanagedType.Bool)] public bool restartable;
 }
 [DllImport("rstrtmgr.dll",CharSet=CharSet.Unicode)] public static extern uint RmStartSession(out uint handle,uint flags,StringBuilder key);
 [DllImport("rstrtmgr.dll",CharSet=CharSet.Unicode)] public static extern uint RmRegisterResources(uint handle,uint files,string[] paths,uint processes,UniqueProcess[] apps,uint services,string[] names);
 [DllImport("rstrtmgr.dll")] public static extern uint RmGetList(uint handle,out uint needed,ref uint count,[In,Out] ProcessInfo[] processes,ref uint reason);
 [DllImport("rstrtmgr.dll")] public static extern uint RmEndSession(uint handle);
}
'@
[uint32]$handle=0
$result=[FileLockOwners]::RmStartSession([ref]$handle,0,(New-Object Text.StringBuilder 33))
if($result -ne 0){throw "RmStartSession: $result"}
try {
 $result=[FileLockOwners]::RmRegisterResources($handle,1,@($Path),0,$null,0,$null)
 if($result -ne 0){throw "RmRegisterResources: $result"}
 [uint32]$needed=0;[uint32]$count=0;[uint32]$reason=0
 $result=[FileLockOwners]::RmGetList($handle,[ref]$needed,[ref]$count,$null,[ref]$reason)
 if($result -ne 0 -and $result -ne 234){throw "RmGetList: $result"}
 if($needed -eq 0){Write-Output 'Lock owner unavailable; another process or scanner still holds this file.';exit 1}
 $items=New-Object 'FileLockOwners+ProcessInfo[]' $needed
 $count=$needed
 $result=[FileLockOwners]::RmGetList($handle,[ref]$needed,[ref]$count,$items,[ref]$reason)
 if($result -ne 0){throw "RmGetList: $result"}
 foreach($item in $items | Select-Object -First $count){
  $process=Get-CimInstance Win32_Process -Filter ('ProcessId='+$item.process.id)
  Write-Output ('Lock owner: '+$item.appName+'; PID='+$item.process.id+'; '+$process.ExecutablePath)
 }
} finally {[FileLockOwners]::RmEndSession($handle)|Out-Null}
exit 1
