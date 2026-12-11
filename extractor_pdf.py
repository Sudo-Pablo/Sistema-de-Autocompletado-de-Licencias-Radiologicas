# -*- coding: utf-8 -*-
"""Extrae los datos de la solicitud GOB.EC (request-XXXX-signed.pdf) a un diccionario."""
import re

_TR = str.maketrans("áéíóúüñÁÉÍÓÚÜÑ", "aeiouunAEIOUUN")


def norm(s):
    """Minúsculas sin tildes, conservando la longitud del texto."""
    return s.translate(_TR).lower()


IGNORAR = [r"^generado por: www\.gob\.ec", r"^actualizaci.n de licencia personal en materia de seguridad$",
           r"^emisi.n de licencia personal", r"^radiol.gica$", r"^solicitud no\.",
           r"^si usted deja de laborar", r"^autoridad reguladora$", r"^unicamente se emitiran",
           r"^estudios profesionales llenar", r"^estudios profesionales$", r"^experiencia$", r"^equipo$",
           r"^radioisotopo$", r"^datos del solicitante$", r"^informacion de solicitud del tramite$",
           r"^solicitud de actualizacion de licencia", r"^reingreso de solicitud por cierre de tramite \("]

SECCIONES = [(r"^1\. datos personales", "personal"), (r"^2\. institucion de trabajo", "inst"),
             (r"^otras:?$", "otras"), (r"^3\. formacion", "formacion"), (r"^3\.2 cursos", "cursos"),
             (r"^3\.4 descripcion de sus funciones", "funciones"), (r"^4\. equipo", "equipo"),
             (r"^5\. fuente", "fuente"), (r"^6\. actualizacion a realizar", "actualizacion"),
             (r"^requisitos:?$", "requisitos"), (r"^datos para facturacion", "facturacion")]

# Rótulos sin ":" (se reconocen por el inicio de la línea). Los más largos primero.
SIN_DOS_PUNTOS = sorted([
    "tipo de identificacion", "documento de identificacion", "nombres y apellidos", "razon social (empresa)",
    "correo electronico del personal ocupacional que solicitaria el servicio",
    "telefono celular del personal ocupacional que solicitaria el servicio",
    "fecha de nacimiento", "nacionalidad", "numero de cedula", "razon social", "¿trabaja en otra institucion?",
    "descripcion", "correo electronico", "telefono", "identificacion"], key=len, reverse=True)

# (sección, rótulo normalizado) -> nombre de campo claro
CAMPOS = {
    ("tramite", "tramite"): "tramite", ("tramite", "tipo de identificacion"): "tipo_identificacion",
    ("tramite", "documento de identificacion"): "documento_identificacion",
    ("tramite", "nombres y apellidos"): "nombres_y_apellidos", ("tramite", "razon social (empresa)"): "razon_social_empresa",
    ("tramite", "correo electronico"): "correo_solicitante", ("tramite", "telefono"): "telefono_solicitante",
    ("tramite", "reingreso de solicitud por cierre de tramite?"): "reingreso",
    ("tramite", "tipo de licencia"): "tipo_licencia", ("tramite", "codigo n°"): "codigo",
    ("tramite", "n° de renovacion"): "renovacion",
    ("personal", "genero"): "genero", ("personal", "apellidos"): "apellidos", ("personal", "nombres"): "nombres",
    ("personal", "fecha de nacimiento"): "fecha_nacimiento", ("personal", "nacionalidad"): "nacionalidad",
    ("personal", "numero de cedula"): "cedula", ("personal", "provincia"): "provincia", ("personal", "ciudad"): "ciudad",
    ("personal", "direccion"): "direccion", ("personal", "telefono convencional"): "telefono_convencional",
    ("personal", "codigo postal"): "codigo_postal",
    ("personal", "telefono celular del personal ocupacional que solicitaria el servicio"): "celular",
    ("personal", "correo electronico del personal ocupacional que solicitaria el servicio"): "correo",
    ("personal", "adjuntar fotografia actualizada"): "foto_archivo",
    ("inst", "numero de ruc"): "inst_ruc", ("inst", "razon social"): "inst_razon_social", ("inst", "tipo"): "inst_tipo",
    ("inst", "provincia"): "inst_provincia", ("inst", "ciudad"): "inst_ciudad", ("inst", "telefono"): "inst_telefono",
    ("inst", "direccion"): "inst_direccion", ("inst", "correo electronico"): "inst_correo",
    ("inst", "practica (area donde trabaja)"): "inst_practica", ("inst", "horas de trabajo por semana"): "inst_horas",
    ("inst", "¿trabaja en otra institucion?"): "trabaja_otra_institucion",
    ("formacion", "institucion educativa"): "institucion_educativa", ("formacion", "titulo obtenido"): "titulo",
    ("formacion", "n° registro senescyt"): "registro_senescyt",
    ("experiencia", "area de trabajo"): "experiencia_area", ("experiencia", "tiempo (meses)"): "experiencia_meses",
    ("funciones", "funciones"): "funciones", ("actualizacion", "descripcion"): "descripcion_actualizacion",
    ("facturacion", "numero de ruc / cedula"): "fact_ruc_cedula",
    ("facturacion", "razon social / nombres completos"): "fact_razon_social", ("facturacion", "direccion"): "fact_direccion",
    ("facturacion", "telefono"): "fact_telefono", ("facturacion", "correo electronico"): "fact_correo",
}
LISTAS = {  # sección -> (nombre lista, rótulo que inicia un elemento nuevo, renombres)
    "otras": ("otras_instituciones", "ruc", {"nombre o razon social": "razon_social", "e-mail": "correo",
                                            "practica (area donde trabaja)": "practica",
                                            "horas de trabajo por semana": "horas"}),
    "cursos": ("cursos", "nombre evento", {"nombre evento": "nombre", "fecha realizada": "fecha",
                                           "duracion (horas)": "duracion_horas"}),
    "equipo": ("equipos", "practica", {"energia maxima/potencial": "energia", "ma. maximo": "ma_maximo",
                                       "tecnica (equipo)": "tecnica"}),
    "fuente": ("fuentes", "nombre de la fuente radiactiva", {"nombre de la fuente radiactiva": "nombre",
                                                             "actividad maxima (bq - ci)": "actividad"}),
}
MULTILINEA = {"tramite", "direccion", "inst_direccion", "inst_razon_social", "razon_social", "nombre", "tecnica",
              "funciones", "descripcion_actualizacion", "correo", "fact_direccion", "fact_razon_social", "titulo"}
ARCHIVO = re.compile(r"^(.+?\.(?:jpe?g|png|pdf|bmp|gif))\s*([\d.,]+\s*[KMG]?B)?$", re.I)


def _clave(lbl):
    return re.sub(r"[\s:]+$", "", re.sub(r"\s+", " ", lbl)).strip()


def _dividir(linea):
    """Devuelve (rótulo_normalizado, valor) o None si la línea no tiene rótulo."""
    n = norm(linea)
    m = re.match(r"^([^:@\d]{2,90}?)\s*::?\s*(.*)$", linea)
    if m:  # rótulo con ":" o "::" (prioridad)
        return _clave(norm(m.group(1))), m.group(2).strip()
    for p in SIN_DOS_PUNTOS:
        if n.startswith(p) and (len(n) == len(p) or n[len(p)] in " :"):
            return p, linea[len(p):].lstrip(" :").strip()
    m = re.match(r"^([^:]{2,90}?)\s*::?\s*(.*)$", linea)
    if m and not re.match(r"^https?$", m.group(1).strip(), re.I):
        return _clave(norm(m.group(1))), m.group(2).strip()
    return None


def texto_pdf(ruta):
    import pdfplumber
    with pdfplumber.open(ruta) as pdf:
        return "\n".join((p.extract_text() or "") for p in pdf.pages)


def extraer_texto(texto):
    d = {"otras_instituciones": [], "cursos": [], "equipos": [], "fuentes": [], "requisitos_archivos": []}
    m = re.search(r"Solicitud No\.\s*(\S+)\s+(\d{4}-\d{2}-\d{2})", texto)
    if m:
        d["solicitud_no"], d["fecha_solicitud"] = m.group(1), m.group(2)
    seccion, ultimo = "tramite", None  # ultimo = (dict destino, clave)
    for bruta in texto.splitlines():
        linea = bruta.strip()
        if not linea:
            continue
        n = norm(linea)
        if any(re.match(p, n) for p in IGNORAR):
            continue
        sec = next((s for p, s in SECCIONES if re.match(p, n)), None)
        if sec:
            seccion, ultimo = sec, None
            if sec == "funciones":
                d["funciones"], ultimo = "", (d, "funciones")
            continue
        if seccion == "cursos" and re.match(r"^(area de trabajo|tiempo \(meses\))", n):
            seccion = "experiencia"
        if seccion == "requisitos":
            a = ARCHIVO.match(linea)
            if a:
                d["requisitos_archivos"].append(a.group(1).strip())
            continue
        if ultimo and ultimo[1] == "foto_archivo" and not ultimo[0][ultimo[1]]:
            a = ARCHIVO.match(linea)
            ultimo[0]["foto_archivo"] = a.group(1).strip() if a else linea
            ultimo = None
            continue
        partes = None if (ultimo and ultimo[1] == "funciones") else _dividir(linea)
        if partes is None:
            if ultimo and (ultimo[1] in MULTILINEA or not ultimo[0].get(ultimo[1])):
                dest, k = ultimo
                dest[k] = (dest[k] + " " + linea).strip()
            continue
        lbl, val = partes
        val = re.sub(r":+$", "", val).strip()
        if seccion in LISTAS:
            nombre, inicio, ren = LISTAS[seccion]
            if lbl == inicio or not d[nombre]:
                d[nombre].append({})
            k = ren.get(lbl, re.sub(r"\W+", "_", lbl).strip("_"))
            d[nombre][-1][k] = val
            ultimo = (d[nombre][-1], k)
            continue
        k = CAMPOS.get((seccion, lbl)) or seccion + "_" + re.sub(r"\W+", "_", lbl).strip("_")
        d[k] = val
        ultimo = (d, k)
    if "tipo_identificacion" in d:
        d["tipo_identificacion"] = re.sub(r"\s*\(\d+\)$", "", d["tipo_identificacion"])
    return d


def extraer(ruta_pdf):
    return extraer_texto(texto_pdf(ruta_pdf))


def advertencias(d):
    """Campos vacíos o dudosos para que el funcionario los revise."""
    av = []
    for k, rot in [("cedula", "Cédula"), ("apellidos", "Apellidos"), ("nombres", "Nombres"),
                   ("tipo_licencia", "Tipo de Licencia"), ("titulo", "Título obtenido"),
                   ("fecha_nacimiento", "Fecha de nacimiento"), ("correo", "Correo personal")]:
        if not str(d.get(k, "")).strip():
            av.append(f"Campo vacío: {rot}")
    ced = str(d.get("cedula", ""))
    if ced and not re.fullmatch(r"\d{10}", ced):
        av.append(f"Cédula con formato dudoso: '{ced}'")
    if d.get("documento_identificacion") and ced and d["documento_identificacion"] != ced:
        av.append("La cédula de Datos Personales no coincide con el documento del solicitante")
    f = str(d.get("fact_ruc_cedula", ""))
    if f and not re.fullmatch(r"\d{10}|\d{13}", f):
        av.append(f"RUC/Cédula de facturación dudoso: '{f}'")
    for i, o in enumerate(d.get("otras_instituciones", []), 1):
        nom = o.get("razon_social", f"institución {i}")
        if re.fullmatch(r"[\d\s()+-]{6,}", o.get("practica", "")):
            av.append(f"Otra institución '{nom}': la Práctica parece un número de teléfono ('{o['practica']}')")
        if o.get("telefono") and not re.search(r"\d", o["telefono"]):
            av.append(f"Otra institución '{nom}': Teléfono sin números ('{o['telefono']}')")
        for k in ("tipo", "provincia"):
            if not o.get(k):
                av.append(f"Otra institución '{nom}': falta '{k}'")
    for e in d.get("equipos", []):
        if not re.search(r"\d", e.get("energia", "")):
            av.append("Equipo sin energía/potencial numérico")
    if not d.get("foto_archivo"):
        av.append("El PDF no indica el nombre del archivo de fotografía")
    return av


if __name__ == "__main__":
    import json, sys
    datos = extraer(sys.argv[1])
    print(json.dumps(datos, ensure_ascii=False, indent=2))
    print("\nADVERTENCIAS:\n- " + "\n- ".join(advertencias(datos)))
