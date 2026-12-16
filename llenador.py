# -*- coding: utf-8 -*-
"""Llena una COPIA del formato .xls con los datos extraídos del PDF.

Motores:
  - "com"     : Excel de escritorio vía pywin32 (Windows). Conserva formato, fórmulas, impresión e inserta la foto.
                *** NO PROBADO en Windows durante el desarrollo (el entorno de desarrollo era Linux). ***
  - "openpyxl": MOTOR PRINCIPAL. Trabaja con las plantillas .xlsx, conserva fórmulas y formato, inserta la foto.
                No necesita Excel instalado. Probado de punta a punta.
"""
import json
import os
import re
import shutil
import string
import sys

from extractor_pdf import norm

BASE = os.path.dirname(os.path.abspath(sys.executable if getattr(sys, "frozen", False) else __file__))
TIPOS_PDF = {"profesional": "1", "especialista": "2", "auxiliar": "3", "mantenimiento": "4", "osr": "5"}
VACIOS = {"", "na", "n/a", "{vacio}", "ninguno", "no aplica", "-"}


def cargar_json(nombre, defecto=None):
    ruta = os.path.join(BASE, nombre)
    if not os.path.exists(ruta):
        return defecto if defecto is not None else {}
    with open(ruta, encoding="utf-8") as f:
        return json.load(f)


def guardar_preferencias(pref):
    with open(os.path.join(BASE, "preferencias.json"), "w", encoding="utf-8") as f:
        json.dump(pref, f, ensure_ascii=False, indent=2)


def tipo_desde_pdf(datos):
    t = norm(datos.get("tipo_licencia", ""))
    return next((v for k, v in TIPOS_PDF.items() if k in t), None)


def buscar_plantilla(carpeta, mapeo_tipo, oficina):
    pat = norm(mapeo_tipo["patron_archivo"])
    todos = [f for f in sorted(os.listdir(carpeta)) if norm(f).startswith(pat) and not f.startswith("~$")]
    # una sola plantilla por tipo (versión web): si no hay una con la oficina en el nombre, se usa la del tipo
    candidatos = [f for f in todos if norm(oficina) in norm(f)] or todos
    for ext in (".xlsx", ".xls"):
        for f in candidatos:
            if f.lower().endswith(ext):
                return os.path.join(carpeta, f)
    raise FileNotFoundError(f"No se encontró la plantilla '{mapeo_tipo['patron_archivo']}' para {oficina} en {carpeta}")


def variables(datos, mapeo_tipo):
    """Campos planos disponibles para las plantillas {campo} del mapeo."""
    v = {k: ("" if norm(str(x)).strip() in VACIOS else str(x)) for k, x in datos.items() if not isinstance(x, list)}
    for lista, pref in (("equipos", "equipo"), ("fuentes", "fuente"), ("cursos", "curso")):
        for i, el in enumerate(datos.get(lista, []), 1):
            for k, x in el.items():
                v[f"{pref}{i}_{k}"] = "" if norm(str(x)).strip() in VACIOS else str(x)
    inst = [datos.get("inst_razon_social", "")] + [o.get("razon_social", "") for o in datos.get("otras_instituciones", [])]
    for i, nom in enumerate([x for x in inst if x], 1):
        v[f"institucion{i}"] = nom
    v["tipo_corto"] = mapeo_tipo.get("nombre", "")
    return v


def rellenar(plantilla, v):
    campos = [c for _, c, _, _ in string.Formatter().parse(plantilla) if c]
    if campos and all(not v.get(c, "") for c in campos):
        return ""
    return string.Formatter().vformat(plantilla, (), _Def(v)).strip()


class _Def(dict):
    def __missing__(self, k):
        return ""


def nombre_archivo(mapeo, v):
    n = rellenar(mapeo.get("nombre_salida", "{cedula}_{apellidos}_{tipo_corto}.xls"), v)
    n = re.sub(r'[\\/:*?"<>|]+', "", n)
    base, ext = os.path.splitext(n)
    return re.sub(r"\s+", " ", base).strip().upper() + ext.lower()


def resolver_columnas(encabezados, columnas):
    """Devuelve lista de (indice_col, def) buscando el encabezado por texto (sin tildes/mayúsculas)."""
    enc = [norm(str(h)).strip() for h in encabezados]
    res, faltan = [], []
    for c in columnas:
        buscado = norm(c["encabezado"]).strip()
        idx = [i for i, h in enumerate(enc) if buscado in h]
        oc = int(c.get("ocurrencia", 1))
        if len(idx) >= oc:
            res.append((idx[oc - 1], c))
        else:
            faltan.append(c["encabezado"])
    return res, faltan


def valor_celda(c, v):
    val = rellenar(c["valor"], v)
    if val and c.get("numero"):
        try:
            return float(val) if "." in val else int(val)
        except ValueError:
            pass
    return val


def llenar(datos, tipo, oficina, carpeta_plantillas, carpeta_salida, foto=None, motor="auto", mapeo=None):
    """Crea la copia llena. Devuelve (ruta_salida, lista_de_avisos).

    motor "auto"/"openpyxl": trabaja sobre plantillas .xlsx (no necesita Excel; conserva fórmulas e inserta la foto).
    motor "com": usa Excel de escritorio (opcional, solo Windows)."""
    mapeo = mapeo or cargar_json("mapeo.json")
    mt = mapeo["tipos"][str(tipo)]
    plantilla = buscar_plantilla(carpeta_plantillas, mt, oficina)
    v = variables(datos, mt)
    os.makedirs(carpeta_salida, exist_ok=True)
    nombre = nombre_archivo(mapeo, v)
    if motor == "com" and plantilla.lower().endswith(".xls"):
        nombre = os.path.splitext(nombre)[0] + ".xls"
    salida = os.path.join(carpeta_salida, nombre)
    if os.path.abspath(salida) == os.path.abspath(plantilla):
        raise RuntimeError("La salida no puede sobrescribir la plantilla original")
    if motor == "auto":
        motor = "openpyxl"
    if motor == "openpyxl" and plantilla.lower().endswith(".xls"):
        raise RuntimeError("La plantilla encontrada es .xls antigua. Ábrala en Excel y use 'Guardar como' > "
                           "'Libro de Excel (*.xlsx)' en la carpeta de plantillas, o use las plantillas .xlsx incluidas.")
    avisos = ["Fechas de emisión/actualización/expiración, especialidad y firmantes NO se llenan: "
              "se conservan los de la plantilla. Revíselas."]
    if motor == "com":
        avisos += _llenar_com(plantilla, salida, mt, v, foto)
    else:
        avisos += _llenar_openpyxl(plantilla, salida, mt, v, foto)
    return salida, avisos


def _a_fecha(val):
    import datetime as dt
    for fmt in ("%Y-%m-%d", "%d/%m/%Y", "%d-%m-%Y", "%Y/%m/%d"):
        try:
            return dt.datetime.strptime(val.strip()[:10], fmt)
        except ValueError:
            pass
    return val


# ---------------------------------------------------------------- Motor principal (openpyxl, .xlsx)
def _llenar_openpyxl(plantilla, salida, mt, v, foto):
    import openpyxl
    shutil.copyfile(plantilla, salida)  # se trabaja SIEMPRE sobre una copia; la plantilla no se toca
    wb = openpyxl.load_workbook(salida)
    ws = wb[mt["hoja_datos"]]
    fila = int(mt["fila_datos"])
    encabezados = [c.value if c.value is not None else "" for c in ws[1]]
    cols, faltan = resolver_columnas(encabezados, mt["columnas"])
    avisos = [f"Encabezado no encontrado en la plantilla: {f}" for f in faltan]
    for col, c in cols:
        celda = ws.cell(row=fila, column=col + 1)
        val = valor_celda(c, v)
        if val == "":
            previo = celda.value
            if isinstance(previo, str) and previo.strip() and not previo.startswith("=") \
                    and not set(previo.strip().upper()) <= set("X\n "):
                avisos.append(f"La columna '{encabezados[col]}' no tiene dato en el PDF y conserva el valor de "
                              f"ejemplo de la plantilla: '{previo.strip()[:40]}'. Revíselo.")
            continue
        if c.get("fecha") and isinstance(val, str):
            val = _a_fecha(val)
            if not isinstance(val, str):
                celda.number_format = "DD/MM/YYYY"
        if isinstance(val, str) and re.fullmatch(r"0\d+", val):
            celda.number_format = "@"  # conserva ceros a la izquierda (cédula, teléfono)
        celda.value = val
    if foto:
        try:
            avisos += _insertar_foto_openpyxl(wb, mt.get("foto") or {}, foto)
        except Exception as e:
            avisos.append(f"No se pudo insertar la fotografía: {e}")
    else:
        avisos.append("No se indicó fotografía: la licencia queda sin foto.")
    wb.calculation.fullCalcOnLoad = True  # Excel recalcula todas las fórmulas al abrir
    wb.save(salida)
    return avisos


def _px_col(ws, letra):
    from openpyxl.utils import get_column_letter  # noqa
    d = ws.column_dimensions.get(letra)
    w = d.width if d is not None and d.width else 8.43
    return int(w * 7 + 5)


def _px_fila(ws, n):
    d = ws.row_dimensions.get(n)
    h = d.height if d is not None and d.height else 15
    return int(h * 4 / 3)


def _insertar_foto_openpyxl(wb, cfg, foto):
    import io
    from PIL import Image as PILImage
    from openpyxl.drawing.image import Image as XLImage
    from openpyxl.drawing.spreadsheet_drawing import OneCellAnchor, AnchorMarker
    from openpyxl.drawing.xdr import XDRPositiveSize2D
    from openpyxl.utils import range_boundaries, get_column_letter
    from openpyxl.utils.units import pixels_to_EMU
    if not cfg.get("rango"):
        return ["El mapeo no define la posición de la foto"]
    ws = wb[cfg.get("hoja", "FORMATO")]
    c1, f1, c2, f2 = range_boundaries(cfg["rango"])
    m = int(cfg.get("margen_px", 4))
    ancho = sum(_px_col(ws, get_column_letter(c)) for c in range(c1, c2 + 1)) - 2 * m
    alto = sum(_px_fila(ws, f) for f in range(f1, f2 + 1)) - 2 * m
    with PILImage.open(foto) as im:
        im = im.convert("RGB")
        w, h = im.size
        esc = min(ancho / w, alto / h)
        w2, h2 = max(1, int(w * esc)), max(1, int(h * esc))
        im.thumbnail((w2 * 3, h2 * 3))  # reduce el peso del archivo manteniendo buena calidad de impresión
        buf = io.BytesIO()
        im.save(buf, format="JPEG", quality=88)
    buf.seek(0)
    img = XLImage(buf)
    img.width, img.height = w2, h2
    # centrar dentro del rango: desplazamiento desde la celda superior izquierda
    dx, dy = m + (ancho - w2) // 2, m + (alto - h2) // 2
    col, fila = c1 - 1, f1 - 1
    while dx >= _px_col(ws, get_column_letter(col + 1)) and col + 1 < c2:
        dx -= _px_col(ws, get_column_letter(col + 1)); col += 1
    while dy >= _px_fila(ws, fila + 1) and fila + 1 < f2:
        dy -= _px_fila(ws, fila + 1); fila += 1
    marcador = AnchorMarker(col=col, colOff=pixels_to_EMU(dx), row=fila, rowOff=pixels_to_EMU(dy))
    img.anchor = OneCellAnchor(_from=marcador, ext=XDRPositiveSize2D(pixels_to_EMU(w2), pixels_to_EMU(h2)))
    ws.add_image(img)
    return []


# ---------------------------------------------------------------- Motor Excel de escritorio (COM)
# *** NO PROBADO EN WINDOWS durante el desarrollo. Probar en piloto antes de uso real. ***
def _llenar_com(plantilla, salida, mt, v, foto):
    import pythoncom
    import win32com.client as win32
    avisos = []
    shutil.copyfile(plantilla, salida)  # se trabaja SIEMPRE sobre la copia
    pythoncom.CoInitialize()
    excel = win32.DispatchEx("Excel.Application")
    excel.Visible = False
    excel.DisplayAlerts = False
    wb = None
    try:
        wb = excel.Workbooks.Open(os.path.abspath(salida))
        ws = wb.Worksheets(mt["hoja_datos"])
        fila = int(mt["fila_datos"])
        ultima = ws.UsedRange.Columns.Count + ws.UsedRange.Column
        encabezados = [ws.Cells(1, c).Value or "" for c in range(1, ultima + 1)]
        cols, faltan = resolver_columnas(encabezados, mt["columnas"])
        avisos += [f"Encabezado no encontrado en la plantilla: {f}" for f in faltan]
        for col, c in cols:
            val = valor_celda(c, v)
            if val == "":
                continue
            celda = ws.Cells(fila, col + 1)
            if isinstance(val, str) and re.fullmatch(r"\d+", val):
                val = "'" + val  # cédulas/teléfonos como texto (conserva ceros a la izquierda)
            celda.Value = val
        if foto:
            avisos += _insertar_foto_com(wb, mt.get("foto") or {}, foto)
        excel.CalculateFull()
        wb.Save()
    finally:
        if wb is not None:
            wb.Close(SaveChanges=False)
        excel.Quit()
        pythoncom.CoUninitialize()
    return avisos


def _insertar_foto_com(wb, cfg, foto):
    if not cfg.get("rango"):
        return ["El mapeo no define la posición de la foto"]
    ws = wb.Worksheets(cfg.get("hoja", "FORMATO"))
    rng = ws.Range(cfg["rango"])
    m = float(cfg.get("margen_pt", 2))
    izq, arr = rng.Left + m, rng.Top + m
    ancho, alto = rng.Width - 2 * m, rng.Height - 2 * m
    w, h = _tam_imagen(foto)
    esc = min(ancho / w, alto / h)
    w2, h2 = w * esc, h * esc
    # AddPicture(archivo, LinkToFile=False, SaveWithDocument=True, ...): la imagen queda embebida
    shp = ws.Shapes.AddPicture(os.path.abspath(foto), False, True,
                               izq + (ancho - w2) / 2, arr + (alto - h2) / 2, w2, h2)
    shp.Placement = 1  # moverse y cambiar tamaño con celdas
    shp.Name = "FOTO_SOLICITANTE"
    return []


def _tam_imagen(ruta):
    try:
        from PIL import Image
        with Image.open(ruta) as im:
            return im.size
    except Exception:
        return (3, 4)  # proporción típica de foto carné si no se puede leer


def buscar_foto(ruta_pdf, datos):
    """Busca la foto en la carpeta del PDF por el nombre indicado en el PDF (o la más parecida)."""
    carpeta = os.path.dirname(os.path.abspath(ruta_pdf))
    nombre = datos.get("foto_archivo", "")
    if not nombre:
        return None
    exacta = os.path.join(carpeta, nombre)
    if os.path.exists(exacta):
        return exacta
    base = norm(os.path.splitext(nombre)[0])
    for f in os.listdir(carpeta):
        if norm(os.path.splitext(f)[0]) == base and f.lower().endswith((".jpg", ".jpeg", ".png", ".bmp")):
            return os.path.join(carpeta, f)
    return None
