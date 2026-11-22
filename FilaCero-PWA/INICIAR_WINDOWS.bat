@echo off
cd /d "%~dp0"
where node >nul 2>&1
if errorlevel 1 (
 echo Debes instalar Node.js 22 o superior para ejecutar FilaCero.
 pause
 exit /b 1
)
echo IMPORTANTE: inicia primero FilaCero.Api en http://localhost:5138
 echo Verifica http://localhost:5138/api/salud/bd
 echo Iniciando PWA en http://localhost:3000 ...
 echo Para cerrar, presiona Ctrl+C.
node server\index.mjs
pause
