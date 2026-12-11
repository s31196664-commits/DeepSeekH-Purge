$ErrorActionPreference = 'Stop'
[Console]::OutputEncoding = New-Object System.Text.UTF8Encoding($false)
function Resolve-DshExe([string]$Selected) {
    if ($Selected) { return (Resolve-Path -LiteralPath $Selected -ErrorAction Stop).Path }
    $candidates = New-Object 'System.Collections.Generic.List[string]'
    if ($env:DSH_DESKTOP_INSTALL) { $candidates.Add((Join-Path $env:DSH_DESKTOP_INSTALL 'DeepSeek Harness.exe')) }
    $desktop = [Environment]::GetFolderPath('Desktop')
    $link = Join-Path $desktop 'DeepSeek Harness.lnk'
    if (Test-Path -LiteralPath $link) {
        try { $shell = New-Object -ComObject WScript.Shell; $candidates.Add($shell.CreateShortcut($link).TargetPath) } catch {}
    }
    foreach ($base in @($env:LOCALAPPDATA, (Join-Path $env:LOCALAPPDATA 'Programs'), $env:ProgramFiles, ${env:ProgramFiles(x86)})) {
        if (-not $base) { continue }
        foreach ($name in @('DeepSeek Harness', 'DeepSeekH', 'DeepSeek')) { $candidates.Add((Join-Path (Join-Path $base $name) 'DeepSeek Harness.exe')) }
    }
    foreach ($drive in @(Get-PSDrive -PSProvider FileSystem | Where-Object { $_.Name.Length -eq 1 })) {
        foreach ($name in @('DeepSeekH', 'DeepSeek Harness', 'DeepSeek')) { $candidates.Add((Join-Path (Join-Path $drive.Root $name) 'DeepSeek Harness.exe')) }
    }
    $found = @($candidates | Where-Object { $_ -and (Test-Path -LiteralPath $_ -PathType Leaf) } | Select-Object -Unique)
    if ($found.Count -eq 1) { return $found[0] }
    Add-Type -AssemblyName System.Windows.Forms
    $dialog = New-Object System.Windows.Forms.OpenFileDialog
    $dialog.Title = 'Select DeepSeek Harness.exe'
    $dialog.Filter = 'DeepSeek Harness|DeepSeek Harness.exe'
    if ($found.Count -gt 0) { $dialog.InitialDirectory = Split-Path -Parent $found[0] }
    if ($dialog.ShowDialog() -ne [System.Windows.Forms.DialogResult]::OK) { throw 'Cancelled. No changes made.' }
    return $dialog.FileName
}
function Resolve-DshHome([string]$Selected, [string]$ExePath) {
    if ($Selected) { return [IO.Path]::GetFullPath($Selected) }
    if ($env:DSH_HOME) { return [IO.Path]::GetFullPath($env:DSH_HOME) }
    $portable = Join-Path (Split-Path -Parent $ExePath) '.dsh'
    if (Test-Path -LiteralPath (Join-Path $portable 'profiles\desktop\package.json')) { return $portable }
    return (Join-Path $env:USERPROFILE '.dsh')
}
function Resolve-DshNode([string]$ExePath, [string]$Selected) {
    if ($Selected) { return (Resolve-Path -LiteralPath $Selected).Path }
    $bundled = Join-Path (Split-Path -Parent $ExePath) 'resources\runtime\primary-runtime\dependencies\node\bin\node.exe'
    if (Test-Path -LiteralPath $bundled) { return $bundled }
    $node = Get-Command node.exe -ErrorAction SilentlyContinue
    if ($node) { return $node.Source }
    throw 'Node.js 24+ was not found. Specify -NodePath or repair the DeepSeek installation.'
}
function Assert-DshClosed {
    param([string]$SelectedExe = $ExePath)
    $running = @(Get-Process -Name 'DeepSeek Harness' -ErrorAction SilentlyContinue)
    if ($SelectedExe) {
        $selectedFull = [IO.Path]::GetFullPath($SelectedExe)
        $running = @($running | Where-Object { -not $_.Path -or $_.Path -ieq $selectedFull })
    }
    if ($running.Count -gt 0) {
        throw 'Exit DeepSeek Harness completely before installing, restoring, or migrating.'
    }
}
function Invoke-DshNode([string]$NodePath, [string[]]$Arguments) {
    & $NodePath @Arguments
    if ($LASTEXITCODE -ne 0) { throw "Operation failed (exit $LASTEXITCODE). See the error above." }
}
