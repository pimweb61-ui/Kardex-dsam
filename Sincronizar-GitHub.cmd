@echo off
setlocal
cd /d "%~dp0" || exit /b 1
git branch --show-current | findstr /X /L "main" >nul || goto revisar
git remote get-url --push origin | findstr /X /I /L "https://github.com/pimweb61-ui/Kardex-dsam.git" >nul || goto revisar
git status --short
for /f "delims=" %%F in ('git status --porcelain') do goto pendiente
git fetch origin main || goto revisar
git merge-base --is-ancestor origin/main main || goto revisar
git log --oneline origin/main..main
git push origin main || goto revisar
echo GitHub actualizado.
exit /b 0
:pendiente
echo Hay cambios sin confirmar. Reviselos en GitHub Desktop y haga Commit to main.
echo Despues use Push origin. Los archivos privados deben permanecer excluidos.
pause
exit /b 1
:revisar
echo Revise la cuenta, el repositorio y la rama main en GitHub Desktop.
echo No se ha forzado ninguna actualizacion.
pause
exit /b 1
