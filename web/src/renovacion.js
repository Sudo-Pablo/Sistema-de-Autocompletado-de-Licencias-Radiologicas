// Renovación de licencias (2026-12-21): la solicitud de renovación de GOB.EC («017Z-…») trae el número de renovación y
// el código; el expediente trae además la ÚLTIMA LICENCIA EMITIDA, de donde salen el código (se conserva), el número de
// la renovación anterior y el tipo de licencia (no cambia al renovar). Todo es ayuda para el técnico: avisos, nunca bloqueos.
// No depende del navegador (se prueba en Node).
import { norm } from './extractor.js';

export const TRAMITES = { primera: 'Primera vez', renovacion: 'Renovación' };

/** Tipo de trámite según la solicitud: 'renovacion' | 'primera' | 'actualizacion' | '' (no se reconoce). */
export function tramiteDeSolicitud(datos = {}, texto = '') {
  const t = norm(`${datos.tramite || ''}\n${String(texto || '').slice(0, 600)}`);
  if (/renovacion de (la )?licencia/.test(t)) return 'renovacion';
  if (/actualizacion de (la )?licencia/.test(t)) return 'actualizacion';
  if (/emision de (la )?licencia/.test(t)) return 'primera';
  return '';
}

// Código de la licencia: «C-2012», «G-4344», «Q-2256» (letra de la oficina, guion, número)
const CODIGO = /\b([A-Z]{1,3})\s?[-–]\s?(\d{2,6})\b/;
// radioisótopos que aparecen en las licencias («I-131», «TC-99», «CS-137»): no son códigos. Los códigos de las oficinas
// (C-, G-, Q- con 3 o más dígitos: «C-2012») sí lo son aunque «C» sea el carbono.
const SIMBOLOS = new Set('H C N O F NA P K CR MN FE CO NI CU ZN GA GE SE BR KR RB SR Y ZR MO TC PD AG CD IN SN SB I XE CS BA CE PM SM EU GD TB HO ER YB LU W RE IR AU TL PB BI PO RA AC TH U PU AM CM CF'.split(' '));
const esIsotopo = (letras, num) => SIMBOLOS.has(letras) && !(/^[CGQ]$/.test(letras) && num.length >= 3) && num.length <= 3;
/** ¿Tiene forma de código de licencia? (no una cédula ni «LOA») */
export const codigoValido = c => /^[A-Z]{1,3}-\d{2,6}$/.test(String(c || '').trim());
/** «c - 2012» -> «C-2012»; lo demás, en mayúsculas y sin espacios sobrantes. */
export function normalizarCodigo(c) {
  const s = String(c || '').toUpperCase().replace(/\s+/g, ' ').trim();
  const m = s.match(/^([A-Z]{1,3})\s?[-–]\s?(\d{2,6})$/);
  return m ? `${m[1]}-${m[2]}` : s;
}

/** ¿El texto es una licencia ocupacional (o autorización de OSR) ya emitida? */
export function esLicenciaEmitida(texto) {
  const t = norm(String(texto || '')).replace(/\s+/g, ' ');
  if (/solicitud no\.\s*\S+\s+\d{4}-\d{2}-\d{2}/.test(t)) return false; // la solicitud de GOB.EC nombra la licencia, pero no lo es
  const titulo = /licencia ocupacional|autorizacion de oficial|de seguridad radiologica-(profesional|auxiliar)/.test(t);
  const campos = [/codigo licencia|licencia n[°º o]|autorizacion n[°º o]/, /renovacion n[°º o]/, /expedicion|emision:/, /expiracion/,
    /el portador de esta (licencia|autorizacion)/].filter(re => re.test(t)).length;
  return (titulo && campos >= 2) || campos >= 4;
}

/** Tipo de licencia que dice el documento: '1'…'5' o null. */
export function tipoDeLicencia(texto) {
  const t = norm(String(texto || '')).replace(/\s+/g, ' ');
  if (/autorizacion de oficial|oficial de seguridad radiologica/.test(t)) return '5';
  if (/auxiliar[- ]?b\b|seguridad radiologica-auxiliar|licencia ocupacional auxiliar/.test(t)) return '3';
  if (/estudios especiales|puede trabajar dentro/.test(t)) return '2';
  if (/instalacion y mantenimiento|mantenimiento/.test(t) && /instituciones de trabajo/.test(t)) return '4';
  if (/profesional[- ]?a\b|seguridad radiologica-profesional/.test(t)) return '1';
  return null;
}

const fechaEn = (t, rotulo) => {
  // (el OCR deja signos sueltos entre el rótulo y la fecha: «EXPEDICIÓN: — 9/3/2022»)
  const m = t.match(new RegExp(`${rotulo}[^0-9a-z]{0,8}(\\d{1,2})\\s*[/.-]\\s*(\\d{1,2})\\s*[/.-]\\s*(\\d{4})`));
  return m ? `${m[1].padStart(2, '0')}/${m[2].padStart(2, '0')}/${m[3]}` : '';
};
/** Valor de un rótulo en su misma línea («PROFESIÓN: LICENCIADA EN …»); XXXX = vacío. */
const valorDe = (lineas, rotulo) => {
  for (const l of lineas) {
    // al inicio de la línea, o después de otros signos con «:» (el OCR puede dejarlos delante); no «PROFESIONAL-A»
    const m = norm(l).match(new RegExp(`^\\s*${rotulo}(?![a-z])\\s*:?\\s*|[^a-z]${rotulo}\\s*:\\s*`));
    if (!m) continue;
    const v = l.slice(m.index + m[0].length).replace(/\s+/g, ' ').trim();
    return /^x{3,}$/i.test(v) ? '' : v;
  }
  return '';
};

/**
 * Datos de la última licencia emitida: {codigo, cedula, renovacion, tipo, profesion, especialidad, expedicion, expiracion}.
 * Sirve con el texto del PDF y con el leído de un escaneo (OCR: puede faltar algo).
 */
export function leerLicenciaAnterior(texto) {
  const original = String(texto || '');
  const lineas = original.split('\n');
  const t = norm(original).replace(/[ \t]+/g, ' ');
  // código: en la línea del rótulo «CÓDIGO … LICENCIA N°» o en las dos anteriores (el PDF lo pone encima del rótulo).
  // Se revisan todas las apariciones del rótulo: un escaneo puede traer varias lecturas del OCR, unas mejores que otras.
  let codigo = '';
  lineas.forEach((l, i) => {
    if (codigo || !/c[oó]digo|licencia n[°º*o]|autorizaci[oó]n n[°º*o]/i.test(l)) return;
    for (const x of lineas.slice(Math.max(0, i - 2), i + 2)) {
      const m = [...x.toUpperCase().matchAll(new RegExp(CODIGO.source, 'g'))].find(y => !/^(N|NO)$/.test(y[1]) && !esIsotopo(y[1], y[2]));
      if (m) { codigo = `${m[1]}-${m[2]}`; break; }
    }
  });
  if (!codigo) { // sin rótulo reconocible (OCR): el primero con forma de código en la parte de arriba
    // solo la forma de los códigos de las oficinas (C-, G-, Q- y 3 a 5 dígitos): «TC-99» o «I-131» son radioisótopos
    const m = original.slice(0, Math.max(400, original.length * 0.4)).toUpperCase().match(/\b([CGQ])\s?[-–]\s?(\d{3,5})\b/);
    if (m) codigo = `${m[1]}-${m[2]}`;
  }
  if (!codigo) { // formato antiguo: el PDF pone el código al final (cerca de las firmas). Solo la forma de las oficinas
    // (C-, G-, Q- y 3 a 5 dígitos: «Q-1522») y si es uno solo, para no confundirlo con radioisótopos («I-131», «F-18»)
    const ms = [...new Set([...original.toUpperCase().matchAll(/\b([CGQ])\s?[-–]\s?(\d{3,5})\b/g)].map(m => `${m[1]}-${m[2]}`))];
    if (ms.length === 1) codigo = ms[0];
  }
  const ren = t.match(/renovacion\s*n[^0-9a-z]{0,6}(\d{1,2})\b/);
  const ced = t.replace(/(\d)[ .-](?=\d)/g, '$1').match(/cedula\s*:?\s*(\d{10})\b/) || t.match(/(?<!\d)(\d{10})(?!\d)/);
  return {
    codigo,
    cedula: ced?.[1] || '',
    renovacion: ren ? String(+ren[1]) : '',
    tipo: tipoDeLicencia(original),
    profesion: valorDe(lineas, 'profesion'),
    especialidad: valorDe(lineas, 'especialidad'),
    expedicion: fechaEn(t, '(?:expedicion|emision)'),
    expiracion: fechaEn(t, 'expiracion'),
  };
}

/**
 * Avisos naranjas de la renovación (no impiden generar).
 * datos: los de la solicitud (renovacion, codigo, cedula); lic: leerLicenciaAnterior() o null si no se presentó.
 */
export function avisosRenovacion(datos = {}, lic = null, { docsListo = true } = {}) {
  const res = [];
  const n = String(datos.renovacion ?? '').trim();
  if (!n) res.push('N° de renovación: la solicitud no lo indica: escríbalo (el de la última licencia + 1).');
  else if (n === '0') res.push('N° de renovación: está en 0, que corresponde a una licencia de primera vez: verifique.');
  // (que falte el código o que no tenga la forma «C-2012» lo avisa el propio campo: campos.js → REGLAS.codigo)
  const cod = String(datos.codigo ?? '').trim();
  if (!docsListo) return res;
  if (!lic) { res.push('Renovación: no se encontró la última licencia emitida en el expediente: no se pudo comprobar el código ni el número de renovación.'); return res; }
  if (lic.renovacion === '') res.push(`Renovación: no se pudo leer el N° de renovación de la última licencia emitida («${lic.doc?.nombre || 'documento'}»): compruebe que el de la solicitud (${n || 'vacío'}) sea el siguiente.`);
  else if (n && +n !== +lic.renovacion + 1) {
    res.push(`N° de renovación: la solicitud dice ${n}, pero la última licencia emitida es la renovación N° ${lic.renovacion}: correspondería la ${+lic.renovacion + 1}. Verifique.`);
  }
  if (lic.codigo && cod && normalizarCodigo(cod) !== lic.codigo) {
    res.push(`Código N°: «${cod}» no coincide con el de la última licencia emitida («${lic.codigo}»). En la renovación el código se conserva: verifique.`);
  }
  const ced = String(datos.cedula || '').replace(/\D/g, '');
  if (lic.cedula && ced.length === 10 && lic.cedula !== ced) {
    res.push(`Renovación: la cédula de la última licencia emitida (${lic.cedula}) no coincide con la de la solicitud (${ced}): verifique que sea de esta persona.`);
  }
  return res;
}

/**
 * Prácticas y técnicas asignadas que NO figuran en la última licencia emitida: en la renovación el usuario puede
 * agregarlas sin una ampliación previa (decisión 2026-12-23); se avisan para que el técnico lo tenga presente.
 * asignadas: [{practica, tecnica}]; texto: el de la última licencia; llevaTecnica(practica): ¿la licencia imprime la técnica?
 * Devuelve [{practica, tecnica, que: 'practica'|'tecnica'}]. Sin texto legible de la licencia, [].
 */
export function practicasAmpliadas(asignadas, texto, llevaTecnica = () => true) {
  const t = ` ${norm(String(texto || '')).replace(/[^a-z0-9ñ]+/g, ' ')} `;
  if (t.trim().length < 300) return [];
  const palabras = x => norm(String(x || '')).replace(/\([^)]*\)/g, ' ').split(/[^a-z0-9ñ]+/).filter(w => w.length >= 4);
  const esta = x => {
    const ws = palabras(x);
    if (!ws.length) return true;
    if (t.includes(` ${ws.join(' ')} `)) return true;
    return ws.filter(w => t.includes(` ${w}`)).length / ws.length >= 0.75;
  };
  const res = [], vistas = new Set();
  for (const a of asignadas || []) {
    if (!a.practica) continue;
    if (!esta(a.practica)) {
      if (!vistas.has(a.practica)) res.push({ practica: a.practica, tecnica: '', que: 'practica' });
      vistas.add(a.practica);
    } else if (a.tecnica && llevaTecnica(a.practica) && norm(a.tecnica) !== norm(a.practica) && !esta(a.tecnica)) {
      res.push({ practica: a.practica, tecnica: a.tecnica, que: 'tecnica' });
    }
  }
  return res;
}
