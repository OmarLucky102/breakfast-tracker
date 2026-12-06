@echo off
title Breakfast Tracker Launcher
cd /d "%~dp0"

echo ============================================================
echo   Breakfast Tracker - Launching Services
echo ============================================================
echo.

echo [1/2] Starting Backend API (port 5000)...
start "Breakfast Tracker Backend" cmd /k "cd /d "%~dp0backend" && npm run dev"

echo Waiting 3 seconds for backend to initialize...
timeout /t 3 /nobreak >nul

echo [2/2] Starting Frontend Vite (port 5173)...
start "Breakfast Tracker Frontend" cmd /k "cd /d "%~dp0frontend" && npm run dev"

echo.
echo ============================================================
echo   Both servers launched in their own windows!
echo   Open your browser at: http://localhost:5173
echo ============================================================
echo Keep both the Backend and Frontend windows open while using the app.
pause
