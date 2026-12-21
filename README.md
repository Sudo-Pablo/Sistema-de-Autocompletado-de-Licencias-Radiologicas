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

0. **Tipo de trámite.** Al abrir la página aparece un menú: **Primera vez** (emitir una licencia) o **Renovación**
   (renovar una licencia). Hasta elegir, el resto de la página queda inactivo. El trámite elegido se ve en la cabecera;
   **Cambiar tipo de trámite** vuelve al menú y descarta el expediente cargado (los archivos originales no se tocan).
   Si la solicitud cargada es de otro tipo de trámite (p. ej. una renovación con «Primera vez»), un aviso naranja
   ofrece cambiar y volver a leerla; no bloquea. Ver [Renovación](#renovación) más abajo.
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

**Llena:** cédula, nombre, profesión (título de tercer nivel), especialidad, prácticas con sus técnicas (y radioisótopos o valores máximos, según la plantilla),
instituciones de trabajo, datos personales, foto, y los firmantes y sus siglas según la oficina y el paso 1.

**Reglas principales:**
- **Sin tildes.** La hoja imprimible (FORMATO) del archivo generado no lleva ninguna tilde: ni en los datos ni en sus
  rótulos fijos ni en los firmantes. Las plantillas no se tocan; las tildes se quitan al generar. La ñ se conserva. Los
  logos y el pie con la dirección son imágenes y quedan como están. Los campos de la página tampoco admiten tildes
  (se quitan al escribir o pegar). Los textos de la página (títulos, avisos, ayudas) sí las llevan.
- **Mayúsculas.** Los campos no fuerzan mayúsculas: quedan como se escriben o como vienen de GOB.EC. En la licencia
  salen como las ponga la plantilla (por ejemplo, el nombre en mayúsculas por la fórmula `MAYUSC` de la hoja DATOS,
  también en la vista previa). Las prácticas van en mayúsculas y las técnicas como en el catálogo.
- **Ningún campo queda en blanco.** Las filas de práctica sin uso, las instituciones sobrantes y la especialidad sin
  título de cuarto nivel se escriben como `XXXXXXXX`.
- **Profesión.** Se toma de la solicitud. Si la solicitud solo trae títulos de cuarto nivel, se busca en los documentos
  (registro SENESCYT o Dato Seguro). Si no aparece, el campo queda vacío con un error en rojo. Se escribe en la forma del
  género del solicitante (LICENCIADO → LICENCIADA).
- **Especialidad.** Se llena en todos los tipos de licencia (por ejemplo, odontólogos con especialidad en Profesional A).
- **Prácticas.** Las prácticas y sus técnicas salen del catálogo oficial
  (`Clasificacion_practicas_categoria_riesgo.xlsx`), no de lo que declara el solicitante.
  - **Profesional A, Auxiliar tipo B y Mantenimiento** (plantillas con columna «TÉCNICAS»): en cada fila, la práctica
    va sola en mayúsculas y sus técnicas en la columna «Técnicas», una línea por práctica, en el mismo orden. Sin técnica
    elegida («Todas / sin precisar») van todas las técnicas de esa práctica. En las fuentes selladas y abiertas se llena
    además el radioisótopo de cada práctica: el que declaró el solicitante o, si no, el del catálogo (editable). Estas
    licencias ya no llevan kV, mA ni actividad, y la página no los pide.
  - Mantenimiento: la práctica es «INSTALACION Y MANTENIMIENTO» y cada línea de técnicas lleva la sigla de la práctica
    del equipo: «RM: Mamografia, Tomografia Computarizada CT», «RO: …» (RM, RO, RV, RI, RXS; las demás, iniciales).
  - **OSR** (plantilla con kV, mA y actividad) sigue como antes: radiodiagnóstico y radiología intervencionista van sin técnica. Las demás prácticas llevan su técnica entre
    paréntesis, debajo del nombre. Si el texto no cabe en la celda, el técnico puede quitar la técnica con las casillas
    «Técnica en la licencia» (la técnica sigue asignada para los requisitos). Un aviso indica cuándo el texto no cabe.
  - Las prácticas de cada fila van en orden alfabético. Con varias prácticas en una fila, kV y mA llevan el mayor valor.
    Un número solo se completa con su unidad, en el campo y en la licencia: «150» → «150 kV», «1000» → «1000 mA».
- **N° de renovación.** En primera vez vale 0. En renovación, el que indica la solicitud.
  - Especialista lleva solo el nombre de la práctica: no pide kV, mA ni actividad.
- **Vigencia de los documentos.** Se calcula siempre con la fecha **original** de la solicitud, aunque el documento se
  haya subido después (subsanación).
  - Certificados médico y laboral: 3 meses.
  - Psicológico, generadores, fuentes y examen adicional: 1 año.

**No llena (quedan para los revisores):** fechas de emisión, actualización, ampliación y expiración. La directora y el
subsecretario quedan como en la plantilla.

### Renovación

Las licencias valen 4 años; para renovarlas, GOB.EC tiene una solicitud propia («017Z-…»). Se usan las mismas
plantillas y las mismas reglas de primera vez, con estas diferencias:

- **N° de renovación:** sale de la solicitud («Número de renovación: N»).
- **Última licencia emitida:** requisito adicional. Se reconoce por su contenido, no por el número del archivo
  (suele venir como «05. ULTIMA LICENCIA EMITIDA»). Si está escaneada, se lee con OCR y con una segunda lectura afinada
  para los datos en color. Se muestra junto al número de renovación: código, N° de renovación, tipo, expedición y
  expiración.
- **Código de la licencia:** se conserva. Se toma de la última licencia emitida (o de la solicitud) y va en la licencia
  impresa en lugar de «LOA»/«LOB»/«OSR». Solo se escribe si tiene forma de código (p. ej. C-2012); si el solicitante
  escribió otra cosa (su cédula, por ejemplo), la celda queda «LOA» y el campo lo avisa.
- **Tipo de licencia:** no cambia al renovar: se toma de la última licencia emitida. Las prácticas sí pueden cambiar.
- **Avisos (no bloquean):** el N° de la solicitud no es el de la última licencia + 1; el código de la solicitud no es
  el de la última licencia; la cédula de la última licencia no es la del solicitante; no se encontró la última licencia
  o no se pudieron leer sus datos.
- **Requisitos:** además de los de las prácticas, la última licencia emitida y un certificado de capacitación
  (curso de actualización). El título y la SENESCYT no se piden. El nombre del Excel es el mismo que en primera vez.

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
  - Por fila de prácticas: `gen_practica`, `gen_tecnicas`, `sel_practica`, `sel_tecnicas`, `sel_radioisotopo`,
    `abi_practica`, `abi_tecnicas`, `abi_radioisotopo`; y, en las plantillas que los tienen (OSR), `gen_energia`,
    `gen_ma`, `sel_actividad`, `abi_actividad`. La página solo muestra los campos de la fila que usa el tipo elegido.
    Si la plantilla usa `…_tecnicas`, la práctica va sola y sus técnicas en esa columna; si no, entre paréntesis.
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
