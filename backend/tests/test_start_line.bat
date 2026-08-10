@echo off
setlocal
cd /d "C:\Users\admin\Desktop\rare3"
set "CF=%CD%\cloudflared.exe"
set "CFLOG=%CD%\cloudflared.log"
if exist "%CFLOG%" del "%CFLOG%" >nul 2>&1
echo Starting tunnel with: %CF%
start "Rare3 Cloudflare Tunnel Test" cmd /k ""%CF%" tunnel --url http://localhost:8000 --no-autoupdate --logfile "%CFLOG%""
echo Waiting 10 seconds...
timeout /t 10 /nobreak >nul
echo --- log content ---
type "%CFLOG%"
echo --- done ---
