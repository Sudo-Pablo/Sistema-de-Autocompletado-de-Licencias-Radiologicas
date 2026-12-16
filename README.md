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

1. **Oficina técnica (paso 1).** Elija OTC, OTG u OTQ: aparece el responsable de esa oficina y se puede cambiar.
   Escriba quién elabora la licencia (nombre y siglas). Las siglas de la licencia quedan como
   «ELABORA/RESPONSABLE/NCO». El navegador recuerda estos datos para la próxima vez.
2. **Expediente (paso 2).** Arrastre la carpeta del expediente, o elija los archivos: el PDF de la solicitud, la foto y
   los certificados. También se leen los archivos dentro de un `.zip` o un `.rar` (incluso uno dentro de otro). Un
   comprimido con contraseña, dañado o de otro tipo (`.7z`) no se abre: se muestra un aviso. Si la solicitud es un PDF escaneado (solo
   imagen), se lee con OCR. Sus datos pueden tener errores, así que hay que verificarlos todos contra el PDF.
3. **Revisar los datos (paso 3).**
   - **Tipo de licencia:** el sistema lo sugiere con sus razones (Profesional A, Especialista, Auxiliar, Mantenimiento u
     OSR). Puede cambiarlo. Después de leer todos los documentos, el sistema vuelve a sugerir el tipo. Si cambia y el
     técnico no lo había elegido a mano, lo actualiza y muestra un aviso.
   - **Datos personales y profesionales:** puede corregir cualquier dato. El botón amarillo ↻ devuelve el valor leído de
     la solicitud.
   - **Prácticas:** se eligen con menús del catálogo oficial, fila por fila. Lo que escribió el solicitante se muestra
     solo como referencia. Si la solicitud no declara prácticas reconocibles, el sistema propone una según la formación
     del solicitante y lo que dicen sus documentos, con un aviso. Por ejemplo:
     - Imagenología → Radiodiagnóstico Médico.
     - Ortopedia o traumatología → Radiología Intervencionista.
     - Odontología → Radiodiagnóstico Odontológico.
     - Densímetro nuclear → Medidores Nucleares (Portátiles).
   - **Documentos del expediente:** lista de los requisitos que se exigen, con su fecha de emisión y su vigencia. Cada
     documento, incluida la solicitud, se puede abrir con **Revisar documento** (con acercar, alejar y girar) y su
     texto con **Ver texto leído**. El tipo y la fecha de cada certificado se pueden corregir.
   - **Descargar expediente ordenado (.zip)** (experimental): descarga una copia de todos los archivos con nombres
     numerados según el tipo de documento: 01. solicitud, 02. comprobante (o factura), 03. certificado médico,
     04. certificado psicológico y los demás a continuación del último número que ya traiga la carpeta (si llega
     hasta 05., el siguiente es 06.). Varios del mismo tipo comparten número («05. CERTIFICADO DE CAPACITACION 1», «… 2»).
     Los archivos que ya vienen numerados conservan su nombre. Los que estaban en un `.zip` o `.rar` salen sueltos y
     renombrados. Los demás (Excel, Word, comprimidos que no se pudieron abrir) van tal cual. Si corrige el tipo de un
     documento en la tabla, el nombre sigue esa corrección. Los archivos originales no se modifican.
4. **Generar la licencia (paso 4).** Pulse **Generar licencia Excel**. Se descarga la copia llena para revisarla en Excel
   e imprimirla.

En pantallas anchas, la columna derecha acompaña la página mientras se desplaza. Muestra:

- **Avisos** en naranja (revisar) y **errores** en rojo (impiden generar). Al hacer clic en un aviso, la página va al
  lugar donde se corrige.
- **Vista previa de la licencia:** cómo quedará la hoja de impresión con los datos actuales. Es solo para mirar y es
  aproximada: la posición de la foto, los logos y los saltos de línea pueden variar un poco respecto de Excel.

Los avisos naranjas nunca bloquean: quedan a criterio del técnico. Solo bloquean, en rojo, un nombre o una profesión
demasiado largos para la licencia impresa y la profesión faltante. Una especialidad de más de 53 caracteres se marca en
rojo pero deja generar. Al pulsar **Generar**, un mensaje avisa que hay que ajustar ese campo a mano en Excel
(«Entendido, finalizar»). El largo solo se controla en los campos que la licencia imprime: por ejemplo, la Auxiliar
tipo B no imprime la profesión.

## 3. Qué llena y qué no

**Llena:** cédula, nombre, profesión (título de tercer nivel), especialidad, prácticas con sus valores máximos,
instituciones de trabajo, datos personales, foto, y los firmantes y sus siglas según la oficina y el paso 1.

**Reglas principales:**
- **Ningún campo queda en blanco.** Las filas de práctica sin uso, las instituciones sobrantes y la especialidad sin
  título de cuarto nivel se escriben como `XXXXXXXX`.
- **Profesión.** Se toma de la solicitud. Si la solicitud solo trae títulos de cuarto nivel, se busca en los documentos
  (registro SENESCYT o Dato Seguro). Si no aparece, el campo queda vacío con un error en rojo. Se escribe en la forma del
  género del solicitante (LICENCIADO → LICENCIADA).
- **Especialidad.** Se llena en todos los tipos de licencia (por ejemplo, odontólogos con especialidad en Profesional A).
- **Prácticas y valores.** Las prácticas y los valores máximos salen del catálogo oficial
  (`Clasificacion_practicas_categoria_riesgo.xlsx`), no de lo que declara el solicitante.
  - Radiodiagnóstico y radiología intervencionista van sin técnica. Las demás prácticas llevan su técnica entre
    paréntesis, debajo del nombre. Si el texto no cabe en la celda, el técnico puede quitar la técnica con las casillas
    «Técnica en la licencia» (la técnica sigue asignada para los requisitos). Un aviso indica cuándo el texto no cabe.
  - Las prácticas de cada fila van en orden alfabético. Con varias prácticas en una fila, kV y mA llevan el mayor valor.
    Un número solo se completa con su unidad, en el campo y en la licencia: «150» → «150 kV», «1000» → «1000 mA».
  - Mantenimiento escribe todo en un bloque: «INSTALACIÓN Y MANTENIMIENTO (PRÁCTICA: técnicas; …)», una práctica por
    línea. Si los nombres completos no caben en la celda, se usan las abreviaturas (RM, RO, RV, RI, RXS…) para que
    quepan las técnicas.
- **Renovación.** Vale 0 por defecto.
  - Especialista lleva solo el nombre de la práctica: no pide kV, mA ni actividad.
- **Vigencia de los documentos.** Se calcula siempre con la fecha **original** de la solicitud, aunque el documento se
  haya subido después (subsanación).
  - Certificados médico y laboral: 3 meses.
  - Psicológico, generadores, fuentes y examen adicional: 1 año.

**No llena (quedan para los revisores):** fechas de emisión, actualización, ampliación y expiración. La directora y el
subsecretario quedan como en la plantilla.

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
- **Plantillas** (`plantillas/`): **una por tipo de licencia** (5 archivos `.xlsx`). Lo que cambia entre oficinas (el
  responsable y sus siglas) está en `mapeo.json` → `oficinas`, y la página lo escribe según la oficina elegida. Las
  15 plantillas anteriores (una por oficina) se guardan, fuera de Git, en `plantillas_respaldo_por_oficina/`. Si la
  institución actualiza un formato, ábralo en Excel, guárdelo como *Libro de Excel (.xlsx)* con el mismo nombre en
  `plantillas/` y vuelva a construir. No guarde las plantillas con otros programas, porque pueden perder los logos del
  encabezado y del pie.
- **Responsables de cada oficina** (`mapeo.json` → `oficinas`): nombre e iniciales del responsable de OTC, OTG y OTQ
  que la página propone por defecto. `siglas_direccion` es la tercera parte de las siglas (NCO).
- **Catálogo de prácticas** (`Clasificacion_practicas_categoria_riesgo.xlsx`): prácticas, técnicas, categoría, tipo de
  fuente, requisitos y rango de valores. Al construir, la consola indica cuántas técnicas leyó y cuántas tienen valores.
- **Mapeo** (`mapeo.json`, guardar en UTF-8): qué dato va en cada columna de la hoja de datos de cada plantilla:
  ```json
  {"encabezado": "Nombre", "ocurrencia": 1, "valor": "{apellidos} {nombres}"}
  ```
  - `encabezado` es el texto del título de la columna en la fila 1 (sin importar tildes ni mayúsculas).
  - `ocurrencia` indica cuál usar si el título se repite.
  - `valor` es el texto con campos entre llaves.
  - `max_caracteres` fija el largo máximo por campo. Valores actuales: nombre completo 70, profesión 70 y
    especialidad 53. Solo se controla en los campos que imprime la hoja FORMATO. El nombre y la profesión bloquean; la
    especialidad deja generar con aviso de ajuste manual.

  Campos útiles:
  - De la persona: `cedula`, `nombres`, `apellidos`, `titulo`, `especialidad`, `renovacion`, `genero`,
    `fecha_nacimiento`, `direccion`, `ciudad`, `provincia`, `celular`, `correo`.
  - Instituciones: `institucion1`… (una por columna) e `{instituciones}` (todas, una por línea).
  - Por fila de prácticas: `gen_practica`, `gen_energia`, `gen_ma`, `sel_practica`, `sel_radioisotopo`,
    `sel_actividad`, `abi_practica`, `abi_radioisotopo`, `abi_actividad`.
  - Todas las prácticas juntas: `practicas`.

## 5. Privacidad y seguridad

- Los expedientes reales (PDF, fotos, certificados, licencias) **nunca se suben** a GitHub. El archivo `.gitignore`
  excluye `Licencias_reales_de_prueba/`, las salidas y todo PDF, imagen, `.zip` o `.rar`. Revise la lista de cambios antes de
  cada *commit*.
- La página no tiene conexión: su política de seguridad le impide enviar o descargar datos. Los certificados médicos y
  psicológicos son datos sensibles (LOPDP) y no salen del equipo.
- Lo único que guarda el navegador es la oficina, los firmantes y las preferencias de la página.

## 6. Pendientes conocidos

- Licencias OSR: faltan ejemplos reales para comprobar el llenado.
- Catálogo: completar los rangos de valores de las técnicas que aún no los tienen.
- Tabla de qué títulos cubren qué prácticas (requisito de capacitación).
- Dato Seguro escaneado: la tabla de títulos solo se lee bien cuando el PDF trae texto. Escaneada, se lee con OCR
  página por página (sin columnas).
- Rutas largas en Windows (más de 260 caracteres entre carpetas y nombre): el navegador no puede abrir esos archivos.
  Es un límite de Windows y del navegador que la página no puede saltar. Mueva la carpeta a una ruta más corta o
  acorte los nombres.
- Difusión por el enlace público (GitHub Pages): consultarla con el área de sistemas.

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
funciones nuevas: OCR de certificados, catálogo de prácticas, vista previa, avisos clicables, una sola plantilla por
tipo, etc. Con una sola plantilla por tipo, usa la del tipo pero deja los firmantes que traiga esa plantilla. Para
usarla:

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
| `plantillas/` | Los 5 formatos `.xlsx` que se llenan (uno por tipo de licencia) |
| `plantillas_xls_originales/` | Los formatos `.xls` oficiales, sin modificar |
| `mapeo.json` | Qué dato va en cada columna de cada formato |
| `Clasificacion_practicas_categoria_riesgo.xlsx` | Catálogo oficial de prácticas, técnicas y requisitos |
| `herramientas/` | Utilidades de mantenimiento de las plantillas |
| `app.py`, `extractor_pdf.py`, `llenador.py`… | Versión de escritorio anterior (Python) |
