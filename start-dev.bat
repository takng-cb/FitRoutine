@echo off
chcp 65001 >nul
cd /d "%~dp0"
title FitRoutine dev server
echo ==========================================
echo  FitRoutine dev server
echo  Needs the devclient build of FR Dev ^(see CLAUDE.md^). Scan the QR code with it.
echo  Close this window to stop.
echo ==========================================
echo.
if not exist "node_modules\.bin\expo.cmd" (
  echo [setup] npm ci  ^(first time only, 1-5 min^)
  call npm ci
  if errorlevel 1 goto :err
)
call npx expo start --dev-client
goto :end
:err
echo.
echo FAILED. Copy the message above and send it to Claude.
:end
pause
