# Autorrelleno de Licencias Ocupacionales

Herramienta de la Dirección de Licenciamiento y Protección Radiológica para llenar los formatos Excel de las licencias
ocupacionales de seguridad radiológica a partir del expediente descargado de GOB.EC: el PDF de la solicitud, la
fotografía y los certificados.

El técnico revisa y corrige los datos en pantalla y descarga una **copia** llena del formato Excel (`.xlsx`), con la foto
en la licencia imprimible. La decisión final siempre es del técnico/revisor: la herramienta sugiere y avisa, nunca decide.

- **Funciona sin internet y sin instalar nada.** Es una sola página web que se abre en el navegador (Edge, Chrome,
  Firefox, Safari o Brave). Los datos del solicitante **no salen del equipo**: la lectura del PDF, el reconocimiento de
  texto de los documentos escaneados (OCR) y el llenado del Excel ocurren dentro del navegador.
- **No modifica las plantillas originales.** Las plantillas, el mapeo y la matriz de prácticas van incluidos en la página.
- No necesita Microsoft Excel para llenar; Excel solo se usa después para revisar e imprimir.

**Contenido:** [1. Cómo abrirla](#1-cómo-abrirla) · [2. Uso paso a paso](#2-uso-paso-a-paso) ·
[3. Qué llena y qué no](#3-qué-llena-y-qué-no) · [Renovación](#renovación) ·
[4. Para quien mantiene la herramienta](#4-para-quien-mantiene-la-herramienta) ·
[5. Privacidad y seguridad](#5-privacidad-y-seguridad) · [6. Pendientes conocidos](#6-pendientes-conocidos)

## 1. Cómo abrirla

Hay dos formas, con la misma página:

| Forma | Cómo | Ventaja |
|---|---|---|
| Archivo | Abrir con doble clic `docs/index.html` (o su copia `AutorrellenoLicencias.html`) | Funciona sin internet en cualquier equipo |
| Enlace web | La dirección de GitHub Pages del repositorio (carpeta `docs/`) | Siempre está en la última versión |

La versión aparece al pie de la página (por ejemplo «Beta 1.14»).

## 2. Uso paso a paso

0. **Tipo de trámite.** Al abrir la página aparece un menú: **Primera vez** (emitir una licencia) o **Renovación**
   (renovar una licencia). Hasta elegir, el resto de la página queda inactivo.
   - El trámite elegido se ve en la cabecera.
   - **Cambiar tipo de trámite** vuelve al menú y descarta el expediente cargado. Los archivos originales no se tocan.
   - Si la solicitud cargada es de otro tipo de trámite (p. ej. una renovación con «Primera vez»), un aviso naranja
     ofrece cambiar y volver a leerla; no bloquea. Ver [Renovación](#renovación).
1. **Oficina técnica (paso 1).** Elija OTC, OTG u OTQ: aparece el responsable de esa oficina y se puede cambiar.
   Escriba quién elabora la licencia (nombre y siglas). También se pueden cambiar la **directora** de Licenciamiento
   y Protección Radiológica (nombre y siglas) y el **subsecretario** (solo el nombre, que es lo que va en la licencia).
   Ambos vienen con los actuales y tienen «↻ Volver al nombre por defecto». Las siglas de la licencia quedan como
   «ELABORA/RESPONSABLE/DIRECTORA», por ejemplo «BTC/NMH/NCO». El navegador recuerda estos datos para la próxima vez.
2. **Expediente (paso 2).** Arrastre el expediente al recuadro o elija una de las dos opciones:
   - **Carpeta completa** (recomendada): toma la carpeta con sus subcarpetas.
   - **Archivos sueltos**: uno o varios a la vez.

   Mientras se lee, el recuadro muestra cada archivo con su tipo (PDF, foto, comprimido) y lo marca con ✓ cuando
   termina de leerlo.
   - **Formatos que se leen:**
     - Solicitud, certificados, exámenes y demás documentos: PDF. Un certificado escaneado como imagen también se lee.
     - Foto: JPG / JPEG, PNG, WEBP, BMP, GIF o AVIF.
     - Comprimidos: `.zip` o `.rar` con cualquiera de los anteriores, incluso uno dentro de otro.
   - **Formatos que no se leen:** Word, Excel, PowerPoint, fotos HEIC/HEIF de iPhone, TIFF, texto o correos guardados
     (`.txt`, `.eml`, `.msg`, `.html`), otros comprimidos (`.7z`, `.tar`, `.gz`), video y audio. Un aviso da el nombre
     de cada uno y qué hacer; el resto del expediente se lee igual.
   - **Documentos que no se pudieron leer:** un recuadro rojo los lista con el motivo. Puede ser un escaneo de poca
     calidad, un archivo dañado, un comprimido con contraseña o una ruta demasiado larga para Windows.
   - Si la solicitud es un PDF escaneado (solo imagen), se lee con OCR. Sus datos pueden tener errores: hay que
     verificarlos todos contra el PDF.
3. **Revisar los datos (paso 3).**
   - **Tipo de licencia:** el sistema lo sugiere con sus razones (Profesional A, Especialista, Auxiliar tipo B,
     Mantenimiento u OSR) y se puede cambiar. GOB.EC solo distingue «Profesional» o «Auxiliar»; el resto se deduce de
     los títulos, la práctica, las funciones, los equipos y los documentos:
     - **Especialista:** médicos (con o sin especialidad o maestría).
     - **Profesional A:** demás profesionales, también odontólogos con especialidad.
     - **Mantenimiento:** instalación o mantenimiento de equipos (ingenierías electrónica, biomédica, etc.).
     - **Auxiliar tipo B:** lo dice GOB.EC o solo declara bachillerato o título técnico.
     - **OSR:** la solicitud menciona «Oficial de Seguridad Radiológica».

     Después de leer todos los documentos, el sistema vuelve a sugerir el tipo. Si cambia y el técnico no lo había
     elegido a mano, lo actualiza y muestra un aviso.
   - **Datos personales y profesionales:** puede corregir cualquier dato. El botón amarillo ↻ devuelve el valor leído de
     la solicitud.
   - **Prácticas:** se eligen con menús de la matriz oficial, fila por fila. Lo que escribió el solicitante se muestra
     solo como referencia.
     - El sistema reconoce nombres comunes y errores de tipeo: «panorámica dental» → Radiodiagnóstico Odontológico;
       «convecional» → «convencional».
     - Ignora el relleno: «NA», «NINGUNO», «0».
     - Si la solicitud no declara prácticas reconocibles, propone una según la formación del solicitante y sus
       documentos, con un aviso. Por ejemplo:
       - Imagenología → Radiodiagnóstico Médico.
       - Ortopedia o traumatología → Radiología Intervencionista.
       - Odontología → Radiodiagnóstico Odontológico.
       - Densímetro nuclear → Medidores Nucleares (Portátiles).
       - Mantenimiento → Instalación y mantenimiento.
     - Si una práctica queda sin técnica elegida, se agregan todas sus técnicas y un aviso pide revisar la vista previa.
     - «Importación y comercialización – Para fuentes»: un aviso con botones pide elegir fuentes selladas, abiertas o
       las dos.
   - **Documentos del expediente:** lista de los requisitos que se exigen, con su fecha de emisión y su vigencia.
     - Cada documento, incluida la solicitud, se abre con **Revisar documento** (acercar, alejar y girar).
     - **Ver texto leído** muestra su texto.
     - El tipo y la fecha de cada certificado se pueden corregir.
4. **Generar la licencia (paso 4).** Pulse **Generar licencia Excel**. Se descarga la copia llena para revisarla en Excel
   e imprimirla.
   - **Mi base de datos del día:**
     - Al empezar el día, suba su Excel personal con la hoja «base de datos», o empiece una base nueva.
     - Cada licencia que genere se agrega sola, una vez por cédula + tipo + N° de renovación. Si se genera otra vez,
       se actualiza la misma fila. Queda con estado BORRADOR y como responsable quien elabora.
     - Al terminar, **Terminar el día** descarga el Excel actualizado y lo quita del navegador. Al día siguiente se
       vuelve a subir.

En pantallas anchas, la columna derecha acompaña la página mientras se desplaza. Muestra:

- **Avisos** en naranja (revisar) y **errores** en rojo (impiden generar). Al hacer clic en un aviso, la página va al
  lugar donde se corrige.
- **Vista previa de la licencia:** cómo quedará la hoja de impresión con los datos actuales. Es solo para mirar y es
  aproximada: la posición de la foto, los logos y los saltos de línea pueden variar un poco respecto de Excel.

Los avisos naranjas nunca bloquean: quedan a criterio del técnico.
- **Bloquean, en rojo:** un nombre o una profesión demasiado largos para la licencia impresa, y la profesión faltante.
- **Especialidad de más de 53 caracteres:** se marca en rojo pero deja generar. Al pulsar **Generar**, un mensaje avisa
  que hay que ajustar ese campo a mano en Excel («Entendido, finalizar»).
- El largo solo se controla en los campos que la licencia imprime. Por ejemplo, la Auxiliar tipo B no imprime la profesión.

## 3. Qué llena y qué no

**Llena:**
- Cédula, nombre, profesión (título de tercer nivel) y especialidad.
- Prácticas con sus técnicas y, según la plantilla, el radioisótopo o el tipo de bulto.
- Instituciones de trabajo, datos personales y foto.
- Los firmantes y sus siglas, según la oficina y el paso 1: responsable de la OT, quien elabora, directora y
  subsecretario.

**No llena (quedan para los revisores):** fechas de emisión, actualización, ampliación y expiración.

**Reglas principales:**
- **Sin tildes.** La hoja imprimible (FORMATO) del archivo generado no lleva ninguna tilde: ni en los datos, ni en sus
  rótulos fijos, ni en los firmantes. La ñ se conserva.
  - Las plantillas no se tocan: las tildes se quitan al generar.
  - Los logos y el pie con la dirección son imágenes y quedan como están.
  - Los campos de la página tampoco admiten tildes (se quitan al escribir o pegar). Los textos de la página (títulos,
    avisos, ayudas) sí las llevan.
- **Mayúsculas.** Los campos no fuerzan mayúsculas: quedan como se escriben o como vienen de GOB.EC. En la licencia
  salen como las ponga la plantilla. Por ejemplo, el nombre va en mayúsculas por la fórmula `MAYUSC` de la hoja DATOS,
  también en la vista previa. Las prácticas van en mayúsculas y las técnicas como en la matriz.
- **Ningún campo queda en blanco.** Las filas de práctica sin uso, las instituciones sobrantes y la especialidad sin
  título de cuarto nivel se escriben como `XXXXXXXX`.
- **Profesión.** Se toma de la solicitud. Si la solicitud solo trae títulos de cuarto nivel, se busca en los documentos
  (registro SENESCYT o Dato Seguro). Si no aparece, el campo queda vacío con un error en rojo. Se escribe en la forma del
  género del solicitante (LICENCIADO → LICENCIADA).
- **Especialidad.** Se llena en todos los tipos de licencia (por ejemplo, odontólogos con especialidad en Profesional A).
- **N° de renovación.** En primera vez vale 0; en renovación, el que indica la solicitud.
- **Prácticas.** Las prácticas y sus técnicas salen de la matriz oficial (`MATRIZ DE PRACTICAS-TECNICAS Y FORMATO BASE
  DE DATOS.xlsx`), no de lo que declara el solicitante. El catálogo anterior
  (`Clasificacion_practicas_categoria_riesgo.xlsx`) solo indica en qué fila va cada técnica. Las prácticas de cada fila
  van en orden alfabético.
  - **Profesional A, Auxiliar tipo B y Mantenimiento:** la práctica va sola en mayúsculas y sus técnicas en la columna
    «TÉCNICAS», una línea por práctica, en el mismo orden.
    - Sin técnica elegida («Todas / sin precisar»), van todas las técnicas de esa práctica.
    - En Profesional A y Auxiliar tipo B, las fuentes selladas y abiertas llevan además el radioisótopo con el rango de
      actividad de la matriz, por ejemplo «Ir-192: 444 GBq (12 Ci) – 555 GBq (15 Ci)».
    - El radioisótopo se elige en un **menú desplegable por práctica**, con los radioisótopos que admite la matriz para
      su técnica. Se pueden marcar varios; en la licencia van separados por «; ». Viene marcado el que declaró el
      solicitante (si la técnica tiene uno solo, ese). Si lo declarado no está en la matriz, aparece marcado en naranja
      para que el técnico decida. Si la matriz no da radioisótopos para la técnica, queda un campo de texto.
  - **Mantenimiento:** la práctica es «INSTALACION Y MANTENIMIENTO» y cada línea de técnicas lleva la sigla de la
    práctica del equipo: «RM: Mamografia, Tomografia Computarizada CT», «RO: …» (RM, RO, RV, RI, RXS; las demás,
    iniciales). **No lleva radioisótopo** (formato actualizado el 2026-12-29).
  - **Especialista:** solo el nombre de la práctica.
  - **OSR:**
    - Equipos generadores: como Profesional A (práctica y técnicas en columnas separadas).
    - Fuentes selladas y abiertas: la práctica lleva debajo sus técnicas entre paréntesis, separadas por coma, en la
      misma celda.
    - Luego va el radioisótopo con su rango, elegido en el menú desplegable (uno o varios). Si la técnica no usa
      radioisótopo, va `XXXXXXXX`.
    - **Tipo de bulto / categoría de bulto:** solo con Transporte o Importación y comercialización; en las demás
      prácticas va `XXXXXXXX`. Se toma de la solicitud si lo trae; si no, lo escribe el técnico.
- **Vigencia de los documentos.** Se calcula siempre con la fecha **original** de la solicitud, aunque el documento se
  haya subido después (subsanación).
  - Certificados médico y laboral: 3 meses.
  - Psicológico, generadores, fuentes, sus exámenes y examen específico: 1 año.
- **Requisitos.** Los fija la matriz de prácticas:
  - Certificado médico: siempre.
  - Psicológico: según la técnica. «Categorías 1 y 2» queda a criterio del técnico.
  - Curso de generadores y/o fuentes.
  - Examen específico: solo en las técnicas marcadas en la matriz.
  - Desde la 2da renovación, el examen de generadores / fuentes vale en lugar del curso.

### Renovación

Las licencias valen 4 años; para renovarlas, GOB.EC tiene una solicitud propia («017Z-…»). Se usan las mismas
plantillas y las mismas reglas de primera vez, con estas diferencias:

- **N° de renovación:** sale de la solicitud («Número de renovación: N»).
- **Última licencia emitida:** requisito adicional.
  - Se reconoce por su contenido, no por el número del archivo (suele venir como «05. ULTIMA LICENCIA EMITIDA»).
  - Si está escaneada, se lee con OCR, con una segunda lectura afinada para los datos en color.
  - Se muestra junto al número de renovación: código, N° de renovación, tipo, expedición y expiración.
- **Código de la licencia:** se conserva. Se toma de la última licencia emitida (o de la solicitud) y va en la licencia
  impresa en lugar de «LOA»/«LOB»/«OSR». Solo se escribe si tiene forma de código (p. ej. C-2012). Si el solicitante
  escribió otra cosa (su cédula, por ejemplo), la celda queda «LOA» y el campo lo avisa.
- **Tipo de licencia:** no cambia al renovar; se toma de la última licencia emitida.
- **Prácticas:** pueden cambiar. Si se pide una práctica o técnica que no estaba en la última licencia, el paso 4 y los
  avisos lo indican: «fue aumentada en comparación con la última licencia emitida para este solicitante».
- **Avisos (no bloquean):**
  - el N° de la solicitud no es el de la última licencia + 1;
  - el código de la solicitud no es el de la última licencia;
  - la cédula de la última licencia no es la del solicitante;
  - no se encontró la última licencia o no se pudieron leer sus datos.
- **Requisitos:** además de los de las prácticas, la última licencia emitida y un certificado de capacitación (curso de
  actualización). El título y la SENESCYT no se piden. El nombre del Excel es el mismo que en primera vez.

## 4. Para quien mantiene la herramienta

El código está en `web/`. El detalle técnico, las pruebas y la publicación están en
[`web/LEEME.md`](web/LEEME.md).

- **Construir la página** (tras cambiar código, plantillas, mapeo o matriz):
  ```
  cd web
  npm install        (solo la primera vez)
  npm run build
  ```
  Genera `docs/index.html` y `web/distribucion/AutorrellenoLicencias.html`, que son el mismo archivo.
- **Plantillas** (`plantillas/`): **una por tipo de licencia** (5 archivos `.xlsx`).
  - Lo que cambia entre oficinas (el responsable y sus siglas) está en `mapeo.json` → `oficinas`, y la página lo
    escribe según la oficina elegida.
  - La página solo incluye las plantillas que nombra `mapeo.json`. Otros archivos de esa carpeta (por ejemplo,
    borradores de ejemplo) no se incluyen ni se suben.
  - Si la institución actualiza un formato, ábralo en Excel, guárdelo como *Libro de Excel (.xlsx)* con el mismo
    nombre en `plantillas/` y vuelva a construir.
  - No guarde las plantillas con otros programas: pueden perder los logos del encabezado y del pie.
- **Responsables de cada oficina** (`mapeo.json` → `oficinas`): nombre e iniciales del responsable de OTC, OTG y OTQ
  que la página propone por defecto. `directora` y `siglas_direccion` son el nombre y las siglas de la directora (la
  tercera parte de las siglas, NCO), y `subsecretario` el nombre del subsecretario: son los valores por defecto del
  paso 1. Si cambian las autoridades, basta con actualizarlos aquí y volver a construir.
- **Matriz de prácticas** (`MATRIZ DE PRACTICAS-TECNICAS Y FORMATO BASE DE DATOS.xlsx`, no se sube a GitHub):
  - Contiene prácticas, técnicas, categoría, radioisótopos y actividad, y los cursos, exámenes y certificados que se
    exigen.
  - Al construir se guarda `matriz_practicas.json`, solo con la hoja de prácticas y el encabezado de la base de datos
    (sin datos personales). Es lo que usa el build cuando el .xlsx no está.
- **Catálogo anterior** (`Clasificacion_practicas_categoria_riesgo.xlsx`): de él solo se toma el tipo de fuente, es
  decir, en qué fila de la licencia va cada técnica.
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
  - Por fila de prácticas:
    - `gen_practica` y `gen_tecnicas`;
    - `sel_practica`, `sel_tecnicas` y `sel_radioisotopo` (Mantenimiento ya no usa el radioisótopo);
    - `abi_practica`, `abi_tecnicas` y `abi_radioisotopo`;
    - en la OSR, además, `sel_bulto` y `abi_bulto`.

    Si una plantilla volviera a tener esas columnas, también existen `gen_energia`, `gen_ma`, `sel_actividad` y
    `abi_actividad`. Si la plantilla usa `…_tecnicas`, la práctica va sola y sus técnicas en esa columna; si no, entre
    paréntesis.
  - Todas las prácticas juntas: `practicas`.

## 5. Privacidad y seguridad

- Los expedientes reales (PDF, fotos, certificados, licencias) **nunca se suben** a GitHub. El archivo `.gitignore`
  excluye:
  - `Licencias_reales_de_prueba/`, `casosAnalisis/` y las salidas;
  - todo PDF, imagen, `.zip` o `.rar`;
  - la MATRIZ y las bases de datos;
  - los borradores de `plantillas/`.

  Revise la lista de cambios antes de cada *commit*.
- La página no tiene conexión: su política de seguridad le impide enviar o descargar datos. Los certificados médicos y
  psicológicos son datos sensibles (LOPDP) y no salen del equipo.
- **Lo que guarda el navegador, solo en ese equipo:**
  - la oficina, los firmantes y las preferencias de la página;
  - la base de datos del día, hasta pulsar **Terminar el día**.

  En equipos compartidos, termine el día antes de cerrar la sesión.

## 6. Pendientes conocidos

- **Licencias OSR:** faltan expedientes reales para comprobar el llenado con casos verdaderos.
- **Matriz de prácticas:** tres radioisótopos no tienen su línea de actividad, así que en la licencia salen sin rango:
  - Se-75 en «Gammagrafía Industrial»;
  - Cm-244 en «Fluorescencia con fuentes selladas»;
  - Sr-90 en «Metrología – Con fuentes radiactivas».
- **Ejemplos para probar:** renovaciones sin fotografía y expedientes con examen específico.
- **Tabla de qué títulos cubren qué prácticas** (requisito de capacitación). Mientras tanto, decide el técnico.
- **Dato Seguro escaneado:** la tabla de títulos solo se lee bien cuando el PDF trae texto. Escaneada, se lee con OCR
  página por página (sin columnas).
- **Rutas largas en Windows** (más de 260 caracteres entre carpetas y nombre): el navegador no puede abrir esos archivos.
  La página lista cada uno y sigue con el resto. Solución: mover el expediente a una carpeta más corta (p. ej.
  `C:\Expedientes`) o comprimirlo en un `.zip`.
- **Difusión por el enlace público (GitHub Pages):** consultarla con el área de sistemas.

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
`app.py`, `extractor_pdf.py`, `llenador.py`, `build_exe.bat`, `requirements.txt` e `iniciar.bat`.

Ya no se mantiene. No incluye las funciones nuevas: OCR de certificados, matriz de prácticas, vista previa, avisos
clicables, renovación, base de datos y una sola plantilla por tipo. Con una sola plantilla por tipo, usa la del tipo
pero deja los firmantes que traiga esa plantilla. Para usarla:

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
| `mapeo.json` | Qué dato va en cada columna de cada formato, y los responsables de cada oficina |
| `MATRIZ DE PRACTICAS-TECNICAS Y FORMATO BASE DE DATOS.xlsx` | Matriz oficial de prácticas y hoja «base de datos» (solo en el equipo, no se sube) |
| `matriz_practicas.json` | Copia de la hoja de prácticas y del encabezado de la base de datos (se genera al construir) |
| `Clasificacion_practicas_categoria_riesgo.xlsx` | Catálogo anterior: tipo de fuente de cada técnica |
| `herramientas/` | Utilidades de mantenimiento de las plantillas |
| `app.py`, `extractor_pdf.py`, `llenador.py`… | Versión de escritorio anterior (Python) |
