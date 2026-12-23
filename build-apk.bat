@echo off
chcp 65001 >nul
cd /d "%~dp0"
echo ==========================================
echo  FitRoutine APK build
echo ==========================================
echo.
echo [1/4] npm install
call npm install
if errorlevel 1 goto :err
echo.
echo [2/4] eas-cli
call npm install -g eas-cli
if errorlevel 1 goto :err
echo.
echo [3/4] Expo login  ^(enter your Expo account^)
call npx eas whoami || call npx eas login
if errorlevel 1 goto :err
echo.
echo [4/4] build development APK  ^(cloud build, 10-20 min^)
call npx eas build -p android --profile development
if errorlevel 1 goto :err
echo.
echo Done. Open the URL above to download the APK.
goto :end
:err
echo.
echo FAILED. Copy the message above and send it to Claude.
:end
pause
