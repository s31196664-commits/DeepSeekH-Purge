@echo off
if not exist "%~dp0Install-and-migrate.ps1" (
  echo Extract the complete Windows ZIP first.
  pause
  exit /b 1
)
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0Install-and-migrate.ps1" %*
set "dsh_rc=%errorlevel%"
pause
exit /b %dsh_rc%
