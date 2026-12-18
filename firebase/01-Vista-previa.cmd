@echo off
setlocal
set "CARPETA_KARDEX=%~dp0."
if not exist "%CARPETA_KARDEX%\Cuenta-Kardex.cmd" (
  echo No se encontro la carpeta del Kardex.
  pause
  exit /b 1
)
cd /d "%CARPETA_KARDEX%" || exit /b 1
echo Kardex DSAM - Vista previa de Firebase Hosting
echo Este paso crea un enlace temporal con inicio de sesion y lectura de datos reales.
echo No cambia las reglas, los datos ni el sitio principal.
echo.
call "%CARPETA_KARDEX%\Cuenta-Kardex.cmd"
if errorlevel 1 goto error
node verificar.cjs
if errorlevel 1 goto error
node comprobar-red.cjs
if errorlevel 1 goto error
echo.
choice /C SN /N /M "Crear el enlace temporal de Firebase por 24 horas [S/N]? "
if errorlevel 2 exit /b 0
call firebase.cmd --account="%CUENTA_KARDEX%" hosting:channel:deploy revision-dsam --expires 1d --no-authorized-domains --project kardex-dsam-web
if errorlevel 1 goto error
echo Abra la URL de vista previa indicada arriba. Ingrese como Renzo.
echo Revise los saldos y cargos. El canal es de solo lectura en la aplicacion.
pause
exit /b 0
:error
echo No se completo la vista previa. Revise el mensaje anterior.
pause
exit /b 1
