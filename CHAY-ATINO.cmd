@echo off
cd /d "%~dp0"
set PORT=3015
set TEST=
where node >nul 2>&1
if errorlevel 1 (
 echo Hay cai Node.js 24 roi chay lai.
 pause
 exit /b 1
)
node -e "fetch('http://127.0.0.1:3015/health').then(r=>r.json()).then(d=>process.exit(d.ok?0:1)).catch(()=>process.exit(1))"
if not errorlevel 1 (
 start "" http://localhost:3015
 exit /b
)
if not exist node_modules\express\package.json (
 call npm ci --no-fund --no-audit
 if errorlevel 1 goto fail
)
echo Dang mo Atino. Giu cua so nay trong khi dung website.
set OPEN_ATINO=1
node --env-file-if-exists=.env server.mjs
:fail
pause
