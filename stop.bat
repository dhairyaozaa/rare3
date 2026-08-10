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

REM ---- 2. Kill processes on port 5173 (frontend) ----------------
echo   Killing frontend processes on port 5173...
for /f "tokens=5" %%P in ('netstat -ano ^| findstr /c:":5173 " ^| findstr "LISTENING"') do (
    taskkill /F /PID %%P >nul 2>&1
)

REM ---- 3. Kill all Python/uvicorn processes ----------------------
echo   Killing all Python processes...
taskkill /IM python.exe /F >nul 2>&1
taskkill /IM python3.exe /F >nul 2>&1
taskkill /IM py.exe /F >nul 2>&1

REM ---- 4. Kill all Node.js processes -----------------------------
echo   Killing all Node.js processes...
taskkill /IM node.exe /F >nul 2>&1

REM ---- 5. Kill ngrok if running ----------------------------------
echo   Killing ngrok...
taskkill /IM ngrok.exe /F >nul 2>&1

REM ---- 6. Kill the named CMD windows from start.bat --------------
echo   Closing Rare3 server windows...

REM Kill CMD windows with "Rare3 Backend" in the title
for /f "tokens=2" %%P in ('tasklist /FI "IMAGENAME eq cmd.exe" /V /FO CSV 2^>nul ^| findstr /i "Rare3 Backend"') do (
    taskkill /F /PID %%P >nul 2>&1
)

REM Kill CMD windows with "Rare3 Frontend" in the title
for /f "tokens=2" %%P in ('tasklist /FI "IMAGENAME eq cmd.exe" /V /FO CSV 2^>nul ^| findstr /i "Rare3 Frontend"') do (
    taskkill /F /PID %%P >nul 2>&1
)

REM Also try killing by window title using taskkill
taskkill /FI "WINDOWTITLE eq Rare3 Backend*" /F >nul 2>&1
taskkill /FI "WINDOWTITLE eq Rare3 Frontend*" /F >nul 2>&1

REM ---- 7. Double-check by killing any remaining processes --------
echo   Final cleanup...

REM Kill any process still using ports 8000 or 5173
for /f "tokens=5" %%P in ('netstat -ano ^| findstr /c:":8000 " ^| findstr "LISTENING"') do (
    taskkill /F /PID %%P >nul 2>&1
)
for /f "tokens=5" %%P in ('netstat -ano ^| findstr /c:":5173 " ^| findstr "LISTENING"') do (
    taskkill /F /PID %%P >nul 2>&1
)

echo.
echo   ==========================================================
echo     ALL servers and windows stopped!
echo   ==========================================================
echo.
echo   If any windows are still open, close them manually.
echo.
timeout /t 3 /nobreak >nul
exit
