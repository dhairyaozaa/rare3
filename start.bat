@echo off
setlocal
title Rare3 - Start Backend + Cloudflare Tunnel
color 0B
chcp 65001 >nul

cd /d "%~dp0"
set "ROOT=%~dp0"

echo.
echo   ==========================================================
echo      R A R E 3   -   Start Backend + Tunnel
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

REM ---- 5. Start backend (127.0.0.1:8000) -------------------------
echo.
echo   Starting backend API on http://127.0.0.1:8000 ...
REM The API binds to 127.0.0.1 ONLY, so it is reachable just on this
REM laptop (and via the Cloudflare Tunnel below) - never on the LAN.
start "Rare3 Backend" cmd /k "cd /d %ROOT%backend & %VPY% -m uvicorn app.main:app --host 127.0.0.1 --port 8000 --reload"

REM ---- 6. Wait for the API health check --------------------------
echo.
echo   Waiting for the API to become ready...
set "READY="
for /l %%i in (1,1,45) do (
  timeout /t 1 /nobreak >nul
  for /f "delims=" %%H in ('curl -s -o nul -w "%%{http_code}" http://127.0.0.1:8000/health 2^>nul') do if "%%H"=="200" set "READY=1"
  if defined READY goto :api_ready
)
echo   [ERROR] The backend did not become ready on port 8000.
echo   Check the "Rare3 Backend" window for errors, then run start.bat again.
goto :finish

:api_ready
echo   [OK] Backend is up

REM ---- 7. Download cloudflared if not installed ------------------
set "CF=%ROOT%cloudflared.exe"
if not exist "%CF%" (
  echo.
  echo   Downloading cloudflared - first time only...
  echo   This is ~55 MB and can take 1-3 minutes on a slow connection.
  echo   A progress bar is shown below - please wait...
  echo.
  curl -L --connect-timeout 20 --max-time 600 --progress-bar -o "%CF%" https://github.com/cloudflare/cloudflared/releases/latest/download/cloudflared-windows-amd64.exe
  if errorlevel 1 (
    echo.
    echo   [ERROR] Failed to download cloudflared.
    echo   Download it manually from:
    echo     https://developers.cloudflare.com/cloudflare-one/connections/connect-networks/downloads/
    echo   Save the file as  cloudflared.exe  in this folder, then run start.bat again.
    pause
    exit /b 1
  )
  for %%A in ("%CF%") do if %%~zA LSS 1000000 (
    echo   [ERROR] The download looks incomplete - file too small.
    del "%CF%" >nul 2>&1
    echo   Please download cloudflared.exe manually - see instructions above and retry.
    pause
    exit /b 1
  )
  echo.
  echo   [OK] cloudflared downloaded
)

REM ---- 8. Start Cloudflare Tunnel --------------------------------
echo.
echo   Starting Cloudflare Tunnel to port 8000...
echo   Creating your public URL (usually takes 5-15 seconds)...
echo.
set "CFLOG=%ROOT%cloudflared.log"
if exist "%CFLOG%" del "%CFLOG%" >nul 2>&1

start "Rare3 Cloudflare Tunnel" cmd /k ""%CF%" tunnel --url http://127.0.0.1:8000 --no-autoupdate --logfile "%CFLOG%""

REM ---- 9. Wait for the tunnel URL --------------------------------
set "TUNNEL_URL="
set "DEPLOY=%ROOT%.github\workflows\deploy.yml"

echo   Waiting for your public URL...
for /l %%i in (1,1,60) do (
  timeout /t 1 /nobreak >nul
  for /f "usebackq delims=" %%U in (`powershell -NoProfile -Command "$m=[regex]::Match((Get-Content -Raw '%CFLOG%' -ErrorAction SilentlyContinue),'https://[a-z0-9-]+\.trycloudflare\.com'); if($m.Success){$m.Value}"`) do set "TUNNEL_URL=%%U"
  if defined TUNNEL_URL goto :tunnel_ok
)

echo.
echo   [WARNING] Could not detect the tunnel URL automatically.
echo   Look in the "Rare3 Cloudflare Tunnel" window for a line like:
echo.
echo       https://xxxx.trycloudflare.com
echo.
echo   Copy that URL and either:
echo     - edit .github\workflows\deploy.yml (VITE_API_URL) and git push, or
echo     - once the site loads, run this in the browser console:
echo         localStorage.setItem("rare3_api_base", "https://xxxx.trycloudflare.com/api/v1")
goto :finish

:tunnel_ok
echo   [OK] Public URL: %TUNNEL_URL%
echo %TUNNEL_URL%> "%ROOT%tunnel-url.txt"

REM ---- 10. Update VITE_API_URL in deploy.yml ----------------------
REM Written with .NET (UTF-8, no BOM, CRLF preserved) so GitHub Actions
REM parses the YAML reliably. The URL is also saved in tunnel-url.txt.
if not exist "%DEPLOY%" goto :url_updated
echo   Updating .github\workflows\deploy.yml with the new URL...
set "UPD="
for /f "delims=" %%R in ('powershell -NoProfile -Command "$ErrorActionPreference='SilentlyContinue'; $p='%DEPLOY%'; $c=[System.IO.File]::ReadAllText($p); $n=[regex]::Replace($c,'(?m)(^[ \t]*VITE_API_URL:[ \t]*)(https?://[^\r\n ]*)','${1}%TUNNEL_URL%/api/v1'); if($n -ne $c){[System.IO.File]::WriteAllText($p,$n,(New-Object System.Text.UTF8Encoding($false))); 'OK'}else{'NOCHANGE'}"') do set "UPD=%%R"
if "%UPD%"=="OK" (
  echo   [OK] deploy.yml updated to %TUNNEL_URL%/api/v1
) else (
  echo   [WARNING] deploy.yml was NOT updated automatically.
  echo   Set VITE_API_URL there manually and git push, or use the
  echo   runtime override shown in the README.
)
:url_updated

REM ---- 11. Offer to deploy to GitHub Pages ------------------------
echo.
set /p "DEPLOY_NOW=  Deploy this URL to GitHub Pages now? (y/N): "
if /i "%DEPLOY_NOW%"=="y" (
  echo.
  echo   Committing deploy.yml and pushing to GitHub...
  cd /d "%ROOT%"
  git add .github/workflows/deploy.yml
  git commit -m "Update API URL to %TUNNEL_URL%" >nul 2>&1
  set "COMMIT_OK="
  if not errorlevel 1 set "COMMIT_OK=1"
  git push
  if errorlevel 1 (
    echo   [ERROR] git push failed. Push manually:
    echo     git push
  ) else if defined COMMIT_OK (
    echo   [OK] Pushed! GitHub Actions rebuilds the site in 2-3 minutes.
  ) else (
    echo   [OK] Nothing new to push - the site already points at this URL.
  )
)

:finish
echo.
echo   ===========================================================
echo     Rare3 is ready!
echo.
echo     Public URL:  %TUNNEL_URL%
echo     Local API:   http://127.0.0.1:8000
echo     API docs:    http://127.0.0.1:8000/docs
echo     Admin login: admin@rare3.com / admin123
echo   ===========================================================
echo.
echo   If the tunnel URL changes after a restart, the live site keeps
echo   working once you redeploy (answer y above) OR you set:
echo     localStorage.setItem("rare3_api_base", "%TUNNEL_URL%/api/v1")
echo.
echo   IMPORTANT: keep this window AND the tunnel window open while
echo   using the site. When done, run stop.bat to stop everything.
echo.
pause
