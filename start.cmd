@echo off
setlocal
chcp 65001 >nul
cd /d "%~dp0"
title SKYSTACK launcher

echo.
echo   SKYSTACK web
echo   ------------
echo.

where node >nul 2>nul
if not errorlevel 1 goto :node

where py >nul 2>nul
if not errorlevel 1 goto :python

echo   Node.js and Python were not found.
echo   Open index.html directly in a browser to play offline.
echo   To enable the shared leaderboard and PWA install, install Node.js:
echo   https://nodejs.org/
echo.
pause
exit /b 1

:node
echo   Starting server with Node.js on http://localhost:8787
echo   Keep the minimized server window open while playing.
echo.
start "SKYSTACK server" /min cmd /c "node server.mjs"
timeout /t 2 /nobreak >nul
start "" "http://localhost:8787"
exit /b 0

:python
echo   Node.js not found - starting a static Python server.
echo   The game works, but the global leaderboard is unavailable.
echo   Keep the minimized server window open while playing.
echo.
start "SKYSTACK static server" /min cmd /c "py -m http.server 8787 --bind 127.0.0.1"
timeout /t 2 /nobreak >nul
start "" "http://localhost:8787"
exit /b 0
