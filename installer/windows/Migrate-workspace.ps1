param([string]$ExePath, [string]$DshHome, [string]$NodePath,
 [string]$From = (Join-Path $env:USERPROFILE 'Documents\deepseek-harness\default-workspace'),
 [string]$Target = 'F:\AI\dsh', [switch]$CheckOnly)
$ErrorActionPreference = 'Stop'
. (Join-Path $PSScriptRoot 'Common.ps1')
$ExePath = Resolve-DshExe $ExePath
$DshHome = Resolve-DshHome $DshHome $ExePath
$NodePath = Resolve-DshNode $ExePath $NodePath
if (-not $CheckOnly) { Assert-DshClosed }
$params = @((Join-Path $PSScriptRoot 'migrate-workspace.mjs'),'--home',$DshHome,'--from',$From,'--target',$Target)
if ($CheckOnly) { $params += '--check' }
Invoke-DshNode $NodePath $params
