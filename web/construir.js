// Construye la herramienta en UN solo archivo HTML (programa, estilos, plantillas y mapeo incluidos).
//   distribucion/AutorrellenoLicencias.html -> para abrir con doble clic (se comparte por correo, USB, carpeta compartida)
//   ../docs/index.html                      -> el mismo archivo, para publicarlo con GitHub Pages (carpeta /docs)
// Uso: npm run build   (vuelva a ejecutarlo cada vez que cambie una plantilla, mapeo.json o el catálogo de prácticas)
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as esbuild from 'esbuild';
import ExcelJS from 'exceljs';
import { catalogoDeLibro } from './src/practicas.js';

const WEB = path.dirname(fileURLToPath(import.meta.url));
const RAIZ = path.resolve(WEB, '..');
const DIR_PLANTILLAS = path.join(RAIZ, 'plantillas');

const plantillas = {};
for (const f of fs.readdirSync(DIR_PLANTILLAS).sort()) {
  if (f.toLowerCase().endsWith('.xlsx') && !f.startsWith('~$')) plantillas[f] = fs.readFileSync(path.join(DIR_PLANTILLAS, f)).toString('base64');
}
if (Object.keys(plantillas).length !== 15) console.warn(`Atención: se encontraron ${Object.keys(plantillas).length} plantillas (se esperaban 15).`);
const mapeo = JSON.parse(fs.readFileSync(path.join(RAIZ, 'mapeo.json'), 'utf8'));

// Catálogo oficial de prácticas (se lee la primera hoja; las columnas se buscan por su encabezado)
const ARCHIVO_CATALOGO = path.join(RAIZ, 'Clasificacion_practicas_categoria_riesgo.xlsx');
let catalogo = [];
if (fs.existsSync(ARCHIVO_CATALOGO)) {
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.readFile(ARCHIVO_CATALOGO);
  catalogo = catalogoDeLibro(wb);
  const sinTipo = catalogo.filter(r => !r.destino).length;
  console.log(`Catálogo: ${catalogo.length} técnicas${sinTipo ? ` (${sinTipo} sin tipo de fuente)` : ''}, ${catalogo.filter(r => r.valores).length} con valores.`);
} else {
  console.warn('Atención: no se encontró Clasificacion_practicas_categoria_riesgo.xlsx: la página no tendrá catálogo de prácticas.');
}

// Lector de imágenes (OCR): núcleo de Tesseract con WebAssembly incluido + modelo de español (comprimido)
const NUCLEO_OCR = path.join(WEB, 'node_modules', 'tesseract.js-core', process.env.NUCLEO_OCR || 'tesseract-core-simd-lstm.wasm.js');
const IDIOMA_OCR = path.join(WEB, 'node_modules', '@tesseract.js-data', 'spa', '4.0.0_best_int', 'spa.traineddata.gz');

const recursos = {
  name: 'recursos',
  setup(b) {
    b.onResolve({ filter: /^recursos:ocr$/ }, a => ({ path: a.path, namespace: 'recursos-ocr' }));
    b.onLoad({ filter: /.*/, namespace: 'recursos-ocr' }, () => ({
      contents: `export const nucleo = ${JSON.stringify(fs.readFileSync(NUCLEO_OCR, 'utf8'))};\nexport const idiomaGz = ${JSON.stringify(fs.readFileSync(IDIOMA_OCR).toString('base64'))};`,
      loader: 'js',
    }));
    b.onResolve({ filter: /^recursos:datos$/ }, a => ({ path: a.path, namespace: 'recursos' }));
    b.onLoad({ filter: /.*/, namespace: 'recursos' }, () => ({
      contents: `export const plantillas = ${JSON.stringify(plantillas)};\nexport const mapeo = ${JSON.stringify(mapeo)};\nexport const catalogo = ${JSON.stringify(catalogo)};`,
      loader: 'js',
    }));
  },
};

const hoy = new Date();
const version = `${hoy.getFullYear()}-${String(hoy.getMonth() + 1).padStart(2, '0')}-${String(hoy.getDate()).padStart(2, '0')}`;
const res = await esbuild.build({
  entryPoints: [path.join(WEB, 'src', 'app.js')],
  bundle: true, write: false, minify: true, format: 'iife', platform: 'browser',
  target: ['chrome92', 'edge92', 'firefox100', 'safari15'],
  define: { __VERSION__: JSON.stringify(version) },
  plugins: [recursos],
  logLevel: 'warning',
  legalComments: 'none',
});
let js = res.outputFiles[0].text.replace(/<\/(script)/gi, '<\\/$1').replace(/<!--/g, '<\\!--');
const css = fs.readFileSync(path.join(WEB, 'src', 'estilos.css'), 'utf8');
const html = fs.readFileSync(path.join(WEB, 'src', 'pagina.html'), 'utf8')
  .replace('/*ESTILOS*/', () => css)
  .replace('/*PROGRAMA*/', () => js);

const salidas = [path.join(WEB, 'distribucion', 'AutorrellenoLicencias.html'), path.join(RAIZ, 'docs', 'index.html')];
for (const s of salidas) {
  fs.mkdirSync(path.dirname(s), { recursive: true });
  fs.writeFileSync(s, html);
}
fs.writeFileSync(path.join(RAIZ, 'docs', '.nojekyll'), ''); // GitHub Pages: servir tal cual, sin procesar
console.log(`Listo (${(html.length / 1024 / 1024).toFixed(2)} MB, versión ${version}):\n  ${salidas.join('\n  ')}`);
