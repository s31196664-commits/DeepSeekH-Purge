param([string]$ExePath, [string]$DshHome, [string]$NodePath)
$ErrorActionPreference = 'Stop'
. (Join-Path $PSScriptRoot 'Common.ps1')
Assert-DshClosed
$ExePath = Resolve-DshExe $ExePath
$DshHome = Resolve-DshHome $DshHome $ExePath
$NodePath = Resolve-DshNode $ExePath $NodePath
Invoke-DshNode $NodePath @((Join-Path $PSScriptRoot 'engine.mjs'),'restore','--exe',$ExePath,'--home',$DshHome)
Write-Host 'Host and plugin restored. Workspace paths were not changed by restore.'
