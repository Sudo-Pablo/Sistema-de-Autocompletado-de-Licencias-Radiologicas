// Prácticas de la licencia según el catálogo oficial (Clasificacion_practicas_categoria_riesgo.xlsx, se incluye al construir).
// Lo que el solicitante escribe en GOB.EC es texto libre: aquí solo se SUGIERE a qué práctica/técnica del catálogo
// corresponde cada equipo o fuente declarado. El técnico/revisor confirma o cambia todo en pantalla.
// No depende del navegador (las pruebas lo ejecutan en Node).
import { norm, sinTildes } from './extractor.js';

// Filas de la licencia
export const FILAS = {
  gen: 'Equipos generadores de radiación',
  sel: 'Fuentes radiactivas selladas',
  abi: 'Fuentes radiactivas abiertas',
};
// Opciones del menú "Fila en la licencia" de cada práctica asignada
export const DESTINOS = {
  gen: 'Equipos generadores',
  sel: 'Fuentes selladas',
  abi: 'Fuentes abiertas',
  'sel+abi': 'Fuentes selladas y abiertas',
  ninguna: 'Ninguna (servicio de apoyo: queda XXXXXXXX)',
};
export const REQUISITOS = {
  medico: 'Certificado médico', psicologico: 'Certificado psicológico', generadores: 'Certificado de generadores', fuentes: 'Certificado de fuentes',
  examen_especifico: 'Aprobación del examen específico', capacitacion: 'Certificado de capacitación', laboral: 'Certificado laboral',
};
// Requisitos que no son columnas del catálogo: se deciden con las reglas de la Dirección (formatos de requisitos).
// El examen específico (antes «examen adicional») sale SOLO de la matriz (columna «EXAMEN ESPECÍFICO», decisión 2026-12-22).
// Capacitación obligatoria (además de la que dependa del título): certificados de 480 h o del fabricante
const PRACTICAS_CAPACITACION = [/medicina nuclear/, /radioterapia/, /instalacion y mantenimiento/];
// Certificado laboral actualizado (vigencia 3 meses): médicos especialistas en estas prácticas (decisión 2026-12-15)
const PRACTICAS_LABORAL = [/radiodiagnostico medico/, /medicina nuclear/, /radiologia intervencionista|intervencionis/, /radioterapia/];
export const TIPO_MANTENIMIENTO = '4', TIPO_ESPECIALISTA = '2';

const VACIOS = new Set(['', 'na', 'n/a', 'nn', 'n/n', '{vacio}', 'ninguno', 'ninguna', 'no aplica', 'no', '-', '0', '00', 'x']);
const vacio = x => VACIOS.has(norm(String(x ?? '')).replace(/\s+/g, ' ').trim());
export const esVacio = vacio;

// ----------------------------------------------------------------------------- matriz de prácticas (MATRIZ DE PRACTICAS-TECNICAS…xlsx)
// Matriz oficial más reciente (2026-12-22): prácticas y técnicas estandarizadas, radioisótopos con la actividad de la fuente,
// curso básico que se exige (generadores / fuentes), examen que lo reemplaza desde la 2da renovación, examen específico y
// certificados médico y psicológico. MANDA sobre el catálogo anterior; del anterior se toma el tipo de fuente (fila de la licencia).
const clavePractica = t => norm(sinTildes(t || '')).replace(/[^a-z0-9]+/g, ' ').trim();
const sinHipotesis = t => String(t || '').replace(/\(\s*hip[oó]tesis\s*\)/gi, '').split(/\r?\n/)
  .map(l => l.replace(/[ \t\u00a0]+/g, ' ').replace(/[\s.;,]+$/, '').trim()).filter(Boolean).join('\n');
/** Clave de un radioisótopo: «Ir-192», «Ir 192», «IR192» → «ir192»; «Mo/Tc-99m» → «mo/tc99m». */
export const claveIsotopo = t => norm(t || '').replace(/[^a-z0-9/]/g, '');
const partesIsotopo = k => k.split('/').filter(Boolean);
/** ¿El radioisótopo declarado corresponde al de la matriz? («Tc-99m» ↔ «Mo/Tc-99m», «Am-241» ↔ «Am-241/Be») */
export function mismoIsotopo(declarado, deMatriz) {
  const a = claveIsotopo(declarado), b = claveIsotopo(deMatriz);
  if (!a || !b) return false;
  // el solicitante suele omitir la «m» del metaestable: «Tecnecio-99» es el «Tc-99m» de la matriz
  if (/\d$/.test(a) && mismoClave(`${a}m`, b)) return true;
  return mismoClave(a, b);
}
function mismoClave(a, b) {
  if (a.replace(/\//g, '') === b.replace(/\//g, '')) return true;
  const pa = partesIsotopo(a), pb = partesIsotopo(b);
  return pa.length === 1 ? pb.includes(pa[0]) && /\d/.test(pa[0]) : pb.length === 1 && pa.includes(pb[0]) && /\d/.test(pb[0]);
}
const ENTRE_BARRAS = /\s+\/\s*|\s*\/\s+/; // « / » separa radioisótopos en una línea; «Mo/Tc-99m» o «Am-241/Be» es uno solo
// relleno que algunos solicitantes escriben en lugar de dejar vacío: «NINGUNO», «NN», «0», «N/D», «XXX», «-»
// (también con una explicación: «NA por primera vez»; «Na-22» es un radioisótopo, no relleno)
const sinDato = t => !t || /^(n\.?\s?[ad]\.?|n\/[ad]|no aplica|no|ningun[oa]?|nada|nn|0+|x+|-+|\.+|sin (dato|informacion|equipo|fuente)s?)$/i.test(norm(String(t)).trim())
  || /^(n\/?a|no aplica|ningun[oa]|no (tiene|posee|tengo))\b(?![\s-]*\d)\s*(,|por|porque|ya que|es|primera|\()/i.test(norm(String(t)).trim());
/**
 * Radioisótopos de una técnica con la actividad de cada uno. En la matriz cada línea de «RADIOISÓTOPOS» (puede tener
 * varios separados por « / ») corresponde a la misma línea de «ACTIVIDAD DE LA FUENTE»; una línea con nombre
 * («Y-90: 185–222 MBq…», «Br-82 / I-131: …», «Selladas: …») o con corchetes («… [Co-60] / … [Abiertas]») va a ese
 * radioisótopo o grupo; una sola línea sin nombre vale para todos. Devuelve [{isotopo, actividad}] sin «(hipótesis)».
 */
export function isotoposDeMatriz(textoIsotopos, textoActividad) {
  const f = sinHipotesis(textoIsotopos), g = sinHipotesis(textoActividad);
  if (sinDato(f)) return [];
  const lineasF = []; // [[{isotopo, grupo, actividad}]] una lista por línea
  for (const linea of f.split('\n')) {
    const grupo = linea.match(/^([^:\d]{3,20}):\s*(.+)$/);
    if (grupo) lineasF.push(grupo[2].split(/\s*,\s*/).map(x => x.replace(/\betc$/i, '').trim()).filter(x => /\d/.test(x))
      .map(isotopo => ({ isotopo, grupo: norm(grupo[1]).trim(), actividad: '' })));
    else lineasF.push(linea.split(ENTRE_BARRAS).map(x => x.trim()).filter(Boolean).map(isotopo => ({ isotopo, grupo: '', actividad: '' })));
  }
  const items = lineasF.flat();
  const destinoDe = etiqueta => items.filter(x => (x.grupo && x.grupo === norm(etiqueta).trim())
    || etiqueta.split(ENTRE_BARRAS).some(e => mismoIsotopo(e, x.isotopo)));
  if (!sinDato(g)) {
    const lineasG = g.split('\n');
    const conNombre = l => l.match(/^([^:]{2,40}):\s*(.+)$/);
    const conCorchetes = l => /\[[^\]]+\]/.test(l);
    if (lineasG.length === 1 && !conNombre(lineasG[0]) && !conCorchetes(lineasG[0])) for (const x of items) x.actividad = lineasG[0];
    else {
      const sueltas = [];
      for (const l of lineasG) {
        const n = conNombre(l);
        const destino = n ? destinoDe(n[1]) : [];
        const valor = n && destino.length ? n[2] : l;
        // dentro del valor, partes con corchete van a ese radioisótopo («hasta 37 TBq [H-3] / 2,96 TBq [F-18]»)
        const especificos = new Set();
        if (conCorchetes(valor)) for (const parte of valor.split(ENTRE_BARRAS)) {
          const c = parte.match(/^(.*?)\s*\[([^\]]+)\]\s*$/);
          if (!c) continue;
          for (const x of destinoDe(c[2])) { if (!x.actividad) x.actividad = c[1].trim(); especificos.add(x); }
        }
        if (destino.length) { for (const x of destino) if (!especificos.has(x) && !x.actividad) x.actividad = valor; }
        else if (!especificos.size) sueltas.push(l);
        else for (const x of items) if (!x.actividad) x.actividad = l; // «… [Co-60] / … [Abiertas]»: el resto, la línea completa
      }
      // líneas sin nombre: en orden, una por línea de radioisótopos sin actividad; las que sobran, con la última
      const libres = lineasF.filter(ls => ls.length && ls.every(x => !x.actividad));
      sueltas.forEach((l, k) => {
        if (k < libres.length) for (const x of libres[k]) x.actividad = l;
        else if (libres.length) for (const x of libres[libres.length - 1]) x.actividad += ` / ${l}`;
      });
    }
  }
  return items.filter(x => /\d/.test(x.isotopo)).map(({ isotopo, actividad }) => ({ isotopo, actividad: actividad.trim() }));
}
const aplica = v => { const t = norm(v || '').trim(); return !t ? '' : /^no aplica|^na$|^n\/a$|^no\b/.test(t) ? 'No' : /^aplica|^si\b/.test(t) ? 'Sí' : ''; };
const cursos = v => { const t = norm(v || ''); return { generadores: /generador/.test(t), fuentes: /fuentes? radiactivas|emisores de radiacion/.test(t) }; };
/**
 * Lee la hoja de la matriz (filas como listas de valores). La fila de encabezados es la que tiene «PRÁCTICA» y «TÉCNICA»;
 * la práctica de las celdas combinadas se repite hacia abajo. Devuelve [{practica, tecnica, categoria, isotopos, referencia,
 * cursos, examen2da, examen_especifico, medico, psicologico}].
 */
export function leerMatriz(filas) {
  const i0 = filas.findIndex(f => (f || []).some(v => /^practica/.test(norm(String(v ?? '')).trim())) && (f || []).some(v => /^tecnica/.test(norm(String(v ?? '')).trim())));
  if (i0 < 0) throw new Error('La matriz no tiene la fila de encabezados «PRÁCTICA» / «TÉCNICA».');
  const enc = filas[i0].map(h => norm(String(h ?? '')).replace(/\s+/g, ' ').trim());
  const col = re => enc.findIndex(h => re.test(h));
  const c = { practica: col(/^practica/), tecnica: col(/^tecnica/), categoria: col(/^categoria/), isotopos: col(/^radioisotopo/),
    actividad: col(/^actividad de la fuente/), referencia: col(/valor maximo de referencia/), cursos: col(/capacitacion|curso basico/),
    examen2da: col(/^examenes|2da renovacion/), especifico: col(/examen especifico/), medico: col(/certificado medico/), psicologico: col(/certificado psicologico/) };
  const txt = (f, i) => (i < 0 || f[i] == null ? '' : String(f[i]).replace(/\s+/g, ' ').trim());
  const crudo = (f, i) => (i < 0 || f[i] == null ? '' : String(f[i]));
  const res = [];
  let practica = '';
  for (const f of filas.slice(i0 + 1)) {
    if (!f) continue;
    practica = txt(f, c.practica) || practica;
    const tecnica = txt(f, c.tecnica);
    if (!practica || !tecnica) continue;
    const psico = norm(txt(f, c.psicologico));
    res.push({
      practica, tecnica, categoria: txt(f, c.categoria),
      isotopos: isotoposDeMatriz(crudo(f, c.isotopos), crudo(f, c.actividad)),
      referencia: sinHipotesis(txt(f, c.referencia)),
      cursos: cursos(txt(f, c.cursos)), examen2da: cursos(txt(f, c.examen2da)),
      examen_especifico: aplica(txt(f, c.especifico)), medico: aplica(txt(f, c.medico)),
      psicologico: /categorias? 1 y 2/.test(psico) ? 'Categorías 1 y 2' : aplica(psico),
    });
  }
  return res;
}
const palabras = t => new Set(clavePractica(t).split(' ').filter(w => w.length >= 3 || /\d/.test(w)));
function parecido(a, b) {
  const A = palabras(a), B = palabras(b);
  if (!A.size || !B.size) return clavePractica(a) === clavePractica(b) ? 1 : 0;
  const comunes = [...A].filter(w => B.has(w) || [...B].some(x => x.length >= 6 && w.length >= 6 && (x.startsWith(w.slice(0, 6)) || w.startsWith(x.slice(0, 6))))).length;
  return comunes / Math.max(A.size, B.size);
}
/**
 * Catálogo que usa la página: técnicas de la matriz (nombres, requisitos, radioisótopos) con el tipo de fuente del catálogo
 * anterior (en qué fila de la licencia va). Una técnica nueva sin tipo de fuente: generadores si su curso es solo el de
 * generadores; si es de fuentes, la fila de las demás técnicas de fuentes de su práctica (si es una sola). Si no, la elige
 * el técnico. Devuelve {catalogo, sinPareja: [técnicas de la matriz sin tipo de fuente], soloAnterior: [técnicas del anterior que la matriz no trae]}.
 */
export function combinarCatalogos(anterior, matriz) {
  const usadas = new Set(), sinPareja = [], catalogo = [];
  for (const m of matriz) {
    const mismas = anterior.filter(r => clavePractica(r.practica) === clavePractica(m.practica));
    // el nombre exacto primero; cada técnica del catálogo anterior se empareja una sola vez
    const cand = mismas.filter(r => !usadas.has(r))
      .map(r => ({ r, p: clavePractica(r.tecnica) === clavePractica(m.tecnica) ? 2 : parecido(r.tecnica, m.tecnica) })).sort((a, b) => b.p - a.p)[0];
    const viejo = cand && cand.p >= 0.5 ? cand.r : null;
    if (viejo) usadas.add(viejo);
    let destino = viejo?.destino || '';
    if (!viejo) {
      if (m.cursos.generadores && !m.cursos.fuentes) destino = 'gen';
      else if (m.cursos.fuentes) {
        const ds = [...new Set(mismas.map(r => r.destino).filter(d => ['sel', 'abi', 'sel+abi'].includes(d)))];
        destino = !m.cursos.generadores && ds.length === 1 ? ds[0] : '';
      }
      if (!destino) sinPareja.push(`${m.practica} – ${m.tecnica}`);
    }
    catalogo.push({
      id: catalogo.length + 1, practica: sinTildes(m.practica), tecnica: sinTildes(m.tecnica), categoria: m.categoria || viejo?.categoria || '',
      tipo: viejo?.tipo || '', destino,
      req: { medico: m.medico || viejo?.req.medico || '', psicologico: m.psicologico || viejo?.req.psicologico || '',
        generadores: m.cursos.generadores ? 'Sí' : 'No', fuentes: m.cursos.fuentes ? 'Sí' : 'No', examen_especifico: m.examen_especifico },
      examen2da: m.examen2da, isotopos: m.isotopos.map(x => ({ isotopo: sinTildes(x.isotopo), actividad: sinTildes(x.actividad) })),
      referencia: sinTildes(m.referencia), valores: viejo?.valores || '',
    });
  }
  const soloAnterior = anterior.filter(r => !usadas.has(r)).map(r => `${r.practica} – ${r.tecnica}`);
  return { catalogo, sinPareja, soloAnterior };
}

// ----------------------------------------------------------------------------- catálogo
/** "Tipo de fuente" del Excel -> destino en la licencia. Vacío o desconocido -> '' (lo decide el técnico). */
export function destinoDeTipo(tipo) {
  const t = norm(tipo || '');
  if (/generador/.test(t)) return 'gen';
  if (/sellad/.test(t) && /abiert/.test(t)) return 'sel+abi';
  if (/sellad/.test(t)) return 'sel';
  if (/abiert/.test(t)) return 'abi';
  if (/servicio|apoyo/.test(t)) return 'ninguna';
  return '';
}

/**
 * Lee la hoja del catálogo (filas como listas de valores, la primera con los encabezados).
 * Las columnas se buscan por su encabezado, así que pueden cambiar de orden o agregarse otras.
 */
export function leerCatalogo(filas) {
  const enc = (filas[0] || []).map(h => norm(String(h ?? '')).trim());
  const col = (...patrones) => enc.findIndex(h => patrones.every(p => p.test(h)));
  const c = {
    practica: col(/^practica/), tecnica: col(/^tecnica/), categoria: col(/^categoria/), tipo: col(/tipo de fuente/),
    medico: col(/examen medico/), psicologico: col(/psicologico/), generadores: col(/certificado de generadores/),
    fuentes: col(/certificado de fuentes/), examen_especifico: col(/examen (adicional|especifico)/), valores: col(/rango de valores|valores/),
  };
  if (c.practica < 0 || c.tecnica < 0) throw new Error('El catálogo no tiene las columnas «Práctica» y «Técnica».');
  const texto = (f, i) => (i < 0 || f[i] == null ? '' : String(f[i]).replace(/\s+/g, ' ').trim());
  const sn = v => (/^s[ií]/i.test(v) ? 'Sí' : /^no/i.test(v) ? 'No' : '');
  const res = [];
  for (const f of filas.slice(1)) {
    // nombres sin tildes (los menús son campos del sistema y van a la licencia); mayúsculas como en el catálogo
    const practica = sinTildes(texto(f, c.practica)), tecnica = sinTildes(texto(f, c.tecnica));
    if (!practica) continue;
    const tipo = texto(f, c.tipo);
    res.push({
      id: res.length + 1, practica, tecnica: tecnica || practica, categoria: texto(f, c.categoria), tipo, destino: destinoDeTipo(tipo),
      req: { medico: sn(texto(f, c.medico)), psicologico: sn(texto(f, c.psicologico)), generadores: sn(texto(f, c.generadores)), fuentes: sn(texto(f, c.fuentes)),
        ...(c.examen_especifico >= 0 ? { examen_especifico: sn(texto(f, c.examen_especifico)) } : {}) },
      valores: c.valores < 0 || f[c.valores] == null ? '' : String(f[c.valores]).trim(),
    });
  }
  return res;
}

/** Catálogo desde un libro de ExcelJS ya cargado (primera hoja). */
export function catalogoDeLibro(wb) {
  const hoja = wb.worksheets[0];
  const texto = v => (v && v.richText ? v.richText.map(r => r.text).join('') : v && typeof v === 'object' && 'result' in v ? v.result : v);
  const filas = [];
  hoja.eachRow({ includeEmpty: true }, fila => { const a = []; for (let c = 1; c <= hoja.columnCount; c++) a.push(texto(fila.getCell(c).value)); filas.push(a); });
  return leerCatalogo(filas);
}
/** Filas (listas de valores) de una hoja de ExcelJS. */
export function filasDeHoja(hoja) {
  const texto = v => (v && v.richText ? v.richText.map(r => r.text).join('') : v && typeof v === 'object' && 'result' in v ? v.result : v);
  const filas = [];
  hoja.eachRow({ includeEmpty: true }, fila => { const a = []; for (let c = 1; c <= hoja.columnCount; c++) a.push(texto(fila.getCell(c).value)); filas[fila.number - 1] = a; });
  return Array.from(filas, f => f || []);
}
/** Hoja de prácticas de la matriz: la que tiene encabezados «PRÁCTICA», «TÉCNICA» y «CAPACITACIÓN». */
export function hojaMatriz(wb) {
  return wb.worksheets.find(h => filasDeHoja(h).slice(0, 10).some(f => f.some(v => /^capacitacion/.test(norm(String(v ?? '')).trim()))
    && f.some(v => /^tecnica/.test(norm(String(v ?? '')).trim()))));
}

export const practicasDe = cat => [...new Set(cat.map(r => r.practica))];
export const tecnicasDe = (cat, practica) => cat.filter(r => r.practica === practica);
export const filaCatalogo = (cat, practica, tecnica) => cat.find(r => r.practica === practica && r.tecnica === tecnica) || null;

/** Filas de la licencia donde puede ir un destino ('sel+abi' va en las dos). */
export const destinosDe = d => (d === 'sel+abi' ? ['sel', 'abi'] : d in FILAS ? [d] : []);
/** Prácticas que tienen alguna técnica de esa fila (gen, sel, abi); 'todas': todas las que ocupan alguna fila. */
export const practicasDeFila = (cat, f) => practicasDe(cat.filter(r => (f === 'todas' ? destinosDe(r.destino).length : destinosDe(r.destino).includes(f))));
/** Técnicas de la práctica que corresponden a esa fila. */
export const tecnicasDeFila = (cat, practica, f) => tecnicasDe(cat, practica)
  .filter(r => (f === 'todas' ? destinosDe(r.destino).length : destinosDe(r.destino).includes(f))).map(r => r.tecnica);

/** Destino por defecto: el de la técnica; sin técnica, el de la práctica si todas sus técnicas coinciden. */
export function destinoPorDefecto(cat, practica, tecnica) {
  const r = filaCatalogo(cat, practica, tecnica);
  if (r) return r.destino;
  const ds = [...new Set(tecnicasDe(cat, practica).map(x => x.destino))];
  return ds.length === 1 ? ds[0] : '';
}

// ----------------------------------------------------------------------------- valores de referencia (columna J)
const numero = s => parseFloat(String(s).replace(',', '.'));
/** "90 kV; 15 mA" -> {energia: '90 kV', ma: '15 mA'}. Sin datos o "NA" -> vacío. */
export function valoresGenerador(texto) {
  if (sinDato(texto)) return { energia: '', ma: '' };
  const e = String(texto).match(/(\d+(?:[.,]\d+)?)\s*(kVp|kV|MV|MeV|keV)\b/i);
  const m = String(texto).match(/(\d+(?:[.,]\d+)?)\s*mA\b/i);
  return { energia: e ? `${e[1]} ${e[2]}` : '', ma: m ? `${m[1]} mA` : '' };
}
/** "Ir-192: 3,7 TBq (100 Ci); Co-60: ..." -> radioisótopos y actividades, uno por línea. */
export function valoresFuente(texto) {
  // vacío, "NA" o valores de generador (la técnica se pasó a una fila de fuentes): nada que proponer
  if (sinDato(texto) || /\d\s*(kVp?|mA|MV|MeV)\b/i.test(texto)) return { radioisotopo: '', actividad: '' };
  const iso = [], act = [];
  for (const parte of String(texto).split(/[;\n]+/).map(s => s.trim()).filter(Boolean)) {
    const m = parte.match(/^([^:]+):\s*(.+)$/);
    if (m) { iso.push(m[1].trim()); act.push(m[2].trim()); } else iso.push(parte);
  }
  return { radioisotopo: iso.join('\n'), actividad: act.join('\n') };
}
/** Radioisótopos que nombra un texto libre (fuente declarada, correo): «Cs-137», «Am-241/Be», «Ir 192». */
const ELEMENTOS = /^(Cs|Co|Am|Ir|Sr|Kr|Ra|Se|Tc|I|F|Ga|Lu|Y|Ni|Fe|Cd|Ba|Na|Cf|Pu|Pm|Tl|Ge|Bi|Po|C|H|Sm|U|Th|Yb|Cr|Mo|In|Xe|Rb|Pd|Re|Er|Gd|W|P|K|Pb|Sc|Br|Cm|Ac|Zn|Mn|Ho|Eu|Ce|Sb|Ag|Tb)$/;
// nombres en español con que los solicitantes escriben los radioisótopos («TECNECIO-99», «YODO -131», «CESIO 137»)
const NOMBRES_ELEMENTO = { tecnecio: 'Tc', yodo: 'I', iodo: 'I', samario: 'Sm', galio: 'Ga', fluor: 'F', lutecio: 'Lu', oxigeno: 'O',
  indio: 'In', carbono: 'C', cesio: 'Cs', cobalto: 'Co', americio: 'Am', iridio: 'Ir', estroncio: 'Sr', radio: 'Ra', selenio: 'Se',
  itrio: 'Y', niquel: 'Ni', hierro: 'Fe', cadmio: 'Cd', bario: 'Ba', sodio: 'Na', californio: 'Cf', plutonio: 'Pu', prometio: 'Pm',
  talio: 'Tl', germanio: 'Ge', bismuto: 'Bi', polonio: 'Po', hidrogeno: 'H', uranio: 'U', torio: 'Th', iterbio: 'Yb', cromo: 'Cr',
  molibdeno: 'Mo', xenon: 'Xe', kripton: 'Kr', rubidio: 'Rb', paladio: 'Pd', renio: 'Re', erbio: 'Er', gadolinio: 'Gd',
  wolframio: 'W', tungsteno: 'W', fosforo: 'P', potasio: 'K', plomo: 'Pb', escandio: 'Sc', bromo: 'Br', curio: 'Cm', actinio: 'Ac',
  zinc: 'Zn', manganeso: 'Mn', holmio: 'Ho', europio: 'Eu', cerio: 'Ce', antimonio: 'Sb', plata: 'Ag', terbio: 'Tb' };
const RE_NOMBRE_ELEMENTO = new RegExp(`\\b(${Object.keys(NOMBRES_ELEMENTO).join('|')})\\s*[-–]?\\s*(\\d{2,3})(m)?\\b(?!\\s*[-/.,]\\s*\\d)`, 'g');
export function radioisotoposEn(texto) {
  const t = String(texto || '');
  const res = [...t.matchAll(/\b([A-Z][a-z]?)\s*[-–]?\s*(\d{1,3})(m)?(\s*\/\s*Be)?\b(?!\s*[-/.,]\s*\d)/g)]
    .filter(m => ELEMENTOS.test(m[1])).map(m => `${m[1]}-${m[2]}${m[3] || ''}${m[4] ? '/Be' : ''}`);
  const n = norm(t);
  for (const m of n.matchAll(RE_NOMBRE_ELEMENTO)) res.push(`${NOMBRES_ELEMENTO[m[1]]}-${m[2]}${m[3] || ''}`);
  if (/\btritio\b/.test(n)) res.push('H-3');
  if (/\bmibg\b/.test(n) && !res.length) res.push('I-131 MIBG'); // metaiodobencilguanidina: se marca con yodo-131
  return [...new Set(res)];
}
// para comparar energías con distinta unidad (150 kV < 18 MV)
const FACTOR = { kev: 1e-3, kv: 1, kvp: 1, mv: 1e3, mev: 1e3 };
const magnitud = t => numero(t) * (FACTOR[(String(t).match(/[a-z]+\s*$/i)?.[0] || '').trim().toLowerCase()] ?? 1);
/** De varios textos con número, el mayor (los máximos de la práctica). */
function mayor(textos) {
  const v = textos.filter(t => t && !Number.isNaN(numero(t)));
  if (!v.length) return '';
  return v.reduce((a, b) => (magnitud(b) > magnitud(a) ? b : a));
}
const unicos = lista => [...new Set(lista.filter(Boolean))];

// ----------------------------------------------------------------------------- sugerencias a partir de la solicitud
const VACIAS = new Set(['de', 'del', 'la', 'las', 'el', 'los', 'en', 'con', 'y', 'e', 'o', 'a', 'al', 'para', 'por', 'un', 'una',
  'equipo', 'equipos', 'uso', 'tecnica', 'practica', 'radiografia', 'radiografias', 'marca', 'modelo', 'tipo']);
const raices = texto => unicos(norm(String(texto || '')).split(/[^a-z0-9ñ]+/)
  .filter(p => p.length >= 3 && !VACIAS.has(p) && !/^\d+$/.test(p)).map(p => p.slice(0, 7)));
// palabras que no indican la práctica (aparecen en casi cualquier solicitud): "rayos x", "radiación ionizante"
const NO_PRACTICA = new Set(['rayos', 'radiaci', 'ioniza', 'generad']);
const GENERICAS = ['diagnos', 'terapia', 'terapeu', 'tratami'];
const SEPARADOR = /[,;/\n)]|\s-\s|-|\s+y\s+|\s+e\s+/i;

function indice(cat) {
  if (cat._indice) return cat._indice;
  const practicas = practicasDe(cat);
  const rp = new Map(practicas.map(p => [p, raices(p).filter(x => !NO_PRACTICA.has(x))]));
  const dfP = new Map();
  for (const rs of rp.values()) for (const r of rs) dfP.set(r, (dfP.get(r) || 0) + 1);
  const rt = new Map(cat.map(r => [r.id, raices(r.tecnica)]));
  const dfT = new Map();
  for (const rs of rt.values()) for (const r of rs) dfT.set(r, (dfT.get(r) || 0) + 1);
  const vocabulario = new Set(cat.flatMap(r => norm(`${r.practica} ${r.tecnica}`).match(/[a-zñ]{7,}/g) || []));
  const ix = { practicas, rp, dfP, rt, dfT, vocabulario };
  Object.defineProperty(cat, '_indice', { value: ix });
  return ix;
}

/** Mejor opción única: [puntaje, cobertura]; si hay empate exacto en la cima, no se elige ninguna. */
function mejorUnico(candidatos, conCobertura = true) {
  const v = candidatos.filter(c => c.puntaje > 0).sort((a, b) => b.puntaje - a.puntaje || b.cobertura - a.cobertura);
  if (!v.length) return null;
  if (v[1] && Math.abs(v[1].puntaje - v[0].puntaje) < 1e-9 && (!conCobertura || v[1].cobertura === v[0].cobertura)) return null;
  return v[0];
}

function puntajeTecnica(ix, segmento, filas, df, ignorar = []) {
  const rs = raices(segmento).filter(x => !ignorar.includes(x));
  return filas.map(r => {
    const rt = ix.rt.get(r.id);
    const comunes = rt.filter(x => rs.includes(x));
    return { r, puntaje: comunes.reduce((s, x) => s + 1 / df(x), 0), cobertura: rt.length ? comunes.length / rt.length : 0 };
  });
}

/** Elementos declarados por el solicitante (equipos y fuentes), con el texto que se usa para sugerir. */
export function declarados(datos) {
  const res = [];
  (datos.equipos || []).forEach((e, i) => {
    const textos = [e.practica, e.tecnica].filter(t => !sinDato(t));
    if (textos.length) res.push({ lista: 'equipos', i, textos, decl: e });
  });
  (datos.fuentes || []).forEach((f, i) => {
    const textos = [f.nombre, f.practica].filter(t => !sinDato(t));
    if (textos.length) res.push({ lista: 'fuentes', i, textos, decl: f });
  });
  return res;
}

/** Palabras que el solicitante usa en lugar del nombre oficial de la práctica (raíces que se agregan). */
// contexto: todo lo declarado del mismo equipo o fuente (práctica y técnica): «RADIODIAGNOSTICO · PANORAMICA DENTAL» es
// odontológico y «RADIODIAGNOSTICO · INTERVENCIONISMO RADIOLOGICO» es intervencionismo, aunque cada campo por separado no lo diga
function sinonimos(texto, contexto = texto) {
  const t = norm(String(texto || '')), ctx = norm(String(contexto || ''));
  const dental = /dental|bucal|odont|panoram|periapic|cefalom|intraoral|maxilo/.test(ctx);
  const extra = [];
  if (dental) { if (/dental|bucal|odont|panoram|periapic|cefalom|intraoral|maxilo|radiodiagnostic/.test(t)) extra.push('odontologico'); }
  // «Radiodiagnóstico» sin más: el médico (lo odontológico, veterinario e intervencionista siempre se nombra)
  else if (/radiodiagnostic/.test(t) && !/veterin|intervenc|hemodinam|angiograf|litotri/.test(ctx)) extra.push('medico');
  // «tomógrafo» sin otra indicación: el médico (el dental, de seguridad, PET o veterinario se nombran)
  if (/tomograf/.test(t) && !dental && !/carga|equipaje|seguridad|positron|\bpet\b|veterin|radiodiagnostico (odontolog|veterin)/.test(t) && !extra.includes('medico')) extra.push('radiodiagnostico medico');
  if (/mastograf|mamograf/.test(t) && !/positron|emision/.test(t)) extra.push('mamografia');
  // medidor de humedad y densidad (Troxler): medidores nucleares portátiles
  if (/humedad|densidad|densimetr|troxler/.test(t) && !/medidor/.test(t)) extra.push('medidores nucleares portatiles');
  return extra;
}

/** Distancia de edición ≤ 1 (una letra de más, de menos o cambiada). */
function casiIgual(a, b) {
  if (a === b) return true;
  if (Math.abs(a.length - b.length) > 1) return false;
  let i = 0, j = 0, dif = 0;
  while (i < a.length && j < b.length) {
    if (a[i] === b[j]) { i++; j++; continue; }
    if (++dif > 1) return false;
    if (a.length > b.length) i++; else if (b.length > a.length) j++; else { i++; j++; }
  }
  return dif + (a.length - i) + (b.length - j) <= 1;
}
/** Corrige las palabras largas (7+ letras) que difieren en una letra de una palabra del catálogo. */
function corregir(ix, texto) {
  return norm(String(texto || '')).replace(/[a-zñ]{7,}/g, w => (ix.vocabulario.has(w) ? w : [...ix.vocabulario].find(v => casiIgual(w, v)) || w));
}

/** Sugerencia para un elemento declarado: [{practica, tecnica}] (puede ser vacía). */
export function sugerirElemento(cat, textos) {
  const ix = indice(cat);
  // errores de tipeo («convecional») y nombres comunes («panorámica dental», «humedad») antes de comparar
  textos = textos.map(t => corregir(ix, t));
  const contexto = textos.join(' ');
  textos = textos.map(t => `${t} ${sinonimos(t, contexto).join(' ')}`.trim());
  const todas = raices(textos.join(' ')).filter(x => !NO_PRACTICA.has(x));
  const pp = ix.practicas.map(p => {
    const rp = ix.rp.get(p);
    const comunes = rp.filter(x => todas.includes(x));
    return { p, puntaje: comunes.reduce((s, x) => s + 1 / ix.dfP.get(x), 0), cobertura: rp.length ? comunes.length / rp.length : 0 };
  });
  const practica = mejorUnico(pp, false)?.p || null; // empate entre prácticas: se decide por la técnica
  const segmentos = textos.flatMap(t => String(t).split(SEPARADOR)).map(s => s.trim()).filter(s => raices(s).length);
  const res = [];
  if (practica) {
    // la práctica está clara: la técnica se busca solo dentro de ella
    const filas = tecnicasDe(cat, practica);
    const df = new Map();
    for (const r of filas) for (const x of ix.rt.get(r.id)) df.set(x, (df.get(x) || 0) + 1);
    for (const s of segmentos) {
      // las palabras del nombre de la práctica no cuentan para la técnica ("intervencionismo" no es "Hemodinamia e Intervencionismo")
      // («dental» en odontología tampoco: es el nombre común de la práctica, no la técnica «Tomografía Dental»)
      const ignorar = [...ix.rp.get(practica), ...(ix.rp.get(practica).includes('odontol') && raices(s).length > 1 ? ['dental', 'bucal'] : [])];
      const m = mejorUnico(puntajeTecnica(ix, s, filas, x => df.get(x), ignorar));
      if (m && m.puntaje >= 0.5) res.push({ practica, tecnica: m.r.tecnica });
    }
    if (!res.length) res.push({ practica, tecnica: '' });
  } else {
    // práctica no reconocida: se busca la técnica en todo el catálogo (sumando lo que coincida con el nombre de la práctica)
    const pPorNombre = new Map(pp.map(x => [x.p, x.puntaje]));
    for (const s of segmentos) {
      // la técnica debe coincidir por sí misma ("rayos x" no basta); el nombre de la práctica solo ayuda a desempatar
      // ("industria" es parte del nombre de varias prácticas: no indica la técnica "Gammagrafía Industrial")
      // «diagnóstico» o «terapia» solos no indican la técnica (todas las prácticas médicas diagnostican)
      const cand = puntajeTecnica(ix, s, cat, x => ix.dfT.get(x), [...ix.rp.values()].flat().concat(GENERICAS)).map(c => (c.puntaje >= 0.3 ? { ...c, puntaje: c.puntaje + (pPorNombre.get(c.r.practica) || 0) } : { ...c, puntaje: 0 }));
      // lo veterinario siempre se nombra: sin «veterinario»/«animal» esas filas no compiten (empataban con el médico)
      const veter = /veterin|animal|mascota/.test(norm(textos.join(' ')));
      // en un empate gana la técnica cuyo nombre coincide completo («Mamografía» y no «MEP (mamografía por emisión…)»);
      // si también empatan en eso, es ambiguo: lo decide el técnico
      const m = mejorUnico(veter ? cand : cand.map(c => (/veterin/.test(norm(`${c.r.practica} ${c.r.tecnica}`)) ? { ...c, puntaje: 0 } : c)));
      if (m && m.puntaje >= 0.5) res.push({ practica: m.r.practica, tecnica: m.r.tecnica });
    }
  }
  // último recurso: nombra dos o más prácticas a la vez («Radiodiagnóstico médico y radiología intervencionista · Tomógrafo»):
  // la técnica se busca solo entre esas prácticas
  const maxP = Math.max(0, ...pp.map(x => x.puntaje));
  const empatadas = practica || !maxP ? [] : pp.filter(x => Math.abs(x.puntaje - maxP) < 1e-9).map(x => x.p);
  if (!res.length && empatadas.length > 1) {
    const filas = cat.filter(r => empatadas.includes(r.practica));
    const df = new Map();
    for (const r of filas) for (const x of ix.rt.get(r.id)) df.set(x, (df.get(x) || 0) + 1);
    for (const s of segmentos) {
      const m = mejorUnico(puntajeTecnica(ix, s, filas, x => df.get(x), empatadas.flatMap(p => ix.rp.get(p))));
      if (m && m.puntaje >= 0.5 && !res.some(x => x.practica === m.r.practica && x.tecnica === m.r.tecnica)) res.push({ practica: m.r.practica, tecnica: m.r.tecnica });
    }
  }
  return res;
}

// prácticas de servicio que también listan radioisótopos en la matriz: no se deducen solo por el radioisótopo (si el
// solicitante las pide, las nombra y se reconocen por el texto)
const SERVICIO = /transporte|importacion|produccion de radioisotopos|gestion de desechos|instalacion y mantenimiento|dosimetria|metrologia|monitoreo/;
/**
 * Fuente que el texto no basta para reconocer (p. ej. «TECNECIO-99 · DIAGNOSTICO»: «diagnóstico» solo no indica la
 * técnica en un equipo). La práctica sale del radioisótopo declarado: las técnicas de fuentes (selladas o abiertas) que lo
 * tienen en la matriz; si son de varias prácticas, decide el texto. Sin radioisótopo en la matriz (O-15, C-11), una
 * fuente con «diagnóstico» o «terapia» va a la técnica de fuentes que se llama así (Medicina Nuclear). La técnica se busca
 * con el texto dentro de la práctica («diagnóstico y terapia» -> las dos); si no, la única que tiene ese radioisótopo.
 */
function sugerirFuente(cat, textos) {
  const ix = indice(cat);
  const isos = radioisotoposEn(textos.join(' '));
  const deFuente = cat.filter(r => destinosDe(r.destino).some(f => f === 'sel' || f === 'abi') && !SERVICIO.test(norm(r.practica)));
  const conIso = deFuente.filter(r => (r.isotopos || []).some(x => isos.some(i => mismoIsotopo(i, x.isotopo))));
  const segmentos = textos.flatMap(t => String(t).split(SEPARADOR)).map(x => x.trim()).filter(x => raices(x).length);
  const mejorTexto = filas => {
    const df = new Map();
    for (const r of filas) for (const x of ix.rt.get(r.id)) df.set(x, (df.get(x) || 0) + 1);
    return segmentos.map(sg => mejorUnico(puntajeTecnica(ix, sg, filas, x => df.get(x), NO_PRACTICA_RAIZ))).filter(m => m && m.puntaje >= 0.5).map(m => m.r);
  };
  let practicas = unicos(conIso.map(r => r.practica));
  if (practicas.length > 1) practicas = unicos(mejorTexto(conIso).map(r => r.practica));
  if (!practicas.length && !conIso.length) practicas = unicos(mejorTexto(deFuente.filter(r => GENERICAS.some(g => raices(r.tecnica).includes(g)))).map(r => r.practica));
  if (practicas.length !== 1) return [];
  const practica = practicas[0];
  const tecnicas = unicos(mejorTexto(tecnicasDe(cat, practica)).map(r => r.tecnica));
  const unica = unicos(conIso.filter(r => r.practica === practica).map(r => r.tecnica));
  const ts = tecnicas.length ? tecnicas : unica.length === 1 ? unica : [''];
  return ts.map(tecnica => ({ practica, tecnica }));
}
const NO_PRACTICA_RAIZ = [...NO_PRACTICA];

/**
 * Prácticas sugeridas para toda la solicitud, sin repetir. Una práctica sin técnica no se agrega si ya está con alguna técnica.
 * Devuelve [{practica, tecnica, destino, origen: ['Equipo 1: ...']}] y la lista de lo declarado que no se reconoció.
 */
export function sugerirPracticas(cat, datos) {
  const asignadas = [], sinReconocer = [];
  for (const d of declarados(datos)) {
    const etiqueta = `${d.lista === 'equipos' ? 'Equipo' : 'Fuente'} ${d.i + 1}: ${d.textos.join(' · ')}`;
    let sug = sugerirElemento(cat, d.textos);
    // «Instalación y mantenimiento» + tipo de equipo: también la práctica del equipo (solo si es inequívoca),
    // para la licencia de Mantenimiento: «INSTALACIÓN Y MANTENIMIENTO (RADIODIAGNÓSTICO MÉDICO: …)»
    const esMant = s => /instalacion y mantenimiento/.test(norm(s.practica));
    if (sug.length && sug.every(esMant)) {
      const resto = d.textos.filter(t => !/mantenimiento/.test(norm(t)));
      if (resto.length) sug = [...sug, ...sugerirElemento(cat, resto).filter(s => !esMant(s))];
    }
    if (!sug.length && d.lista === 'fuentes') sug = sugerirFuente(cat, d.textos);
    if (!sug.length) { sinReconocer.push(etiqueta); continue; }
    for (const s of sug) {
      let a = asignadas.find(x => x.practica === s.practica && x.tecnica === s.tecnica);
      if (!a) { a = { practica: s.practica, tecnica: s.tecnica, destino: destinoPorDefecto(cat, s.practica, s.tecnica), origen: [] }; asignadas.push(a); }
      if (!a.origen.some(o => o.lista === d.lista && o.i === d.i)) a.origen.push({ lista: d.lista, i: d.i, etiqueta });
    }
  }
  // sin técnica y la misma práctica ya tiene técnica: se une a la primera con técnica
  const res = asignadas.filter(a => a.tecnica || !asignadas.some(b => b.practica === a.practica && b.tecnica));
  for (const a of asignadas) {
    if (res.includes(a)) continue;
    const b = res.find(x => x.practica === a.practica);
    for (const o of a.origen) if (!b.origen.some(x => x.lista === o.lista && x.i === o.i)) b.origen.push(o);
  }
  const orden = a => cat.findIndex(r => r.practica === a.practica && (!a.tecnica || r.tecnica === a.tecnica));
  res.sort((a, b) => orden(a) - orden(b));
  return { asignadas: res, sinReconocer };
}

// ----------------------------------------------------------------------------- sin prácticas declaradas
// Muchas solicitudes no declaran prácticas (o escriben algo que no se reconoce). Los técnicos deducen la práctica de la
// formación del solicitante (decisión 2026-12-16): especialista en Imagenología -> Radiodiagnóstico Médico, ortopedia ->
// Radiología Intervencionista, etc. Es solo una sugerencia: el técnico la confirma o la cambia.
const PRACTICA_POR_FORMACION = [
  [/imagenolog|diagnostico por imagen|radiolog(?!ia intervencion)|radiodiagnost|radiotecnolog/, 'radiodiagnostico medico', ['gen']],
  [/odontolog|dentist|estomatolog|endodon|ortodon|periodon|maxilofacial|cirugia oral/, 'radiodiagnostico odontologico', ['gen']],
  [/veterinari|zootecn/, 'radiodiagnostico veterinario', ['gen']],
  [/traumatolog|ortoped|cardiolog|hemodinam|electrofisiolog|radiologia intervencion|neurocirug|cirugia vascular|angiolog/, 'radiologia intervencionista', ['gen']],
  [/medicina nuclear/, 'medicina nuclear', ['abi', 'sel']],
  [/radioterap|radio-?oncolog/, 'radioterapia', ['gen', 'sel']],
];
// Equipos que nombran los documentos (correos, certificados) y la práctica/técnica del catálogo que les corresponde.
const PRACTICA_POR_EQUIPO = [
  [/densimetro|troxler|medidor(es)? nuclear|medidor(es)? de (densidad|humedad)|humedad y densidad/, 'medidores nucleares', 'portatiles'],
  [/gammagraf/, 'radiografia industrial', 'gammagrafia industrial'],
  [/perfilaje|registro(s)? de pozos/, 'perfilaje de pozos', ''],
  [/fluorescencia (de|por) rayos x|\bxrf\b/, 'tecnicas analiticas', 'fluorescencia por rayos x'],
  [/difraccion de rayos x|\bxrd\b/, 'tecnicas analiticas', 'difraccion de rayos x'],
];
/**
 * Prácticas sugeridas cuando la solicitud no declara ninguna reconocible.
 * formacion: [{texto, etiqueta}] (especialidad, títulos); textos: [{texto, etiqueta, fuentes}] (correos y certificados:
 * se buscan menciones literales de una práctica del catálogo y equipos conocidos; «fuentes» = menciona radioisótopos).
 * Devuelve asignaciones como sugerirPracticas, con origen {lista: 'formacion'|'correo', i, etiqueta, pide: [filas]}.
 */
export function sugerirPorFormacion(cat, formacion = [], textos = []) {
  const practicas = [...new Set(cat.map(r => r.practica).filter(Boolean))];
  const res = [];
  const agregar = (practica, origen, tecnica = '') => {
    let a = res.find(x => x.practica === practica);
    if (!a) { a = { practica, tecnica, destino: '', origen: [] }; res.push(a); }
    if (!a.tecnica && tecnica) a.tecnica = tecnica;
    if (!a.origen.some(o => o.etiqueta === origen.etiqueta)) a.origen.push(origen);
  };
  formacion.forEach((f, i) => {
    const t = norm(f.texto || '');
    for (const [re, objetivo, pide] of PRACTICA_POR_FORMACION) {
      const p = re.test(t) && practicas.find(x => norm(x) === objetivo);
      if (p) agregar(p, { lista: 'formacion', i, etiqueta: f.etiqueta, pide });
    }
  });
  textos.forEach((x, i) => {
    const t = ` ${norm(x.texto || '').replace(/\s+/g, ' ')} `;
    for (const p of practicas) {
      const n = norm(p);
      if (n.length < 8 || /mantenimiento|transporte|dosimetria|gestion de desechos|control de calidad/.test(n)) continue;
      if (t.includes(` ${n} `) || t.includes(` ${n},`) || t.includes(` ${n}.`)) agregar(p, { lista: 'correo', i, etiqueta: x.etiqueta, pide: x.fuentes ? ['sel', 'abi'] : ['gen'] });
    }
    for (const [re, objetivo, tec] of PRACTICA_POR_EQUIPO) {
      const p = re.test(t) && practicas.find(y => norm(y) === objetivo);
      if (!p) continue;
      const r = tec && cat.find(y => y.practica === p && norm(y.tecnica) === tec);
      agregar(p, { lista: 'correo', i, etiqueta: x.etiqueta, ...(r ? {} : { pide: x.fuentes ? ['sel', 'abi'] : ['gen'] }) }, r?.tecnica || '');
    }
  });
  for (const a of res) a.destino = destinoPorDefecto(cat, a.practica, a.tecnica);
  return res;
}

// ----------------------------------------------------------------------------- lo que va en la licencia
// Prácticas que en la licencia van SIN técnica (decisión 2026-12-15 y licencias emitidas: «RADIODIAGNÓSTICO MÉDICO»).
// Las demás llevan la técnica elegida entre paréntesis, como en las licencias emitidas:
// «MEDIDORES NUCLEARES (PORTÁTILES)», «TÉCNICAS ANALÍTICAS (FLUORESCENCIA POR RAYOS X)».
export const PRACTICAS_SIN_TECNICA = [/radiodiagnostico/, /radiologia intervencionista/];
const tecnicaEnLicencia = t => String(t).replace(/\s*\(([^()]*)\)\s*$/, ': $1').trim(); // «Fluoroscopía (Control de carga)» -> «Fluoroscopía: Control de carga»
/** ¿La práctica lleva su técnica en la licencia? (radiodiagnóstico y radiología intervencionista no) */
export const llevaTecnica = practica => !PRACTICAS_SIN_TECNICA.some(re => re.test(norm(practica)));
/**
 * Texto de la práctica en la licencia (ver PRACTICAS_SIN_TECNICA). Con «ocultar» va sin técnica: el técnico lo decide
 * cuando el texto no alcanza en el espacio del formato (la técnica sigue asignada para los requisitos).
 */
export const nombreEnLicencia = (practica, tecnicas = [], ocultar = false) => {
  const ts = tecnicas.filter(t => norm(t) !== norm(practica));
  const sin = ocultar || !llevaTecnica(practica);
  // cada técnica en su línea, como en las licencias emitidas: «MEDIDORES NUCLEARES\n(PORTÁTILES)»
  return mayus(sin || !ts.length ? practica : `${practica}\n${ts.map(t => `(${tecnicaEnLicencia(t)})`).join('\n')}`);
};
// Abreviaturas de las prácticas en la licencia de Mantenimiento (licencias emitidas y plantilla: «RO: …, RM: …, RXS: …»).
// Las que no están en la lista se abrevian con las iniciales de sus palabras (sin «de», «y», «en»…), si no se repiten.
const ABREVIATURAS = { 'radiodiagnostico medico': 'RM', 'radiodiagnostico odontologico': 'RO', 'radiodiagnostico veterinario': 'RV',
  'radiologia intervencionista': 'RI', 'rayos x de seguridad': 'RXS' };
const PALABRAS_VACIAS = new Set(['de', 'del', 'la', 'las', 'el', 'los', 'y', 'en', 'por', 'para', 'con', 'a']);
export function abreviatura(practica) {
  const n = norm(practica).replace(/\s+/g, ' ').trim();
  if (ABREVIATURAS[n]) return ABREVIATURAS[n];
  const ini = n.split(/[\s,-]+/).filter(w => w && !PALABRAS_VACIAS.has(w)).map(w => w[0]).join('').toUpperCase();
  return ini.length >= 2 ? ini : mayus(practica);
}
const mayus = t => sinTildes(String(t)).toLocaleUpperCase('es');
export const PRACTICA_MANTENIMIENTO = 'INSTALACION Y MANTENIMIENTO';
const esMantenimiento = p => /instalacion y mantenimiento/.test(norm(p));
/**
 * Técnicas de una práctica en la columna «TÉCNICAS» de la licencia: las elegidas; si no se eligió ninguna («Todas / sin
 * precisar»), todas las de la práctica que van en esa fila. Como en el catálogo (mayúsculas/minúsculas), sin tildes.
 */
export const tecnicasEnLicencia = p => (p.tecnicas.length ? p.tecnicas : p.tecnicasFila || []).map(sinTildes).join(', ');
/**
 * Mantenimiento con columna de técnicas: una línea por práctica de los equipos que mantiene, con su abreviatura
 * («RM: Mamografia, Tomografia Computarizada CT»). Dos prácticas con la misma sigla van con el nombre completo.
 */
export function tecnicasMantenimiento(ps) {
  const equipos = ps.filter(p => !esMantenimiento(p.practica));
  const lista = equipos.length ? equipos : ps;
  const usadas = new Map();
  return lista.map(p => {
    let a = esMantenimiento(p.practica) ? '' : abreviatura(p.practica);
    if (a && usadas.has(a) && usadas.get(a) !== p.practica) a = mayus(p.practica);
    if (a) usadas.set(a, p.practica);
    const t = tecnicasEnLicencia(p);
    return a ? `${a}${t ? `: ${t}` : ''}` : t;
  }).filter(Boolean).join('\n');
}
/**
 * Mantenimiento: «INSTALACIÓN Y MANTENIMIENTO» y, entre paréntesis, las prácticas y técnicas de los equipos, una
 * práctica por línea (licencias emitidas). Con «abreviar», cada práctica con su abreviatura (RM, RO…) para que alcancen las técnicas.
 */
export function textoMantenimiento(ps, abreviar = false) {
  const usadas = new Map();
  const nombre = p => {
    if (!abreviar) return mayus(p.practica);
    const a = abreviatura(p.practica);
    if (usadas.has(a) && usadas.get(a) !== p.practica) return mayus(p.practica); // dos prácticas con la misma sigla
    usadas.set(a, p.practica);
    return a;
  };
  return `${PRACTICA_MANTENIMIENTO}\n(${ps.map(p => `${nombre(p)}${p.tecnicas.length ? `: ${p.tecnicas.map(sinTildes).join(', ')}` : ''}`).join(';\n')})`;
}

/**
 * Agrupa las prácticas asignadas por fila de la licencia (una línea por práctica, aunque tenga varias técnicas).
 * Devuelve {gen: [{practica, tecnicas, referencia: {...valores del catálogo}}], sel: [...], abi: [...]}.
 */
export function agrupar(cat, asignadas, datos = null) {
  const g = { gen: [], sel: [], abi: [] };
  for (const a of asignadas || []) {
    if (!a.practica) continue;
    for (const f of destinosDe(a.destino)) {
      let p = g[f].find(x => x.practica === a.practica);
      if (!p) { p = { practica: a.practica, tecnicas: [], origen: [] }; g[f].push(p); }
      if (a.tecnica && !p.tecnicas.includes(a.tecnica)) p.tecnicas.push(a.tecnica);
      if (a.sinTecnica) p.ocultarTecnica = true; // el técnico eligió no imprimir la técnica de esta práctica
      p.origen.push(...(a.origen || []));
    }
  }
  for (const f of Object.keys(g)) {
    // orden alfabético dentro de la fila, como en las licencias emitidas (RADIODIAGNÓSTICO MÉDICO antes que RADIOLOGÍA INTERVENCIONISTA)
    g[f].sort((a, b) => norm(a.practica).localeCompare(norm(b.practica), 'es'));
    for (const p of g[f]) {
      // valores de la PRÁCTICA (sin importar la técnica elegida): sus técnicas que van en esta fila; si ninguna, todas
      const todas = tecnicasDe(cat, p.practica);
      const deFila = todas.filter(r => destinosDe(r.destino).includes(f));
      const filas = deFila.length ? deFila : todas;
      p.tecnicasFila = filas.map(r => r.tecnica);
      if (f === 'gen') {
        const v = filas.map(r => valoresGenerador(r.valores));
        p.referencia = { energia: mayor(v.map(x => x.energia)), ma: mayor(v.map(x => x.ma)) };
      } else {
        const v = filas.map(r => valoresFuente(r.valores));
        // radioisótopo (matriz, «Isótopo + rango»): el que declaró el solicitante para esta práctica (fuentes de la
        // solicitud) con la actividad que da la matriz para su técnica; sin declaración, el de la técnica si es uno solo.
        // Varios en la misma línea separados por «; » (una línea por práctica). Si no se puede decidir, queda vacío y se avisa.
        const elegidas = p.tecnicas.length ? filas.filter(r => p.tecnicas.includes(r.tecnica)) : [];
        const deMatriz = (elegidas.length ? elegidas : filas).flatMap(r => r.isotopos || []);
        p.isotoposMatriz = deMatriz;
        // la matriz no da radioisótopo para la técnica (p. ej. Monitoreo radiológico): la columna queda XXXXXXXX
        p.sinIsotopo = !deMatriz.length && (elegidas.length ? elegidas : filas).some(r => Array.isArray(r.isotopos));
        const declarados = unicos(p.origen.filter(o => o.lista === 'fuentes').flatMap(o => radioisotoposEn(datos?.fuentes?.[o.i]?.nombre)));
        // con el nombre de la matriz («Tecnecio-99» -> «Mo/Tc-99m»), igual que la opción del menú de la página
        const conRango = iso => { const m = deMatriz.find(x => mismoIsotopo(iso, x.isotopo)); return m ? `${m.isotopo}${m.actividad ? `: ${m.actividad}` : ''}` : iso; };
        const unicosMatriz = unicos(deMatriz.map(x => `${x.isotopo}: ${x.actividad}`.replace(/: $/, '')));
        const radioisotopo = p.sinIsotopo ? '' : declarados.length ? declarados.map(conRango).join('; ')
          : unicosMatriz.length === 1 ? unicosMatriz[0]
            : deMatriz.length ? '' : unicos(v.flatMap(x => x.radioisotopo.split('\n'))).join(', ');
        p.referencia = { radioisotopo, actividad: unicos(v.flatMap(x => x.actividad.split('\n'))).join(', ') };
      }
    }
  }
  return g;
}

// Columnas posibles de cada fila; cada plantilla usa las que tiene (mapeo.json): Profesional A y Auxiliar B
// llevan práctica, técnicas y (fuentes) radioisótopo; Mantenimiento, práctica y técnicas (sin radioisótopo desde 2026-12-29);
// OSR, práctica con sus técnicas, radioisótopo y bulto.
// bulto: «TIPO DE BULTO / CATEGORÍA DE BULTO» de la OSR (solo prácticas de transporte e importación; si no, XXXXXXXX).
export const CAMPOS_FILA = { gen: ['practica', 'tecnicas', 'energia', 'ma'], sel: ['practica', 'tecnicas', 'radioisotopo', 'actividad', 'bulto'], abi: ['practica', 'tecnicas', 'radioisotopo', 'actividad', 'bulto'] };
/** Prácticas que llevan «tipo de bulto / categoría de bulto» en la OSR (decisión 2026-12-23). */
export const requiereBulto = practica => /transporte|importacion y comercializacion/.test(norm(practica || ''));
/** Tipo o categoría de bulto que declara la solicitud («Categoría del bulto: II AMARILLA»), si la trae. */
export function bultoDeSolicitud(texto) {
  const vs = [...String(texto || '').matchAll(/(?:tipo|categor[ií]a)\s+(?:de(?:l)?\s+)?bultos?\s*[:\-]?\s*([^\n]{2,60})/gi)]
    .map(m => m[1].trim()).filter(v => v && !/^(y|o|\/|categor)/i.test(v));
  return [...new Set(vs)].join('\n');
}
/** OSR (fuentes): la práctica y debajo sus técnicas entre paréntesis, separadas por coma: «MEDIDORES NUCLEARES\n(FIJOS, PORTATILES)». */
export function practicaConTecnicas(p) {
  const ts = (p.tecnicas.length ? p.tecnicas : p.tecnicasFila || []).filter(t => norm(t) !== norm(p.practica));
  return mayus(p.ocultarTecnica || !ts.length ? p.practica : `${p.practica}\n(${ts.join(', ')})`);
}

/**
 * Valores por defecto de cada fila (prácticas y valores del catálogo, unidos con salto de línea).
 * opciones.tecnicasAparte: la plantilla tiene columna «TÉCNICAS» (Profesional A, Auxiliar B, Mantenimiento): la práctica va
 * sola, en mayúsculas, y sus técnicas en otra columna, una línea por práctica. Sin ella (OSR) la técnica va entre paréntesis
 * debajo de la práctica, como antes.
 * opciones.cabe(fila, texto): ¿cabe el texto de la práctica en su celda? (Mantenimiento sin columna de técnicas: nombres
 * completos si caben; si no, abreviaturas).
 * Todo sin tildes, como la licencia impresa.
 */
export function valoresPorDefecto(grupos, tipo, opciones = {}) {
  const res = {};
  for (const [f, campos] of Object.entries(CAMPOS_FILA)) {
    // cada fila según su plantilla: técnicas en columna aparte (Profesional A, Auxiliar B, Mantenimiento, generadores de la
    // OSR) o entre paréntesis debajo de la práctica (fuentes de la OSR)
    const aparte = typeof opciones.tecnicasAparte === 'function' ? !!opciones.tecnicasAparte(f) : !!opciones.tecnicasAparte;
    const ps = grupos[f];
    res[f] = {};
    if (String(tipo) === TIPO_MANTENIMIENTO && ps.length) { // todo lo que mantiene en un bloque y los valores mayores
      if (aparte) {
        res[f].practica = PRACTICA_MANTENIMIENTO;
        res[f].tecnicas = tecnicasMantenimiento(ps);
      } else {
        const completo = textoMantenimiento(ps);
        res[f].practica = !opciones.cabe || opciones.cabe(f, completo) ? completo : textoMantenimiento(ps, true);
        res[f].tecnicas = '';
      }
      for (const c of campos.slice(2)) {
        const v = ps.map(p => p.referencia[c] || '').filter(Boolean);
        res[f][c] = c === 'energia' || c === 'ma' ? mayor(v) : unicos(v.flatMap(x => x.split(/\s*[,\n]\s*/))).join(', ');
      }
    } else {
      for (const c of campos) {
        if (c === 'practica') res[f][c] = ps.map(p => (aparte ? mayus(p.practica) : f === 'gen' ? nombreEnLicencia(p.practica, p.tecnicas, p.ocultarTecnica) : practicaConTecnicas(p))).join('\n');
        else if (c === 'tecnicas') res[f][c] = aparte ? ps.map(tecnicasEnLicencia).join('\n') : '';
        // tipo de bulto: el de la solicitud si lo trae (si no, lo escribe el técnico); sin transporte/importación queda XXXXXXXX
        else if (c === 'bulto') res[f][c] = ps.some(p => requiereBulto(p.practica)) ? String(opciones.bulto || '') : '';
        else {
          const v = ps.map(p => p.referencia[c] || '');
          // kV y mA: un solo valor por fila, el mayor de sus prácticas (como en las licencias emitidas);
          // radioisótopos y actividades: una línea por práctica
          if (c === 'energia' || c === 'ma') res[f][c] = mayor(v);
          else res[f][c] = v.some(Boolean) ? v.join('\n').replace(/\n+$/, '') : '';
        }
      }
    }
    for (const c of Object.keys(res[f])) res[f][c] = sinTildes(res[f][c]);
  }
  res.todas = { practica: unicos(['gen', 'sel', 'abi'].flatMap(f => grupos[f].map(p => nombreEnLicencia(p.practica, p.tecnicas, p.ocultarTecnica)))).join('\n') };
  return res;
}

/**
 * Requisitos según el catálogo: {clave: {valor: 'Sí'|'No'|'Sin información'|'', por: [técnicas]}}.
 * Sin técnica elegida se usa la práctica: si todas sus técnicas dicen lo mismo, ese valor; si no, 'Sin información'.
 */
export function requisitos(cat, asignadas, tipo) {
  const grupos = [];
  for (const a of asignadas || []) {
    if (!a.practica) continue;
    const r = a.tecnica && filaCatalogo(cat, a.practica, a.tecnica);
    grupos.push(r ? { nombre: `${a.practica} – ${a.tecnica}`, filas: [r] } : { nombre: a.practica, filas: tecnicasDe(cat, a.practica) });
  }
  const res = {};
  // de la matriz: certificados médico y psicológico, curso básico de generadores / fuentes y examen específico
  for (const k of ['medico', 'psicologico', 'generadores', 'fuentes', 'examen_especifico']) {
    const valores = grupos.map(g => {
      const vs = unicos(g.filas.map(r => r.req[k] || '?'));
      return { nombre: g.nombre, v: vs.length === 1 && vs[0] !== '?' ? vs[0] : 'Sin información' };
    });
    const si = valores.filter(x => x.v === 'Sí');
    const segunCategoria = valores.filter(x => x.v === 'Categorías 1 y 2');
    res[k] = si.length ? { valor: 'Sí', por: si.map(x => x.nombre) }
      // «Aplica (Categorías 1 y 2)»: servicios para todas las categorías; depende de las fuentes o equipos con que trabaje
      : segunCategoria.length ? { valor: 'Sin información', por: segunCategoria.map(x => x.nombre),
        nota: 'la matriz lo exige solo si trabaja con fuentes o equipos de categoría 1 o 2: verifique' }
        : valores.some(x => x.v === 'Sin información') ? { valor: 'Sin información', por: [] }
          : valores.length ? { valor: 'No', por: [] } : { valor: '', por: [] };
  }
  // desde la 2da renovación el curso de generadores / fuentes puede reemplazarse por el examen (matriz, columna «EXÁMENES»)
  for (const k of ['generadores', 'fuentes']) {
    const filasK = grupos.flatMap(g => g.filas).filter(r => r.req[k] === 'Sí');
    res[k].examen = filasK.length > 0 && filasK.every(r => r.examen2da?.[k]);
  }
  // el certificado médico se exige en toda licencia (formatos de requisitos, punto 2)
  if (!res.medico.valor) res.medico = { valor: 'Sí', por: [] };
  // reglas de la Dirección para lo que el catálogo no trae
  const nombres = unicos((asignadas || []).map(a => a.practica).filter(Boolean));
  const con = lista => nombres.filter(p => lista.some(re => re.test(norm(p))));
  const mant = String(tipo) === TIPO_MANTENIMIENTO;
  if (mant && res.examen_especifico.valor !== 'Sí') res.examen_especifico = { valor: 'Sí', por: ['Licencia de instalación y mantenimiento'] };
  const cap = con(PRACTICAS_CAPACITACION);
  res.capacitacion = cap.length || mant ? { valor: 'Sí', por: mant && !cap.length ? ['Licencia de instalación y mantenimiento'] : cap }
    : { valor: 'Depende del título', por: [] };
  const lab = String(tipo) === TIPO_ESPECIALISTA ? con(PRACTICAS_LABORAL) : [];
  res.laboral = lab.length ? { valor: 'Sí', por: lab.map(p => `${p} (médico especialista)`) }
    : String(tipo) === TIPO_ESPECIALISTA && !nombres.length ? { valor: 'Sin información', por: [] } : { valor: 'No', por: [] };
  return res;
}

export const SIN_PRACTICA = 'XXXXXXXX';
/** Variables para el mapeo: {gen_practica}, {gen_tecnicas}, {gen_energia}, {gen_ma}, {sel_...}, {abi_...} y {practicas} (todas). */
export function variablesPracticas(filas) {
  const v = {};
  for (const [f, campos] of Object.entries(CAMPOS_FILA)) {
    const sinPracticas = !String(filas?.[f]?.practica ?? '').trim();
    // fila sin prácticas: XXXXXXXX en todas sus columnas (algunas plantillas traen texto de ejemplo; decisión 2026-12-14)
    // sin tildes, como toda la licencia impresa. Una columna sin dato también lleva XXXXXXXX: si no, quedaría el texto de
    // ejemplo de la plantilla (p. ej. «Braquiterapia», «Ir 192» en la Profesional A)
    for (const c of campos) v[`${f}_${c}`] = sinPracticas ? SIN_PRACTICA : sinTildes(String(filas?.[f]?.[c] ?? '').trim()) || SIN_PRACTICA;
  }
  v.practicas = filas?.todas && 'practica' in filas.todas ? sinTildes(String(filas.todas.practica ?? '').trim())
    : unicos(['gen', 'sel', 'abi'].flatMap(f => (v[`${f}_practica`] === SIN_PRACTICA ? '' : v[`${f}_practica`]).split('\n').map(s => s.trim()))).join('\n');
  if (!v.practicas) v.practicas = SIN_PRACTICA;
  return v;
}
