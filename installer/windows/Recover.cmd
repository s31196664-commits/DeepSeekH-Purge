@echo off
if not exist "%~dp0Recover.ps1" (
  echo Extract the complete Windows ZIP first.
  pause
  exit /b 1
)
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0Recover.ps1" %*
set "dsh_rc=%errorlevel%"
pause
exit /b %dsh_rc%
