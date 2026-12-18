@echo off
setlocal
set "CARPETA_KARDEX=%~dp0."
if not exist "%CARPETA_KARDEX%\Cuenta-Kardex.cmd" (
  echo No se encontro la carpeta del Kardex.
  pause
  exit /b 1
)
cd /d "%CARPETA_KARDEX%" || exit /b 1
echo ACTUALIZACION DEL SITIO PRINCIPAL - kardex-dsam-web
echo Antes de publicar, compruebe la vista previa y exporte un respaldo JSON
echo desde Administracion en el sitio principal con la cuenta de Renzo.
echo Este paso publica el sitio y las reglas de Firestore. No importa datos.
echo Renzo, Mario y Marco podran editar y anular en el Kardex.
echo Solo Renzo conserva la importacion, restablecimiento y borrado de catalogo.
call "%CARPETA_KARDEX%\Cuenta-Kardex.cmd"
if errorlevel 1 goto error
node verificar.cjs
if errorlevel 1 goto error
node comprobar-red.cjs
if errorlevel 1 goto error
set "confirmar="
set /p "confirmar=Escriba PUBLICAR para actualizar kardex-dsam-web o pulse Enter para salir: "
if /I not "%confirmar%"=="PUBLICAR" exit /b 0
call firebase.cmd --account="%CUENTA_KARDEX%" deploy --only firestore:rules,hosting --project kardex-dsam-web
if errorlevel 1 goto error
echo Revise https://kardex-dsam-web.web.app e ingrese con cada cuenta.
echo Para mantener GitHub al dia, puede enviar los commits locales de main.
choice /C SN /N /M "Comprobar y sincronizar main con GitHub [S/N]? "
if errorlevel 2 goto listo
call "%~dp0..\Sincronizar-GitHub.cmd"
:listo
pause
exit /b 0
:error
echo Revise el mensaje anterior y el estado de Hosting y Reglas en Firebase.
echo Si se produjo una publicacion parcial, revise ambos antes de reintentar.
pause
exit /b 1
