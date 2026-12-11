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

## Cuando cambie una plantilla o `mapeo.json`

Las plantillas y el mapeo van **dentro** del HTML. Después de cambiarlos hay que reconstruir:

```
cd web
npm install        (solo la primera vez)
npm run build
```

Esto regenera los dos archivos de la tabla. Luego publique el cambio (ver abajo) y reparta el HTML nuevo a quien use la forma 1.
La versión (fecha de construcción) aparece al pie de la página.

> Edite las plantillas con Excel, nunca con openpyxl: openpyxl borra los logos del encabezado y del pie de página.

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
