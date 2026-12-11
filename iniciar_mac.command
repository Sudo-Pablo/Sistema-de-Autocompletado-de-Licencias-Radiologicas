#!/bin/bash
cd "$(dirname "$0")"
python3 app.py
if [ $? -ne 0 ]; then
  echo ""
  echo "ERROR: no se pudo iniciar el programa."
  echo "Verifique que haya ejecutado: pip3 install pdfplumber openpyxl pillow"
  read -p "Pulse Enter para cerrar..."
fi
