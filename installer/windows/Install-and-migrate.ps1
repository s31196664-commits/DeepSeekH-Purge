param([string]$ExePath,[string]$DshHome,[string]$NodePath,[string]$Target='F:\AI\dsh')
$ErrorActionPreference='Stop'
. (Join-Path $PSScriptRoot 'Common.ps1')
Assert-DshClosed
$ExePath=Resolve-DshExe $ExePath
$DshHome=Resolve-DshHome $DshHome $ExePath
$NodePath=Resolve-DshNode $ExePath $NodePath
$common=@{ExePath=$ExePath;DshHome=$DshHome;NodePath=$NodePath}
& (Join-Path $PSScriptRoot 'Migrate-workspace.ps1') @common -Target $Target -CheckOnly
& (Join-Path $PSScriptRoot 'Install.ps1') @common
& (Join-Path $PSScriptRoot 'Migrate-workspace.ps1') @common -Target $Target
$targetFull=[IO.Path]::GetFullPath($Target)
$source=[IO.Path]::GetFullPath((Join-Path $targetFull 'deepseek-purge'))
if (-not $source.StartsWith($targetFull.TrimEnd('\')+'\',[StringComparison]::OrdinalIgnoreCase)) { throw 'Invalid source directory' }
if (Test-Path -LiteralPath $source) {
    $backupRoot=Join-Path $targetFull '_migrate'
    New-Item -ItemType Directory -Path $backupRoot -Force | Out-Null
    $backup=[IO.Path]::GetFullPath((Join-Path $backupRoot ('deepseek-purge-'+(Get-Date -Format 'yyyyMMdd-HHmmss-ffff'))))
    if (-not $backup.StartsWith($targetFull.TrimEnd('\')+'\',[StringComparison]::OrdinalIgnoreCase)) { throw 'Invalid backup directory' }
    Move-Item -LiteralPath $source -Destination $backup
}
Copy-Item -LiteralPath (Join-Path $DshHome 'profiles\desktop\node_modules\dsh-purge') -Destination $source -Recurse
Write-Host "Workspace: $Target"
Write-Host "Source: $source"
