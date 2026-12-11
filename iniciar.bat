@echo off
cd /d "%~dp0"
REM Usa el entorno virtual del proyecto (.venv) si existe; si no, el Python del sistema
set "PY=python"
if exist ".venv\Scripts\python.exe" set "PY=.venv\Scripts\python.exe"
"%PY%" app.py
if errorlevel 1 (
    echo.
    echo ERROR: No se pudo iniciar el programa.
    echo Verifique que Python este instalado y que haya ejecutado:
    echo   %PY% -m pip install -r requirements.txt
    pause
)
