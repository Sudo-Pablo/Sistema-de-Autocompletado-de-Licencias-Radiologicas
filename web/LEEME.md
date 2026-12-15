# Autorrelleno de Licencias: versión web

La herramienta funciona **completamente en el navegador**. No hay servidor ni base de datos, y el PDF, la foto y la
licencia nunca salen del computador del técnico. La página tiene bloqueado el acceso a internet
(Content-Security-Policy). Funciona en Edge, Chrome, Firefox y Safari (Mac).

El llenado es igual al de la aplicación de escritorio en Python: se comprobó con 26 expedientes reales y 390 combinaciones de
tipo y oficina. **No llena** las fechas de emisión, actualización y expiración, la especialidad ni los firmantes: eso queda para los revisores.

## Dos formas de uso (es el mismo archivo)

| Forma | Archivo | Cómo se usa |
|---|---|---|
| 1. Doble clic | `web/distribucion/AutorrellenoLicencias.html` | Copiarlo al computador del técnico (correo, USB, carpeta compartida) y abrirlo con doble clic. Funciona sin internet. |
| 2. Página web | `docs/index.html` | Publicado con GitHub Pages. El técnico solo abre el enlace; la página trae todo incluido. |

## Cuando cambie una plantilla, `mapeo.json` o el catálogo de prácticas

Las plantillas, el mapeo y el catálogo (`Clasificacion_practicas_categoria_riesgo.xlsx`, en la raíz del proyecto) van **dentro** del HTML. Después de cambiarlos hay que reconstruir:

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
Si una fila tiene varias prácticas, kV y mA llevan un solo valor: el mayor (radioisótopos y actividades, uno por práctica).
En Mantenimiento todo va en un bloque: «INSTALACIÓN Y MANTENIMIENTO» y debajo «(PRÁCTICA: técnicas; …)», con el mayor
kV y mA; la práctica de cada equipo se deduce del tipo de equipo declarado cuando es inequívoca.

Ningún campo queda en blanco: una fila sin prácticas, las instituciones de trabajo sobrantes y la especialidad sin título
de cuarto nivel se escriben como XXXXXXXX. La especialidad se llena en todos los tipos (p. ej. odontólogos con especialidad
en Profesional A). El N° de renovación es 0 por defecto (la solicitud no lo trae; edítelo si es una renovación).

Profesión: si la solicitud solo declara títulos de cuarto nivel, la profesión (tercer nivel) se toma de los documentos
(registro SENESCYT o Dato Seguro). Si no aparece en ninguno, el campo queda vacío con un error en rojo: debe escribirla.

Tras editar el catálogo ejecute `npm run build`: la consola dice cuántas técnicas leyó y cuántas tienen valores.

> Edite las plantillas con Excel, nunca con openpyxl: openpyxl borra los logos del encabezado y del pie de página.

### Firmantes (paso 1)

Al elegir la oficina se muestran el responsable de la OT (el de la plantilla, editable) y quien realiza la licencia,
cada uno con sus siglas (se proponen a partir del nombre). Van a la hoja de datos: nombres en «RESPONSABLE OT» y
«ELABORADO POR»/«INSPECTOR», y las siglas impresas «REALIZA/RESPONSABLE/DIRECCIÓN» (la tercera parte no se cambia).
Lo que se deja vacío conserva lo de la plantilla. El navegador lo recuerda (responsable por oficina).

### Tipo de licencia sugerido

GOB.EC solo distingue «Profesional» y «Auxiliar». La página sugiere el tipo y muestra por qué:
OSR si la solicitud lo menciona; Mantenimiento si la práctica, las funciones o los equipos hablan de instalación o
mantenimiento (más título de ingeniería de equipos y certificados del área); Especialista si tiene un título de cuarto
nivel médico (no odontológico); Auxiliar si GOB.EC lo dice o solo tiene bachillerato; si no, Profesional A.
El técnico puede cambiarlo; si elige otro, se muestra un aviso naranja.

### Lugares de trabajo

Se leen de la solicitud (institución principal y «¿Trabaja en otra institución?»). Especialista: una columna por
institución; Mantenimiento: todas en la misma celda, una por línea (`{instituciones}` en `mapeo.json`); OSR: una.

### Documentos del expediente (certificados)

Además de la solicitud y la foto, la página lee los demás archivos que se cargan (PDF, imágenes y lo que venga dentro de
archivos `.zip`, también sin numerar o en subcarpetas). Todo se procesa en el navegador; nada sale del equipo.

- Texto: se toma del PDF. Si una página casi no tiene texto (escaneo o certificado hecho como imagen), se lee con OCR
  (Tesseract, español, incluido en la página: por eso el archivo pesa unos 10 MB). Se leen hasta 8 páginas por documento
  y hasta 3 con OCR.
- Tipo: se reconoce por el contenido (y, con menos peso, por el nombre del archivo). El técnico puede corregirlo.
- Fecha de emisión: la más reciente que no pase de la fecha del trámite (la de la solicitud, arriba a la derecha).
  El técnico puede corregirla.
- Vigencia (decisión de la Dirección): médico 3 meses; psicológico, generadores y fuentes 1 año, contados desde la emisión
  y comparados con la fecha del trámite. Qué certificados se exigen sale de las columnas de requisitos del catálogo.
- Examen adicional (vigencia 1 año): Medicina Nuclear, Producción de radioisótopos, Radioterapia, Radiotrazadores,
  Monitoreo NORM/TENORM, Transporte, Radiografía Industrial, Irradiadores, Perfilaje de pozos, Gestión de desechos,
  Metrología y calibración, e Instalación y mantenimiento (y toda licencia de Mantenimiento). Si el catálogo tiene una columna
  «Examen adicional», manda esa columna.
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

## Vista previa de la licencia

Al abrir la página todo está centrado; al cargar un expediente, en pantallas anchas la columna derecha muestra los avisos y una vista previa de la hoja de impresión (FORMATO) con los
datos actuales: logos, colores, foto, prácticas e instituciones. Es solo para mirar y se actualiza con cada cambio;
«Ampliar» la muestra grande (Esc la cierra). En pantallas angostas aparece al final de la página. Se dibuja en la
página a partir de la plantilla (no es el Excel): el archivo generado es el que vale.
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

Para actualizar, haga `npm run build`, luego en GitHub Desktop *Commit* y después *Push origin*.

## Pruebas (para quien mantenga el código)

- `npm run prueba-extractor -- <carpeta_expedientes> <carpeta_base_python>`: compara la lectura del PDF con la de Python.
- `npm run prueba-excel -- <carpeta_expedientes> <esperado_llenado.json> <salida>`: compara el plan de llenado y genera archivos Excel.
- `node pruebas/prueba_navegadores.js <carpeta_expedientes> <salida> [n]`: prueba Chrome, Edge, Firefox y WebKit (Safari), con doble clic y por web.
  La primera vez instale los navegadores con `npx playwright install chromium firefox webkit`.
- `python pruebas/verificar_en_excel.py <carpeta_xlsx> [carpeta_png]`: abre cada archivo en Excel y comprueba que no pida reparación,
  que no haya errores en las fórmulas, que tenga foto y que la licencia ocupe una sola página.
