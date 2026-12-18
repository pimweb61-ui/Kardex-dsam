@echo off
rem Los dos scripts principales usan SETLOCAL para aislar esta seleccion.
set "CUENTA_KARDEX="
if exist "%~dp0cuenta.private.txt" set /p "CUENTA_KARDEX="<"%~dp0cuenta.private.txt"
if not defined CUENTA_KARDEX (
  echo Falta cuenta.private.txt con el correo de Firebase.
  exit /b 1
)
set "FIREBASE_TOKEN="
set "GOOGLE_APPLICATION_CREDENTIALS="
echo Cuenta de Firebase para Kardex: %CUENTA_KARDEX%
call firebase.cmd login:list | "%SystemRoot%\System32\findstr.exe" /I /L /C:"%CUENTA_KARDEX%" >nul
if not errorlevel 1 goto verificar
echo En Google seleccione %CUENTA_KARDEX%. Si aparece Pim Web, elija Usar otra cuenta.
call firebase.cmd login:add "%CUENTA_KARDEX%"
if errorlevel 1 exit /b 1
:verificar
call firebase.cmd --account="%CUENTA_KARDEX%" hosting:sites:get kardex-dsam-web --project kardex-dsam-web --non-interactive
if not errorlevel 1 exit /b 0
echo No se pudo comprobar el acceso de %CUENTA_KARDEX%. Se detuvo el proceso.
exit /b 1
