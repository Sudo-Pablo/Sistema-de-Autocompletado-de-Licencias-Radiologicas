// Llenado de la plantilla Excel con ExcelJS. Traducción de llenador.py + correcciones necesarias para ExcelJS.
// No depende del navegador: recibe la plantilla y la foto ya leídas (las pruebas lo ejecutan en Node).
import { norm, sinTildes } from './extractor.js';
import { variablesPracticas } from './practicas.js';

export const TIPOS_PDF = { profesional: '1', especialista: '2', auxiliar: '3', mantenimiento: '4', osr: '5' };
const VACIOS = new Set(['', 'na', 'n/a', '{vacio}', 'ninguno', 'no aplica', '-']);
const EMU_POR_PX = 9525;

export function tipoDesdePdf(datos) {
  const t = norm(datos.tipo_licencia || '');
  for (const [k, v] of Object.entries(TIPOS_PDF)) if (t.includes(k)) return v;
  return null;
}

/**
 * Elige la plantilla del tipo: el nombre empieza con el patrón del tipo; prefiere .xlsx.
 * Hay una sola plantilla por tipo (los firmantes de cada oficina salen de mapeo.json → oficinas); si todavía
 * hubiera una por oficina, se usa la que lleva la oficina en el nombre.
 */
export function buscarPlantilla(nombres, mapeoTipo, oficina = '') {
  const pat = norm(mapeoTipo.patron_archivo);
  const cand = [...nombres].sort().filter(f => norm(f).startsWith(pat) && f.toLowerCase().endsWith('.xlsx') && !f.startsWith('~$'));
  const f = (oficina && cand.find(x => norm(x).includes(norm(oficina)))) || cand[0];
  if (!f) throw new Error(`No se encontró la plantilla '${mapeoTipo.patron_archivo}'`);
  return f;
}

const vacio = x => VACIOS.has(norm(String(x)).trim());

/** Campos planos disponibles para las plantillas {campo} del mapeo. */
export function variables(datos, mapeoTipo) {
  const v = {};
  for (const [k, x] of Object.entries(datos)) if (x === null || typeof x !== 'object') v[k] = vacio(x) ? '' : String(x ?? '');
  for (const [lista, pref] of [['equipos', 'equipo'], ['fuentes', 'fuente'], ['cursos', 'curso']]) {
    (datos[lista] || []).forEach((el, i) => {
      for (const [k, x] of Object.entries(el)) v[`${pref}${i + 1}_${k}`] = vacio(x) ? '' : String(x);
    });
  }
  const inst = [datos.inst_razon_social || '', ...(datos.otras_instituciones || []).map(o => o.razon_social || '')];
  inst.filter(Boolean).forEach((nom, i) => { v[`institucion${i + 1}`] = nom; });
  // todas las instituciones, una por línea (plantillas con una sola celda para los lugares de trabajo, p. ej. Mantenimiento)
  v.instituciones = inst.map(x => String(x).trim()).filter(Boolean).join('\n') || 'XXXXXXXX';
  // ningún lugar de trabajo en blanco: las columnas sobrantes llevan XXXXXXXX (decisión 2026-12-15)
  for (let i = 1; i <= 20; i++) if (!v[`institucion${i}`]) v[`institucion${i}`] = 'XXXXXXXX';
  // sin título de cuarto nivel la especialidad lleva XXXXXXXX (como en las licencias emitidas), en todos los tipos
  if (!v.especialidad) v.especialidad = 'XXXXXXXX';
  // prácticas asignadas por el técnico según el catálogo (filas de la licencia)
  Object.assign(v, variablesPracticas(datos.filas_licencia));
  v.tipo_corto = mapeoTipo.nombre || '';
  return v;
}

/** "{nombres} {apellidos}" -> texto. Si todos los campos están vacíos devuelve "". */
export function rellenar(plantilla, v) {
  const campos = [...plantilla.matchAll(/\{([^{}]+)\}/g)].map(m => m[1]);
  if (campos.length && campos.every(c => !(v[c] || ''))) return '';
  return plantilla.replace(/\{([^{}]+)\}/g, (_, c) => v[c] || '').trim();
}

export function nombreArchivo(mapeo, v) {
  const n = rellenar(mapeo.nombre_salida || '{cedula}_{apellidos}_{tipo_corto}.xlsx', v);
  const limpio = n.replace(/[\\/:*?"<>|]+/g, '');
  const m = limpio.match(/^(.*?)(\.[^.]+)?$/);
  return m[1].replace(/\s+/g, ' ').trim().toUpperCase() + (m[2] || '').toLowerCase();
}

/** Devuelve [[índice_columna, definición], ...] buscando el encabezado por texto (sin tildes ni mayúsculas). */
export function resolverColumnas(encabezados, columnas) {
  const enc = encabezados.map(h => norm(String(h ?? '')).trim());
  const res = [], faltan = [];
  for (const c of columnas) {
    const buscado = norm(c.encabezado).trim();
    const idx = enc.map((h, i) => (h.includes(buscado) ? i : -1)).filter(i => i >= 0);
    const oc = parseInt(c.ocurrencia || 1, 10);
    if (idx.length >= oc) res.push([idx[oc - 1], c]); else faltan.push(c.encabezado);
  }
  return [res, faltan];
}

export function valorCelda(c, v) {
  const val = rellenar(c.valor, v);
  if (val && c.numero) {
    if (val.includes('.') ? /^\s*[+-]?(\d+\.?\d*|\.\d+)([eE][+-]?\d+)?\s*$/.test(val) : /^\s*[+-]?\d+\s*$/.test(val)) return Number(val);
  }
  return val;
}

/** Texto de fecha -> Date (UTC) o el mismo texto si no se reconoce. */
export function aFecha(val) {
  const s = val.trim().slice(0, 10);
  let m = s.match(/^(\d{4})([-/])(\d{1,2})\2(\d{1,2})$/);
  if (m) return fechaValida(+m[1], +m[3], +m[4]) || val;
  m = s.match(/^(\d{1,2})([-/])(\d{1,2})\2(\d{4})$/);
  if (m) return fechaValida(+m[4], +m[3], +m[1]) || val;
  return val;
}
function fechaValida(a, me, d) {
  const f = new Date(Date.UTC(a, me - 1, d));
  return f.getUTCFullYear() === a && f.getUTCMonth() === me - 1 && f.getUTCDate() === d ? f : null;
}

const textoCelda = val => (typeof val === 'string' ? val
  : val && val.richText ? val.richText.map(r => r.text).join('') : null);

/**
 * Calcula qué se escribirá (sin modificar nada): sirve para la vista previa y para llenar.
 * Devuelve { escrituras: [{col, encabezado, valor, formato}], avisos }
 */
export function planificar(ws, mt, v) {
  const fila = parseInt(mt.fila_datos, 10);
  const encabezados = [];
  ws.getRow(1).eachCell({ includeEmpty: true }, (c, n) => { encabezados[n - 1] = textoCelda(c.value) ?? (c.value ?? ''); });
  for (let i = 0; i < encabezados.length; i++) if (encabezados[i] === undefined) encabezados[i] = '';
  const [cols, faltan] = resolverColumnas(encabezados, mt.columnas);
  const avisos = faltan.map(f => `Encabezado no encontrado en la plantilla: ${f}`);
  const escrituras = [];
  for (const [col, c] of cols) {
    const celda = ws.getCell(fila, col + 1);
    let val = valorCelda(c, v), formato = null;
    if (val === '') {
      const previo = textoCelda(celda.value);
      if (previo && previo.trim() && !previo.startsWith('=') && ![...previo.trim().toUpperCase()].every(ch => 'X\n '.includes(ch))) {
        avisos.push(`La columna '${String(encabezados[col]).trim()}' no tiene dato en el PDF y conserva el valor de ejemplo de la plantilla: '${previo.trim().slice(0, 40)}'. Revíselo.`);
      }
      continue;
    }
    if (c.fecha && typeof val === 'string') {
      const f = aFecha(val);
      if (f instanceof Date) { val = f; formato = 'DD/MM/YYYY'; }
    }
    if (typeof val === 'string') val = sinTildes(val); // la licencia va sin tildes (decisión 2026-12-21)
    if (typeof val === 'string' && /^0\d+$/.test(val)) formato = '@'; // conserva ceros a la izquierda
    escrituras.push({ col: col + 1, fila, encabezado: String(encabezados[col]).replace(/\s+/g, ' ').trim(), valor: val, formato });
  }
  return { escrituras, avisos };
}

// ----------------------------------------------------------------------------- correcciones para ExcelJS
/** Antes de guardar: limpiar lo que ExcelJS escribiría mal. */
function prepararLibro(ExcelJS, wb) {
  // Resultados en caché de fórmulas: ExcelJS escribe <v>NaN</v> y Excel rechaza el archivo. Excel recalcula al abrir.
  wb.eachSheet(h => h.eachRow({ includeEmpty: false }, r => r.eachCell(c => {
    if (c.type === ExcelJS.ValueType.Formula) {
      const val = c.value;
      c.value = val.sharedFormula ? { sharedFormula: val.sharedFormula } : { formula: val.formula };
    }
  })));
  // Nombres definidos que apuntan a libros externos inexistentes: ExcelJS quita el vínculo y el nombre queda roto.
  wb.definedNames.model = wb.definedNames.model.filter(n => !n.ranges.some(r => r.includes('[')));
  wb.calcProperties.fullCalcOnLoad = true;
}

const NS_REL = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
const TIPOS_IMG = { jpeg: 'image/jpeg', jpg: 'image/jpeg', png: 'image/png', gif: 'image/gif', bmp: 'image/bmp', emf: 'image/x-emf', wmf: 'image/x-wmf' };
const leer = (zip, ruta) => (zip.file(ruta) ? zip.file(ruta).async('string') : Promise.resolve(null));
const resolverRuta = (base, destino) => {
  if (destino.startsWith('/')) return destino.slice(1);
  const partes = base.split('/').slice(0, -1);
  for (const p of destino.split('/')) { if (p === '..') partes.pop(); else if (p !== '.') partes.push(p); }
  return partes.join('/');
};
const relsDe = ruta => ruta.replace(/([^/]+)$/, '_rels/$1.rels');
const relaciones = xml => [...(xml || '').matchAll(/<Relationship\b[^>]*>/g)].map(m => ({
  id: (m[0].match(/\bId="([^"]+)"/) || [])[1], tipo: (m[0].match(/\bType="([^"]+)"/) || [])[1], destino: (m[0].match(/\bTarget="([^"]+)"/) || [])[1],
}));

async function rutasHojas(zip) {
  const wbXml = await leer(zip, 'xl/workbook.xml');
  const rels = relaciones(await leer(zip, 'xl/_rels/workbook.xml.rels'));
  const res = {};
  for (const m of wbXml.matchAll(/<sheet\b[^>]*>/g)) {
    const nombre = (m[0].match(/\bname="([^"]+)"/) || [])[1];
    const id = (m[0].match(/\br:id="([^"]+)"/) || [])[1];
    const rel = rels.find(r => r.id === id);
    if (nombre && rel) res[nombre] = resolverRuta('xl/workbook.xml', rel.destino);
  }
  return res;
}

async function asegurarTipo(zip, ext, tipo) {
  const ct = await leer(zip, '[Content_Types].xml');
  if (new RegExp(`<Default Extension="${ext}"`, 'i').test(ct)) return;
  zip.file('[Content_Types].xml', ct.replace(/(<Types[^>]*>)/, `$1<Default Extension="${ext}" ContentType="${tipo}"/>`));
}

/** Después de guardar: corrige el archivo generado tomando la plantilla original como referencia. */
async function postProcesar(JSZip, bufSalida, bufPlantilla, recorte = null) {
  const zip = await JSZip.loadAsync(bufSalida);
  const orig = await JSZip.loadAsync(bufPlantilla);

  // a) Área de impresión: ExcelJS escribe $A1:$I34 (Excel no la reconoce) -> $A$1:$I$34
  const wbXml = await leer(zip, 'xl/workbook.xml');
  zip.file('xl/workbook.xml', wbXml.replace(/(<definedName [^>]*_xlnm\.Print_(?:Area|Titles)[^>]*>)([^<]*)(<\/definedName>)/g,
    (_, a, ref, b) => a + ref.replace(/\$?([A-Z]{1,3})\$?(\d+)/g, '$$$1$$$2') + b));

  // b) Fuente por defecto: ExcelJS la marca como "del tema" (Arial en estas plantillas) y ensancha las columnas
  const st = await leer(zip, 'xl/styles.xml');
  zip.file('xl/styles.xml', st.replace(/(<fonts[^>]*>\s*<font>)([\s\S]*?)(<\/font>)/, (_, a, f, b) => a + f.replace(/<scheme [^>]*\/>/, '') + b));

  // c) Imágenes de encabezado y pie de página (VML): ExcelJS las pierde; se copian desde la plantilla
  const hojasOrig = await rutasHojas(orig), hojasSal = await rutasHojas(zip);
  let k = 0;
  for (const [nombre, rutaO] of Object.entries(hojasOrig)) {
    const xmlO = await leer(orig, rutaO);
    const m = xmlO && xmlO.match(/<legacyDrawingHF\b[^>]*r:id="([^"]+)"/);
    const rutaS = hojasSal[nombre];
    if (!m || !rutaS) continue;
    const relO = relaciones(await leer(orig, relsDe(rutaO))).find(r => r.id === m[1]);
    if (!relO) continue;
    k++;
    const vmlO = resolverRuta(rutaO, relO.destino);
    const vmlS = `xl/drawings/vmlDrawingHF${k}.vml`;
    zip.file(vmlS, await orig.file(vmlO).async('uint8array'));
    let relsVml = await leer(orig, relsDe(vmlO));
    if (relsVml) {
      for (const r of relaciones(relsVml)) {
        if (!/\/image$/.test(r.tipo || '')) continue;
        const imgO = resolverRuta(vmlO, r.destino);
        const ext = imgO.split('.').pop().toLowerCase();
        const imgS = `xl/media/hf${k}_${imgO.split('/').pop()}`;
        zip.file(imgS, await orig.file(imgO).async('uint8array'));
        relsVml = relsVml.replace(`Target="${r.destino}"`, `Target="../media/${imgS.split('/').pop()}"`);
        await asegurarTipo(zip, ext, TIPOS_IMG[ext] || 'image/' + ext);
      }
      zip.file(relsDe(vmlS), relsVml);
    }
    await asegurarTipo(zip, 'vml', 'application/vnd.openxmlformats-officedocument.vmlDrawing');
    const rutaRels = relsDe(rutaS);
    const idHF = `rIdHF${k}`;
    const nuevaRel = `<Relationship Id="${idHF}" Type="${NS_REL}/vmlDrawing" Target="../drawings/vmlDrawingHF${k}.vml"/>`;
    const relsS = await leer(zip, rutaRels);
    zip.file(rutaRels, relsS ? relsS.replace('</Relationships>', nuevaRel + '</Relationships>')
      : `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${nuevaRel}</Relationships>`);
    let xmlS = (await leer(zip, rutaS)).replace(/<legacyDrawingHF\b[^>]*\/>/g, '');
    if (!/xmlns:r=/.test(xmlS.slice(0, 1000))) xmlS = xmlS.replace('<worksheet ', `<worksheet xmlns:r="${NS_REL}" `);
    const elem = `<legacyDrawingHF r:id="${idHF}"/>`;
    const sig = xmlS.search(/<(picture|oleObjects|controls|webPublishItems|tableParts|extLst)\b/);
    xmlS = sig >= 0 ? xmlS.slice(0, sig) + elem + xmlS.slice(sig) : xmlS.replace('</worksheet>', elem + '</worksheet>');
    zip.file(rutaS, xmlS);
  }
  // d) Recorte de la foto (ExcelJS no lo sabe escribir): <a:srcRect> en 1/1000 de porcentaje
  if (recorte) {
    const v = x => Math.max(0, Math.round(x * 100000));
    const src = `<a:srcRect l="${v(recorte.l)}" t="${v(recorte.t)}" r="${v(recorte.r)}" b="${v(recorte.b)}"/>`;
    for (const ruta of Object.keys(zip.files).filter(f => /^xl\/drawings\/drawing\d+\.xml$/.test(f))) {
      const xml = await leer(zip, ruta);
      zip.file(ruta, xml.replace(/(<xdr:blipFill>\s*(?:<a:blip\b[^>]*\/>|<a:blip\b[^>]*>[\s\S]*?<\/a:blip>))(?!\s*<a:srcRect)/g, `$1${src}`));
    }
  }
  return zip.generateAsync({ type: 'uint8array', compression: 'DEFLATE' });
}

/**
 * En la licencia imprimible, el nombre, la profesión y la especialidad pueden ser largos y la celda tiene alto fijo:
 * se activa "Reducir hasta ajustar" (solo en el archivo generado; si el texto cabe, se ve con su tamaño normal).
 */
function ajustarTextosLargos(ws) {
  if (!ws) return;
  const rotulos = new Set(['nombre:', 'profesion:']); // la especialidad no: tiene largo máximo (max_caracteres en el mapeo)
  ws.eachRow(fila => {
    let siguiente = false;
    fila.eachCell(celda => {
      if (siguiente && celda.value != null && celda.value !== '') {
        // "justificado"/"distribuido" hacen que Excel parta el texto e ignore "Reducir hasta ajustar": en una línea, izquierda se ve igual
        const al = { ...(celda.alignment || {}), wrapText: false, shrinkToFit: true };
        if (['justify', 'distributed'].includes(al.horizontal)) al.horizontal = 'left';
        celda.style = { ...celda.style, alignment: al };
        siguiente = false;
        return;
      }
      if (typeof celda.value === 'string' && rotulos.has(norm(celda.value).trim())) siguiente = true;
    });
  });
}

// ----------------------------------------------------------------------------- licencia impresa sin tildes
/**
 * La hoja imprimible (FORMATO) no lleva ninguna tilde (decisión 2026-12-21): ni en sus rótulos fijos («RENOVACIÓN N°»,
 * «SUBSECRETARÍA…») ni en lo que muestran sus fórmulas (firmantes y cargos de la hoja de datos, «=DATOS!C2»,
 * «=MAYUSC(LICENCIAA!C2)»…). Se quitan en el archivo generado, sin tocar la plantilla: los textos de FORMATO y los de
 * las celdas a las que llegan sus fórmulas (de cualquier hoja). Mayúsculas/minúsculas y la ñ quedan como están.
 * Los logos del encabezado/pie son imágenes: no se pueden cambiar.
 */
export function quitarTildesFormato(wb, hoja = 'FORMATO') {
  const ws = wb.getWorksheet(hoja);
  if (!ws) return;
  const REF = /(?:'([^']+)'|([A-Za-z_][\w.]*))?(!)?\$?([A-Z]{1,3})\$?(\d+)(?::\$?([A-Z]{1,3})\$?(\d+))?/g;
  const vistas = new Set();
  const limpiar = celda => {
    const v = celda.value;
    if (typeof v === 'string') { const t = sinTildes(v); if (t !== v) celda.value = t; } else if (v && v.richText) {
      celda.value = { ...v, richText: v.richText.map(x => ({ ...x, text: sinTildes(x.text) })) };
    }
  };
  const seguir = (h, celda) => {
    const clave = `${h.name}!${celda.address}`;
    if (vistas.has(clave)) return;
    vistas.add(clave);
    const v = celda.value;
    const formula = v && typeof v === 'object' ? v.formula || (v.sharedFormula ? celda.formula : null) : null;
    if (!formula) { limpiar(celda); return; }
    for (const m of String(formula).replace(/"[^"]*"/g, '""').matchAll(REF)) {
      const destino = m[3] ? wb.getWorksheet(m[1] || m[2]) : h;
      if (!destino) continue;
      const [c1, f1] = [letraANum(m[4]), +m[5]];
      const [c2, f2] = m[6] ? [letraANum(m[6]), +m[7]] : [c1, f1];
      if ((c2 - c1 + 1) * (f2 - f1 + 1) > 400) continue; // rangos grandes: no aparecen en estas plantillas
      for (let f = f1; f <= f2; f++) for (let c = c1; c <= c2; c++) seguir(destino, destino.getCell(f, c));
    }
    // texto fijo dentro de la fórmula: ="RENOVACIÓN "&A1
    if (/"[^"]*[^\x00-\x7FñÑ°º][^"]*"/.test(formula)) {
      const nueva = String(formula).replace(/"[^"]*"/g, t => sinTildes(t));
      celda.value = v.sharedFormula && !v.formula ? { sharedFormula: v.sharedFormula } : { formula: nueva };
    }
  };
  ws.eachRow({ includeEmpty: false }, fila => fila.eachCell({ includeEmpty: false }, c => seguir(ws, c)));
}

// ----------------------------------------------------------------------------- foto
const letraANum = l => [...l].reduce((n, ch) => n * 26 + ch.charCodeAt(0) - 64, 0);
// ancho en píxeles como lo dibuja Excel con Calibri 11 (dígito de 7 px)
const pxCol = (ws, c) => Math.trunc(((256 * (ws.getColumn(c).width || 8.43) + Math.trunc(128 / 7)) / 256) * 7);
const pxFila = (ws, f) => Math.trunc((ws.getRow(f).height || 15) * 4 / 3);

/** Tamaño de dibujo de la foto dentro del rango (mantiene proporción). Lo usa también el navegador para reducir la imagen. */
export function medidasFoto(ws, cfg, anchoImg, altoImg) {
  const m = cfg.rango.match(/^([A-Z]+)(\d+):([A-Z]+)(\d+)$/);
  const [c1, f1, c2, f2] = [letraANum(m[1]), +m[2], letraANum(m[3]), +m[4]];
  const mg = parseInt(cfg.margen_px ?? 4, 10);
  let ancho = -2 * mg, alto = -2 * mg;
  for (let c = c1; c <= c2; c++) ancho += pxCol(ws, c);
  for (let f = f1; f <= f2; f++) alto += pxFila(ws, f);
  if (cfg.ajuste === 'cubrir') {
    // llena todo el marco sin deformar: se recorta lo que sobra (centrado a lo ancho; a lo alto se conserva más la parte de arriba)
    const esc = Math.max(ancho / anchoImg, alto / altoImg);
    const sobraX = 1 - ancho / esc / anchoImg, sobraY = 1 - alto / esc / altoImg;
    return { w2: ancho, h2: alto, dx: mg, dy: mg, col: c1 - 1, fila: f1 - 1,
      recorte: { l: sobraX / 2, r: sobraX / 2, t: sobraY * 0.3, b: sobraY * 0.7 } };
  }
  const esc = Math.min(ancho / anchoImg, alto / altoImg);
  const w2 = Math.max(1, Math.trunc(anchoImg * esc)), h2 = Math.max(1, Math.trunc(altoImg * esc));
  let dx = mg + Math.trunc((ancho - w2) / 2), dy = mg + Math.trunc((alto - h2) / 2), col = c1 - 1, fila = f1 - 1;
  while (dx >= pxCol(ws, col + 1) && col + 1 < c2) { dx -= pxCol(ws, col + 1); col++; }
  while (dy >= pxFila(ws, fila + 1) && fila + 1 < f2) { dy -= pxFila(ws, fila + 1); fila++; }
  return { w2, h2, dx, dy, col, fila };
}

// ----------------------------------------------------------------------------- llenado completo
/**
 * Crea la copia llena de la plantilla.
 * @param libs {ExcelJS, JSZip}
 * @param plantilla Uint8Array/ArrayBuffer del .xlsx (no se modifica)
 * @param foto null o {datos: Uint8Array, extension: 'jpeg'|'png', ancho, alto} (ya reducida/rotada si hace falta)
 * @returns {archivo: Uint8Array, nombre, avisos, escrituras}
 */
export async function llenar(libs, { datos, tipo, mapeo, plantilla, foto, firmantes, codigo = '' }) {
  const { ExcelJS, JSZip } = libs;
  const mt = mapeo.tipos[String(tipo)];
  const v = variables(datos, mt);
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load(plantilla);
  prepararLibro(ExcelJS, wb);
  const ws = wb.getWorksheet(mt.hoja_datos);
  const { escrituras, avisos } = planificar(ws, mt, v);
  escrituras.push(...planFirmantes(ws, parseInt(mt.fila_datos, 10), firmantes, mapeo), ...planCodigo(wb, mt, codigo));
  const llenaEsp = mt.columnas.some(c => c.valor.includes('{especialidad}'));
  avisos.unshift(`Fechas de emisión/actualización/expiración${llenaEsp ? '' : ', especialidad'} NO se llenan. Los firmantes son los de la oficina técnica y los indicados en el paso 1. Revíselas.`);
  for (const e of escrituras) {
    const celda = (e.hoja ? wb.getWorksheet(e.hoja) : ws).getCell(e.fila, e.col);
    celda.value = e.valor;
    // copia del estilo: ExcelJS comparte objetos de estilo entre celdas y cambiar uno contagia a los demás
    if (e.formato) celda.style = { ...celda.style, numFmt: e.formato };
    if (e.reducir) celda.style = { ...celda.style, alignment: { ...(celda.alignment || {}), wrapText: false, shrinkToFit: true } };
  }
  ajustarTextosLargos(wb.getWorksheet(mt.foto?.hoja || 'FORMATO'));
  quitarTildesFormato(wb, mt.foto?.hoja || 'FORMATO');
  let recorte = null;
  if (foto) {
    try {
      const cfg = mt.foto || {};
      if (!cfg.rango) avisos.push('El mapeo no define la posición de la foto');
      else {
        const wf = wb.getWorksheet(cfg.hoja || 'FORMATO');
        const { w2, h2, dx, dy, col, fila, recorte: rc } = medidasFoto(wf, cfg, foto.ancho, foto.alto);
        recorte = rc;
        const id = wb.addImage({ buffer: foto.datos, extension: foto.extension });
        if (rc) {
          // esquinas sujetas a las celdas del marco: Excel la ajusta al marco en pantalla (con cualquier zoom de Windows) y al imprimir
          const [, c1, f1, c2, f2] = cfg.rango.match(/^([A-Z]+)(\d+):([A-Z]+)(\d+)$/);
          const borde = EMU_POR_PX; // 1 px: deja ver la línea superior e izquierda del marco
          wf.addImage(id, { tl: { nativeCol: letraANum(c1) - 1, nativeColOff: borde, nativeRow: +f1 - 1, nativeRowOff: borde },
            br: { nativeCol: letraANum(c2), nativeColOff: 0, nativeRow: +f2, nativeRowOff: 0 }, editAs: 'oneCell' });
        } else {
          wf.addImage(id, { tl: { nativeCol: col, nativeColOff: dx * EMU_POR_PX, nativeRow: fila, nativeRowOff: dy * EMU_POR_PX },
            ext: { width: w2, height: h2 } });
        }
      }
    } catch (e) {
      avisos.push(`No se pudo insertar la fotografía: ${e.message}`);
    }
  } else {
    avisos.push('No se indicó fotografía: la licencia queda sin foto.');
  }
  const archivo = await postProcesar(JSZip, await wb.xlsx.writeBuffer(), plantilla, recorte);
  return { archivo, nombre: nombreArchivo(mapeo, v), avisos, escrituras };
}

// ----------------------------------------------------------------------------- código de la licencia (renovación)
/**
 * Celda del código en la licencia impresa: la que está encima y a la izquierda del rótulo «LICENCIA N°» /
 * «AUTORIZACIÓN N°» (en las plantillas lleva «LOA», «LOB» u «OSR»; en las licencias emitidas, p. ej. «C-2012»).
 * Devuelve {hoja, fila, col, texto} o null.
 */
export function celdaCodigo(wb, mt) {
  const hoja = mt.foto?.hoja || 'FORMATO';
  const ws = wb.getWorksheet(hoja);
  if (!ws) return null;
  let res = null;
  ws.eachRow({ includeEmpty: false }, fila => fila.eachCell({ includeEmpty: false }, c => {
    if (res || !/^(licencia|autorizacion) n[°º]$/.test(norm(textoCelda(c.value) ?? '').replace(/\s+/g, ' ').trim())) return;
    const destino = ws.getCell(+c.row - 1, c.col - 1);
    const texto = textoCelda(destino.value);
    if (+c.row > 1 && c.col > 1 && typeof texto === 'string' && /^[A-Z]{2,4}$/.test(texto.trim())) res = { hoja, fila: +c.row - 1, col: c.col - 1, texto: texto.trim() };
  }));
  return res;
}
/** Escritura del código de la licencia anterior (renovación: se conserva). Sin código, la plantilla queda como está. */
export function planCodigo(wb, mt, codigo) {
  const v = String(codigo || '').trim();
  const c = v ? celdaCodigo(wb, mt) : null;
  // la celda está pensada para «LOA»: «Reducir hasta ajustar» para que un código largo («G-4344») no quede cortado
  return c ? [{ hoja: c.hoja, fila: c.fila, col: c.col, encabezado: 'Código de la licencia (renovación)', valor: v.toUpperCase(), formato: null, reducir: true }] : [];
}

/** Vista previa sin generar el archivo: qué columnas se llenarán con qué valores. */
// ----------------------------------------------------------------------------- firmantes (responsable OT y quien elabora)
// En la hoja de datos: fila 1 «RESPONSABLE OT», «ELABORADO POR» / «INSPECTOR»; fila de datos con los nombres y, debajo,
// las siglas que se imprimen en la licencia: «ELABORA/RESPONSABLE/DIRECTORA» (p. ej. BTC/GAM/NCO).
const SIGLAS = /^\s*([A-ZÁÉÍÓÚÑ]*)\s*\/\s*([A-ZÁÉÍÓÚÑ]*)\s*\/\s*([A-ZÁÉÍÓÚÑ]*)\s*$/;
function celdasFirmantes(ws, fila) {
  const res = { responsable: [], elaborado: [], directora: [], subsecretario: [], siglas: null };
  ws.getRow(1).eachCell({ includeEmpty: false }, (c, n) => {
    const h = norm(textoCelda(c.value) ?? String(c.value ?? '')).trim();
    if (/^responsable ot\b/.test(h)) res.responsable.push(n);
    else if (/^(elaborado por|inspector)\b/.test(h)) res.elaborado.push(n);
    else if (/^directora? de licenciamiento\b/.test(h)) res.directora.push(n);
    else if (/^subsecretari[oa]\b/.test(h)) res.subsecretario.push(n);
  });
  ws.getRow(fila + 1).eachCell({ includeEmpty: false }, (c, n) => {
    if (!res.siglas && SIGLAS.test(textoCelda(c.value) ?? '')) res.siglas = n;
  });
  return res;
}
const textoDe = v => String(textoCelda(v) ?? v ?? '').replace(/\s+/g, ' ').trim();

/** Firmantes que trae la plantilla: {responsable, respIniciales, elaborado, elabIniciales, directora, dirIniciales, subsecretario}. */
export function firmantesDePlantilla(ws, fila = 2) {
  const c = celdasFirmantes(ws, fila);
  const m = c.siglas ? textoDe(ws.getCell(fila + 1, c.siglas).value).match(SIGLAS) : null;
  const nombre = cols => cols.map(n => textoDe(ws.getCell(fila, n).value)).find(Boolean) || '';
  return { responsable: nombre(c.responsable), respIniciales: m?.[2] || '', elaborado: nombre(c.elaborado), elabIniciales: m?.[1] || '',
    directora: nombre(c.directora), dirIniciales: m?.[3] || '', subsecretario: nombre(c.subsecretario) };
}

/**
 * Escrituras de los firmantes. Con una sola plantilla por tipo se escriben SIEMPRE (así no queda el de otra oficina):
 * responsable de la OT: lo indicado en el paso 1 o, si está vacío, el de la oficina (mapeo.json → oficinas);
 * quien elabora (y el inspector): lo indicado en el paso 1 (vacío deja la celda vacía);
 * directora y subsecretario: lo indicado en el paso 1 o, si está vacío, mapeo.json → directora / subsecretario
 * (sin ninguno de los dos se conserva lo de la plantilla).
 * Siglas: «elabora/responsable/dirección»; la dirección son las siglas de la directora del paso 1 (si no, las de la
 * plantilla o mapeo.json → siglas_direccion).
 * firmantes = {oficina, responsable, respIniciales, elaborado, elabIniciales, directora, dirIniciales, subsecretario};
 * null = no tocar (uso antiguo).
 */
export function planFirmantes(ws, fila, firmantes, mapeo = {}) {
  if (!firmantes) return [];
  const c = celdasFirmantes(ws, fila);
  const res = [];
  const enc = n => textoDe(ws.getCell(1, n).value);
  const poner = (f, n, valor) => res.push({ col: n, fila: f, encabezado: `${enc(n)}${f !== fila ? ' (siglas)' : ''}`, valor, formato: null });
  const limpio = x => String(x ?? '').replace(/\s+/g, ' ').trim();
  const ini = x => sinTildes(limpio(x)).toLocaleUpperCase('es').replace(/[^A-ZÑ]/g, '');
  const ofi = mapeo.oficinas?.[firmantes.oficina] || {};
  const resp = limpio(firmantes.responsable) || limpio(ofi.responsable);
  const respIni = ini(firmantes.respIniciales) || (limpio(firmantes.responsable) ? '' : ini(ofi.iniciales));
  const elab = limpio(firmantes.elaborado);
  // los firmantes van en mayúsculas (como en la plantilla) y sin tildes
  for (const n of c.responsable) poner(fila, n, resp ? sinTildes(resp).toLocaleUpperCase('es') : null);
  for (const n of c.elaborado) poner(fila, n, elab ? sinTildes(elab).toLocaleUpperCase('es') : null);
  const directora = limpio(firmantes.directora) || limpio(mapeo.directora);
  const subsecretario = limpio(firmantes.subsecretario) || limpio(mapeo.subsecretario);
  if (directora) for (const n of c.directora) poner(fila, n, sinTildes(directora).toLocaleUpperCase('es'));
  if (subsecretario) for (const n of c.subsecretario) poner(fila, n, sinTildes(subsecretario).toLocaleUpperCase('es'));
  if (c.siglas) {
    const m = textoDe(ws.getCell(fila + 1, c.siglas).value).match(SIGLAS);
    const dir = (limpio(firmantes.directora) ? ini(firmantes.dirIniciales) : '') || m?.[3] || ini(mapeo.siglas_direccion);
    poner(fila + 1, c.siglas, `${elab ? ini(firmantes.elabIniciales) : ''}/${respIni}/${dir}`);
  }
  return res;
}

/**
 * Celdas de la licencia impresa (hoja FORMATO) y el campo que muestra cada una: se siguen sus fórmulas hasta la hoja de
 * datos, directamente o a través de otra hoja (p. ej. DATOS). Devuelve {campo: {ancho_pt, alto_pt, fuente_pt, negrita,
 * nombre_fuente, ajustar}} con la primera celda que muestra cada campo. Sirve para controlar el largo máximo solo de lo
 * que se imprime (la Auxiliar tipo B no imprime la profesión) y para saber cuánto texto cabe en cada celda.
 */
export function celdasEnFormato(wb, mt) {
  const formato = wb.getWorksheet(mt.foto?.hoja || 'FORMATO');
  const ws = wb.getWorksheet(mt.hoja_datos);
  if (!formato || !ws) return null;
  const REF = /(?:'([^']+)'|([A-Za-z_][\w.]*))?(!)?\$?([A-Z]{1,3})\$?(\d+)/g;
  const columnasDatos = (hoja, formula, vistos = new Set()) => { // columnas de la hoja de datos a las que llega la fórmula
    const res = new Set();
    for (const m of String(formula).matchAll(REF)) {
      const destino = wb.getWorksheet(m[3] ? (m[1] || m[2]) : hoja.name);
      if (!destino) continue;
      const clave = `${destino.name}!${m[4]}${m[5]}`;
      if (vistos.has(clave)) continue;
      vistos.add(clave);
      if (destino === ws) res.add(m[4]);
      const v = destino.getCell(`${m[4]}${m[5]}`).value;
      if (v && typeof v === 'object' && v.formula) for (const c of columnasDatos(destino, v.formula, vistos)) res.add(c);
    }
    return res;
  };
  const encabezados = [];
  ws.getRow(1).eachCell({ includeEmpty: true }, (c, n) => { encabezados[n - 1] = textoCelda(c.value) ?? (c.value ?? ''); });
  for (let i = 0; i < encabezados.length; i++) if (encabezados[i] === undefined) encabezados[i] = '';
  const [cols] = resolverColumnas(encabezados, mt.columnas);
  const camposDe = new Map(cols.map(([col, c]) => [numALetra(col + 1), [...c.valor.matchAll(/\{([^{}]+)\}/g)].map(m => m[1])]));
  // geometría: celdas combinadas, ancho de columnas (caracteres -> puntos, como Excel) y alto de filas
  const combinadas = new Map();
  for (const r of formato.model.merges || []) {
    const m = r.match(/^([A-Z]+)(\d+):([A-Z]+)(\d+)$/);
    if (m) combinadas.set(`${m[1]}${m[2]}`, { c1: letraANum(m[1]), f1: +m[2], c2: letraANum(m[3]), f2: +m[4] });
  }
  const anchoCol = n => { const w = formato.getColumn(n).width ?? 8.43; return Math.trunc(((256 * w + Math.trunc(128 / 7)) / 256) * 7) * 0.75; };
  const altoFila = n => formato.getRow(n).height || 15;
  const res = {};
  formato.eachRow({ includeEmpty: false }, row => row.eachCell({ includeEmpty: false }, c => {
    const f = c.value && typeof c.value === 'object' ? c.value.formula : null;
    if (!f) return;
    const campos = [...columnasDatos(formato, f)].flatMap(l => camposDe.get(l) || []);
    if (!campos.length) return;
    const r = combinadas.get(c.address) || { c1: c.col, f1: +c.row, c2: c.col, f2: +c.row };
    let ancho = 0, alto = 0;
    for (let n = r.c1; n <= r.c2; n++) ancho += anchoCol(n);
    for (let n = r.f1; n <= r.f2; n++) alto += altoFila(n);
    const geo = { ancho_pt: Math.round(ancho * 10) / 10, alto_pt: Math.round(alto * 10) / 10, fuente_pt: c.font?.size || 11, negrita: !!c.font?.bold,
      nombre_fuente: c.font?.name || 'Arial', ajustar: !!c.alignment?.wrapText };
    for (const k of campos) if (!res[k]) res[k] = geo;
  }));
  if ((res.apellidos || res.nombres) && !res.nombre_completo) res.nombre_completo = res.apellidos || res.nombres;
  return res;
}
/** Campos que se ven en la licencia impresa (ver celdasEnFormato). */
export function camposEnFormato(wb, mt) {
  const c = celdasEnFormato(wb, mt);
  return c ? Object.keys(c).sort() : null;
}
const numALetra = n => { let s = ''; for (; n > 0; n = Math.floor((n - 1) / 26)) s = String.fromCharCode(65 + ((n - 1) % 26)) + s; return s; };

export async function vistaPrevia(libs, { datos, tipo, mapeo, plantilla }) {
  const mt = mapeo.tipos[String(tipo)];
  const wb = new libs.ExcelJS.Workbook();
  await wb.xlsx.load(plantilla);
  return planificar(wb.getWorksheet(mt.hoja_datos), mt, variables(datos, mt));
}
