@echo off
setlocal EnableExtensions
chcp 65001 >nul
pushd "%~dp0" >nul 2>&1
echo ============================================================
echo  CSAR — Verificacao de Ambiente (Desenvolvido pela FGDeveloper's)
echo ============================================================
where node.exe >nul 2>&1
if errorlevel 1 (
  echo [ERRO] Node.js nao encontrado. Instale o Node.js LTS (>= 22.18).
  pause
  exit /b 1
)
node.exe -e "const [a,b]=process.versions.node.split('.').map(Number);process.exit(a>22||(a===22&&b>=18)?0:1)"
if errorlevel 1 (
  echo [ERRO] Requer Node.js 22.18 ou superior. Versao atual:
  node.exe --version
  pause
  exit /b 1
)
echo [OK] Node.js verificado:
node.exe --version
echo [OK] O CSAR e 100%% estatico e nao exige instalacao de node_modules.
echo [OK] Gerando version.json e executando validacao...
node.exe scripts\gerar-versao.mjs
node.exe scripts\validar.mjs
set "R=%ERRORLEVEL%"
echo.
if "%R%"=="0" (echo [OK] Ambiente pronto. Use INICIAR.bat para abrir o Iniciador FGD v4.) else (echo [ERRO] Validacao falhou com codigo %R%.)
popd >nul 2>&1
pause
exit /b %R%
