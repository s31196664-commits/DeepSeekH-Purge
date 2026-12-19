@echo off
if not exist "%~dp0Install.ps1" (
  echo Incomplete package. Extract the entire Windows ZIP first.
  pause
  exit /b 1
)
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0Install.ps1" -CheckOnly %*
set "dsh_rc=%errorlevel%"
pause
exit /b %dsh_rc%
