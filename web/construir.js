// Construye la herramienta en UN solo archivo HTML (programa, estilos, plantillas y mapeo incluidos).
//   distribucion/AutorrellenoLicencias.html -> para abrir con doble clic (se comparte por correo, USB, carpeta compartida)
//   ../docs/index.html                      -> el mismo archivo, para publicarlo con GitHub Pages (carpeta /docs)
// Uso: npm run build   (vuelva a ejecutarlo cada vez que cambie una plantilla, mapeo.json o el catálogo de prácticas)
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as esbuild from 'esbuild';
import ExcelJS from 'exceljs';
import { catalogoDeLibro, leerMatriz, filasDeHoja, hojaMatriz, combinarCatalogos } from './src/practicas.js';
import { hojaBaseDatos, encabezadoDeHoja } from './src/baseDatos.js';
import { buscarPlantilla, celdasEnFormato } from './src/llenador.js';
import { norm } from './src/extractor.js';

const WEB = path.dirname(fileURLToPath(import.meta.url));
const RAIZ = path.resolve(WEB, '..');
const DIR_PLANTILLAS = path.join(RAIZ, 'plantillas');

const mapeo = JSON.parse(fs.readFileSync(path.join(RAIZ, 'mapeo.json'), 'utf8'));
// solo las plantillas que reconoce el mapeo (patron_archivo): un borrador o ejemplo con datos reales que esté en la
// carpeta NO se incluye en la página publicada
const patrones = Object.values(mapeo.tipos).map(mt => norm(mt.patron_archivo));
const plantillas = {};
for (const f of fs.readdirSync(DIR_PLANTILLAS).sort()) {
  if (!f.toLowerCase().endsWith('.xlsx') || f.startsWith('~$')) continue;
  if (!patrones.some(p => norm(f).startsWith(p))) { console.log(`(No se incluye en la página: plantillas/${f})`); continue; }
  plantillas[f] = fs.readFileSync(path.join(DIR_PLANTILLAS, f)).toString('base64');
}
// una plantilla por tipo; se anota qué campos se ven en la hoja FORMATO (el largo máximo solo se controla en esos)
for (const [t, mt] of Object.entries(mapeo.tipos)) {
  const nombre = buscarPlantilla(Object.keys(plantillas), mt);
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load(Buffer.from(plantillas[nombre], 'base64'));
  mt.celdas_formato = celdasEnFormato(wb, mt); // tamaño de cada celda impresa: cuánto texto cabe
  mt.en_formato = Object.keys(mt.celdas_formato || {}).sort();
}
const sobran = Object.keys(plantillas).length - Object.keys(mapeo.tipos).length;
if (sobran) console.warn(`Atención: hay ${Object.keys(plantillas).length} plantillas en la carpeta plantillas (se espera una por tipo de licencia).`);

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

// Matriz de prácticas (2026-12-22): manda sobre el catálogo anterior (nombres, requisitos, radioisótopos); del anterior
// queda el tipo de fuente. El .xlsx NO se sube a GitHub (su hoja «base de datos» tendrá datos personales): de él se guarda
// en matriz_practicas.json (sí se sube) solo la hoja de prácticas y el ENCABEZADO de la base de datos, nunca sus filas.
const ARCHIVO_MATRIZ = path.join(RAIZ, 'MATRIZ DE PRACTICAS-TECNICAS Y FORMATO BASE DE DATOS.xlsx');
const RESPALDO_MATRIZ = path.join(RAIZ, 'matriz_practicas.json');
let matriz = null, encabezadoBD = null;
if (fs.existsSync(ARCHIVO_MATRIZ)) {
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.readFile(ARCHIVO_MATRIZ);
  const hm = hojaMatriz(wb);
  if (!hm) throw new Error('La matriz no tiene la hoja de prácticas (encabezados PRÁCTICA / TÉCNICA / CAPACITACIÓN).');
  matriz = leerMatriz(filasDeHoja(hm));
  const hb = hojaBaseDatos(wb);
  encabezadoBD = hb ? encabezadoDeHoja(hb) : null;
  fs.writeFileSync(RESPALDO_MATRIZ, `${JSON.stringify({ _origen: path.basename(ARCHIVO_MATRIZ), _nota: 'Generado por construir.js: solo la hoja de prácticas y el encabezado de la base de datos (sin filas de datos).', matriz, encabezadoBD }, null, 1)}\n`);
} else if (fs.existsSync(RESPALDO_MATRIZ)) {
  ({ matriz, encabezadoBD } = JSON.parse(fs.readFileSync(RESPALDO_MATRIZ, 'utf8')));
  console.log('Matriz: se usa matriz_practicas.json (no está el .xlsx de la matriz).');
}
if (matriz) {
  const { catalogo: combinado, sinPareja, soloAnterior } = combinarCatalogos(catalogo, matriz);
  catalogo = combinado;
  console.log(`Matriz: ${matriz.length} técnicas; ${catalogo.filter(r => r.isotopos.length).length} con radioisótopos; base de datos: ${encabezadoBD ? `${encabezadoBD.columnas} columnas` : 'sin hoja'}.`);
  if (sinPareja.length) console.warn(`  Sin tipo de fuente (fila de la licencia: la elige el técnico): ${sinPareja.join('; ')}`);
  if (soloAnterior.length) console.warn(`  Del catálogo anterior que la matriz ya no trae (no se usan): ${soloAnterior.join('; ')}`);
} else {
  console.warn('Atención: no se encontró la matriz de prácticas ni matriz_practicas.json: se usa solo el catálogo anterior.');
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
    // lector de .rar (node-unrar-js, licencia MIT): su WebAssembly va dentro del HTML
    b.onResolve({ filter: /^recursos:unrar$/ }, a => ({ path: a.path, namespace: 'recursos-unrar' }));
    b.onLoad({ filter: /.*/, namespace: 'recursos-unrar' }, () => ({
      contents: `export const unrarWasm = ${JSON.stringify(fs.readFileSync(path.join(WEB, 'node_modules', 'node-unrar-js', 'esm', 'js', 'unrar.wasm')).toString('base64'))};`,
      loader: 'js',
    }));
    // El código de Emscripten de unrar arma funciones con «new Function» (eval), que la política de seguridad de la página
    // prohíbe. Se reemplazan por sus equivalentes sin eval (lo mismo que hace Emscripten con DYNAMIC_EXECUTION=0).
    b.onLoad({ filter: /node-unrar-js[\\/]esm[\\/]js[\\/]unrar\.js$/ }, a => {
      let js = fs.readFileSync(a.path, 'utf8');
      const cambios = [
        [/function createNamedFunction\(name,body\)\{name=makeLegalFunctionName\(name\);return new Function\([\s\S]*?\)\(body\)\}/,
          'function createNamedFunction(name,body){name=makeLegalFunctionName(name);var f=function(){"use strict";return body.apply(this,arguments)};Object.defineProperty(f,"name",{value:name});return f}'],
        [/function craftInvokerFunction\(humanName,argTypes,classType,cppInvokerFunc,cppTargetFunc\)\{[\s\S]*?var invokerFunction=new_\(Function,args1\)\.apply\(null,args2\);return invokerFunction\}/,
          `function craftInvokerFunction(humanName,argTypes,classType,cppInvokerFunc,cppTargetFunc){var argCount=argTypes.length;if(argCount<2){throwBindingError("argTypes array size mismatch! Must at least get return value and 'this' types!")}var isClassMethodFunc=argTypes[1]!==null&&classType!==null;var needsDestructorStack=false;for(var i=1;i<argTypes.length;++i){if(argTypes[i]!==null&&argTypes[i].destructorFunction===undefined){needsDestructorStack=true;break}}var returns=argTypes[0].name!=="void";var expected=argCount-2;return function(){if(arguments.length!==expected){throwBindingError("function "+humanName+" called with "+arguments.length+" arguments, expected "+expected+" args!")}var destructors=needsDestructorStack?[]:null;var thisWired;var wired=[];var callArgs=[cppTargetFunc];if(isClassMethodFunc){thisWired=argTypes[1].toWireType(destructors,this);callArgs.push(thisWired)}for(var i=0;i<expected;++i){wired[i]=argTypes[i+2].toWireType(destructors,arguments[i]);callArgs.push(wired[i])}var rv=cppInvokerFunc.apply(null,callArgs);if(needsDestructorStack){runDestructors(destructors)}else{for(var i=isClassMethodFunc?1:2;i<argTypes.length;++i){var param=i===1?thisWired:wired[i-2];if(argTypes[i].destructorFunction!==null){argTypes[i].destructorFunction(param)}}}if(returns){return argTypes[0].fromWireType(rv)}}}`],
      ];
      for (const [re, nuevo] of cambios) {
        if (!re.test(js)) throw new Error(`node-unrar-js cambió: no se encontró ${re.source.slice(0, 40)}… (revise el reemplazo sin eval en construir.js)`);
        js = js.replace(re, () => nuevo);
      }
      if (/new Function|new_\(Function/.test(js)) throw new Error('node-unrar-js todavía usa new Function: revise construir.js');
      return { contents: js, loader: 'js' };
    });
    b.onResolve({ filter: /^recursos:datos$/ }, a => ({ path: a.path, namespace: 'recursos' }));
    b.onLoad({ filter: /.*/, namespace: 'recursos' }, () => ({
      contents: `export const plantillas = ${JSON.stringify(plantillas)};\nexport const mapeo = ${JSON.stringify(mapeo)};\nexport const catalogo = ${JSON.stringify(catalogo)};\nexport const encabezadoBD = ${JSON.stringify(encabezadoBD)};`,
      loader: 'js',
    }));
  },
};

// Versión que se ve en el pie de la página: «Beta 1.13», «Beta 1.14»… Se cambia a mano en package.json → versionPublica
// cada vez que se publica una versión nueva.
const version = JSON.parse(fs.readFileSync(path.join(WEB, 'package.json'), 'utf8')).versionPublica || 'Beta';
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
console.log(`Listo (${(html.length / 1024 / 1024).toFixed(2)} MB, ${version}):\n  ${salidas.join('\n  ')}`);
