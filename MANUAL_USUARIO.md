# Autorrelleno de Licencias Ocupacionales – Manual de usuario

Herramienta local para Windows que lee el PDF de la solicitud descargado de GOB.EC (`request-XXXX-signed.pdf`) y llena automáticamente una **copia** del formato Excel de la licencia (formato `.xlsx`, compatible con Excel 2007 o superior), con la fotografía insertada en la licencia imprimible. El funcionario solo revisa los datos y verifica el resultado.

- Funciona sin internet: no envía datos a ningún servidor.
- Procesa un expediente a la vez y no deja procesos en segundo plano.
- No usa OCR, porque el PDF de GOB.EC ya trae texto seleccionable.
- **Nunca modifica las plantillas originales.**

## 1. Instalación

### Opción A – Ejecutable (recomendada, no requiere Python)
1. En **un solo equipo** con Python 3.8 o superior (por ejemplo, el del área de sistemas), descomprima la carpeta y ejecute `build_exe.bat`.
2. Al terminar se crea `dist\AutorrellenoLicencias\` con `AutorrellenoLicencias.exe`, `mapeo.json` y la carpeta `plantillas\`.
3. Copie esa carpeta completa a cada equipo, por ejemplo a `C:\AutorrellenoLicencias\`, y cree un acceso directo al `.exe`.

### Opción B – Con Python instalado
```
pip install -r requirements.txt
python app.py
```

**Requisito:** el equipo debe tener Microsoft Excel de escritorio instalado, porque la herramienta lo controla para conservar el formato, las fórmulas y la impresión, y para insertar la foto.

## 2. Uso paso a paso
1. Descargue de GOB.EC el PDF de la solicitud y la fotografía del solicitante. **Se recomienda guardarlos en la misma carpeta.**
2. Abra **AutorrellenoLicencias**.
3. Pulse **Seleccionar...** junto a "PDF de la solicitud" y elija el PDF.
   - La tabla muestra todos los datos extraídos.
   - El **tipo de formato** se elige automáticamente según el "Tipo de Licencia" del PDF: Profesional → 1, Especialista → 2, Auxiliar → 3, Mantenimiento → 4, OSR → 5. Puede cambiarlo manualmente.
   - La herramienta busca la **foto** en la carpeta del PDF con el nombre que indica el PDF (por ejemplo `FOTO CASTILLO MASACHE.jpg`). Si no la encuentra, selecciónela con el botón correspondiente.
4. Elija la **oficina** (OTC, OTG u OTQ). La elección se guarda para las próximas veces.
5. Lea el recuadro de **Advertencias**. Ahí aparecen los campos vacíos o dudosos, por ejemplo un RUC de facturación "1768003560_" o una "Práctica" que en realidad es un número de teléfono.
6. Si algún dato está mal, haga **doble clic** sobre el valor en la tabla, corríjalo y pulse Enter.
7. Pulse **Llenar Excel**. Se crea `CÉDULA_APELLIDOS_TIPO.xlsx` (por ejemplo `1103302954_CASTILLO_MASACHE_PROFESIONAL.xlsx`) en la carpeta de salida (por defecto `salida\`, junto al programa).
8. Pulse **Abrir resultado**, revise la hoja LICENCIAA y la hoja FORMATO (la licencia imprimible), y complete lo que corresponda.

### Datos que NO se llenan (se conservan tal como están en la plantilla)
- Fechas de **Emisión, Actualización, Ampliación y Expiración**: el formato no trae una regla de cálculo evidente.
- **Firmantes** (Elaborado por, Responsable OT, Directora, Subsecretario, Inspector).
- **Especialidad, Cantón y Link de descarga.**
- Fuentes radiactivas cuando el PDF dice "na".

## 3. Cómo editar el mapeo (`mapeo.json`)
Abra `mapeo.json` con el Bloc de notas y guárdelo en codificación **UTF-8**. Cada tipo (1 a 5) tiene:
- `patron_archivo`: inicio del nombre de la plantilla. La oficina (OTC/OTG/OTQ) se añade sola.
- `hoja_datos` y `fila_datos`: hoja y fila donde se escriben los datos (`LICENCIAA`, fila 2). La hoja FORMATO toma los datos de ahí mediante sus fórmulas.
- `columnas`: lista de reglas como esta:
  ```json
  {"encabezado": "Nombre", "ocurrencia": 1, "valor": "{nombres} {apellidos}"}
  ```
  - `encabezado`: texto que contiene el título de la columna en la fila 1. No importan tildes ni mayúsculas.
  - `ocurrencia`: indica cuál usar cuando el título se repite. Por ejemplo, PRÁCTICA aparece 3 veces: la 1 es la de equipos y la 2 la de fuentes selladas.
  - `valor`: texto con campos del PDF entre llaves. Si todos los campos están vacíos, la celda no se toca.
  - `numero: true`: escribe el dato como número.
- `foto`: hoja y rango donde se coloca la foto (`FORMATO`, `A7:A15`). La imagen se ajusta al rango manteniendo su proporción.
- `nombre_salida`: plantilla del nombre del archivo generado.

**Campos disponibles:** son los nombres de la columna "Campo" de la tabla, por ejemplo `cedula`, `apellidos`, `nombres`, `titulo`, `genero`, `fecha_nacimiento`, `direccion`, `ciudad`, `provincia`, `celular`, `telefono_convencional`, `correo`, `codigo`, `renovacion`, `inst_razon_social`, `inst_ruc` y `registro_senescyt`. Además existen estos campos derivados:
- `equipo1_practica`, `equipo1_energia`, `equipo1_ma_maximo` y `equipo1_tecnica`;
- `fuente1_nombre`, `fuente1_practica` y `fuente1_actividad`;
- `curso1_nombre`;
- `institucion1` (la principal), `institucion2` y siguientes (las "otras" instituciones).

**Supuestos del mapeo inicial (confírmelos en la prueba piloto):**
- Nombre = "NOMBRES APELLIDOS".
- Profesión = Título obtenido.
- Teléfono = celular.
- Correo = correo personal del solicitante.

## 4. Limitaciones
- Los formatos `.docx` ("6. LICENCIA MANTENIMIENTO" y "7. LICENCIA INSTITUCIONAL") **no están incluidos** en esta versión.
- La fotografía **no viene dentro del PDF**, solo su nombre. Hay que descargarla de GOB.EC.
- Si GOB.EC cambia los rótulos del PDF, puede ser necesario ajustar `extractor_pdf.py`.
- La herramienta trabaja con las plantillas en formato **.xlsx** de la carpeta `plantillas\` (convertidas una sola vez desde los `.xls` oficiales, que se conservan sin cambios en `plantillas_xls_originales\`). No necesita que Excel esté abierto ni usa Excel para llenar: Excel solo se usa después para revisar e imprimir.
- Si la institución actualiza un formato `.xls`, ábralo en Excel, use **Archivo > Guardar como > Libro de Excel (*.xlsx)** y guárdelo en `plantillas\` reemplazando el anterior (mismo nombre).
- Las fórmulas se recalculan automáticamente al abrir el archivo en Excel. Si una celda de la hoja FORMATO aparece vacía, pulse **Ctrl+Alt+F9**.
- Algunas plantillas (por ejemplo OSR) traen valores de ejemplo en la fila 2 (institución, radioisótopos). Si el PDF no trae ese dato, el valor de ejemplo se conserva y la herramienta lo **avisa** en la lista de advertencias para que lo corrija.
- Las pruebas se hicieron con el PDF real de ejemplo y una foto de prueba; el ejecutable `.exe` debe compilarse en Windows con `build_exe.bat`.

### Prueba piloto recomendada
1. Use el **equipo más antiguo** disponible.
2. Abra el **Administrador de tareas** (Ctrl+Shift+Esc), pestaña *Rendimiento / Procesos*.
3. Procese 3 a 5 expedientes y anote el uso máximo de CPU y RAM de "AutorrellenoLicencias" y de "Excel", y el tiempo que tarda cada expediente.
4. Compare cada archivo generado con una licencia hecha a mano: datos, foto e impresión.

## 5. Texto para solicitar autorización al área de sistemas
> Por medio del presente, la Dirección de Licenciamiento y Protección Radiológica solicita autorización para instalar en los equipos de la Oficina Técnica la herramienta local "Autorrelleno de Licencias Ocupacionales". La herramienta se ejecuta únicamente en el equipo del funcionario y no requiere conexión a internet ni envía información a servidores externos. Lee el PDF de la solicitud descargado de GOB.EC y llena una copia del formato Excel institucional en formato Excel (.xlsx), sin necesidad de automatizar Microsoft Excel. No modifica las plantillas originales, no instala servicios ni procesos en segundo plano y se distribuye como una carpeta portable con su ejecutable. El código fuente está disponible para revisión. Se propone una prueba piloto en el equipo de menores prestaciones, midiendo el consumo de CPU y memoria, antes de su uso general.

## 6. Archivos del paquete
| Archivo | Descripción |
|---|---|
| `app.py` | Interfaz gráfica |
| `extractor_pdf.py` | Lectura del PDF |
| `llenador.py` | Llenado del Excel con openpyxl (motor principal) y motor opcional con Excel de escritorio |
| `mapeo.json` | Mapeo editable de campos a columnas |
| `plantillas\` | Los 15 formatos convertidos a .xlsx (los que usa la herramienta) |
| `plantillas_xls_originales\` | Los 15 formatos .xls oficiales, sin modificar |
| `prueba_completa.py` | Prueba de punta a punta con el PDF de ejemplo y los 5 tipos |
| `build_exe.bat` | Genera el ejecutable |
| `requirements.txt` | Dependencias |
| `prueba_linux.py` | Prueba automática con el PDF de ejemplo |
| `salida_prueba\` | Archivos de muestra generados con el motor de prueba |
