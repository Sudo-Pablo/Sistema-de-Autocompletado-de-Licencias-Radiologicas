# Autorrelleno de Licencias: versión web

La herramienta funciona **completamente en el navegador**. No hay servidor ni base de datos, y el PDF, la foto y la
licencia nunca salen del computador del técnico. La página tiene bloqueado el acceso a internet
(Content-Security-Policy). Funciona en Edge, Chrome, Firefox y Safari (Mac).

El llenado es igual al de la aplicación de escritorio en Python: se comprobó con 26 expedientes reales y 390 combinaciones de
tipo y oficina. **No llena** las fechas de emisión, actualización y expiración: eso queda para los revisores.

**Una plantilla por tipo de licencia** (`plantillas/`, 5 archivos). Los firmantes que cambian según la oficina (el
responsable de la OT y sus siglas) están en `mapeo.json` → `oficinas` y se escriben siempre según la oficina elegida en
el paso 1. Las 15 plantillas anteriores (una por oficina) quedaron en `../plantillas_respaldo_por_oficina/`, fuera de Git.

## Dos formas de uso (es el mismo archivo)

| Forma | Archivo | Cómo se usa |
|---|---|---|
| 1. Doble clic | `web/distribucion/AutorrellenoLicencias.html` | Copiarlo al computador del técnico (correo, USB, carpeta compartida) y abrirlo con doble clic. Funciona sin internet. |
| 2. Página web | `docs/index.html` | Publicado con GitHub Pages. El técnico solo abre el enlace; la página trae todo incluido. |

## Cuando cambie una plantilla, `mapeo.json`, la matriz o el catálogo de prácticas

Las plantillas, el mapeo, la matriz de prácticas y el catálogo van **dentro** del HTML. Los dos últimos están en la raíz del proyecto:
- `MATRIZ DE PRACTICAS-TECNICAS Y FORMATO BASE DE DATOS.xlsx` (2026-12-22). **Manda:** nombres de prácticas y técnicas,
  requisitos (curso básico de generadores / fuentes, examen desde la 2da renovación, examen específico, certificados
  médico y psicológico) y radioisótopos con su actividad.
- `Clasificacion_practicas_categoria_riesgo.xlsx`: de él solo se toma el tipo de fuente de cada técnica, es decir, en
  qué fila de la licencia va.

La MATRIZ **no se sube a GitHub**: está en `.gitignore`, porque su hoja «base de datos» tendrá datos personales. Al
construir se escribe `matriz_practicas.json`, que sí se sube. Ese archivo guarda solo la hoja de prácticas y el
**encabezado** de la base de datos, nunca sus filas. Sin el .xlsx, el build usa ese JSON.

Después de cambiar cualquiera de estos archivos hay que reconstruir:

```
cd web
npm install        (solo la primera vez)
npm run build
```

Esto regenera los dos archivos de la tabla. Luego publique el cambio (ver abajo) y reparta el HTML nuevo a quien use la forma 1.
La versión (fecha de construcción) aparece al pie de la página.

### Catálogo de prácticas (`Clasificacion_practicas_categoria_riesgo.xlsx`)

La página usa la **primera hoja**. Las columnas se reconocen por su encabezado (pueden cambiar de orden):
Práctica, Técnica, Categoría, Tipo de fuente, ¿Requiere examen médico?, ¿…psicológico?, ¿…certificado de generadores?,
¿…certificado de fuentes? y Rango de valores.

- **Tipo de fuente**: si contiene "Generador" va a la fila de equipos generadores; "sellada" a fuentes selladas; "abierta" a fuentes
  abiertas; "selladas y abiertas" a las dos; "Servicios de apoyo" a ninguna (las prácticas quedan XXXXXXXX). Vacío: lo elige el técnico.
- **Requisitos**: Sí / No. Una celda vacía se muestra como "Sin información" (no como "No").
- **Rango de valores**: para generadores, kV y mA en cualquier orden, por ejemplo `90kV 15mA` o `150 kV; 1000 mA`.
  Para fuentes, un radioisótopo por línea o separado con `;`, con su actividad después de dos puntos, por ejemplo
  `Ir-192: 3,7 TBq (100 Ci); Co-60: 1,1 TBq (30 Ci)`. `NA` o vacío: el técnico escribe el valor.
  Si una práctica tiene varias técnicas, la licencia usa el **mayor** kV y el **mayor** mA de las técnicas elegidas.

En la página, las prácticas se eligen con menús (no se escriben): en cada fila solo aparecen las prácticas con técnicas
de ese tipo de fuente, y el menú de técnicas se habilita al elegir la práctica. En radiodiagnóstico (médico, odontológico,
veterinario) y radiología intervencionista la licencia dice solo la práctica; en las demás, la práctica y debajo cada
técnica entre paréntesis, como en las licencias emitidas (p. ej. «MEDIDORES NUCLEARES» / «(PORTÁTILES)»).
Si el texto no cabe en la celda, el técnico puede quitar la técnica con las casillas «Técnica en la licencia» (sigue
asignada para los requisitos). `construir.js` mide cada celda de la hoja FORMATO (`mapeo.tipos[t].celdas_formato`:
ancho, alto y fuente), y `src/capacidad.js` estima las líneas que ocupa el texto (en el navegador con la fuente real) y
avisa si no cabe.
Si una fila tiene varias prácticas, kV y mA llevan un solo valor: el mayor (radioisótopos y actividades, uno por práctica).
Un número solo se completa con su unidad («150» → «150 kV», «1000» → «1000 mA»), también los valores del catálogo.
En Mantenimiento todo va en un bloque: «INSTALACIÓN Y MANTENIMIENTO» y debajo «(PRÁCTICA: técnicas; …)», una práctica
por línea, con el mayor kV y mA. Si los nombres completos no caben en la celda, se usan las abreviaturas de las
licencias emitidas: RM, RO, RV, RI y RXS; las demás prácticas usan las iniciales de sus palabras. La práctica de cada
equipo se deduce del tipo de equipo declarado cuando es inequívoca.

**Plantillas con columna «TÉCNICAS»** (Profesional A, Auxiliar tipo B y Mantenimiento, desde la Beta 1.13): el mapeo usa
`{gen_tecnicas}`, `{sel_tecnicas}`, `{abi_tecnicas}` y (salvo Mantenimiento, desde 2026-12-29) los radioisótopos; ya no
`{…_energia}`, `{…_ma}` ni `{…_actividad}`.
La página pide solo los campos de cada fila que usa el mapeo del tipo (`camposDeFila` en `app.js`), y `valoresPorDefecto`
(`practicas.js`, opción `tecnicasAparte`) escribe la práctica sola, en mayúsculas, y sus técnicas aparte, una línea por
práctica (sin técnica elegida: todas las de la práctica en esa fila). Mantenimiento: «INSTALACION Y MANTENIMIENTO» y
técnicas con la sigla de cada práctica (`tecnicasMantenimiento`). Radioisótopo: el de la fuente declarada para esa práctica
(`radioisotoposEn`) con el rango de actividad que da la matriz para esa técnica («Ir-192: 444 GBq (12 Ci) – 555 GBq (15 Ci)»,
varios separados por «; »). Si no se declara ninguno y la técnica tiene un solo radioisótopo en la matriz, se usa ese. Si no,
queda vacío con un aviso. En la página, el radioisótopo es un menú desplegable por práctica (`campoRadioisotopo` en
`app.js`, `details` con casillas) con los radioisótopos de la matriz para su técnica (`isotoposMatriz`, con su rango);
se marcan uno o varios y se guardan en una línea por práctica, separados por «; ». Lo declarado que no está en la matriz
aparece marcado al final, en naranja; sin radioisótopos en la matriz, un campo de texto. Una columna de una fila con prácticas que queda vacía se escribe
XXXXXXXX, para que no quede el texto de ejemplo de la plantilla. Lo anterior de esta sección (técnica entre paréntesis,
kV y mA) rige para OSR.

Sin prácticas reconocibles en la solicitud, se proponen por la formación del solicitante (especialidad y títulos:
imagenología → Radiodiagnóstico Médico; ortopedia, traumatología, cardiología → Radiología Intervencionista;
odontología → Radiodiagnóstico Odontológico; veterinaria → Radiodiagnóstico Veterinario). También se proponen por los
documentos: prácticas del catálogo nombradas en correos o certificados, y equipos conocidos (densímetro nuclear →
Medidores Nucleares, Portátiles). Al terminar de leer los documentos, se vuelve a intentar con la profesión encontrada
en ellos. Siempre con un aviso: el técnico confirma.

Ningún campo queda en blanco: una fila sin prácticas, las instituciones de trabajo sobrantes y la especialidad sin título
de cuarto nivel se escriben como XXXXXXXX. La especialidad se llena en todos los tipos (p. ej. odontólogos con especialidad
en Profesional A). El N° de renovación es 0 por defecto (la solicitud no lo trae; edítelo si es una renovación).

Profesión: si la solicitud solo declara títulos de cuarto nivel, la profesión (tercer nivel) se toma de los documentos
(registro SENESCYT o Dato Seguro). Si no aparece en ninguno, el campo queda vacío con un error en rojo: debe escribirla.

Tras editar la matriz o el catálogo ejecute `npm run build`. La consola dice:
- cuántas técnicas leyó;
- cuáles de la matriz no tienen tipo de fuente (la fila la elige el técnico; hoy: Importación y comercialización – Para fuentes);
- cuáles del catálogo anterior ya no están en la matriz.

## Registro en la base de datos (paso 4)

Cada licencia generada se registra en la base de datos personal del técnico (`baseDatos.js` y `registroBD.js`;
decisión 2026-12-23). El flujo es el mismo en todos los navegadores:
1. Al empezar el día, el técnico sube su Excel con la hoja «base de datos» o empieza uno nuevo con el encabezado de la matriz.
2. El Excel queda en el navegador (IndexedDB) y cada licencia generada se agrega sola.
3. Al terminar, «Terminar el día» descarga el Excel actualizado y lo quita del navegador. Al día siguiente se vuelve a subir.

- **Una fila por licencia.** La clave es cédula + tipo + N° de renovación. Si se genera otra vez, se actualiza esa fila
  y se conserva el ESTADO que haya puesto la Dirección.
- **Qué se llena:** las columnas que conoce el sistema; ESTADO = BORRADOR; FECHA CIERRE = fecha de generación;
  RESPONSABLE CIERRE = quien elabora (paso 1).
- **Qué no se llena:** emisión, modificación, actualización, ampliación, expiración, observación, energía y mA.

## OSR (plantilla de 2026-12-23)

- **Generadores:** práctica y técnicas en columnas separadas, como Profesional A.
- **Fuentes selladas y abiertas:** tres columnas.
  - Práctica y debajo sus técnicas entre paréntesis, separadas por coma: «MEDIDORES NUCLEARES\n(FIJOS, PORTATILES)».
  - Radioisótopo con su rango. Si la técnica no tiene radioisótopo en la matriz: XXXXXXXX.
  - Tipo de bulto / categoría de bulto (`{sel_bulto}`, `{abi_bulto}`): solo con Transporte o Importación y
    comercialización; si no, XXXXXXXX. Se toma de la solicitud si la trae (`bultoDeSolicitud`); si no, lo escribe el técnico.

## Otros avisos

- **Documentos ilegibles** (`documentosIlegibles`): un recuadro rojo en «Documentos del expediente» y un aviso listan
  cada documento, incluida la solicitud, que no se pudo leer.
  - Puede ser un escaneo sin texto reconocible o un archivo que no se abre (dañado o con error al abrirlo).
  - Un archivo que el navegador no puede abrir no detiene el expediente: se lista con su motivo y el resto se lee.
    Suele ser una ruta de más de 260 caracteres en Windows; la solución es mover el expediente a una carpeta más
    corta (`clasificar` y `motivoNoAbre` en `app.js`).
- **Renovación, prácticas aumentadas** (`practicasAmpliadas`): las prácticas o técnicas que no figuran en la última
  licencia emitida se muestran en el paso 4 y como aviso. El usuario puede agregarlas al renovar, sin ampliación previa.
- **Práctica sin técnica elegida:** se agregan todas sus técnicas, con un aviso para revisar la vista previa.
- **Relleno en equipos y fuentes:** «NA», «NINGUNO», «NN», «0», «XXX» o «N/D» se tratan como vacío. No se reportan
  como práctica no reconocida ni piden energía (`sinDato` en `practicas.js`).
- **Sinónimos de práctica** (`sinonimos`):
  - «dental», «bucal», «panorámico», «periapical» y «cefalométrico» indican Radiodiagnóstico Odontológico;
  - «Radiodiagnóstico» a secas indica el Médico. Se mira todo lo declarado del equipo (práctica y técnica juntas):
    «RADIODIAGNOSTICO · PANORAMICA DENTAL» es Odontológico y «RADIODIAGNOSTICO · INTERVENCIONISMO RADIOLOGICO» es
    Radiología Intervencionista (antes empataban con el Médico y quedaban sin reconocer).
  - «humedad», «densidad» o «densímetro» indican Medidores Nucleares (portátiles).
  - Errores de tipeo: una palabra de 7+ letras que difiere en una letra de una del catálogo se corrige
    («convecional» → «convencional»).
  - «tomógrafo» sin contexto dental, de seguridad, PET ni veterinario indica Tomografía Computarizada (médica).
  - «mastografía» es sinónimo de «mamografía».
  - Si no se nombra veterinaria (ni animal), las técnicas veterinarias no compiten con las médicas.
  - En una búsqueda sin práctica clara, «diagnóstico» o «terapia» solos no indican técnica (evitaba asignar Medicina
    Nuclear a cualquier equipo «de diagnóstico»). Si empatan dos técnicas, gana la que coincide con su nombre completo.
  - **Fuentes reconocidas por su radioisótopo** (`sugerirFuente`, 2026-12-30): si el texto de una fuente no basta
    («TECNECIO-99 · DIAGNOSTICO»), la práctica sale del radioisótopo: las técnicas de fuentes selladas o abiertas que lo
    tienen en la matriz (sin las de servicio: transporte, importación, producción, desechos, mantenimiento, dosimetría,
    metrología, monitoreo). Si son de varias prácticas (Cs-137), decide el texto; si no, queda para el técnico. La
    técnica se busca con el texto dentro de la práctica («DIAGNOSTICO Y TERAPIA» → las dos). Un radioisótopo que no está
    en la matriz (O-15, C-11) con «diagnóstico» o «terapia» va a esa técnica de Medicina Nuclear.
    `radioisotoposEn` entiende los nombres en español («YODO -131» → I-131, «TECNECIO-99» → Tc-99, «tritio» → H-3,
    «MIBG» → I-131 MIBG), y `mismoIsotopo` acepta la «m» omitida (Tc-99 = Mo/Tc-99m). El radioisótopo propuesto usa
    el nombre de la matriz, igual que la opción del menú.
  - Si una línea nombra dos prácticas («Radiodiagnóstico médico y radiología intervencionista · Tomógrafo»), la
    técnica se busca solo entre esas dos.
  - Relleno con explicación («NA por primera vez») también es vacío; «Na-22» no, porque es un radioisótopo.
- **Mantenimiento sin prácticas declaradas:** se sugiere «Instalación y mantenimiento». Es para equipos generadores
  si los documentos nombran rayos X, tomografía, etc., y para fuentes si nombran fuentes o radioisótopos.
- **Importación y comercialización – Para fuentes:** la matriz no dice si es sellada o abierta. Un aviso lo explica y
  ofrece botones: solo selladas, solo abiertas o las dos.

> Edite las plantillas con Excel, nunca con openpyxl: openpyxl borra los logos del encabezado y del pie de página.

### Firmantes (paso 1)

Al elegir la oficina se muestran el responsable de la OT (el de `mapeo.json` → `oficinas`, editable) y quien realiza la
licencia, cada uno con sus siglas (se proponen a partir del nombre). Van a la hoja de datos: nombres en «RESPONSABLE OT»
y «ELABORADO POR»/«INSPECTOR», y las siglas impresas «REALIZA/RESPONSABLE/DIRECTORA». También se editan la directora
(nombre y siglas; por defecto `mapeo.json` → `directora` y `siglas_direccion`) y el subsecretario (solo el nombre;
`mapeo.json` → `subsecretario`): se escriben en las columnas cuyo encabezado empieza por «DIRECTORA DE LICENCIAMIENTO» y
«SUBSECRETARIO», y las siglas de la directora son la tercera parte de las siglas (vacías: las de la plantilla). Vacíos,
se usan los de `mapeo.json`. Se escriben siempre, para que no quede el firmante de otra oficina. Responsable vacío: se usa el de la
oficina. Quien realiza vacío: el nombre y sus siglas quedan vacíos, con aviso. El navegador lo recuerda (responsable por
oficina).

### Tipo de licencia sugerido

GOB.EC solo distingue «Profesional» y «Auxiliar». La página sugiere el tipo y muestra por qué:
OSR si la solicitud lo menciona; Mantenimiento si la práctica, las funciones o los equipos hablan de instalación o
mantenimiento (más título de ingeniería de equipos y certificados del área); Especialista si tiene un título de cuarto
nivel médico (no odontológico); Auxiliar si GOB.EC lo dice o solo tiene bachillerato; si no, Profesional A.
El técnico puede cambiarlo; si elige otro, se muestra un aviso naranja. Cuando termina de leer los documentos, la página
vuelve a sugerir el tipo (la profesión de los documentos puede cambiarlo). Si cambia y el técnico no había elegido el
tipo a mano, lo actualiza y avisa (decisión tentativa del 2026-12-16; se puede revertir para que solo avise).

### Largo de los textos

`max_caracteres` (en `mapeo.json`) solo se controla en los campos que imprime la hoja FORMATO. `construir.js` sigue las
fórmulas de FORMATO hasta la hoja de datos y anota los campos impresos en `mapeo.tipos[t].en_formato`: por eso la
Auxiliar tipo B no controla la profesión. El nombre y la profesión bloquean (rojo). La especialidad (máximo 53) se marca
en rojo pero deja generar. Antes de descargar, un mensaje pide ajustar el campo a mano en Excel («Entendido, finalizar»).

### Lugares de trabajo

Se leen de la solicitud (institución principal y «¿Trabaja en otra institución?»). Especialista: una columna por
institución; Mantenimiento: todas en la misma celda, una por línea (`{instituciones}` en `mapeo.json`); OSR: una.

### Documentos del expediente (certificados)

Además de la solicitud y la foto, la página lee los demás archivos que se cargan (PDF, imágenes y lo que venga dentro de
archivos `.zip` o `.rar`, también sin numerar, en subcarpetas o en un comprimido dentro de otro, hasta 3 niveles).
Todo se procesa en el navegador; nada sale del equipo.

- `.rar` (RAR4 y RAR5): se abre con `node-unrar-js` (licencia MIT). Su WebAssembly va dentro del HTML (`recursos:unrar` en
  `construir.js`). El código de Emscripten de esa biblioteca usa `new Function`, que la política de seguridad de la página
  prohíbe. `construir.js` reemplaza esas dos funciones por versiones sin `eval` al compilar; si una versión nueva de la
  biblioteca cambia ese código, la compilación se detiene con un mensaje (no se publica algo que no funciona).
- Comprimido con contraseña, dañado o `.7z`/`.tar`/`.gz`: aviso en naranja (hay que descomprimirlo y cargar los
  archivos).

- Texto: se toma del PDF. Si una página casi no tiene texto (escaneo o certificado hecho como imagen), se lee con OCR
  (Tesseract, español, incluido en la página: por eso el archivo pesa unos 10 MB). Se leen hasta 8 páginas por documento
  y hasta 3 con OCR.
- Antes del OCR, la imagen pasa a escala de grises con contraste automático. Las imágenes pequeñas se amplían (hasta 3
  veces) y las tiras, como una franja con la fecha, se amplían más.
- Si un certificado con vigencia tiene texto pero no se encontró su fecha, se lee también con OCR: la fecha suele estar
  en una imagen pegada en el PDF.
- Solicitud escaneada: si ningún PDF tiene el texto de la solicitud, se leen con OCR los que parecen serlo (017Y-…,
  «solicitud»). Se usa lo que se reconozca: cédula con dígito verificador válido, número de trámite, fecha, tipo y la
  «@» de los correos reparada. Se muestra un aviso para verificar todos los datos contra el PDF.
- Tipo: se reconoce por el contenido (y, con menos peso, por el nombre del archivo). El técnico puede corregirlo.
- Fecha de emisión: la más reciente que no pase de la fecha del trámite (la de la solicitud, arriba a la derecha).
  El técnico puede corregirla.
- Vigencia (decisión de la Dirección): médico 3 meses; psicológico, generadores y fuentes 1 año, contados desde la emisión
  y comparados con la fecha del trámite. Qué certificados se exigen sale de las columnas de requisitos del catálogo.
- Qué certificados se exigen sale de la matriz:
  - Médico: siempre.
  - Psicológico: según la técnica. «Aplica (Categorías 1 y 2)» se muestra como dudoso, porque depende de la categoría
    de las fuentes o equipos con que trabaje; lo decide el técnico.
  - Generadores y/o fuentes: según la columna «CAPACITACIÓN (CURSO BÁSICO)».
- Examen específico (antes «examen adicional», vigencia 1 año): solo las técnicas marcadas en la columna «EXAMEN
  ESPECÍFICO» de la matriz, y toda licencia de Mantenimiento.
- Desde la 2da renovación (N° de renovación ≥ 2), el examen de generadores / fuentes (vigencia 1 año) vale en lugar
  del certificado del curso. El certificado del curso sigue valiendo si se presenta.
  - Un examen se reconoce por «Nota de examen» sin «curso», «participación» ni «horas». Si habla de generadores o de
    fuentes, es el que reemplaza al curso; si no, es el específico. El técnico puede corregir el tipo.
- Capacitación: se exige en Mantenimiento (certificado del fabricante), Medicina Nuclear y Radioterapia; en lo demás solo
  si el título de tercer nivel no cubre la práctica (lo decide el técnico).
- Certificado laboral (vigencia 3 meses): médicos especialistas en Radiodiagnóstico médico, Medicina nuclear,
  Radiología intervencionista o Radioterapia. La página lee el empleador del certificado y avisa si no está entre
  las instituciones de la solicitud (con un botón para agregarlo).
- Los documentos subidos después (subsanación) se comparan igual con la fecha ORIGINAL de la solicitud.
- Correos de aclaración: se muestran junto a las prácticas, con los radioisótopos y actividades que mencionan.
- Dato Seguro: se muestran los títulos registrados en la SENESCYT (útil cuando el solicitante no sube el título).
- Todo son avisos en naranja: nunca impiden generar la licencia.
- Los avisos y errores se muestran en un panel que acompaña la página al desplazarse; se puede plegar con su botón.
  Cada aviso lleva al lugar donde se revisa (campo, documento, práctica o requisito): lo abre si está plegado y lo resalta.
- «Revisar documento» muestra cada archivo del expediente (también la solicitud de GOB.EC) en grande, con acercar,
  alejar y girar; solo para mirar. Esc o «Cerrar» lo cierra.
- La lista de requisitos muestra solo los documentos que se exigen (y los dudosos si se presentó el documento).
- Los datos de facturación no se revisan: los controla otra institución y no van en la licencia.

### Tipo de trámite y renovación

- Menú inicial (`#menuTramite` en `pagina.html`): «Primera vez» o «Renovación». Mientras está abierto, la cabecera,
  la página y el pie llevan `inert` y el menú tiene el fondo desenfocado (`backdrop-filter`; sin soporte, un fondo opaco).
  Al abrir la página se muestra siempre (no se recuerda la última elección). «Cambiar tipo de trámite» lo vuelve a abrir
  con «Cancelar» (también Esc); elegir otro tipo descarta el expediente (`reiniciarExpediente`).
- La lógica sin navegador está en `src/renovacion.js`: tipo de trámite de la solicitud (renovación, emisión,
  actualización), reconocimiento y lectura de la última licencia emitida (código, cédula, N° de renovación, tipo,
  profesión, fechas) y avisos de la renovación.
- Código de la última licencia (`leerLicenciaAnterior`): junto al rótulo «LICENCIA N°»; si no, el primero con forma de
  código de oficina (C-, G-, Q- y 3 a 5 dígitos) en la parte de arriba; si no, el único con esa forma en todo el texto
  (formato antiguo de la Subsecretaría de Control y Aplicaciones Nucleares, que lo pone cerca de las firmas: «Q-1522»).
  Los radioisótopos («I-131», «TC-99») nunca se toman como código.
- La última licencia es el tipo de documento `licencia_anterior` (`documentos.js`). Si es un escaneo y faltan datos,
  `ocrLicencia` (en `app.js`) la vuelve a leer con el canal de color más oscuro (los datos van en rojo) y con
  `psm` 3 y 6 de Tesseract.
- El código va en la celda de FORMATO que está encima y a la izquierda de «LICENCIA N°» / «AUTORIZACIÓN N°»
  (`celdaCodigo` / `planCodigo` en `llenador.js`, con «Reducir hasta ajustar»). No necesita columna en `mapeo.json`.

### Tildes y mayúsculas

- `sinTildes` (`extractor.js`) quita tildes y diéresis y conserva la ñ y las mayúsculas/minúsculas.
- Los datos de la solicitud pasan por `sinTildes` al leerse (`normalizar` en `app.js`), y `crearCampo` lo aplica a todo
  lo que se escribe o pega en cualquier campo. El catálogo y las provincias/ciudades también van sin tildes.
- Al generar, `planificar` quita las tildes de todo lo que se escribe y `quitarTildesFormato` (`llenador.js`) recorre la
  hoja FORMATO: quita las tildes de sus textos fijos y de las celdas a las que llegan sus fórmulas (por ejemplo, los
  cargos de los firmantes en la fila 1 de LICENCIAA). La plantilla no se toca. La vista previa hace lo mismo al dibujar.
- No se fuerzan mayúsculas en los campos. La licencia las pone donde lo hacen sus fórmulas (`MAYUSC` en DATOS). Las
  prácticas y los firmantes se escriben en mayúsculas, y el código de la licencia también.

## Vista previa de la licencia

Al abrir la página todo está centrado; al cargar un expediente, en pantallas anchas la columna derecha muestra los avisos y una vista previa de la hoja de impresión (FORMATO) con los
datos actuales: logos, colores, foto, prácticas e instituciones. Es solo para mirar y se actualiza con cada cambio;
«Ampliar» la muestra grande (Esc la cierra). En pantallas angostas aparece al final de la página. Se dibuja en la
página a partir de la plantilla (no es el Excel): el archivo generado es el que vale.
- La vista previa es aproximada y así lo dice. Sigue las reglas de Excel en lo que se comprobó contra el PDF que exporta
  Excel: foto, logos a su tamaño (cortados en el borde del papel), «0» en las celdas que apuntan a una celda vacía, y
  sin los bordes que atraviesa un texto que se sale de su celda.
- La escala de la vista previa se calcula como si la columna tuviera siempre barra de desplazamiento. Si no, al aparecer
  y desaparecer la barra, la vista parpadeaba.
- Si Windows no puede abrir un archivo porque la ruta pasa de 260 caracteres, la página lo indica: mueva la carpeta
  a una ubicación más corta.

Los cursos del Ministerio indican el período del curso; la fecha del certificado está en una franja con imagen que el OCR
no siempre lee. En ese caso se toma el último día del curso (unos días antes de la emisión real).

## Publicar en GitHub Pages con GitHub Desktop

1. GitHub Desktop → *File → Add local repository…* → elegir la carpeta `autorrelleno_licencias`.
   Si pide crear el repositorio, aceptar (*create a repository*).
   **No** use *File → New repository…* con esta carpeta como ruta: crea una subcarpeta vacía y sube un repositorio vacío.
2. Revisar la lista de cambios **antes del primer commit**. No debe aparecer nada de `Licencias_reales_de_prueba`,
   `salida_prueba`, ni archivos PDF o fotos. El archivo `.gitignore` ya los excluye.
3. Escribir un resumen (p. ej. "Versión web") → *Commit to main* → *Publish repository*.
   Para usar GitHub Pages gratis, el repositorio debe ser **público**: desmarque *Keep this code private*.
4. En github.com, dentro del repositorio: *Settings → Pages → Build and deployment*:
   *Source: Deploy from a branch*, *Branch: `main`*, carpeta **`/docs`** → *Save*.
5. En uno o dos minutos la página queda en `https://<usuario>.github.io/<repositorio>/`.

Para actualizar, suba el número de versión en `web/package.json` → `versionPublica` («Beta 1.13» → «Beta 1.14»…; es
lo que se ve en el pie de la página), haga `npm run build`, luego en GitHub Desktop *Commit* y después *Push origin*.

## Pruebas (para quien mantenga el código)

- `node pruebas/prueba_navegadores.js <carpeta_expedientes> <salida> [n]`: prueba Chrome, Edge, Firefox y WebKit (Safari), con doble clic y por web.
  Elige «Primera vez» en el menú inicial; con la variable `TRAMITE=renovacion` prueba el modo Renovación.
  La primera vez instale los navegadores con `npx playwright install chromium firefox webkit`.
- `python pruebas/verificar_en_excel.py <carpeta_xlsx> [carpeta_png]`: abre cada archivo en Excel y comprueba que no pida reparación,
  que no haya errores en las fórmulas, que tenga foto y que la licencia ocupe una sola página.
