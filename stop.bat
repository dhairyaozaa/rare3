@echo off
setlocal
title Rare3 - Stop ALL servers and windows
color 0C
chcp 65001 >nul

cd /d "%~dp0"

echo.
echo   ==========================================================
echo     R A R E 3   -   stopping everything
echo   ==========================================================
echo.

REM ---- 1. Kill processes on port 8000 (backend) ----------------
echo   Killing backend processes on port 8000...
for /f "tokens=5" %%P in ('netstat -ano ^| findstr /c:":8000 " ^| findstr "LISTENING"') do (
    taskkill /F /PID %%P >nul 2>&1
)

REM ---- 2. Kill all Python/uvicorn processes ----------------------
echo   Killing all Python processes...
taskkill /IM python.exe /F >nul 2>&1
taskkill /IM python3.exe /F >nul 2>&1
taskkill /IM py.exe /F >nul 2>&1

REM ---- 3. Kill cloudflared ---------------------------------------
echo   Killing Cloudflare tunnel...
taskkill /IM cloudflared.exe /F >nul 2>&1

REM ---- 4. Kill ngrok (if still running) --------------------------
echo   Killing ngrok (if running)...
taskkill /IM ngrok.exe /F >nul 2>&1

REM ---- 5. Kill the named CMD windows from start.bat --------------
echo   Closing Rare3 server windows...

REM Kill CMD windows with "Rare3 Backend" in the title
taskkill /FI "WINDOWTITLE eq Rare3 Backend*" /F >nul 2>&1

REM Kill CMD windows with "Rare3 Cloudflare Tunnel" in the title
taskkill /FI "WINDOWTITLE eq Rare3 Cloudflare Tunnel*" /F >nul 2>&1

REM Kill any remaining Node.js processes
taskkill /IM node.exe /F >nul 2>&1

REM ---- 6. Final cleanup ------------------------------------------
echo   Final cleanup...

REM Kill any process still using port 8000
for /f "tokens=5" %%P in ('netstat -ano ^| findstr /c:":8000 " ^| findstr "LISTENING"') do (
    taskkill /F /PID %%P >nul 2>&1
)

echo.
echo   ==========================================================
echo     ALL servers and windows stopped!
echo   ==========================================================
echo.
timeout /t 3 /nobreak >nul
exit
