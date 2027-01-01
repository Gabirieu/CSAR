@echo off
setlocal EnableExtensions DisableDelayedExpansion
rem =============================================================
rem INICIADOR DE PROJETOS - FGD v4 (Desenvolvido por FGDeveloper's)
rem Porta de entrada: confere o Node, ajusta o terminal e abre o painel
rem scripts\fgd-iniciar.mts (estilo PM2: processos, CPU, memoria,
rem logs, salas MQTT online, vigia que religa o dev e menu por tecla).
rem A janela permanece aberta mesmo quando ocorre um erro.
rem =============================================================
if /I not "%~1"=="--executar" (
    "%ComSpec%" /D /K ""%~f0" --executar"
    exit /b
)
pushd "%~dp0.." >nul 2>&1
if errorlevel 1 goto :erro_pasta
rem porta propria do CSAR (nao disputa com 4880/8787 de outros projetos FGD)
if not defined FGD_PORTA set "FGD_PORTA=4173"
for %%I in ("%CD%") do set "PROJETO=%%~nxI"
chcp 65001 >nul
title %PROJETO% - Iniciador FGD v4
mode con: cols=120 lines=36 >nul 2>&1
cls
if not exist "package.json" goto :erro_package
set "PAINEL=scripts\fgd-iniciar.mts"
if not exist "%PAINEL%" set "PAINEL=server\scripts\fgd-iniciar.mts"
if not exist "%PAINEL%" goto :erro_script
where node.exe >nul 2>&1
if errorlevel 1 goto :erro_node
node.exe -e "const [a,b]=process.versions.node.split('.').map(Number);process.exit(a>22||(a===22&&b>=18)?0:1)"
if errorlevel 1 goto :erro_versao
node.exe --disable-warning=ExperimentalWarning "%PAINEL%"
set "R=%ERRORLEVEL%"
if not "%R%"=="0" goto :erro_iniciador
echo.
echo [OK] Iniciador encerrado. Pode fechar esta janela.
goto :fim
:erro_pasta
echo [ERRO] Nao foi possivel abrir a pasta onde o BAT esta.
goto :fim
:erro_package
echo [ERRO] package.json nao encontrado: coloque este BAT na raiz do projeto, ao lado do package.json.
goto :fim
:erro_script
echo [ERRO] Falta scripts\fgd-iniciar.mts (o painel do iniciador). Ele vem no padrao da casa.
goto :fim
:erro_node
echo [ERRO] Node.js nao encontrado no PATH. Instale a versao LTS do Node.js e abra de novo.
goto :fim
:erro_versao
echo [ERRO] Este projeto precisa do Node.js 22.18 ou mais novo. Instale a versao LTS e abra de novo.
node.exe --version
goto :fim
:erro_iniciador
echo.
echo [ERRO] O iniciador terminou com o codigo %R%. O log fica em .fgd\logs\iniciador.log.
goto :fim
:fim
popd >nul 2>&1
endlocal
