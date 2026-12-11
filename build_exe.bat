@echo off
REM Genera dist\AutorrellenoLicencias\AutorrellenoLicencias.exe (no requiere Python en los equipos de destino)
cd /d "%~dp0"
python -m pip install -r requirements.txt || goto error
python -m PyInstaller --noconfirm --onedir --windowed --name AutorrellenoLicencias app.py || goto error
copy /Y mapeo.json dist\AutorrellenoLicencias\ >nul
xcopy /E /I /Y plantillas dist\AutorrellenoLicencias\plantillas >nul
echo.
echo Listo: dist\AutorrellenoLicencias\AutorrellenoLicencias.exe
pause
exit /b 0
:error
echo ERROR durante la generacion del ejecutable.
pause
exit /b 1
