@echo off
setlocal
title Rare3 - One-click launcher
color 0B
chcp 65001 >nul

REM ================================================================
REM  Rare3 - one-click launcher
REM
REM  Double-click this file and it will:
REM    1. Check Python + Node are installed
REM    2. Create the backend virtual environment (first run only)
REM    3. Install backend + frontend dependencies (first run only)
REM    4. Create backend\.env and seed the database if missing
REM    5. Start the backend API  (port 8000)  in its own window
REM    6. Start the storefront   (port 5173)  in its own window
REM    7. Start ngrok tunnels for the API + storefront (if ngrok is installed)
REM    8. Open the browser and show demo logins
REM
REM  Press  S + Enter  in this window to stop the servers and ngrok.
REM  Closing the server / ngrok windows also stops them.
REM ================================================================

cd /d "%~dp0"
set "ROOT=%~dp0"

echo.
echo   ==========================================================
echo      R A R E 3   -   one-click launcher
echo      Rare by design. Renewable by nature.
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
  echo   and tick "Add python.exe to PATH" during setup, then retry.
  pause
  exit /b 1
)
"%PY%" --version

REM ---- 2. Check Node ---------------------------------------------
where node >nul 2>&1
if errorlevel 1 (
  echo   [ERROR] Node.js was not found on this machine.
  echo   Install Node.js 20+ from https://nodejs.org/ then retry.
  pause
  exit /b 1
)
node --version

REM ---- 2b. Check curl (used to wait for servers) -----------------
set "CURL=curl"
where curl >nul 2>&1
if errorlevel 1 (
  set "CURL="
  echo   [WARN] curl not found - server wait will use fixed delays.
)

REM ---- 3. Backend virtual environment ---------------------------
set "VPY=%ROOT%backend\.venv\Scripts\python.exe"
if not exist "%VPY%" (
  echo.
  echo   Creating Python virtual environment - first run only
  "%PY%" -m venv "%ROOT%backend\.venv"
  if errorlevel 1 (
    echo   [ERROR] Could not create the virtual environment.
    pause
    exit /b 1
  )
)

echo.
echo   Installing backend dependencies (first run takes a few minutes)...
"%VPY%" -m pip install -q --disable-pip-version-check -r "%ROOT%backend\requirements.txt"
if errorlevel 1 (
  echo   [ERROR] Backend dependency installation failed.
  pause
  exit /b 1
)

REM ---- 4. Backend .env -------------------------------------------
if not exist "%ROOT%backend\.env" (
  copy /y "%ROOT%backend\.env.example" "%ROOT%backend\.env" >nul
  echo   Created backend\.env from .env.example - defaults are fine for dev.
)

REM ---- 5. Frontend dependencies ----------------------------------
if not exist "%ROOT%frontend\node_modules" (
  echo.
  echo   Installing frontend dependencies - first run takes a few minutes...
  pushd "%ROOT%frontend"
  call npm install --no-audit --no-fund
  if errorlevel 1 (
    echo   [ERROR] Frontend dependency installation failed.
    pause
    exit /b 1
  )
  popd
)

REM ---- 6. Seed the database --------------------------------------
if not exist "%ROOT%backend\rare3.db" (
  echo.
  echo   Seeding the database with base users and coupons - catalog is admin-managed...
  cd /d "%ROOT%backend"
  "%VPY%" -m app.seed
)

REM ---- 7. Start backend (port 8000) ------------------------------
echo.
call :ping http://localhost:8000/health
if not errorlevel 1 (
  echo   Backend already running on http://localhost:8000 - skipping.
) else (
  echo   Starting backend on http://localhost:8000 ...
  start /b "Rare3 Backend (API :8000)" cmd /c "chcp 65001 >nul & cd /d %ROOT%backend & %VPY% -m uvicorn app.main:app --host 127.0.0.1 --port 8000"
)

REM ---- 8. Start frontend (port 5173) -----------------------------
call :ping http://localhost:5173/
if not errorlevel 1 (
  echo   Frontend already running on http://localhost:5173 - skipping.
) else (
  echo   Starting frontend on http://localhost:5173 ...
  start /b "Rare3 Frontend (store :5173)" cmd /c "chcp 65001 >nul & cd /d %ROOT%frontend & call npm run dev"
)

REM ---- 9. Wait for both servers ----------------------------------
echo.
echo   Waiting for the servers to come up - give it about 10 seconds...
set /a TRIES=0
:wait_backend
call :ping http://localhost:8000/health
if not errorlevel 1 goto wait_frontend
ping -n 2 127.0.0.1 >nul
set /a TRIES+=1
if %TRIES% lss 60 goto wait_backend
echo   [WARN] Backend did not respond in time - check its window.

:wait_frontend
set /a TRIES=0
:wait_fe
call :ping http://localhost:5173/
if not errorlevel 1 goto done_wait
ping -n 2 127.0.0.1 >nul
set /a TRIES+=1
if %TRIES% lss 60 goto wait_fe
echo   [WARN] Frontend did not respond in time - check its window.
:done_wait

REM ---- 10. Open the browser --------------------------------------
ping -n 2 127.0.0.1 >nul
start "" http://localhost:5173

REM ---- 11. Start ngrok tunnels (optional) ------------------------
REM The API tunnel is the important one: it exposes the backend on the
REM ngrok static domain that the GitHub Pages build points at (the host of
REM VITE_API_URL in .github/workflows/deploy.yml - the build appends
REM /api/v1 to it). Starting it brings the deployed store back online. The
REM domain below MUST match the host of that build setting.
set "NGROK_API_DOMAIN=https://quench-preteen-catalyze.ngrok-free.dev"
REM The storefront dev tunnel is best-effort: this ngrok account uses its
REM static domain for every tunnel and only one tunnel can hold it at a
REM time, so it usually cannot run while the API tunnel is up. The launcher
REM reports what actually came up - the deployed GitHub Pages storefront is
REM already public at https://dhairyaozaa.github.io/rare3/ anyway.
set "NGROK_API_URL="
set "NGROK_STORE_URL="
where ngrok >nul 2>&1
if errorlevel 1 (
  echo   [WARN] ngrok not found - no public tunnel started.
  echo   The deployed GitHub Pages store cannot reach the API until a
  echo   tunnel to port 8000 is running. Install ngrok from
  echo   https://ngrok.com/download to fix this.
) else (
  echo.
  echo   Starting ngrok tunnel to the API - port 8000 ...
  echo   This brings the deployed GitHub Pages store back online.
  start "Rare3 ngrok - API :8000" cmd /c "chcp 65001 >nul & ngrok http 8000 --url=%NGROK_API_DOMAIN%"
  call :fetch_api_tunnel
)

REM The storefront tunnel is started only after the API tunnel is confirmed
REM online, so the API tunnel always owns the static domain - no race.
if defined NGROK_API_URL (
  echo.
  echo   Starting ngrok tunnel to the storefront - port 5173, best effort.
  start "Rare3 ngrok - store :5173" cmd /c "chcp 65001 >nul & ngrok http 5173"
  call :fetch_store_tunnel
)

echo.
echo   ===========================================================
echo     Rare3 is up!
echo       Storefront : http://localhost:5173
echo       API docs   : http://localhost:8000/docs
if defined NGROK_API_URL (
  echo       API tunnel : %NGROK_API_URL%
  echo                    ^> GitHub Pages store is back online!
) else (
  echo       API tunnel : NOT UP - deployed GitHub Pages store cannot reach the API
)
if defined NGROK_STORE_URL (
  echo       Dev share  : %NGROK_STORE_URL%
  echo                    ^> share this local preview with anyone
) else (
  echo       Dev share  : skipped - free ngrok plan allows one tunnel at a
  echo                    time and the API tunnel above holds the domain
)
echo       GitHub Pages: https://dhairyaozaa.github.io/rare3/
echo       Admin      : admin@rare3.com   / admin123
echo       Customer   : demo@rare3.com    / customer123
echo       Coupons    : WELCOME10, GREEN25, BULK500
echo   ===========================================================
echo.
echo   The server and ngrok windows show live logs - close them anytime to stop.
echo.
set /p "KEY=Press  S  + Enter  to STOP both servers, or just Enter to keep them running: "
if /i "%KEY%"=="S" goto stop
echo.
echo   Keeping the servers running. Have a great day!
pause >nul
exit /b 0

REM ---- Stop both servers ----------------------------------------
:stop
echo.
echo   Stopping servers on ports 8000, 5173 and the ngrok tunnels ...
REM Note: this kills ALL ngrok.exe processes (any other tunnels too).
taskkill /IM ngrok.exe /F >nul 2>&1
for /f "tokens=5" %%P in ('netstat -ano ^| findstr /c:":8000 " ^| findstr "LISTENING"') do taskkill /F /PID %%P >nul 2>&1
for /f "tokens=5" %%P in ('netstat -ano ^| findstr /c:":5173 " ^| findstr "LISTENING"') do taskkill /F /PID %%P >nul 2>&1
echo   Done. You can now close the server windows.
pause >nul
exit /b 0

REM ---- Helper: fetch the ngrok public URL from its local API -----
REM Retries until the tunnel is live - the local API can answer a moment
REM before the tunnel entry is registered - for up to ~45 seconds.
:fetch_api_tunnel
if not defined CURL exit /b 0
set /a TRIES=0
:fetch_api_wait
set /a TRIES+=1
if %TRIES% gtr 25 exit /b 0
%CURL% -s -o nul http://127.0.0.1:4040/api/tunnels
if not errorlevel 1 (
  for /f "usebackq delims=" %%U in (`powershell -NoProfile -Command "@((Invoke-RestMethod http://127.0.0.1:4040/api/tunnels).tunnels).Where({$_.config.addr -eq 'http://localhost:8000'})[0].public_url"`) do set "NGROK_API_URL=%%U"
  if defined NGROK_API_URL exit /b 0
)
ping -n 2 127.0.0.1 >nul
goto fetch_api_wait

:fetch_store_tunnel
if not defined CURL exit /b 0
set /a TRIES=0
:fetch_store_wait
set /a TRIES+=1
if %TRIES% gtr 15 exit /b 0
%CURL% -s -o nul http://127.0.0.1:4040/api/tunnels
if not errorlevel 1 (
  for /f "usebackq delims=" %%U in (`powershell -NoProfile -Command "@((Invoke-RestMethod http://127.0.0.1:4040/api/tunnels).tunnels).Where({$_.config.addr -eq 'http://localhost:5173'})[0].public_url"`) do set "NGROK_STORE_URL=%%U"
  if defined NGROK_STORE_URL exit /b 0
)
ping -n 2 127.0.0.1 >nul
goto fetch_store_wait

REM ---- Helper: returns errorlevel 0 when the URL answers --------
:ping
if defined CURL (
  %CURL% -s -o nul %1
  if errorlevel 1 exit /b 1
)
exit /b 0
