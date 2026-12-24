@echo off
cd /d "%~dp0"
echo Iniciando Estudio Dev de Pixelamento - Mosaico Puro (somente local)...
start "" http://127.0.0.1:5189/
node scripts/dev-studio-server.mjs
pause
