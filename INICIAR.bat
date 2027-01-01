@echo off
setlocal EnableExtensions DisableDelayedExpansion
rem ==========================================================================
rem CSAR — Inicializador Unificado FGD (Instalar -> Validar -> Iniciar)
rem Desenvolvido pela FGDeveloper's.
rem ==========================================================================
pushd "%~dp0" >nul 2>&1
chcp 65001 >nul
title CSAR — Instalacao, Validacao e Inicializacao (FGDeveloper's)

echo ============================================================
echo  CSAR — Fluxo Unificado FGD (Instalar -^> Validar -^> Iniciar)
echo ============================================================

where node.exe >nul 2>&1
if errorlevel 1 (
  echo [ERRO] Node.js nao encontrado no PATH. Instale Node.js 22.18+.
  pause
  exit /b 1
)

node.exe -e "const [a,b]=process.versions.node.split('.').map(Number);process.exit(a>22||(a===22&&b>=18)?0:1)"
if errorlevel 1 (
  echo [ERRO] Node.js precisa ser 22.18 ou superior.
  pause
  exit /b 1
)

echo.
echo [1/3] Conferindo dependencias (instalacao)...
if not exist "node_modules\typescript\bin\tsc" (
  call npm ci
  if errorlevel 1 (
    echo [ERRO] Falha ao instalar dependencias com npm ci.
    pause
    exit /b 1
  )
) else (
  echo [OK] Dependencias ja instaladas.
)

echo.
echo [2/3] Validando TypeScript, build e seguranca...
call npm run typecheck
if errorlevel 1 (
  echo [ERRO] Falha no typecheck TypeScript.
  pause
  exit /b 1
)
call npm run build
if errorlevel 1 (
  echo [ERRO] Falha no build da distribuicao dist/.
  pause
  exit /b 1
)
call npm run test:dist
if errorlevel 1 (
  echo [ERRO] Falha na validacao tecnica/seguranca.
  pause
  exit /b 1
)

echo.
echo [3/3] Tudo validado! Abrindo Iniciador FGD v4...
call "%~dp0scripts\iniciador-fgd.bat" %*
popd >nul 2>&1
exit /b %ERRORLEVEL%
