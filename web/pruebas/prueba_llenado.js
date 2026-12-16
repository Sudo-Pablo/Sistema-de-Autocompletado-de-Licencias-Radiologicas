// Prueba de punta a punta en Node: PDF real -> extractor JS -> plan de llenado (comparado con Python) -> Excel con ExcelJS.
// Uso: node pruebas/prueba_llenado.js <carpeta_expedientes> <esperado_llenado.json> <carpeta_salida>
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import ExcelJS from 'exceljs';
import JSZip from 'jszip';
import * as pdfjsLib from 'pdfjs-dist/legacy/build/pdf.mjs';
import { extraer, norm } from '../src/extractor.js';
import { llenar, vistaPrevia, tipoDesdePdf, buscarPlantilla } from '../src/llenador.js';
import { catalogoDeLibro, sugerirPracticas, agrupar, valoresPorDefecto } from '../src/practicas.js';

const [carpeta, rutaEsperado, salida] = process.argv.slice(2);
const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const mapeo = JSON.parse(fs.readFileSync(path.join(RAIZ, 'mapeo.json'), 'utf8'));
const dirPlantillas = path.join(RAIZ, 'plantillas');
const nombresPlantillas = fs.readdirSync(dirPlantillas);
const esperado = JSON.parse(fs.readFileSync(rutaEsperado, 'utf8'));
fs.mkdirSync(salida, { recursive: true });
const libs = { ExcelJS, JSZip };
const libroCatalogo = new ExcelJS.Workbook();
await libroCatalogo.xlsx.readFile(path.join(RAIZ, 'Clasificacion_practicas_categoria_riesgo.xlsx'));
const catalogo = catalogoDeLibro(libroCatalogo);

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

// institución donde laboran (Mantenimiento): ahora todas las instituciones, una por línea
const INTENCIONALES = /^(nombre|institucion|renovacion|profesion|especialidad|practica|potencial|energia|ma maximo|radioisotopo|actividad maxima|campo de aplicacion)/;
const cacheEnc = new Map();
async function encabezados(nomPl, mt) {
  if (!cacheEnc.has(nomPl)) {
    const wb = new ExcelJS.Workbook();
    await wb.xlsx.readFile(path.join(dirPlantillas, nomPl));
    const h = [];
    wb.getWorksheet(mt.hoja_datos).getRow(1).eachCell({ includeEmpty: true }, (c, n) => { h[n - 1] = norm(String(c.text ?? '')).replace(/\s+/g, ' ').trim(); });
    cacheEnc.set(nomPl, h);
  }
  return cacheEnc.get(nomPl);
}
let casos = 0, iguales = 0;
const generados = [];
for (const dir of fs.readdirSync(carpeta).sort()) {
  const d = path.join(carpeta, dir);
  const archivos = fs.readdirSync(d);
  // la solicitud (017Y-…) y la foto; las carpetas traen además certificados en PDF o en imagen
  const pdfs = archivos.filter(f => f.toLowerCase().endsWith('.pdf'));
  const pdf = pdfs.find(f => /017y-/i.test(f)) || pdfs[0];
  const imgs = archivos.filter(f => /\.(jpe?g|png)$/i.test(f));
  const img = imgs.find(f => /foto/i.test(f)) || imgs[0];
  const exp = dir.slice(0, 11);
  const datos = await extraer(pdfjsLib, new Uint8Array(fs.readFileSync(path.join(d, pdf))));
  // prácticas: lo que sugiere el catálogo (en la página el técnico lo confirma o cambia)
  datos.practicas_asignadas = sugerirPracticas(catalogo, datos).asignadas;
  datos.filas_licencia = valoresPorDefecto(agrupar(catalogo, datos.practicas_asignadas));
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
      // Cambios intencionales respecto de la versión Python: nombre (apellidos primero), profesión/especialidad (varios títulos)
      // y prácticas (catálogo oficial). Todo lo demás debe seguir idéntico.
      const enc = await encabezados(nomPl, mapeo.tipos[tipo]);
      const otras = l => l.filter(([c]) => !INTENCIONALES.test(enc[c - 1] || ''));
      if (JSON.stringify(otras(js)) === JSON.stringify(otras(py.escrituras)) && JSON.stringify(faltanJs) === JSON.stringify(py.faltan)) iguales++;
      else if (process.env.DETALLE) console.log(`DIFERENCIA ${exp} tipo ${tipo} ${oficina}\n  py: ${JSON.stringify(py.escrituras)}\n  js: ${JSON.stringify(js)}`);
      // Se generan archivos: cada expediente con su tipo detectado (OTQ) y el primer expediente con las 15 combinaciones
      const generar = (tipo === tipoDetectado && oficina === 'OTQ') || dir === fs.readdirSync(carpeta).sort()[0];
      if (!generar || !img) continue;
      const bufFoto = fs.readFileSync(path.join(d, img));
      const foto = { datos: new Uint8Array(bufFoto), ...medidas(bufFoto) };
      // firmantes como en la página: responsable de la oficina (mapeo.json → oficinas) y quien elabora
      const firmantes = { oficina, responsable: '', respIniciales: '', elaborado: 'ING. PRUEBA SISTEMA T.', elabIniciales: 'PST' };
      const r = await llenar(libs, { datos, tipo, mapeo, plantilla, foto, firmantes });
      const ws = new ExcelJS.Workbook(); await ws.xlsx.load(r.archivo);
      const hoja = ws.getWorksheet(mapeo.tipos[tipo].hoja_datos);
      const textos = []; hoja.getRow(2).eachCell(c => textos.push(String(c.text))); hoja.getRow(3).eachCell(c => textos.push(String(c.text)));
      const resp = mapeo.oficinas[oficina];
      if (!textos.includes(resp.responsable) || !textos.includes(`PST/${resp.iniciales}/${mapeo.siglas_direccion}`)) console.log(`FIRMANTES mal en ${exp} tipo ${tipo} ${oficina}`);
      const nombre = `${exp}_T${tipo}_${oficina}.xlsx`;
      fs.writeFileSync(path.join(salida, nombre), r.archivo);
      if (process.env.DETALLE && r.nombre !== py.nombre) console.log(`NOMBRE distinto ${exp}: py=${py.nombre} js=${r.nombre}`);
      generados.push(nombre);
    }
  }
}
console.log(`\nPlan de llenado idéntico a Python (sin contar nombre, profesión, especialidad y prácticas): ${iguales}/${casos} casos | archivos generados: ${generados.length}`);
