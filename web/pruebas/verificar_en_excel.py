# -*- coding: utf-8 -*-
"""Abre cada .xlsx generado en Excel de escritorio (Windows) y verifica: abre sin reparar, fórmulas sin error,
foto presente, licencia (hoja FORMATO) en 1 página. Exporta FORMATO a PNG para revisión visual.

Uso: python pruebas/verificar_en_excel.py <carpeta_xlsx> [carpeta_png]
Requiere: pywin32, pypdfium2 (están en el entorno .venv del proyecto) y Microsoft Excel.
"""
import os
import sys

import pythoncom
import pypdfium2 as pdfium
import win32com.client as win32

carpeta = os.path.abspath(sys.argv[1])
carpeta_png = os.path.abspath(sys.argv[2]) if len(sys.argv) > 2 else None
if carpeta_png:
    os.makedirs(carpeta_png, exist_ok=True)
pythoncom.CoInitialize()
xl = win32.DispatchEx("Excel.Application")
xl.Visible = False
xl.DisplayAlerts = False
fallos = 0
try:
    for n in sorted(f for f in os.listdir(carpeta) if f.endswith(".xlsx")):
        ruta = os.path.join(carpeta, n)
        try:
            wb = xl.Workbooks.Open(ruta, UpdateLinks=0, ReadOnly=True)
        except Exception as e:
            print(f"{n}: NO ABRE ({e})")
            fallos += 1
            continue
        reparado = "repar" in wb.Windows(1).Caption.lower()
        xl.CalculateFull()
        ws = wb.Worksheets("FORMATO")
        errores = [c.Address for c in ws.Range("A1:L45") if str(c.Text).startswith("#")]
        fotos = ws.Shapes.Count
        ws.Select(True)
        pdf = os.path.join(os.environ.get("TEMP", "."), "_verif.pdf")
        ws.ExportAsFixedFormat(0, pdf)
        doc = pdfium.PdfDocument(pdf)
        paginas = len(doc)
        if carpeta_png:
            doc[0].render(scale=float(os.environ.get("ESCALA", "1.3"))).to_pil().save(os.path.join(carpeta_png, n.replace(".xlsx", ".png")))
        doc.close()
        wb.Close(False)
        ok = not reparado and not errores and fotos == 1 and paginas == 1
        fallos += not ok
        print(f"{'OK   ' if ok else 'FALLA'} {n}: reparado={reparado} errores={errores[:4]} fotos={fotos} paginas={paginas}")
finally:
    xl.Quit()
    pythoncom.CoUninitialize()
print(f"\nArchivos con problemas: {fallos}")
