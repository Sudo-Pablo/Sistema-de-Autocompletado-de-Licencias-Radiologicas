// Compara el lector de PDF en JavaScript con el de Python (extractor_pdf.py) sobre los expedientes reales.
// Uso: node pruebas/comparar_extractor.js <carpeta_expedientes> <carpeta_base_python>
//   carpeta_base_python: contiene <expediente>.json y <expediente>.txt generados con Python.
import fs from 'node:fs';
import path from 'node:path';
import * as pdfjsLib from 'pdfjs-dist/legacy/build/pdf.mjs';
import { textoPdf, extraerTexto, limpiarNombreArchivo } from '../src/extractor.js';

const [carpeta, base] = process.argv.slice(2);
const pdfs = [];
for (const dir of fs.readdirSync(carpeta)) {
  const d = path.join(carpeta, dir);
  if (!fs.statSync(d).isDirectory()) continue;
  for (const f of fs.readdirSync(d)) if (f.toLowerCase().endsWith('.pdf')) pdfs.push([dir.slice(0, 11), path.join(d, f)]);
}

function diferencias(a, b, ruta = '') {
  if (JSON.stringify(a) === JSON.stringify(b)) return [];
  if (a && b && typeof a === 'object' && typeof b === 'object') {
    const claves = [...new Set([...Object.keys(a), ...Object.keys(b)])];
    return claves.flatMap(k => diferencias(a[k], b[k], ruta ? `${ruta}.${k}` : k));
  }
  return [`${ruta}: python=${JSON.stringify(a)} | js=${JSON.stringify(b)}`];
}

let okTexto = 0, okDatos = 0;
for (const [exp, ruta] of pdfs.sort()) {
  const texto = await textoPdf(pdfjsLib, new Uint8Array(fs.readFileSync(ruta)));
  const pyTexto = fs.readFileSync(path.join(base, exp + '.txt'), 'utf8').replace(/\r\n/g, '\n');
  const lj = texto.split('\n'), lp = pyTexto.split('\n').map(s => s.trim()).filter(Boolean);
  const difLineas = [];
  for (let i = 0; i < Math.max(lj.length, lp.length); i++) if (lj[i] !== lp[i]) difLineas.push(i);
  const datos = extraerTexto(texto);
  const pyDatos = JSON.parse(fs.readFileSync(path.join(base, exp + '.json'), 'utf8'));
  // la versión web limpia el nombre de la foto (ícono y tamaño): se compara con la misma limpieza
  if (pyDatos.foto_archivo) pyDatos.foto_archivo = limpiarNombreArchivo(pyDatos.foto_archivo);
  const dif = diferencias(pyDatos, datos);
  if (!difLineas.length) okTexto++;
  if (!dif.length) okDatos++;
  console.log(`${exp}: lineas distintas=${difLineas.length} (de ${lp.length}) | campos distintos=${dif.length}`);
  for (const i of difLineas.slice(0, Number(process.env.LINEAS || 2))) console.log(`    L${i} py: ${JSON.stringify(lp[i])}\n         js: ${JSON.stringify(lj[i])}`);
  for (const x of dif.slice(0, Number(process.env.CAMPOS || 4))) console.log('    ' + x.slice(0, 260));
}
console.log(`\nTexto idéntico: ${okTexto}/${pdfs.length} | Datos idénticos: ${okDatos}/${pdfs.length}`);
