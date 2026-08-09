@echo off
setlocal
title Rare3 - Stop servers
color 0C
chcp 65001 >nul

REM ================================================================
REM  Rare3 - stop servers
REM
REM  Double-click this file to stop the backend API (port 8000),
REM  the storefront (port 5173) and the ngrok tunnel started by
REM  start.bat. It works even if the launcher window is closed.
REM ================================================================

cd /d "%~dp0"

echo.
echo   ==========================================================
echo     R A R E 3   -   stop servers
echo   ==========================================================
echo.

echo   Stopping servers on ports 8000 and 5173 ...
for /f "tokens=5" %%P in ('netstat -ano ^| findstr /c:":8000 " ^| findstr "LISTENING"') do taskkill /F /PID %%P >nul 2>&1
for /f "tokens=5" %%P in ('netstat -ano ^| findstr /c:":5173 " ^| findstr "LISTENING"') do taskkill /F /PID %%P >nul 2>&1

REM Kill the ngrok tunnel if it is running (kills ALL ngrok.exe processes)
taskkill /IM ngrok.exe /F >nul 2>&1

REM Also kill any remaining Node.js processes that might be running the frontend
for /f "tokens=2" %%P in ('tasklist ^| findstr /i "node.exe"') do taskkill /F /PID %%P >nul 2>&1

REM Kill any Python processes (backend server uses uvicorn)
taskkill /IM python.exe /F >nul 2>&1

netstat -ano | findstr /c:":8000 " /c:":5173 " | findstr "LISTENING" >nul 2>&1
if errorlevel 1 (
  echo   All servers stopped - you can close the server windows.
) else (
  echo   Some servers are still running - close their windows or run this again.
)

echo.
pause
exit /b 0
