param([string]$ExePath, [string]$DshHome, [string]$NodePath, [switch]$CheckOnly)
$ErrorActionPreference = 'Stop'
foreach ($name in @('Common.ps1','engine.mjs','host-locks.ps1','payload\dsh-purge.tgz')) {
    if (-not (Test-Path -LiteralPath (Join-Path $PSScriptRoot $name))) { throw "Incomplete package: $name. Extract the entire Windows ZIP first." }
}
. (Join-Path $PSScriptRoot 'Common.ps1')
$ExePath = Resolve-DshExe $ExePath
$DshHome = Resolve-DshHome $DshHome $ExePath
$NodePath = Resolve-DshNode $ExePath $NodePath
$mode = 'probe'
if (-not $CheckOnly) { Assert-DshClosed; $mode = 'install' }
Invoke-DshNode $NodePath @((Join-Path $PSScriptRoot 'engine.mjs'),$mode,'--exe',$ExePath,'--home',$DshHome)
if (-not $CheckOnly) { Write-Host 'Installed. Open DeepSeek Harness. To change the workspace, run Switch-workspace.cmd.' }
