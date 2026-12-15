# Autorrelleno de Licencias Ocupacionales

Herramienta de la Dirección de Licenciamiento y Protección Radiológica para llenar los formatos Excel de las licencias
ocupacionales de seguridad radiológica a partir del expediente descargado de GOB.EC: el PDF de la solicitud, la
fotografía y los certificados.

El técnico revisa y corrige los datos en pantalla y descarga una **copia** llena del formato Excel (`.xlsx`), con la foto
en la licencia imprimible. La decisión final siempre es del técnico/revisor: la herramienta sugiere y avisa, nunca decide.

- **Funciona sin internet y sin instalar nada.** Es una sola página web que se abre en el navegador (Edge, Chrome,
  Firefox o Safari). Los datos del solicitante **no salen del equipo**: la lectura del PDF, el reconocimiento de texto
  de los documentos escaneados (OCR) y el llenado del Excel ocurren dentro del navegador.
- **No modifica las plantillas originales.** Las plantillas, el mapeo y el catálogo de prácticas van incluidos en la página.
- No necesita Microsoft Excel para llenar; Excel solo se usa después para revisar e imprimir.

## 1. Cómo abrirla

Hay dos formas, con la misma página:

| Forma | Cómo | Ventaja |
|---|---|---|
| Archivo | Abrir con doble clic `AutorrellenoLicencias.html` (es el mismo archivo que `docs/index.html`) | Funciona sin internet en cualquier equipo |
| Enlace web | La dirección de GitHub Pages del repositorio (carpeta `docs/`) | Siempre está en la última versión |

La versión aparece al pie de la página (por ejemplo «Versión 2026-12-15»).

## 2. Uso paso a paso

1. **Oficina técnica (paso 1).** Elija OTC, OTG u OTQ. Escriba quién elabora la licencia (nombre y siglas) y revise el
   responsable de la oficina. Las siglas de la licencia quedan como «ELABORA/RESPONSABLE/NCO». El navegador recuerda
   estos datos para la próxima vez.
2. **Expediente (paso 2).** Arrastre la carpeta del expediente, o elija los archivos: el PDF de la solicitud, la foto y
   los certificados. También se leen los archivos dentro de un `.zip`.
3. **Revisar los datos (paso 3).**
   - **Tipo de licencia:** el sistema lo sugiere con sus razones (Profesional A, Especialista, Auxiliar, Mantenimiento u
     OSR). Puede cambiarlo.
   - **Datos personales y profesionales:** puede corregir cualquier dato. El botón amarillo ↻ devuelve el valor leído de
     la solicitud.
   - **Prácticas:** se eligen con menús del catálogo oficial, fila por fila. Lo que escribió el solicitante se muestra
     solo como referencia.
   - **Documentos del expediente:** lista de los requisitos que se exigen, con su fecha de emisión y su vigencia. Cada
     documento, incluida la solicitud, se puede abrir con **Revisar documento** (con acercar, alejar y girar) y su
     texto con **Ver texto leído**. El tipo y la fecha de cada certificado se pueden corregir.
4. **Generar la licencia (paso 4).** Pulse **Generar licencia Excel**. Se descarga la copia llena para revisarla en Excel
   e imprimirla.

En pantallas anchas, la columna derecha acompaña la página mientras se desplaza. Muestra:

- **Avisos** en naranja (revisar) y **errores** en rojo (impiden generar). Al hacer clic en un aviso, la página va al
  lugar donde se corrige.
- **Vista previa de la licencia:** cómo quedará la hoja de impresión con los datos actuales. Es solo para mirar.

Los avisos naranjas nunca bloquean: quedan a criterio del técnico. Solo bloquean, en rojo, un texto demasiado largo para
la licencia impresa y la profesión faltante.

## 3. Qué llena y qué no

**Llena:** cédula, nombre, profesión (título de tercer nivel), especialidad, prácticas con sus valores máximos,
instituciones de trabajo, datos personales, foto y, si se indican en el paso 1, los firmantes y sus siglas.

**Reglas principales:**
- **Ningún campo queda en blanco.** Las filas de práctica sin uso, las instituciones sobrantes y la especialidad sin
  título de cuarto nivel se escriben como `XXXXXXXX`.
- **Profesión.** Se toma de la solicitud. Si la solicitud solo trae títulos de cuarto nivel, se busca en los documentos
  (registro SENESCYT o Dato Seguro). Si no aparece, el campo queda vacío con un error en rojo. Se escribe en la forma del
  género del solicitante (LICENCIADO → LICENCIADA).
- **Especialidad.** Se llena en todos los tipos de licencia (por ejemplo, odontólogos con especialidad en Profesional A).
- **Prácticas y valores.** Las prácticas y los valores máximos salen del catálogo oficial
  (`Clasificacion_practicas_categoria_riesgo.xlsx`), no de lo que declara el solicitante.
  - Radiodiagnóstico y radiología intervencionista van sin técnica; las demás prácticas llevan su técnica entre paréntesis.
  - Con varias prácticas en una fila, kV y mA llevan el mayor valor.
  - Mantenimiento escribe todo en un bloque: «INSTALACIÓN Y MANTENIMIENTO (PRÁCTICA: técnicas; …)».
  - Especialista lleva solo el nombre de la práctica: no pide kV, mA ni actividad.
- **Vigencia de los documentos.** Se calcula siempre con la fecha **original** de la solicitud, aunque el documento se
  haya subido después (subsanación).
  - Certificados médico y laboral: 3 meses.
  - Psicológico, generadores, fuentes y examen adicional: 1 año.

**No llena (quedan para los revisores):** fechas de emisión, actualización, ampliación y expiración. Los firmantes se
conservan de la plantilla, salvo lo indicado en el paso 1.

## 4. Para quien mantiene la herramienta

El código está en `web/`. El detalle técnico, las pruebas y la publicación están en
[`web/LEEME.md`](web/LEEME.md).

- **Construir la página** (tras cambiar código, plantillas, mapeo o catálogo):
  ```
  cd web
  npm install        (solo la primera vez)
  npm run build
  ```
  Esto genera `web/distribucion/AutorrellenoLicencias.html` y `docs/index.html`, que son el mismo archivo.
- **Plantillas** (`plantillas/`): los 15 formatos `.xlsx`, 5 tipos × 3 oficinas. Si la institución actualiza un formato
  `.xls`, ábralo en Excel, guárdelo como *Libro de Excel (.xlsx)* con el mismo nombre en `plantillas/` y vuelva a
  construir. No guarde las plantillas con otros programas, porque pueden perder los logos del encabezado y del pie.
- **Catálogo de prácticas** (`Clasificacion_practicas_categoria_riesgo.xlsx`): prácticas, técnicas, categoría, tipo de
  fuente, requisitos y rango de valores. Al construir, la consola indica cuántas técnicas leyó y cuántas tienen valores.
- **Mapeo** (`mapeo.json`, guardar en UTF-8): qué dato va en cada columna de la hoja de datos de cada plantilla:
  ```json
  {"encabezado": "Nombre", "ocurrencia": 1, "valor": "{apellidos} {nombres}"}
  ```
  - `encabezado` es el texto del título de la columna en la fila 1 (sin importar tildes ni mayúsculas).
  - `ocurrencia` indica cuál usar si el título se repite.
  - `valor` es el texto con campos entre llaves.
  - `max_caracteres` fija el largo máximo por campo (más largo = error rojo). Valores actuales: nombre completo 70,
    profesión 70, especialidad 55.

  Campos útiles:
  - De la persona: `cedula`, `nombres`, `apellidos`, `titulo`, `especialidad`, `renovacion`, `genero`,
    `fecha_nacimiento`, `direccion`, `ciudad`, `provincia`, `celular`, `correo`.
  - Instituciones: `institucion1`… (una por columna) e `{instituciones}` (todas, una por línea).
  - Por fila de prácticas: `gen_practica`, `gen_energia`, `gen_ma`, `sel_practica`, `sel_radioisotopo`,
    `sel_actividad`, `abi_practica`, `abi_radioisotopo`, `abi_actividad`.
  - Todas las prácticas juntas: `practicas`.

## 5. Privacidad y seguridad

- Los expedientes reales (PDF, fotos, certificados, licencias) **nunca se suben** a GitHub. El archivo `.gitignore`
  excluye `Licencias_reales_de_prueba/`, las salidas y todo PDF, imagen o `.zip`. Revise la lista de cambios antes de
  cada *commit*.
- La página no tiene conexión: su política de seguridad le impide enviar o descargar datos. Los certificados médicos y
  psicológicos son datos sensibles (LOPDP) y no salen del equipo.
- Lo único que guarda el navegador es la oficina, los firmantes y las preferencias de la página.

## 6. Pendientes conocidos

- Licencias OSR: faltan ejemplos reales para comprobar el llenado.
- Catálogo: completar los rangos de valores de las técnicas que aún no los tienen.
- Tabla de qué títulos cubren qué prácticas (requisito de capacitación).
- Dato Seguro escaneado: la tabla de títulos solo se lee bien cuando el PDF trae texto.

## 7. Texto para solicitar autorización al área de sistemas

> Por medio del presente, la Dirección de Licenciamiento y Protección Radiológica solicita autorización para usar en los
> equipos de las Oficinas Técnicas la herramienta "Autorrelleno de Licencias Ocupacionales". La herramienta es una
> página web que se abre en el navegador del funcionario, sin instalación y sin conexión a internet. No envía
> información a servidores externos: la lectura del PDF de GOB.EC, el reconocimiento de texto de los documentos
> escaneados y el llenado de la copia del formato Excel institucional se realizan dentro del navegador del equipo. No
> modifica las plantillas originales y no instala servicios ni procesos en segundo plano. El código fuente está
> disponible para revisión.

## 8. Versión de escritorio anterior (Python)

La primera versión de la herramienta era una aplicación de escritorio en Python. Sus archivos se conservan en la raíz:
`app.py`, `extractor_pdf.py`, `llenador.py`, `build_exe.bat`, `requirements.txt` e `iniciar.bat`. No incluye las
funciones nuevas: OCR de certificados, catálogo de prácticas, vista previa, avisos clicables, etc. Para usarla:

```
pip install -r requirements.txt
python app.py
```

`MANUAL_USUARIO.md` describe esa versión.

## 9. Archivos

| Archivo o carpeta | Descripción |
|---|---|
| `docs/index.html` | La herramienta lista para usar (también la publica GitHub Pages) |
| `web/` | Código de la versión web, pruebas y `LEEME.md` técnico |
| `plantillas/` | Los 15 formatos `.xlsx` que se llenan |
| `plantillas_xls_originales/` | Los formatos `.xls` oficiales, sin modificar |
| `mapeo.json` | Qué dato va en cada columna de cada formato |
| `Clasificacion_practicas_categoria_riesgo.xlsx` | Catálogo oficial de prácticas, técnicas y requisitos |
| `herramientas/` | Utilidades de mantenimiento de las plantillas |
| `app.py`, `extractor_pdf.py`, `llenador.py`… | Versión de escritorio anterior (Python) |
