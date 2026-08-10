@echo off
setlocal
title Rare3 - Start Backend + Ngrok
color 0B
chcp 65001 >nul

cd /d "%~dp0"
set "ROOT=%~dp0"

echo.
echo   ==========================================================
echo      R A R E 3   -   Start Backend + Ngrok
echo      Frontend: https://dhairyaozaa.github.io/rare3/
echo   ==========================================================
echo.

REM ---- 1. Check Python -------------------------------------------
set "PY="
where python >nul 2>&1 && set "PY=python"
if not defined PY (
  where py >nul 2>&1 && set "PY=py -3"
)
if not defined PY (
  echo   [ERROR] Python was not found on this machine.
  echo   Install Python 3.11+ from https://www.python.org/downloads/
  pause
  exit /b 1
)
echo   [OK] Python found

REM ---- 2. Backend virtual environment ---------------------------
set "VPY=%ROOT%backend\.venv\Scripts\python.exe"
if not exist "%VPY%" (
  echo   Creating Python virtual environment...
  "%PY%" -m venv "%ROOT%backend\.venv"
  if errorlevel 1 (
    echo   [ERROR] Could not create the virtual environment.
    pause
    exit /b 1
  )
)

echo   Installing backend dependencies...
"%VPY%" -m pip install -q --disable-pip-version-check -r "%ROOT%backend\requirements.txt"
if errorlevel 1 (
  echo   [ERROR] Backend dependency installation failed.
  pause
  exit /b 1
)

REM ---- 3. Backend .env -------------------------------------------
if not exist "%ROOT%backend\.env" (
  if exist "%ROOT%backend\.env.example" (
    copy /y "%ROOT%backend\.env.example" "%ROOT%backend\.env" >nul
    echo   Created backend\.env from .env.example
  )
)

REM ---- 4. Seed the database if needed ----------------------------
if not exist "%ROOT%backend\rare3.db" (
  echo   Seeding the database...
  cd /d "%ROOT%backend"
  "%VPY%" -m app.seed
  cd /d "%ROOT%"
)

REM ---- 5. Start backend (port 8000) ------------------------------
echo.
echo   Starting backend API on http://localhost:8000 ...
start "Rare3 Backend" cmd /k "cd /d %ROOT%backend & %VPY% -m uvicorn app.main:app --host 0.0.0.0 --port 8000 --reload"

REM ---- 6. Wait for backend to start ------------------------------
echo.
echo   Waiting for backend to start...
timeout /t 5 /nobreak >nul

REM ---- 7. Start ngrok tunnel -------------------------------------
set "NGROK_DOMAIN=https://quench-preteen-catalyze.ngrok-free.dev"

where ngrok >nul 2>&1
if errorlevel 1 (
  echo.
  echo   [WARNING] ngrok not installed!
  echo   Install from https://ngrok.com/download
  echo   The GitHub Pages site needs this tunnel to connect to your API.
) else (
  echo.
  echo   Starting ngrok tunnel to port 8000...
  echo   This connects the GitHub Pages frontend to your local API.
  start "Rare3 ngrok" cmd /k "ngrok http 8000 --url=%NGROK_DOMAIN%"
  timeout /t 5 /nobreak >nul
  echo   ngrok tunnel active at: %NGROK_DOMAIN%
)

echo.
echo   ===========================================================
echo     Rare3 is ready!
echo.
echo     Your live site:
echo       https://dhairyaozaa.github.io/rare3/
echo.
echo     Backend API (via ngrok):
echo       %NGROK_DOMAIN%
echo       %NGROK_DOMAIN%/docs  (API documentation)
echo.
echo     Local backend: http://localhost:8000
echo     Admin login: admin@rare3.com / admin123
echo   ===========================================================
echo.
echo   Keep this window open while using the site.
echo   Close server windows or run stop.bat to stop.
echo.
pause
