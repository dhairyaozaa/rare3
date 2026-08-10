@echo off
setlocal
title Rare3 - Local Development
color 0B
chcp 65001 >nul

cd /d "%~dp0"
set "ROOT=%~dp0"

echo.
echo   ==========================================================
echo      R A R E 3   -   Local Development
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

REM ---- 2. Check Node ---------------------------------------------
where node >nul 2>&1
if errorlevel 1 (
  echo   [ERROR] Node.js was not found on this machine.
  pause
  exit /b 1
)
echo   [OK] Node.js found

REM ---- 3. Backend virtual environment ---------------------------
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

REM ---- 4. Backend .env -------------------------------------------
if not exist "%ROOT%backend\.env" (
  if exist "%ROOT%backend\.env.example" (
    copy /y "%ROOT%backend\.env.example" "%ROOT%backend\.env" >nul
    echo   Created backend\.env from .env.example
  )
)

REM ---- 5. Frontend dependencies ----------------------------------
if not exist "%ROOT%frontend\node_modules" (
  echo   Installing frontend dependencies...
  pushd "%ROOT%frontend"
  call npm install --no-audit --no-fund
  popd
)

REM ---- 6. Seed the database if needed ----------------------------
if not exist "%ROOT%backend\rare3.db" (
  echo   Seeding the database...
  cd /d "%ROOT%backend"
  "%VPY%" -m app.seed
  cd /d "%ROOT%"
)

REM ---- 7. Start backend (port 8000) ------------------------------
echo.
echo   Starting backend on http://localhost:8000 ...
start "Rare3 Backend" cmd /k "cd /d %ROOT%backend & %VPY% -m uvicorn app.main:app --host 127.0.0.1 --port 8000 --reload"

REM ---- 8. Start frontend (port 5173) -----------------------------
echo   Starting frontend on http://localhost:5173 ...
start "Rare3 Frontend" cmd /k "cd /d %ROOT%frontend & npm run dev"

REM ---- 9. Wait for servers to start ------------------------------
echo.
echo   Waiting for servers to start...
timeout /t 5 /nobreak >nul

echo.
echo   ===========================================================
echo     Rare3 is ready for local development!
echo.
echo     Frontend: http://localhost:5173
echo     Backend:  http://localhost:8000
echo     API docs: http://localhost:8000/docs
echo     Admin:    admin@rare3.com / admin123
echo   ===========================================================
echo.
echo   For production, deploy the backend to Render and update
echo   the VITE_API_URL in .github/workflows/deploy.yml
echo.
echo   Close server windows or run stop.bat to stop.
echo.
pause
