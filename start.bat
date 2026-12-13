@echo off
rem Inicia Probador AR sobre HTTPS con un certificado autofirmado.
rem
rem   start.bat           Servidor de desarrollo con HMR en https://localhost:3000
rem   start.bat --prod    Compila y sirve la version de produccion en https://localhost:3443
rem
rem El certificado es autofirmado: el navegador mostrara una advertencia la
rem primera vez. Aceptala para que la camara funcione en otros dispositivos.
setlocal EnableExtensions
cd /d "%~dp0"

set "MODE=dev"
if /I "%~1"=="--prod" set "MODE=prod"
if /I "%~1"=="prod" set "MODE=prod"
if /I "%~1"=="--preview" set "MODE=prod"
if /I "%~1"=="preview" set "MODE=prod"
if /I "%~1"=="--dev" set "MODE=dev"
if /I "%~1"=="dev" set "MODE=dev"
if /I "%~1"=="--help" goto :usage
if /I "%~1"=="-h" goto :usage

where node >nul 2>&1
if errorlevel 1 (
  echo Error: se requiere Node.js 20 o superior.
  exit /b 1
)

rem El proyecto se instalo con pnpm; npm solo se usa como respaldo.
set "PM=npm"
where pnpm >nul 2>&1
if not errorlevel 1 set "PM=pnpm"

if not exist "node_modules" (
  echo Instalando dependencias con %PM%...
  if /I "%PM%"=="pnpm" (
    call pnpm install
  ) else (
    echo Aviso: pnpm no esta instalado; se usara npm con --legacy-peer-deps.
    call npm install --legacy-peer-deps
  )
  if errorlevel 1 exit /b 1
)

if /I "%MODE%"=="prod" (
  echo Compilando la aplicacion...
  call %PM% run build
  if errorlevel 1 exit /b 1
  echo Iniciando HTTPS de produccion en https://localhost:3443
  call %PM% run preview:https
) else (
  echo Iniciando HTTPS de desarrollo en https://localhost:3000
  call %PM% run dev:https
)

exit /b %errorlevel%

:usage
echo Uso: start.bat [--dev ^| --prod]
echo   --dev   Servidor de desarrollo HTTPS con HMR (puerto 3000, por defecto)
echo   --prod  Compila y sirve la version de produccion HTTPS (puerto 3443)
exit /b 0
