param([string]$ExePath,[string]$DshHome,[string]$NodePath)
$ErrorActionPreference='Stop'
. (Join-Path $PSScriptRoot 'Common.ps1')
$ExePath=Resolve-DshExe $ExePath
$DshHome=Resolve-DshHome $DshHome $ExePath
$NodePath=Resolve-DshNode $ExePath $NodePath
Assert-DshClosed
Invoke-DshNode $NodePath @((Join-Path $PSScriptRoot 'engine.mjs'),'recover','--exe',$ExePath,'--home',$DshHome)
