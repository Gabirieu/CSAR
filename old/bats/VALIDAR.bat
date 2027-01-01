@echo off
setlocal EnableExtensions
chcp 65001 >nul
pushd "%~dp0" >nul 2>&1
echo ============================================================
echo  CSAR — Validacao Tecnica e Seguranca (FGDeveloper's)
echo ============================================================
where node.exe >nul 2>&1
if errorlevel 1 (
  echo [ERRO] Node.js nao encontrado no PATH.
  pause
  exit /b 1
)
node.exe scripts\validar.mjs
set "R=%ERRORLEVEL%"
echo.
if "%R%"=="0" (echo [OK] Todas as verificacoes passaram.) else (echo [ERRO] Falhas detectadas (codigo %R%).)
popd >nul 2>&1
pause
exit /b %R%
