@echo off
title MINEGUARD - Servidor Local (Sin Internet)
cd /d "%~dp0web"
echo ======================================================
echo   MINEGUARD - Panel Web Local (100%% sin internet)
echo   Abriendo http://localhost:8000 en tu navegador...
echo   Deja esta ventana abierta mientras uses el panel.
echo ======================================================
echo.

where python >nul 2>nul
if %errorlevel%==0 (
    start "" "http://localhost:8000"
    python -m http.server 8000 --bind 127.0.0.1
    goto :eof
)

where py >nul 2>nul
if %errorlevel%==0 (
    start "" "http://localhost:8000"
    py -m http.server 8000 --bind 127.0.0.1
    goto :eof
)

echo [ERROR] No se encontro Python en tu PC.
echo Instala Python 3 o abre esta carpeta con VS Code (extension Live Server).
pause
