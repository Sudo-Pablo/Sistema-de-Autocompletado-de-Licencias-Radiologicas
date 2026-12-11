# -*- coding: utf-8 -*-
"""Corrige ortografía (tildes) en las plantillas .xlsx editando el XML directamente.

No usa openpyxl a propósito: openpyxl borra las imágenes de encabezado y pie de página.
Solo se reemplazan textos completos (celda entera) según la tabla CORRECCIONES; todo lo demás del archivo queda igual.
Además elimina, en la hoja FORMATO, textos sueltos fuera de la licencia (columnas después de la J), que hacían
que la licencia se imprimiera en 4 páginas.

Uso:  python herramientas/corregir_ortografia_plantillas.py [carpeta_plantillas]   (por defecto: plantillas)
"""
import html
import os
import re
import sys
import zipfile

CORRECCIONES = {
    # Tildes
    "ACTIVIDAD MAXIMA": "ACTIVIDAD MÁXIMA",
    "ACTUALIZACION": "ACTUALIZACIÓN",
    "AMPLIACION": "AMPLIACIÓN",
    "AMPLIACION:": "AMPLIACIÓN:",
    "AUTORIZACION DE OFICIAL": "AUTORIZACIÓN DE OFICIAL",
    "AUTORIZACION N°": "AUTORIZACIÓN N°",
    "CANTON": "CANTÓN",
    "CEDULA": "CÉDULA",
    "CORREO ELECTRONICO": "CORREO ELECTRÓNICO",
    "DE SEGURIDAD RADIOLOGICA": "DE SEGURIDAD RADIOLÓGICA",
    "DE SEGURIDAD RADIOLOGICA-AUXILIAR-B": "DE SEGURIDAD RADIOLÓGICA-AUXILIAR-B",
    "DE SEGURIDAD RADIOLOGICA-PROFESIONAL-A": "DE SEGURIDAD RADIOLÓGICA-PROFESIONAL-A",
    "DIRECCION": "DIRECCIÓN",
    "EMISION:": "EMISIÓN:",
    "ENERGIA MAXIMA": "ENERGÍA MÁXIMA",
    "EQUIPOS GENERADORES DE RADIACION": "EQUIPOS GENERADORES DE RADIACIÓN",
    "EXPIRACION:": "EXPIRACIÓN:",
    "GENERO": "GÉNERO",
    "INSTITUCION 1": "INSTITUCIÓN 1",
    "INSTITUCION 2": "INSTITUCIÓN 2",
    "INSTITUCION 3": "INSTITUCIÓN 3",
    "INSTITUCION DE TRABAJO (1):": "INSTITUCIÓN DE TRABAJO (1):",
    "INSTALACION Y MANTENIMIENTO\n\n(RO: XXXXX, XXXX,XXXX,\nRM: XXXX, XXXX\nRI: XXXXXX\nRV: XXXXXX,XXXX\n\nRXS: XXXX, XXXX)":
        "INSTALACIÓN Y MANTENIMIENTO\n\n(RO: XXXXX, XXXX,XXXX,\nRM: XXXX, XXXX\nRI: XXXXXX\nRV: XXXXXX,XXXX\n\nRXS: XXXX, XXXX)",
    "mA MAXIMO": "mA MÁXIMO",
    "N° DE CEDULA:": "N° DE CÉDULA:",
    "POTENCIAL O ENERGIA MAXIMA": "POTENCIAL O ENERGÍA MÁXIMA",
    "PRACTICA\n (TECNICA)": "PRÁCTICA\n (TÉCNICA)",
    "PRACTICA \n(TECNICA)": "PRÁCTICA \n(TÉCNICA)",
    "PRACTICA (TECNICA)": "PRÁCTICA (TÉCNICA)",
    "PRACTICA (TECNICA:TIPO DE EQUIPOS)": "PRÁCTICA (TÉCNICA: TIPO DE EQUIPOS)",
    "PROFESION:": "PROFESIÓN:",
    "RADIOISOTOPO": "RADIOISÓTOPO",
    "RENOVACION N°:": "RENOVACIÓN N°:",
    "SUBSECRETARIA DE PLANIFICACION TECNICA Y DESARROLLO DEL SECTOR ELECTRICO":
        "SUBSECRETARÍA DE PLANIFICACIÓN TÉCNICA Y DESARROLLO DEL SECTOR ELÉCTRICO",
    "TELEFONO": "TELÉFONO",
    # Tilde grave (ò, à) en lugar de aguda
    "Actualizaciòn": "Actualización",
    "Còdigo": "Código",
    "Expediciòn": "Expedición",
    "Expiraciòn": "Expiración",
    "Profesiòn": "Profesión",
    "Renovaciòn Nº": "Renovación Nº",
    "mA MÀXIMO": "mA MÁXIMO",
    # Errores de escritura
    "CUIDAD": "CIUDAD",
    "RADIOIOSOTOPO": "RADIOISÓTOPO",
    "DIRECTORA DE LICENCIAMIENTO  Y PROTECCIÓN RADIOLÓGICA": "DIRECTORA DE LICENCIAMIENTO Y PROTECCIÓN RADIOLÓGICA",
    "PERFILAJE DE POZOS  (GENERADOR DE NEUTRONES)": "PERFILAJE DE POZOS (GENERADOR DE NEUTRONES)",
    "ING. NATHALY MORA H,": "ING. NATHALY MORA H.",
    # Encabezado del cargo: en las demás plantillas dice SUBSECRETARIO (además tenía un espacio al final)
    "SUBSECRETARIA DE CONTROL Y APLICACIONES NUCLEARES ": "SUBSECRETARIO DE CONTROL Y APLICACIONES NUCLEARES",
    # Nombres de firmantes: se unifica con la forma que ya usa la mayoría de las plantillas
    "ING. BYRON TIPAN C.": "ING. BYRON TIPÁN C.",
    "ING. ROBERTO YUNGAN G.": "ING. ROBERTO YUNGÁN G.",
    "MGS. LUIS IVAN SANCHEZ LOOR": "MGS. LUIS IVÁN SÁNCHEZ LOOR",
    "MSC. NATALI CHAVEZ O.": "MSC. NATALÍ CHÁVEZ O.",
    "MSC. NATALI CHÁVEZ": "MSC. NATALÍ CHÁVEZ O.",
    "MSC. NATALI CHÁVEZ O.": "MSC. NATALÍ CHÁVEZ O.",
    "QUIM. RAUL UQUILLAS": "QUÍM. RAÚL UQUILLAS",
    # Formas correctas confirmadas por el usuario (2026-12-11)
    "ING. GABRIELA ALTAMIRANO": "ING. GABRIELA ALTAMIRANO M.",
    "ING. NATHALY MORA": "ING. NATHALY MORA H.",
    "MSC. NATALÍ CHÁVEZ": "MSC. NATALÍ CHÁVEZ O.",
    "BATC/RYG/NCO": "BTC/RYG/NCO",
    # Espacios sobrantes al inicio/final de títulos de columna
    " RESPONSABLE OT ": "RESPONSABLE OT",
    "DIRECTORA DE LICENCIAMIENTO Y PROTECCIÓN RADIOLÓGICA ": "DIRECTORA DE LICENCIAMIENTO Y PROTECCIÓN RADIOLÓGICA",
}
COLUMNA_MAX_FORMATO = 10  # J: la licencia ocupa A:J

# Cambios de una celda concreta (cuando el mismo texto se usa bien en otra celda y no se puede reemplazar en general):
# (inicio del nombre del archivo, hoja, celda, texto actual esperado, texto nuevo)
CELDAS = [
    # Confirmado por el usuario (2026-12-11): la tercera fila de la tabla de OSR es de fuentes ABIERTAS
    ("5.- AUTORIZACION OSR", "FORMATO", "A27", "FUENTES RADIACTIVAS SELLADAS", "FUENTES RADIACTIVAS ABIERTAS"),
    # Especialista (2026-12-11): la columna W tiene a la Directora pero su título decía RESPONSABLE OT
    # (el título correcto estaba suelto en W4); y U ("RESPONSABLE OFICINA TÉCNICA") es el mismo cargo que RESPONSABLE OT.
    ("2. LICENCIA OCUPACIONAL ESPECIALISTA", "LICENCIAA", "U1", "RESPONSABLE OFICINA TÉCNICA ", "RESPONSABLE OT"),
    ("2. LICENCIA OCUPACIONAL ESPECIALISTA", "LICENCIAA", "W1", "RESPONSABLE OT",
     "DIRECTORA DE LICENCIAMIENTO Y PROTECCIÓN RADIOLÓGICA"),
    # Profesional OTQ: el título de la columna de cédula tenía pegado el nombre de la Subsecretaría
    ("1. LICENCIA OCUPACIONAL PROFESIONAL A - OTQ", "LICENCIAA", "A1",
     "SUBSECRETARÍA DE PLANIFICACIÓN TÉCNICA Y DESARROLLO DEL SECTOR ELÉCTRICO", "CÉDULA"),
]

# Celdas sueltas fuera de la tabla que se eliminan: (inicio del archivo, hoja, celda, texto esperado, "celda" o "valor")
# "celda" quita la celda completa (texto y formato); "valor" quita solo el texto y conserva el formato de la columna.
BORRAR = [
    ("2. LICENCIA OCUPACIONAL ESPECIALISTA", "LICENCIAA", "W4", "DIRECTORA DE LICENCIAMIENTO Y PROTECCIÓN RADIOLÓGICA ", "celda"),
    ("4. LICENCIA OCUPACIONAL MANTENIMIENTO", "LICENCIAA", "V5", "DIRECTORA DE LICENCIAMIENTO Y PROTECCIÓN RADIOLÓGICA ", "celda"),
    ("1. LICENCIA OCUPACIONAL PROFESIONAL A - OTC", "LICENCIAA", "N3", "A", "valor"),
]


def borrar_celda(hoja_xml, ss_xml, celda, esperado, modo, cambios):
    textos = textos_compartidos(ss_xml)
    m = re.search(rf'<c r="{celda}"(?P<attrs>[^>]*?)(?:/>|>(?P<cont>.*?)</c>)', hoja_xml, re.S)
    if not m or 't="s"' not in m.group("attrs"):
        return hoja_xml
    v = re.search(r"<v>(\d+)</v>", m.group("cont") or "")
    if not v or textos[int(v.group(1))].strip() != esperado.strip():
        return hoja_xml
    if modo == "celda":
        nuevo = ""
    else:
        nuevo = f'<c r="{celda}"' + re.sub(r'\s*t="s"', "", m.group("attrs")) + "/>"
    cambios.append((f"{celda}: {esperado.strip()}", "(eliminado)"))
    return hoja_xml[:m.start()] + nuevo + hoja_xml[m.end():]


def textos_compartidos(ss_xml):
    return [html.unescape("".join(re.findall(r"<t[^>]*>(.*?)</t>", si, re.S)))
            for si in re.findall(r"<si>(.*?)</si>", ss_xml, re.S)]


def fijar_celda(hoja_xml, ss_xml, celda, actual, nuevo, cambios):
    """Hace que una celda de texto compartido apunte a 'nuevo' (lo agrega a la lista si no existe)."""
    textos = textos_compartidos(ss_xml)
    m = re.search(rf'<c r="{celda}"[^>]*t="s"[^>]*>\s*<v>(\d+)</v>', hoja_xml)
    if not m or textos[int(m.group(1))].strip() != actual.strip():
        return hoja_xml, ss_xml
    if nuevo in textos:
        idx = textos.index(nuevo)
    else:
        idx = len(textos)
        ss_xml = ss_xml.replace("</sst>", f"<si><t>{html.escape(nuevo, quote=False)}</t></si></sst>")
        ss_xml = re.sub(r'uniqueCount="(\d+)"', lambda u: f'uniqueCount="{int(u.group(1)) + 1}"', ss_xml, count=1)
    ini, fin = m.span(1)
    cambios.append((f"{celda}: {actual}", nuevo))
    return hoja_xml[:ini] + str(idx) + hoja_xml[fin:], ss_xml


def col_num(ref):
    n = 0
    for ch in re.match(r"[A-Z]+", ref).group(0):
        n = n * 26 + ord(ch) - 64
    return n


def corregir_shared_strings(xml, cambios):
    def rep(m):
        attrs, original = m.group(1), html.unescape(m.group(2))
        texto = original.replace("\r\n", "\n")  # Excel guarda los saltos de línea como \r\n
        nuevo = CORRECCIONES.get(texto)
        if nuevo is None:
            return m.group(0)
        cambios.append((texto, nuevo))
        if "\r\n" in original:
            nuevo = nuevo.replace("\n", "\r\n")
        return f"<si><t{attrs}>{html.escape(nuevo, quote=False)}</t></si>"
    return re.sub(r"<si><t([^>]*)>(.*?)</t></si>", rep, xml, flags=re.S)


def ruta_hoja(z, nombre):
    wb = z.read("xl/workbook.xml").decode("utf-8")
    rid = re.search(rf'<sheet [^>]*name="{re.escape(nombre)}"[^>]*r:id="([^"]+)"', wb).group(1)
    rels = z.read("xl/_rels/workbook.xml.rels").decode("utf-8")
    destino = re.search(rf'<Relationship [^>]*Id="{rid}"[^>]*Target="([^"]+)"', rels) or \
        re.search(rf'<Relationship [^>]*Target="([^"]+)"[^>]*Id="{rid}"', rels)
    t = destino.group(1)
    return t.lstrip("/") if t.startswith("/") else "xl/" + t


def quitar_sueltos(xml, eliminados):
    def rep(m):
        celda = m.group(0)
        ref = re.search(r'\br="([A-Z]+\d+)"', celda).group(1)
        if col_num(ref) > COLUMNA_MAX_FORMATO and "<v>" in celda:
            eliminados.append(ref)
            return ""
        return celda
    return re.sub(r"<c\b[^>]*?(?:/>|>.*?</c>)", rep, xml, flags=re.S)


def procesar(ruta):
    with zipfile.ZipFile(ruta) as z:
        entradas = [(i, z.read(i.filename)) for i in z.infolist()]
        hoja_formato = ruta_hoja(z, "FORMATO")
    cambios, eliminados, nuevas = [], [], []
    for info, datos in entradas:
        if info.filename == "xl/sharedStrings.xml":
            datos = corregir_shared_strings(datos.decode("utf-8"), cambios).encode("utf-8")
        elif info.filename == hoja_formato:
            datos = quitar_sueltos(datos.decode("utf-8"), eliminados).encode("utf-8")
        nuevas.append((info, datos))
    nombre = os.path.basename(ruta)
    for prefijo, hoja, celda, actual, nuevo in CELDAS:
        if not nombre.startswith(prefijo):
            continue
        with zipfile.ZipFile(ruta) as z:
            ruta_h = ruta_hoja(z, hoja)
        i_h = next(i for i, (inf, _) in enumerate(nuevas) if inf.filename == ruta_h)
        i_s = next(i for i, (inf, _) in enumerate(nuevas) if inf.filename == "xl/sharedStrings.xml")
        h_xml, s_xml = fijar_celda(nuevas[i_h][1].decode("utf-8"), nuevas[i_s][1].decode("utf-8"), celda, actual, nuevo, cambios)
        nuevas[i_h] = (nuevas[i_h][0], h_xml.encode("utf-8"))
        nuevas[i_s] = (nuevas[i_s][0], s_xml.encode("utf-8"))
    for prefijo, hoja, celda, esperado, modo in BORRAR:
        if not nombre.startswith(prefijo):
            continue
        with zipfile.ZipFile(ruta) as z:
            ruta_h = ruta_hoja(z, hoja)
        i_h = next(i for i, (inf, _) in enumerate(nuevas) if inf.filename == ruta_h)
        i_s = next(i for i, (inf, _) in enumerate(nuevas) if inf.filename == "xl/sharedStrings.xml")
        h_xml = borrar_celda(nuevas[i_h][1].decode("utf-8"), nuevas[i_s][1].decode("utf-8"), celda, esperado, modo, cambios)
        nuevas[i_h] = (nuevas[i_h][0], h_xml.encode("utf-8"))
    if not cambios and not eliminados:
        return cambios, eliminados
    tmp = ruta + ".tmp"
    with zipfile.ZipFile(tmp, "w", zipfile.ZIP_DEFLATED) as zo:
        for info, datos in nuevas:
            zo.writestr(info, datos)
    os.replace(tmp, ruta)
    return cambios, eliminados


if __name__ == "__main__":
    carpeta = sys.argv[1] if len(sys.argv) > 1 else "plantillas"
    for nombre in sorted(os.listdir(carpeta)):
        if nombre.lower().endswith(".xlsx") and not nombre.startswith("~$"):
            if os.path.exists(os.path.join(carpeta, "~$" + nombre)):
                print(f"{nombre}: OMITIDO, está abierto en Excel. Ciérrelo y vuelva a ejecutar.")
                continue
            cambios, eliminados = procesar(os.path.join(carpeta, nombre))
            print(f"{nombre}: {len(cambios)} textos corregidos; celdas sueltas quitadas en FORMATO: {eliminados or 'ninguna'}")
            for a, b in cambios:
                print(f"    {a!r} -> {b!r}")
