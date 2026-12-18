@echo off
cd /d "%~dp0"
title Mandal Pipeline
where node >nul 2>nul
if errorlevel 1 (
  echo Node.js nahi mila. https://nodejs.org se LTS version install karo.
  pause
  exit /b 1
)
echo [1/3] Packages check ho rahe hain...
call npm install --no-audit --no-fund
if errorlevel 1 goto failed
echo [2/3] App build ho raha hai...
call npm run build
if errorlevel 1 goto failed
echo [3/3] App shuru ho raha hai. Is window ko band mat karna.
echo XAMPP Control Panel me MySQL "Start" hona chahiye.
start "" /b cmd /c "ping -n 5 127.0.0.1 >nul & start http://localhost:3000"
call npm start
pause
exit /b 0
:failed
echo.
echo Upar error aaya hai. Uska screenshot bhejo.
pause
exit /b 1
