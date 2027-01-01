@echo off
setlocal
cd /d "%~dp0"
where node >nul 2>nul || (
  echo Node.js 22 or later is required. Please install Node.js from https://nodejs.org/
  pause
  exit /b 1
)
if not exist "tools\node_modules\ws\index.js" goto install
if not exist "tools\node_modules\qrcode-generator\dist\qrcode.js" goto install
goto start
:install
call npm --prefix tools install --ignore-scripts --no-audit --no-fund
if errorlevel 1 (
  pause
  exit /b 1
)
:start
node tools\room.cjs --lan
if errorlevel 1 pause
