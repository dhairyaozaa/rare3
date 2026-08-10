@echo off
setlocal
title Rare3 - Stop servers
color 0C
chcp 65001 >nul

cd /d "%~dp0"

echo.
echo   ==========================================================
echo     R A R E 3   -   stop servers
echo   ==========================================================
echo.

echo   Stopping backend and ngrok...

REM Kill ngrok first
taskkill /IM ngrok.exe /F >nul 2>&1

REM Kill processes on port 8000 (backend)
for /f "tokens=5" %%P in ('netstat -ano ^| findstr /c:":8000 " ^| findstr "LISTENING"') do (
    taskkill /F /PID %%P >nul 2>&1
)

REM Kill any Python uvicorn processes
wmic process where "commandline like '%%uvicorn%%'" delete >nul 2>&1

echo.
echo   All servers stopped!
echo   Your GitHub Pages site will stop working until you run start.bat again.
echo.
pause
