// Registro de las licencias generadas en la hoja «base de datos» (MATRIZ DE PRACTICAS-TECNICAS Y FORMATO BASE DE DATOS.xlsx).
// Una fila por licencia; la misma licencia (cédula + tipo + N° de renovación) generada otra vez ACTUALIZA su fila, no crea
// otra (decisión 2026-12-22). Columnas mínimas: lo que el sistema conoce; las fechas de emisión, expiración, etc. las llena
// la Dirección. ESTADO «BORRADOR»; RESPONSABLE CIERRE = quien elabora; FECHA CIERRE = fecha de generación.
// No depende del navegador (las pruebas lo ejecutan en Node); recibe ExcelJS.
import { norm, sinTildes } from './extractor.js';
import { variables } from './llenador.js';

export const HOJA_BD = 'base de datos';
export const ESTADO_INICIAL = 'BORRADOR';
const PRIMERA_FILA_ENCABEZADO = 2;

// clave -> [encabezado del grupo (fila 2), subencabezado (fila 3)] (texto sin tildes ni mayúsculas, «empieza por»)
const COLUMNAS = {
  numero: ['numero'], tipo: ['tipo de licencia'], cedula: ['cedula'], renovacion: ['renovacion'], nombre: ['nombre'],
  profesion: ['profesion'], especialidad: ['especialidad'], emision: ['emision'], modificacion: ['modificacion'],
  actualizacion: ['actualizacion'], ampliacion: ['ampliacion'], expiracion: ['expiracion'], estado: ['estado'],
  instituciones: ['instituciones'],
  gen_practica: ['generadores', 'practica'], gen_tecnica: ['generadores', 'tecnica'], gen_energia: ['generadores', 'energia'], gen_ma: ['generadores', 'ma'],
  sel_practica: ['fuentes selladas', 'practica'], sel_tecnica: ['fuentes selladas', 'tecnica'], sel_radioisotopo: ['fuentes selladas', 'radioisotopo'], sel_actividad: ['fuentes selladas', 'actividad'],
  abi_practica: ['fuentes abiertas', 'practica'], abi_tecnica: ['fuentes abiertas', 'tecnica'], abi_radioisotopo: ['fuentes abiertas', 'radioisotopo'], abi_actividad: ['fuentes abiertas', 'actividad'],
  genero: ['genero'], fecha_nacimiento: ['fecha de nacimiento'], direccion: ['direccion'], ciudad: ['ciudad'], canton: ['canton'],
  provincia: ['provincia'], telefono: ['telefono'], correo: ['correo'], observacion: ['observacion'],
  fecha_cierre: ['fecha cierre'], responsable_cierre: ['responsable cierre'],
};
const FECHAS = new Set(['fecha_nacimiento', 'fecha_cierre']);

const textoCelda = v => (v && v.richText ? v.richText.map(r => r.text).join('') : v && typeof v === 'object' && 'result' in v ? v.result : v);
const limpio = v => norm(String(textoCelda(v) ?? '')).replace(/\s+/g, ' ').trim();

/** Hoja «base de datos» del libro (por su nombre, o la que tiene los encabezados «CEDULA» y «RESPONSABLE CIERRE»). */
export function hojaBaseDatos(wb) {
  return wb.worksheets.find(h => limpio(h.name) === HOJA_BD)
    || wb.worksheets.find(h => { const c = columnasDe(h); return c.cedula && c.responsable_cierre; });
}

/** Número de columna de cada dato, buscando los encabezados de las filas 2 y 3 (con grupos combinados en la fila 2). */
export function columnasDe(hoja) {
  const res = {};
  const ultima = Math.min(hoja.columnCount || 0, 200);
  for (let c = 1; c <= ultima; c++) {
    const grupo = limpio(hoja.getCell(PRIMERA_FILA_ENCABEZADO, c).value);
    const sub = limpio(hoja.getCell(PRIMERA_FILA_ENCABEZADO + 1, c).value);
    if (!grupo && !sub) continue;
    for (const [k, [g, s]] of Object.entries(COLUMNAS)) {
      if (res[k]) continue;
      const ok = s ? grupo.startsWith(g) && sub.startsWith(s) && sub !== grupo : grupo.startsWith(g) && (!sub || sub === grupo);
      if (ok) { res[k] = c; break; }
    }
  }
  return res;
}

const sinX = v => (String(v ?? '').trim() === 'XXXXXXXX' ? '' : String(v ?? '').trim());
const genero = g => { const t = norm(g || '').trim(); return /^f|fem|mujer/.test(t) ? 'F' : /^m|masc|hombre|^h/.test(t) ? 'M' : sinX(g); };
/** «Ir-192: 444 GBq…; Sr-90: 37 MBq…» -> radioisótopos y actividades, una línea por práctica como en la licencia. */
function separarRadioisotopos(texto) {
  const lineas = sinX(texto).split('\n');
  const iso = [], act = [];
  for (const l of lineas) {
    const partes = l.split(/\s*;\s*/).filter(Boolean);
    iso.push(partes.map(p => p.split(/:\s*/)[0].trim()).join(', '));
    act.push(partes.map(p => (p.includes(':') ? `${p.split(/:\s*/)[0].trim()}: ${p.slice(p.indexOf(':') + 1).trim()}` : '')).filter(Boolean).join('; '));
  }
  return { radioisotopo: iso.join('\n').trim(), actividad: act.join('\n').trim() };
}

/**
 * Registro (clave -> valor) de una licencia generada. contexto: {tipo, nombreTipo, mapeoTipo, elaborado, fecha (Date)}.
 * Todo sin tildes, como la licencia.
 */
export function registroDeLicencia(datos, { tipo, nombreTipo, mapeoTipo, elaborado, fecha = new Date() }) {
  const v = variables(datos, mapeoTipo || {});
  const sel = separarRadioisotopos(v.sel_radioisotopo), abi = separarRadioisotopos(v.abi_radioisotopo);
  const r = {
    tipo: nombreTipo || String(tipo), cedula: sinX(v.cedula), renovacion: sinX(v.renovacion) || '0',
    nombre: [v.apellidos, v.nombres].map(sinX).filter(Boolean).join(' ').toUpperCase(),
    profesion: sinX(v.titulo).toUpperCase(), especialidad: sinX(v.especialidad).toUpperCase(),
    estado: ESTADO_INICIAL, instituciones: sinX(v.instituciones),
    gen_practica: sinX(v.gen_practica), gen_tecnica: sinX(v.gen_tecnicas),
    sel_practica: sinX(v.sel_practica), sel_tecnica: sinX(v.sel_tecnicas), sel_radioisotopo: sel.radioisotopo, sel_actividad: sel.actividad,
    abi_practica: sinX(v.abi_practica), abi_tecnica: sinX(v.abi_tecnicas), abi_radioisotopo: abi.radioisotopo, abi_actividad: abi.actividad,
    genero: genero(v.genero), fecha_nacimiento: sinX(v.fecha_nacimiento), direccion: sinX(v.direccion),
    ciudad: sinX(v.ciudad), canton: sinX(v.canton || v.ciudad), provincia: sinX(v.provincia), telefono: sinX(v.celular || v.telefono),
    correo: sinX(v.correo), fecha_cierre: fecha, responsable_cierre: sinX(elaborado),
  };
  // Especialista: una sola fila de prácticas ({practicas}) -> va en la columna de generadores si no hay otra
  if (!r.gen_practica && !r.sel_practica && !r.abi_practica && sinX(v.practicas)) r.gen_practica = sinX(v.practicas);
  for (const k of Object.keys(r)) if (typeof r[k] === 'string') r[k] = sinTildes(r[k]);
  return r;
}

/** Clave que identifica la licencia: cédula + tipo + N° de renovación. */
export const claveRegistro = r => [r.cedula, r.tipo, r.renovacion].map(x => norm(String(x ?? '')).replace(/[^a-z0-9]/g, '')).join('|');

const aFecha = v => {
  if (v instanceof Date) return new Date(Date.UTC(v.getFullYear(), v.getMonth(), v.getDate()));
  const m = String(v || '').match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  return m ? new Date(Date.UTC(+m[3], +m[2] - 1, +m[1])) : v;
};
const BORDE = { style: 'thin', color: { argb: 'FF000000' } };
const ESTILO_DATO = { font: { name: 'Calibri', size: 8 }, alignment: { vertical: 'top', wrapText: true },
  border: { top: BORDE, left: BORDE, bottom: BORDE, right: BORDE } };

/**
 * Escribe (o actualiza) el registro en la hoja. Devuelve {fila, numero, nuevo}.
 * Busca la misma licencia (cédula + tipo + renovación) desde la fila 4; si no está, la agrega al final con el número siguiente.
 */
export function escribirRegistro(hoja, registro) {
  const col = columnasDe(hoja);
  if (!col.cedula) throw new Error('La hoja «base de datos» no tiene la columna «CEDULA/LICENCIA» en las filas 2 y 3.');
  const primera = PRIMERA_FILA_ENCABEZADO + 2;
  const clave = claveRegistro(registro);
  let fila = 0, ultima = primera - 1, mayor = 0;
  for (let r = primera; r <= Math.max(hoja.rowCount, primera); r++) {
    const cel = k => (col[k] ? textoCelda(hoja.getCell(r, col[k]).value) : '');
    if (!String(cel('cedula') ?? '').trim() && !String(cel('nombre') ?? '').trim()) continue;
    ultima = r;
    const n = parseInt(cel('numero'), 10);
    if (n > mayor) mayor = n;
    if (!fila && claveRegistro({ cedula: cel('cedula'), tipo: cel('tipo'), renovacion: cel('renovacion') }) === clave) fila = r;
  }
  const nuevo = !fila;
  if (nuevo) fila = ultima + 1;
  const numero = nuevo ? mayor + 1 : parseInt(textoCelda(hoja.getCell(fila, col.numero || 1).value), 10) || mayor + 1;
  const valores = { ...registro, numero };
  for (const [k, c] of Object.entries(col)) {
    if (!(k in valores)) continue; // fechas de emisión, expiración, observación…: las llena la Dirección; no se tocan
    const celda = hoja.getCell(fila, c);
    // fila que ya estaba: el estado que haya puesto la Dirección (p. ej. EMITIDA) se conserva
    if (!nuevo && k === 'estado' && String(textoCelda(celda.value) ?? '').trim()) continue;
    const v = FECHAS.has(k) ? aFecha(valores[k]) : valores[k];
    celda.value = v === '' || v == null ? null : v;
    celda.style = { ...ESTILO_DATO, ...(FECHAS.has(k) && v instanceof Date ? { numFmt: 'dd/mm/yyyy' } : {}),
      ...(k === 'numero' || k === 'renovacion' || k === 'genero' ? { alignment: { vertical: 'top', horizontal: 'center' } } : {}) };
  }
  return { fila, numero, nuevo };
}

// ----------------------------------------------------------------------------- encabezado (para crear un libro nuevo)
/**
 * Estructura del encabezado de la hoja (filas 1 a 3: textos, estilos, combinaciones, anchos y alturas). NUNCA las filas
 * de datos: la página publicada solo lleva esto (datos personales fuera del repositorio).
 */
export function encabezadoDeHoja(hoja) {
  const col = columnasDe(hoja);
  const ultima = Math.max(...Object.values(col), 1);
  const celdas = [];
  for (let r = 1; r <= PRIMERA_FILA_ENCABEZADO + 1; r++) {
    for (let c = 1; c <= ultima; c++) {
      const celda = hoja.getCell(r, c);
      if (celda.isMerged && celda.master !== celda) continue;
      const v = textoCelda(celda.value);
      if (v == null && !Object.keys(celda.style || {}).length) continue;
      celdas.push({ r, c, v: v ?? null, s: JSON.parse(JSON.stringify(celda.style || {})) });
    }
  }
  const dentro = m => { const [a] = m.split(':'); return hoja.getCell(a).row <= PRIMERA_FILA_ENCABEZADO + 1; };
  return {
    nombre: hoja.name, columnas: ultima, celdas,
    combinadas: (hoja.model.merges || []).filter(dentro),
    anchos: Array.from({ length: ultima }, (_, i) => hoja.getColumn(i + 1).width || null),
    alturas: [1, 2, 3].map(r => hoja.getRow(r).height || null),
  };
}

/** Libro nuevo con la hoja «base de datos» (encabezado de la matriz) y los registros dados. */
export function libroBaseDatos(ExcelJS, encabezado, registros) {
  const wb = new ExcelJS.Workbook();
  const hoja = wb.addWorksheet(encabezado?.nombre || HOJA_BD, { views: [{ state: 'frozen', ySplit: 3 }] });
  for (const x of encabezado?.celdas || []) { const c = hoja.getCell(x.r, x.c); c.value = x.v; c.style = x.s; }
  for (const m of encabezado?.combinadas || []) { try { hoja.mergeCells(m); } catch { /* ya combinada */ } }
  (encabezado?.anchos || []).forEach((w, i) => { hoja.getColumn(i + 1).width = w || 14; });
  (encabezado?.alturas || []).forEach((h, i) => { if (h) hoja.getRow(i + 1).height = h; });
  for (const r of registros || []) escribirRegistro(hoja, { ...r, fecha_cierre: r.fecha_cierre ? new Date(r.fecha_cierre) : '' });
  return wb;
}
