@echo off
title ArvlFlix Launcher
set "APP_DIR=%~dp0"

echo Stopping any old servers on ports 3000 and 3001...
powershell -NoProfile -Command "Get-NetTCPConnection -LocalPort 3000,3001 -State Listen -ErrorAction SilentlyContinue | ForEach-Object { Stop-Process -Id $_.OwningProcess -Force }"

echo Starting ArvlFlix Backend (port 3001)...
start "ArvlFlix Backend (3001)" cmd /k "cd /d "%APP_DIR%backend" && npm start"

echo Starting ArvlFlix Frontend (port 3000)...
start "ArvlFlix Frontend (3000)" cmd /k "cd /d "%APP_DIR%frontend" && npm run dev"

echo.
echo Both servers started! Open http://localhost:3000 in your browser.
timeout /t 3 /nobreak >nul
