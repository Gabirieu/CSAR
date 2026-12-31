@echo off
chcp 65001 >nul
setlocal
cd /d "%~dp0"

set "PORT=4173"
set "URL=http://127.0.0.1:%PORT%"

echo =====================================================
echo  CS:AR 3D FPS - Servidor Local (Armas 3D GLB + Camera)
echo =====================================================

where python >nul 2>&1
if %ERRORLEVEL%==0 (
  echo [OK] Iniciando servidor HTTP em %URL% ...
  start "" "%URL%"
  python -m http.server %PORT% --bind 127.0.0.1
  goto :end
)

where node >nul 2>&1
if %ERRORLEVEL%==0 (
  echo [OK] Iniciando servidor HTTP via Node.js em %URL% ...
  start "" "%URL%"
  node -e "const http=require('http'),fs=require('fs'),path=require('path');const M={'.html':'text/html','.js':'application/javascript','.css':'text/css','.json':'application/json','.png':'image/png','.jpg':'image/jpeg','.svg':'image/svg+xml','.ico':'image/x-icon','.glb':'model/gltf-binary'};http.createServer((q,s)=>{const u=decodeURIComponent((q.url||'/').split('?')[0]);const f=path.resolve('.',u==='/'?'./index.html':'.'+u);if(!f.startsWith(process.cwd())||!fs.existsSync(f)||fs.statSync(f).isDirectory()){s.writeHead(404);return s.end('404');}s.writeHead(200,{'Content-Type':M[path.extname(f)]||'application/octet-stream'});fs.createReadStream(f).pipe(s);}).listen(%PORT%,'127.0.0.1',()=>console.log('Rodando em %URL%'));"
  goto :end
)

echo [ERRO] Instale Python 3 ou Node.js para rodar o servidor local.
echo Abrir index.html direto (file://) bloqueia os modelos 3D (.GLB).
pause
exit /b 1

:end
endlocal
