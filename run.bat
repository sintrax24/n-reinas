@echo off
rem Ejecuta el juego en Windows (cmd)
rem Intenta iniciar un servidor HTTP con Python; si falla, abre index.html en el navegador por defecto.
cd /d %~dp0
python -m http.server 8000 2>nul || py -3 -m http.server 8000 2>nul || python3 -m http.server 8000 2>nul
if %ERRORLEVEL%==0 (
n  start http://localhost:8000
n) else (
n  start index.html
n)
pause