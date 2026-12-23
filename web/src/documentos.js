// Documentos del expediente (certificados, título, comprobantes…): qué es cada uno, su fecha y si está vigente.
// Recibe el TEXTO de cada documento (del PDF o leído de la imagen) y su nombre de archivo; no depende del navegador.
// Todo es una ayuda para el técnico/revisor: muestra avisos, nunca bloquea, y él puede corregir el tipo y la fecha.
import { norm } from './extractor.js';
import { esLicenciaEmitida, leerLicenciaAnterior } from './renovacion.js';

export const TIPOS_DOC = {
  medico: 'Certificado médico',
  psicologico: 'Certificado psicológico',
  generadores: 'Certificado de generadores',
  fuentes: 'Certificado de fuentes',
  examen_generadores: 'Examen de generadores',
  examen_fuentes: 'Examen de fuentes',
  examen_especifico: 'Aprobación del examen específico',
  capacitacion: 'Certificado de capacitación',
  titulo: 'Título / registro SENESCYT',
  examen: 'Exámenes médicos (laboratorio)',
  laboral: 'Certificado laboral',
  identidad: 'Identidad (Dato Seguro, cédula)',
  pago: 'Comprobante de trámite / factura',
  licencia_anterior: 'Última licencia emitida',
  correo: 'Correo / aclaración del solicitante',
  solicitud: 'Solicitud GOB.EC',
  foto: 'Fotografía',
  otro: 'Otro documento',
};
// Vigencia en meses desde la emisión, comparada con la fecha ORIGINAL del trámite, aunque el documento se haya subido
// después en una subsanación (decisiones de la Dirección, 2026-12-14; formatos de requisitos)
// Los exámenes de generadores y de fuentes (desde la 2da renovación reemplazan al curso) también valen 1 año (2026-12-22)
export const VIGENCIA_MESES = { medico: 3, psicologico: 12, generadores: 12, fuentes: 12, examen_generadores: 12, examen_fuentes: 12, examen_especifico: 12, laboral: 3 };
// Requisitos -> tipo de documento
export const REQUISITO_A_DOC = { medico: 'medico', psicologico: 'psicologico', generadores: 'generadores', fuentes: 'fuentes',
  examen_especifico: 'examen_especifico', capacitacion: 'capacitacion', laboral: 'laboral', licencia_anterior: 'licencia_anterior' };
// Desde la 2da renovación, el examen puede presentarse en lugar del curso (el certificado del curso sigue valiendo)
export const EXAMEN_EN_LUGAR_DE = { generadores: 'examen_generadores', fuentes: 'examen_fuentes' };
// artículo de cada documento en los avisos («falta la última licencia emitida»)
const ARTICULO = { examen_especifico: 'la', licencia_anterior: 'la' };

// ----------------------------------------------------------------------------- clasificación
// [tipo, expresión, puntos]. En el nombre del archivo pesan menos que en el texto (los nombres los pone el solicitante).
const EN_NOMBRE = [
  ['psicologico', /psicolog/, 4], ['medico', /medic/, 3], ['examen', /biometr|hemat|laborator|examen(es)? de/, 4],
  ['generadores', /generador|\brx\b|rayos ?x/, 3], ['fuentes', /\bfuentes?\b/, 3], ['capacitacion', /capacit|curso|tecnica|webinar/, 2],
  ['titulo', /titulo|senes?cyt|senecyt/, 4], ['pago', /comprobante|factura|pago/, 4], ['identidad', /dato ?seguro|cedula/, 4],
  ['laboral', /laboral/, 4], ['foto', /\bfoto/, 4], ['solicitud', /^\d*\.?\s*017[a-z]-/, 3],
  ['licencia_anterior', /ultima licencia|licencia (anterior|emitida|vigente|caducada|ocupacional)/, 5], ['correo', /\bcorreo|\bcorre\b|e-?mail/, 6], ['otro', /subsanacion/, 6],
];
const EN_TEXTO = [
  ['solicitud', /solicitud no\.\s*\S+\s+\d{4}-\d{2}-\d{2}/, 8],
  // licencia ocupacional ya emitida por la Dirección (requisito de la renovación): título, código, renovación, expiración…
  ['licencia_anterior', t => esLicenciaEmitida(t), 12],
  ['pago', /comprobante de inicio de tramite/, 10],
  ['psicologico', /psicolog/, 5], ['psicologico', /salud mental|evaluacion psicologica|test de|personalidad/, 2],
  ['medico', /certificado medico|certificado de salud|evaluacion medica|aptitud medica|examen (fisico|medico)|buen estado de salud|\bapt[oa]\b|medicamente/, 5],
  ['medico', /medicina ocupacional|medico ocupacional|salud ocupacional|apt[oa] con (seguimiento|restriccion)|no apt[oa]\b/, 3],
  // laboratorio: hacen falta al menos dos términos propios de una tabla de resultados (un certificado médico puede nombrar uno)
  ['examen', t => (t.match(/hemograma|hematocrito|hemoglobina|leucocitos|plaquetas|glucosa|creatinina|valores? de referencia|rango de referencia/g) || []).length >= 2, 6],
  ['generadores', /generadores? de radiacion|rayos x,? neutrones|seguridad radiologica.{0,40}generador/, 6],
  ['fuentes', /fuentes? radiactivas?|material(es)? radiactivos?|fuentes? (selladas|abiertas)/, 6],
  // examen del Ministerio: certificado con «Nota de examen» que no es de un curso (p. ej. «EXAMEN MANTENIMIENTO RAYOS X»).
  // Si es el de generadores o el de fuentes se decide abajo (en clasificar)
  ['examen_especifico', t => esExamen(t), 9],
  ['examen_especifico', /examen (adicional|especifico)|aprobacion del examen/, 6],
  ['correo', /mail\.google|\basunto:|\benviado:|escribio:|\bpara:.{0,80}@/, 5],
  ['capacitacion', /capacitacion|curso|webinar|participacion|constancia|horas|aprob(o|ado|ar)|certificate|course|training/, 2],
  ['titulo', /senescyt|registro (de|del) titulo|titulo (de tercer|profesional)|educacion superior|ciencia,? tecnologia/, 5],
  ['pago', /factura|comprobante de (pago|venta|deposito)|subtotal|valor (pagado|total)|\biva\b|transaccion/, 5],
  ['identidad', /dato ?seguro|registro civil|datos de identidad|certificado de identidad/, 5],
  ['laboral', /certific[oa]\w* que\W.{0,80}(labora|trabaja|presta sus servicios)|relacion (de dependencia|laboral)|certificado laboral|(trabaja|labora) (para|en) .{0,60}en calidad de/, 5],
];

/** ¿Es la aprobación de un examen (no un curso)? */
function esExamen(t) {
  return /nota de examen|nota del examen|aprobacion del examen|aprobo el examen|rindio (el|un) examen|examen de (conocimientos|suficiencia|aptitud)/.test(t)
    && !/\bcurso\b|participacion|\bhoras\b/.test(t);
}
/** Tipo más probable de un documento: {tipo, puntos}. Lo reconoce por el texto y, con menos peso, por el nombre del archivo. */
export function clasificar(nombre, texto) {
  const n = norm(String(nombre || '').replace(/^.*[\\/>]/, '').replace(/\.[^.]+$/, '')).replace(/[_]+/g, ' ');
  const t = norm(String(texto || '')).replace(/\s+/g, ' ');
  const pts = {};
  for (const [tipo, re, p] of EN_NOMBRE) if (re.test(n)) pts[tipo] = (pts[tipo] || 0) + p;
  for (const [tipo, re, p] of EN_TEXTO) if (typeof re === 'function' ? re(t) : re.test(t)) pts[tipo] = (pts[tipo] || 0) + p;
  if (pts.psicologico && pts.medico) pts.medico -= 3; // "certificado psicológico ... apto" no es el médico
  // los cursos de generadores o de fuentes también dicen "curso", "participación", "nota de examen": manda lo específico
  if (pts.capacitacion && Math.max(pts.generadores || 0, pts.fuentes || 0) >= 6) pts.capacitacion = Math.min(pts.capacitacion, 2);
  const orden = Object.entries(pts).sort((a, b) => b[1] - a[1]);
  if (!orden.length || orden[0][1] < 3) return { tipo: 'otro', puntos: orden[0]?.[1] || 0 };
  // un examen sobre generadores o fuentes (sin decir «específico») es el que reemplaza al curso desde la 2da renovación
  const examenNombre = /examen/.test(n) && !/curso/.test(n);
  if ((orden[0][0] === 'examen_especifico' || (examenNombre && ['generadores', 'fuentes'].includes(orden[0][0]))) && !/especifico/.test(`${n} ${t}`)) {
    const gen = /generadores? de radiacion|rayos x,? neutrones/.test(t) || (examenNombre && /generador/.test(n));
    const fue = /fuentes? radiactivas?|emisores de radiacion|material(es)? radiactivos?/.test(t) || (examenNombre && /\bfuentes?\b/.test(n));
    if (gen !== fue) return { tipo: gen ? 'examen_generadores' : 'examen_fuentes', puntos: orden[0][1] };
  }
  return { tipo: orden[0][0], puntos: orden[0][1] };
}

// ----------------------------------------------------------------------------- fechas
const MESES = {
  enero: 1, ene: 1, january: 1, jan: 1, febrero: 2, feb: 2, february: 2, marzo: 3, mar: 3, march: 3, abril: 4, abr: 4, april: 4, apr: 4,
  mayo: 5, may: 5, junio: 6, jun: 6, june: 6, julio: 7, jul: 7, july: 7, agosto: 8, ago: 8, august: 8, aug: 8,
  septiembre: 9, setiembre: 9, septembre: 9, sep: 9, sept: 9, set: 9, september: 9, octubre: 10, oct: 10, october: 10,
  noviembre: 11, nov: 11, november: 11, diciembre: 12, dic: 12, december: 12, dec: 12,
};
const NOMBRES_MES = Object.keys(MESES).sort((a, b) => b.length - a.length).join('|');
const fecha = (a, m, d) => {
  if (a < 100) a += 2000;
  const f = new Date(Date.UTC(a, m - 1, d));
  return f.getUTCFullYear() === a && f.getUTCMonth() === m - 1 && f.getUTCDate() === d && a >= 1950 && a <= 2100 ? f : null;
};
const PATRONES = [
  // 01 de septiembre de 2026 / 1ro. de julio del 2026 / 26 mayo 2026
  [new RegExp(`\\b(\\d{1,2})\\s*(?:ro|ero|°|º)?\\.?\\s*(?:de\\s+)?(${NOMBRES_MES})\\.?\\s*(?:de[l]?\\s+|,\\s*)?(\\d{4})\\b`, 'g'), m => fecha(+m[3], MESES[m[2]], +m[1])],
  // septiembre 1, 2026 / May 26, 2026 / octubre 15 de 2026
  [new RegExp(`\\b(${NOMBRES_MES})\\.?\\s+(\\d{1,2})\\s*(?:,|de)?\\s*(?:de[l]?\\s+)?(\\d{4})\\b`, 'g'), m => fecha(+m[3], MESES[m[1]], +m[2])],
  // 2026-09-01 / 2026/09/01 (también con hora)
  [/\b(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})\b/g, m => fecha(+m[1], +m[2], +m[3])],
  // 01/09/2026, 01-09-26, 2/21/2026 (si el segundo número pasa de 12, es mes/día)
  [/\b(\d{1,2})[-/.](\d{1,2})[-/.](\d{4}|\d{2})\b/g, m => (+m[2] > 12 ? fecha(+m[3], +m[1], +m[2]) : fecha(+m[3], +m[2], +m[1]))],
  // 15-oct-2026
  [new RegExp(`\\b(\\d{1,2})[-/ ](${NOMBRES_MES})[-/ ](\\d{4})\\b`, 'g'), m => fecha(+m[3], MESES[m[2]], +m[1])],
];
// Formularios con casillas: "FECHA DE EMISIÓN: 2026 0 8 0 5" (aaaa mm dd, un dígito por casilla)
PATRONES.push([/fecha[^0-9\n]{0,30}(20\d\d)\s+(\d)\s?(\d)\s+(\d)\s?(\d)\b/g, m => fecha(+m[1], +(m[2] + m[3]), +(m[4] + m[5]))]);
// ... o con las casillas juntas al leerlas con OCR: "FECHA DE EMISIÓN: | 20260808"
PATRONES.push([/fecha[^0-9\n]{0,30}\b(20\d\d)(\d\d)(\d\d)\b/g, m => fecha(+m[1], +m[2], +m[3])]);
// "el día 10 del mes Noviembre del 2026"
PATRONES.push([new RegExp(`\\b(\\d{1,2})\\s+del?\\s+mes\\s+(?:de\\s+)?(${NOMBRES_MES})\\s+(?:del?\\s+)?(?:ano\\s+)?(\\d{4})\\b`, 'g'), m => fecha(+m[3], MESES[m[2]], +m[1])]);
/** Todas las fechas del texto: [{fecha: Date, texto, pos}] */
export function fechasEn(texto) {
  const t = norm(String(texto || '')).replace(/\s+/g, ' ');
  const res = [];
  for (const [re, conv] of PATRONES) {
    for (const m of t.matchAll(re)) {
      const f = conv(m);
      if (f && !res.some(r => Math.abs(r.pos - m.index) < 6 && +r.fecha === +f)) res.push({ fecha: f, texto: m[0], pos: m.index });
    }
  }
  return res.sort((a, b) => a.pos - b.pos);
}

export const aDate = s => { // 'aaaa-mm-dd' o 'dd/mm/aaaa' -> Date UTC
  let m = String(s || '').match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (m) return fecha(+m[1], +m[2], +m[3]);
  m = String(s || '').match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  return m ? fecha(+m[3], +m[2], +m[1]) : null;
};
export const ddmmaaaa = f => (f ? `${String(f.getUTCDate()).padStart(2, '0')}/${String(f.getUTCMonth() + 1).padStart(2, '0')}/${f.getUTCFullYear()}` : '');
export function sumarMeses(f, meses) {
  const d = new Date(Date.UTC(f.getUTCFullYear(), f.getUTCMonth() + meses, 1));
  const ultimo = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).getUTCDate();
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), Math.min(f.getUTCDate(), ultimo)));
}
const DIA = 86400000;

/**
 * Fecha de emisión probable: la más reciente que no pase de la fecha del trámite (+1 día), sin contar la fecha de nacimiento
 * del solicitante ni fechas de más de 5 años antes. Si todas son posteriores al trámite, la primera de ellas hasta un año después (se avisa).
 */
export function fechaEmision(texto, { tramite, nacimiento } = {}) {
  const nac = aDate(nacimiento);
  const fs = fechasEn(texto).filter(x => !(nac && +x.fecha === +nac));
  if (!fs.length) return null;
  if (!tramite) return fs.reduce((a, b) => (b.fecha > a.fecha ? b : a)).fecha;
  const limite = +tramite + DIA, desde = +sumarMeses(tramite, -60);
  const antes = fs.filter(x => +x.fecha <= limite && +x.fecha >= desde);
  if (antes.length) return antes.reduce((a, b) => (b.fecha > a.fecha ? b : a)).fecha;
  // posteriores al trámite (p. ej. un certificado subido después): solo hasta un año; más allá es un error de lectura
  const despues = fs.filter(x => +x.fecha > limite && +x.fecha <= +sumarMeses(tramite, 12)).sort((a, b) => a.fecha - b.fecha);
  return despues[0]?.fecha || null;
}

// ----------------------------------------------------------------------------- persona
/** ¿El documento es de esta persona? Busca la cédula y los nombres/apellidos (sin tildes). */
export function coincidePersona(texto, datos) {
  const t = norm(String(texto || '')).replace(/\s+/g, ' ');
  const digitos = t.replace(/(\d)[\s.-]+(?=\d)/g, '$1');
  const cedula = String(datos.cedula || '').replace(/\D/g, '');
  const porCedula = cedula.length >= 10 && digitos.includes(cedula);
  const palabras = w => norm(String(w || '')).split(/[^a-zñ]+/).filter(x => x.length >= 3);
  const ap = palabras(datos.apellidos), no = palabras(datos.nombres);
  const enTexto = new Set(t.split(/[^a-zñ]+/));
  const nAp = ap.filter(x => enTexto.has(x)).length, nNo = no.filter(x => enTexto.has(x)).length;
  const porNombre = nAp >= 1 && nAp + nNo >= 2;
  return { cedula: porCedula, nombre: porNombre, coincide: porCedula || porNombre, legible: t.replace(/[^a-z]/g, '').length > 40 };
}

// ----------------------------------------------------------------------------- evaluación
/** Analiza un documento ya leído. */
export function analizarDocumento({ nombre, texto, lectura }, datos) {
  const tramite = aDate(datos.fecha_solicitud);
  const { tipo } = clasificar(nombre, texto);
  // la última licencia trae expedición y expiración: la fecha del documento es la de expedición
  // (si no se lee, queda vacía: la otra fecha de la licencia es la de expiración, no la de emisión)
  const emision = tipo === 'licencia_anterior' ? leerLicenciaAnterior(texto).expedicion
    : ddmmaaaa(fechaEmision(texto, { tramite, nacimiento: datos.fecha_nacimiento }));
  return { nombre, lectura, tipo, emision, persona: coincidePersona(texto, datos), texto };
}

/** Estado de un documento con vigencia: {estado: 'vigente'|'vencido'|'posterior'|'sin_fecha'|'sin_vigencia', vence} */
export function vigencia(tipo, emisionTxt, tramite) {
  const meses = VIGENCIA_MESES[tipo];
  if (!meses) return { estado: 'sin_vigencia' };
  const emision = aDate(emisionTxt);
  if (!emision || !tramite) return { estado: 'sin_fecha' };
  const vence = sumarMeses(emision, meses);
  // emitido después de la solicitud (subsanación): se compara igual con la fecha original del trámite
  if (+emision > +tramite + DIA) return { estado: 'vigente', posterior: true, vence: ddmmaaaa(vence) };
  return { estado: +vence >= +tramite ? 'vigente' : 'vencido', vence: ddmmaaaa(vence) };
}

/**
 * Lista de control: para cada requisito, si se exige (según el catálogo y las prácticas), qué documento lo cumple y su estado.
 * requisitos: resultado de practicas.requisitos() -> {medico: {valor: 'Sí'|'No'|'Sin información'|''}, ...}
 */
export function listaDeControl(documentos, requisitos, datos) {
  const tramite = aDate(datos.fecha_solicitud);
  const filas = [];
  const RANGO = { vigente: 0, sin_vigencia: 1, sin_fecha: 2, posterior: 3, vencido: 4 };
  for (const [req, tipo] of Object.entries(REQUISITO_A_DOC)) {
    const exige = requisitos?.[req]?.valor || (req === 'capacitacion' ? 'Depende del título' : '');
    // desde la 2da renovación vale también el examen en lugar del curso (requisitos[req].aceptaExamen, lo decide la página)
    const tipos = [tipo, ...(requisitos?.[req]?.aceptaExamen && EXAMEN_EN_LUGAR_DE[req] ? [EXAMEN_EN_LUGAR_DE[req]] : [])];
    const docs = documentos.filter(d => tipos.includes(d.tipo)).map(d => ({ ...d, ...vigencia(d.tipo, d.emision, tramite),
      ...(tipo === 'licencia_anterior' ? { vence: leerLicenciaAnterior(d.texto).expiracion } : {}) }))
      .sort((a, b) => RANGO[a.estado] - RANGO[b.estado] || (b.persona?.coincide ? 1 : 0) - (a.persona?.coincide ? 1 : 0));
    filas.push({ requisito: req, tipo, exige, por: requisitos?.[req]?.por || [], nota: requisitos?.[req]?.nota || '',
      aceptaExamen: tipos.length > 1, doc: docs[0] || null, otros: docs.slice(1) });
  }
  return filas;
}

/** Avisos naranjas de los documentos (no impiden generar). */
export function avisosDocumentos(lista, datos) {
  const res = [];
  const tramite = datos.fecha_solicitud ? ddmmaaaa(aDate(datos.fecha_solicitud)) : '';
  if (!tramite) res.push('no se encontró la fecha del trámite en la solicitud: no se puede calcular la vigencia de los certificados.');
  for (const f of lista) {
    let nombre = TIPOS_DOC[f.tipo];
    const art = ARTICULO[f.tipo] || 'el';
    if (f.requisito === 'capacitacion' && f.exige !== 'Sí') continue;
    const exige = f.exige === 'Sí', dudoso = f.exige === 'Sin información';
    const falta = f.aceptaExamen ? `${art} ${nombre.toLowerCase()} o el ${TIPOS_DOC[EXAMEN_EN_LUGAR_DE[f.requisito]].toLowerCase()} (desde la 2da renovación vale cualquiera de los dos)` : `${art} ${nombre.toLowerCase()}`;
    if (!f.doc) { if (exige) res.push(`falta ${falta} (${f.tipo === 'licencia_anterior' ? 'requisito de la renovación' : f.por?.some(p => /renovaci/.test(p)) ? `se exige por: ${f.por.join(', ')}` : 'lo exige la matriz de prácticas para las prácticas asignadas'}).`); else if (dudoso) res.push(`no se encontró ${nombre.toLowerCase()}; ${f.nota ? `${f.nota} (${f.por.join(', ')})` : 'la matriz no indica si se exige: verifique'}.`); continue; }
    if (!exige && !dudoso) continue;
    const d = f.doc;
    nombre = TIPOS_DOC[d.tipo] || nombre; // el examen presentado en lugar del curso
    if (d.estado === 'vencido') res.push(`${nombre} vencido: emitido el ${d.emision}, válido hasta el ${d.vence} (trámite del ${tramite}).`);
    else if (d.estado === 'sin_fecha') res.push(`${nombre} («${d.nombre}»): no se pudo leer la fecha de emisión: escríbala para calcular la vigencia.`);
    if (d.persona && d.persona.legible && !d.persona.coincide) res.push(`${nombre} («${d.nombre}»): no se encontró el nombre ni la cédula del solicitante en el documento: verifique que sea suyo.`);
  }
  return res;
}

/**
 * Títulos registrados en la SENESCYT según el «Dato Seguro» (muchas veces el solicitante no sube el título, pero sí este
 * documento). Devuelve el texto de esa sección, tal como se leyó, o '' si no está.
 */
export function titulosDatoSeguro(texto) {
  const t = String(texto || '');
  const m = t.match(/Educaci[oó]n Superior,? Ciencia[^\n]*\n([\s\S]*?)(\*\s*La informaci[oó]n presentada|$)/i);
  if (!m) return '';
  const cuerpo = m[1].split('\n').map(x => x.trim())
    .filter(x => x && !/^(campo valor|exportar|c[eé]dula\s*:)/i.test(x)).join('\n').trim();
  return /t[ií]tulo|tercer|cuarto|nivel/i.test(cuerpo) && !/^no hay registros/i.test(cuerpo) ? cuerpo : '';
}

// ----------------------------------------------------------------------------- lugares de trabajo
/** Empleador que nombra un certificado laboral («… labora en METRORED., desde …», «trabaja para X en calidad de …»). */
export function empleadorDeLaboral(texto) {
  const t = String(texto || '').replace(/\s+/g, ' ');
  const m = t.match(/\b(?:labora|trabaja|presta(?:\s+sus)?\s+servicios(?:\s+profesionales)?)\s+(?:en|para)\s+(?:la\s+|el\s+)?(?:empresa\s+|instituci[oó]n\s+|compa[nñ][ií]a\s+)?(.{3,90}?)(?=\s*[,;]?\s+(?:desde|en calidad|como|ocupando|con el cargo|hasta|bajo|mediante|cumpliendo)\b|\s*,|\s*$)/i);
  const limpiar = x => String(x || '').replace(/[\s.,;:]+$/, '').trim();
  const nombre = limpiar(m?.[1]);
  if (nombre && /[a-záéíóúñ]{3}/i.test(nombre) && !/^(la|el|esta|nuestra|nuestro|esta|dicha)\b/i.test(nombre)) return nombre;
  // «Por medio del presente, INGENIAMED INGENIERÍA CLÍNICA, empresa dedicada a …, certifica que …»
  const e = t.match(/por medio de(?:l| la) presente,?\s+([^,]{3,90}?),\s+(?:empresa|instituci[oó]n|compa[nñ][ií]a|entidad)\b/i);
  return limpiar(e?.[1]);
}
const GENERICAS = new Set(['hospital', 'clinica', 'centro', 'empresa', 'compania', 'ltda', 'general', 'especialidades', 'medico', 'medica',
  'medicos', 'servicios', 'ecuador', 'sociedad', 'anonima', 'institucion', 'instituto', 'unidad', 'grupo', 'corporacion', 'diagnostico']);
const palabrasClave = x => new Set(norm(String(x || '')).split(/[^a-z0-9ñ]+/).filter(w => w.length >= 4 && !GENERICAS.has(w)));
/** ¿El empleador leído coincide con alguna institución declarada? (comparte al menos una palabra distintiva) */
export function institucionDeclarada(empleador, declaradas) {
  const p = palabrasClave(empleador);
  if (!p.size) return true; // nada distintivo que comparar: no se avisa
  return declaradas.some(d => [...palabrasClave(d)].some(w => p.has(w)));
}

// ----------------------------------------------------------------------------- título de tercer nivel (profesión)
// Palabras frecuentes en los títulos: sirven para unir las que el PDF del Dato Seguro corta al final de línea
// («NEUROCIRUGI A» -> «NEUROCIRUGIA»). Se suman las palabras de los documentos y de la solicitud.
const PALABRAS_TITULO = `medico medica cirujano cirujana doctor doctora medicina cirugia odontologo odontologa odontologia ingeniero ingeniera
licenciado licenciada licenciatura tecnologo tecnologa tecnologia superior imagenologia radiologia traumatologia ortopedia neurocirugia
endodoncia periodoncia implantodoncia ortodoncia rehabilitacion oral especialista especializacion magister master universitario
universitaria electronica automatizacion electrica electromecanica biomedica biomedico quimica quimico quimicos fisica fisico
enfermeria enfermero enfermera bioquimico bioquimica farmaceutico farmaceutica veterinario veterinaria zootecnista civil industrial
mecanica mecanico mecatronica sistemas ambiental geologia geologo petroleos minas tecnico tecnica prevencion riesgos laborales
seguridad salud ocupacional imagenes diagnostico radioterapia oncologia cardiologia hemodinamia intervencionismo gastroenterologia
anestesiologia urologia neumologia pediatria ginecologia obstetricia nuclear fisioterapia laboratorio clinico clinica`.split(/\s+/);
function unirCortadas(titulo, vocabulario) {
  const p = String(titulo || '').split(/\s+/).filter(Boolean);
  const res = [];
  for (const w of p) {
    const prev = res[res.length - 1];
    const junto = prev ? norm(prev + w).replace(/[^a-zñ]/g, '') : '';
    const sueltas = prev && vocabulario.has(norm(prev).replace(/[^a-zñ]/g, '')) && vocabulario.has(norm(w).replace(/[^a-zñ]/g, ''));
    // «INGENIERO/A» ya es una palabra completa
    if (prev && !prev.includes('/') && !sueltas && vocabulario.has(junto)) res[res.length - 1] = prev + w;
    else res.push(w);
  }
  return res.join(' ');
}

/**
 * Título de tercer nivel (profesión) según los documentos: 1) certificado de registro de título de la SENESCYT
 * («Título(s) de tercer nivel de grado … Título MEDICA CIRUJANA Tipo»), 2) tabla del «Dato Seguro» (leída por posición).
 * Devuelve {titulo, fuente} o null.
 */
export function tituloTercerNivel(documentos, textoSolicitud = '') {
  const vocab = new Set(PALABRAS_TITULO);
  for (const d of documentos || []) for (const w of norm(d.texto || '').split(/[^a-zñ]+/)) if (w.length >= 4) vocab.add(w);
  for (const w of norm(textoSolicitud).split(/[^a-zñ]+/)) if (w.length >= 4) vocab.add(w);
  for (const d of documentos || []) {
    const t = String(d.texto || '').replace(/\s+/g, ' ');
    const sec = t.match(/T[ií]tulo\(s\) de tercer nivel[\s\S]*?(?=T[ií]tulo\(s\) de cuarto nivel|$)/i)?.[0];
    if (!sec) continue;
    for (const m of sec.matchAll(/Instituci[oó]n que reconoce\s*(.*?)\s*T[ií]tulo\s+(.*?)\s+Tipo\b/gi)) {
      const titulo = `${m[1]} ${m[2]}`.replace(/\s+/g, ' ').trim();
      if (/[A-ZÁÉÍÓÚÑ]{3}/.test(titulo)) return { titulo, fuente: d.nombre };
    }
  }
  for (const d of documentos || []) {
    const t = d.titulosTabla?.tercer?.[0];
    if (t) return { titulo: unirCortadas(t, vocab), fuente: d.nombre };
  }
  return null;
}
