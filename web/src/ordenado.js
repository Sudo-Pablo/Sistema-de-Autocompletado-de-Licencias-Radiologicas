// Expediente ordenado (experimento 2026-12-16): nombres numerados según el tipo de cada documento, como los arma el
// técnico: 01. solicitud, 02. factura/comprobante, 03. certificado médico, 04. certificado psicológico y, desde ahí,
// los demás a continuación del último número que ya traigan los archivos. Los archivos que ya vienen numerados por el
// solicitante o el técnico conservan su nombre. No depende del navegador (se prueba en Node).

const NOMBRE_TIPO = {
  solicitud: 'SOLICITUD', pago: 'COMPROBANTE', medico: 'CERTIFICADO MEDICO', psicologico: 'CERTIFICADO PSICOLOGICO',
  generadores: 'CERTIFICADO GENERADORES', fuentes: 'CERTIFICADO FUENTES', capacitacion: 'CERTIFICADO DE CAPACITACION',
  examen_adicional: 'EXAMEN ADICIONAL', titulo: 'TITULO', examen: 'EXAMENES MEDICOS', laboral: 'CERTIFICADO LABORAL',
  identidad: 'DATO SEGURO', correo: 'CORREO', foto: 'FOTO',
};
// número fijo (si está libre) y orden en que se numeran los demás
const FIJOS = { solicitud: 1, pago: 2, medico: 3, psicologico: 4 };
const ORDEN = ['solicitud', 'pago', 'medico', 'psicologico', 'generadores', 'fuentes', 'capacitacion', 'examen_adicional',
  'titulo', 'examen', 'laboral', 'identidad', 'correo', 'otro', 'foto'];

/** Número con el que empieza un nombre: «01. 017Y-…», «3.1 CERTIFICADO…», «07.DATO SEGURO» -> 1, 3, 7; si no, null. */
export function numeroInicial(nombre) {
  const m = String(nombre).match(/^\s*(\d{1,2})(?:\.\d{1,2})?\s*[.\-_)\s]/);
  return m ? +m[1] : null;
}
const extension = n => (String(n).match(/\.[A-Za-z0-9]{1,5}$/)?.[0] || '').toLowerCase();
const sinExtension = n => String(n).replace(/\.[A-Za-z0-9]{1,5}$/, '');
const limpio = t => String(t).replace(/[\\/:*?"<>|]+/g, ' ').replace(/\s+/g, ' ').trim();
const sinTildes = t => String(t).normalize('NFD').replace(/[̀-ͯ]/g, '');

/**
 * elementos: [{nombre (nombre original del archivo), tipo, texto?}]; datos: {solicitud_no}.
 * Devuelve los mismos elementos con «nuevo» (nombre final) y «conserva» (ya venía numerado).
 */
export function planOrdenado(elementos, datos = {}) {
  const res = elementos.map(e => ({ ...e }));
  const usados = new Set();
  for (const e of res) {
    const n = numeroInicial(e.nombre);
    if (n != null) { e.conserva = true; e.nuevo = limpio(e.nombre); usados.add(n); }
  }
  const nombreDe = e => {
    if (e.tipo === 'solicitud') return datos.solicitud_no || NOMBRE_TIPO.solicitud;
    if (e.tipo === 'pago') return /factura/i.test(`${e.nombre} ${e.texto || ''}`.slice(0, 3000)) ? 'FACTURA' : NOMBRE_TIPO.pago;
    if (e.tipo === 'identidad') return /dato\s*seguro/i.test(sinTildes(e.texto || '')) ? 'DATO SEGURO' : 'IDENTIFICACION';
    return NOMBRE_TIPO[e.tipo] || sinTildes(limpio(sinExtension(e.nombre))).toUpperCase() || 'DOCUMENTO';
  };
  const pendientes = res.filter(e => !e.conserva)
    .sort((a, b) => (ORDEN.indexOf(a.tipo) + 1 || 99) - (ORDEN.indexOf(b.tipo) + 1 || 99));
  // varios del mismo tipo comparten número, como hacen los técnicos: «04. CERTIFICADO DE CAPACITACION 1», «… 2»
  const grupos = new Map();
  for (const e of pendientes) {
    const k = e.tipo === 'otro' ? `otro:${e.nombre}` : e.tipo === 'pago' ? `pago:${nombreDe(e)}` : e.tipo;
    if (!grupos.has(k)) grupos.set(k, []);
    grupos.get(k).push(e);
  }
  const poner = (g, n) => {
    usados.add(n);
    g.forEach((e, i) => {
      e.numero = n;
      e.nuevo = `${String(n).padStart(2, '0')}. ${limpio(nombreDe(e))}${g.length > 1 ? ` ${i + 1}` : ''}${extension(e.nombre)}`;
    });
  };
  // 01, 02, 03 y 04: solicitud, comprobante, médico y psicológico, si el número está libre
  for (const [tipo, n] of Object.entries(FIJOS)) {
    const g = tipo === 'pago' ? grupos.get(`pago:${NOMBRE_TIPO.pago}`) || grupos.get('pago:FACTURA') : grupos.get(tipo);
    if (g && !usados.has(n)) poner(g, n);
  }
  // los demás, a continuación del último número usado (factura/comprobante sin número libre va al final, con los «otros»)
  let siguiente = Math.max(0, ...usados) + 1;
  const orden = g => ORDEN.indexOf(g[0].tipo === 'pago' ? 'otro' : g[0].tipo) + 1 || 99;
  for (const g of [...grupos.values()].filter(g => g[0].numero == null).sort((a, b) => orden(a) - orden(b))) poner(g, siguiente++);
  // nombres repetidos (p. ej. un archivo numerado igual que otro): se distinguen
  const vistos = new Map();
  for (const e of res) {
    const k = e.nuevo.toLowerCase();
    const n = (vistos.get(k) || 0) + 1;
    vistos.set(k, n);
    if (n > 1) e.nuevo = `${sinExtension(e.nuevo)} (${n})${extension(e.nuevo)}`;
  }
  return res;
}

/** Nombre de la carpeta del expediente: «017Y-0GADJB-APELLIDOS NOMBRES», como las carpetas del sistema. */
export function carpetaExpediente(datos = {}) {
  const persona = [datos.apellidos, datos.nombres].filter(Boolean).join(' ').toUpperCase();
  return limpio([datos.solicitud_no, persona].filter(Boolean).join('-')) || 'EXPEDIENTE';
}
