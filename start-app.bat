@echo off
title ArvlFlix Launcher
set "APP_DIR=%~dp0"
where npm >nul 2>&1 || if exist "%ProgramFiles%\nodejs\npm.cmd" set "PATH=%ProgramFiles%\nodejs;%PATH%"

echo Stopping any old server on port 3000...
powershell -NoProfile -Command "Get-NetTCPConnection -LocalPort 3000 -State Listen -ErrorAction SilentlyContinue | ForEach-Object { Stop-Process -Id $_.OwningProcess -Force }"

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

echo Starting ArvlFlix Frontend (port 3000)...
start "ArvlFlix Frontend (3000)" /D "%APP_DIR%frontend" cmd /k "npm run dev"

echo.
echo ArvlFlix started! Open http://localhost:3000 in your browser.
