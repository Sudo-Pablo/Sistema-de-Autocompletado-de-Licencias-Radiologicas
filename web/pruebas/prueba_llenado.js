// Prueba de punta a punta en Node: PDF real -> extractor JS -> plan de llenado (comparado con Python) -> Excel con ExcelJS.
// Uso: node pruebas/prueba_llenado.js <carpeta_expedientes> <esperado_llenado.json> <carpeta_salida>
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import ExcelJS from 'exceljs';
import JSZip from 'jszip';
import * as pdfjsLib from 'pdfjs-dist/legacy/build/pdf.mjs';
import { extraer } from '../src/extractor.js';
import { llenar, vistaPrevia, tipoDesdePdf, buscarPlantilla } from '../src/llenador.js';

const [carpeta, rutaEsperado, salida] = process.argv.slice(2);
const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const mapeo = JSON.parse(fs.readFileSync(path.join(RAIZ, 'mapeo.json'), 'utf8'));
const dirPlantillas = path.join(RAIZ, 'plantillas');
const nombresPlantillas = fs.readdirSync(dirPlantillas);
const esperado = JSON.parse(fs.readFileSync(rutaEsperado, 'utf8'));
fs.mkdirSync(salida, { recursive: true });
const libs = { ExcelJS, JSZip };

function medidas(buf) { // ancho/alto de JPEG o PNG
  if (buf[0] === 0x89 && buf[1] === 0x50) return { extension: 'png', ancho: buf.readUInt32BE(16), alto: buf.readUInt32BE(20) };
  let i = 2;
  while (i < buf.length) {
    const marca = buf[i + 1], largo = buf.readUInt16BE(i + 2);
    if (marca >= 0xC0 && marca <= 0xCF && ![0xC4, 0xC8, 0xCC].includes(marca)) return { extension: 'jpeg', alto: buf.readUInt16BE(i + 5), ancho: buf.readUInt16BE(i + 7) };
    i += 2 + largo;
  }
  throw new Error('imagen no reconocida');
}
const fechaTxt = v => (v instanceof Date ? v.toISOString().slice(0, 10) : v);

let casos = 0, iguales = 0;
const generados = [];
for (const dir of fs.readdirSync(carpeta).sort()) {
  const d = path.join(carpeta, dir);
  const archivos = fs.readdirSync(d);
  const pdf = archivos.find(f => f.toLowerCase().endsWith('.pdf'));
  const img = archivos.find(f => /\.(jpe?g|png)$/i.test(f));
  const exp = dir.slice(0, 11);
  const datos = await extraer(pdfjsLib, new Uint8Array(fs.readFileSync(path.join(d, pdf))));
  const tipoDetectado = tipoDesdePdf(datos);
  for (const tipo of ['1', '2', '3', '4', '5']) {
    for (const oficina of ['OTC', 'OTG', 'OTQ']) {
      const nomPl = buscarPlantilla(nombresPlantillas, mapeo.tipos[tipo], oficina);
      const plantilla = new Uint8Array(fs.readFileSync(path.join(dirPlantillas, nomPl)));
      const { escrituras, avisos } = await vistaPrevia(libs, { datos, tipo, mapeo, plantilla });
      const js = escrituras.map(e => [e.col, fechaTxt(e.valor), e.formato]);
      const py = esperado[`${exp}|${tipo}|${oficina}`];
      casos++;
      const faltanJs = avisos.filter(a => a.startsWith('Encabezado no encontrado')).map(a => a.split(': ')[1]);
      if (JSON.stringify(js) === JSON.stringify(py.escrituras) && JSON.stringify(faltanJs) === JSON.stringify(py.faltan)) iguales++;
      else console.log(`DIFERENCIA ${exp} tipo ${tipo} ${oficina}\n  py: ${JSON.stringify(py.escrituras)}\n  js: ${JSON.stringify(js)}`);
      // Se generan archivos: cada expediente con su tipo detectado (OTQ) y el primer expediente con las 15 combinaciones
      const generar = (tipo === tipoDetectado && oficina === 'OTQ') || dir === fs.readdirSync(carpeta).sort()[0];
      if (!generar) continue;
      const bufFoto = fs.readFileSync(path.join(d, img));
      const foto = { datos: new Uint8Array(bufFoto), ...medidas(bufFoto) };
      const r = await llenar(libs, { datos, tipo, mapeo, plantilla, foto });
      const nombre = `${exp}_T${tipo}_${oficina}.xlsx`;
      fs.writeFileSync(path.join(salida, nombre), r.archivo);
      if (r.nombre !== py.nombre) console.log(`NOMBRE distinto ${exp}: py=${py.nombre} js=${r.nombre}`);
      generados.push(nombre);
    }
  }
}
console.log(`\nPlan de llenado idéntico a Python: ${iguales}/${casos} casos | archivos generados: ${generados.length}`);
