# -*- coding: utf-8 -*-
"""Prueba de punta a punta: PDF -> extracción -> 5 tipos de formato llenos con foto."""
import os, sys, openpyxl
from PIL import Image, ImageDraw
import llenador as L
from extractor_pdf import extraer, advertencias
pdf = sys.argv[1] if len(sys.argv) > 1 else "/home/ubuntu/Uploads/9dc5059ac5f0e79b-request-20596029-signed.pdf"
foto = os.path.join("salida_prueba", "FOTO_PRUEBA.jpg")
im = Image.new("RGB", (600, 800), (200, 220, 240)); d = ImageDraw.Draw(im)
d.ellipse((180, 120, 420, 400), fill=(230, 190, 160)); d.rectangle((120, 450, 480, 800), fill=(40, 60, 110))
d.text((200, 30), "FOTO DE PRUEBA", fill=(0, 0, 0)); im.save(foto)
datos = extraer(pdf)
print("Tipo detectado en el PDF:", L.tipo_desde_pdf(datos))
for t in "12345":
    salida, av = L.llenar(datos, t, "OTQ", "plantillas", "salida_prueba", foto=foto)
    wb = openpyxl.load_workbook(salida); ws = wb["LICENCIAA"]
    fila = {ws.cell(1, c).column_letter + " " + str(ws.cell(1, c).value).strip()[:18]: ws.cell(2, c).value for c in range(1, 35) if ws.cell(2, c).value not in (None, "")}
    print(f"\n=== Tipo {t}: {os.path.basename(salida)}")
    print("  Imágenes en FORMATO:", len(wb["FORMATO"]._images), "| fórmula FORMATO!F7:", wb["FORMATO"]["F7"].value if t=="1" else "")
    for k in list(fila)[:12]: print("  ", k, "=>", str(fila[k])[:45])
    for a in av: print("  AVISO:", a)
