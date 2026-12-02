@echo off
title ArvlFlix Launcher
set "APP_DIR=%~dp0"

echo Stopping any old servers on ports 3000 and 3001...
powershell -NoProfile -Command "Get-NetTCPConnection -LocalPort 3000,3001 -State Listen -ErrorAction SilentlyContinue | ForEach-Object { Stop-Process -Id $_.OwningProcess -Force }"

echo Checking frontend dependencies...
pushd "%APP_DIR%frontend"
call npm ls --depth=0 >nul 2>&1
if errorlevel 1 (
    echo Frontend dependencies are missing. Restoring from package-lock.json...
    call npm ci
    if errorlevel 1 (
        echo Failed to restore frontend dependencies.
        popd
        pause
        exit /b 1
    )
)
popd

echo Checking backend dependencies...
pushd "%APP_DIR%backend"
call npm ls --depth=0 >nul 2>&1
if errorlevel 1 (
    echo Backend dependencies are missing. Restoring from package-lock.json...
    call npm ci
    if errorlevel 1 (
        echo Failed to restore backend dependencies.
        popd
        pause
        exit /b 1
    )
)
popd

echo Starting ArvlFlix Backend (port 3001)...
start "ArvlFlix Backend (3001)" /D "%APP_DIR%backend" cmd /k "npm run dev"

echo Waiting for backend to become ready...
powershell -NoProfile -Command "$deadline = (Get-Date).AddSeconds(30); do { try { $health = Invoke-RestMethod -Uri 'http://127.0.0.1:3001/api/health' -TimeoutSec 2; if ($health.status -eq 'ok') { exit 0 } } catch {}; Start-Sleep -Seconds 1 } while ((Get-Date) -lt $deadline); exit 1"
if errorlevel 1 (
    echo Backend did not become ready. Check the backend window for errors.
    pause
    exit /b 1
)

echo Starting ArvlFlix Frontend (port 3000)...
start "ArvlFlix Frontend (3000)" /D "%APP_DIR%frontend" cmd /k "npm run dev"

echo.
echo Both servers started! Open 2 in your browser.
