@echo off
if not exist "%~dp0Restore.ps1" (
  echo Incomplete package. Extract the entire dsh-purge-1.1.78-rc5.3-windows.zip first.
  pause
  exit /b 1
)
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0Restore.ps1" %*
set "dsh_rc=%errorlevel%"
pause
exit /b %dsh_rc%
