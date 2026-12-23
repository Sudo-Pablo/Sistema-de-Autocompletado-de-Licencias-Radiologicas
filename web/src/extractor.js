// Lectura de la solicitud GOB.EC (PDF) -> diccionario de datos.
// Traducción fiel de extractor_pdf.py. Funciona en el navegador y en Node (pruebas).

const _DE = 'áéíóúüñÁÉÍÓÚÜÑ', _A = 'aeiouunAEIOUUN';

/** Minúsculas sin tildes, conservando la longitud del texto (igual que norm() en Python). */
export function norm(s) {
  let r = '';
  for (const ch of String(s)) { const i = _DE.indexOf(ch); r += i >= 0 ? _A[i] : ch; }
  return r.toLowerCase();
}

/**
 * Quita las tildes y la diéresis (á → a, Ü → U) y conserva la ñ y las mayúsculas/minúsculas tal como están.
 * La licencia impresa y los campos del sistema van sin tildes (decisión 2026-12-21); la ñ es una letra, no una tilde.
 */
export function sinTildes(s) {
  if (s == null) return s;
  return String(s).replace(/[ñÑ]/g, c => (c === 'ñ' ? '\u0001' : '\u0002')).normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '').replace(/[´¨]/g, '')
    .replace(/[\u0001\u0002]/g, c => (c === '\u0001' ? 'ñ' : 'Ñ')).normalize('NFC');
}

const IGNORAR = [/^generado por: www\.gob\.ec/, /^actualizaci.n de licencia personal en materia de seguridad$/,
  /^renovaci.n de licencia personal en materia de seguridad$/, /^solicitud de renovacion de licencia/,
  /^emisi.n de licencia personal/, /^radiol.gica$/, /^solicitud no\./,
  /^si usted deja de laborar/, /^autoridad reguladora$/, /^unicamente se emitiran/,
  /^estudios profesionales llenar/, /^estudios profesionales$/, /^experiencia$/, /^equipo$/,
  /^radioisotopo$/, /^datos del solicitante$/, /^informacion de solicitud del tramite$/,
  /^solicitud de actualizacion de licencia/, /^reingreso de solicitud por cierre de tramite \(/];

const SECCIONES = [[/^1\. datos personales/, 'personal'], [/^2\. institucion de trabajo/, 'inst'],
  [/^otras:?$/, 'otras'], [/^3\. formacion/, 'formacion'], [/^3\.2 cursos/, 'cursos'],
  [/^3\.4 descripcion de sus funciones/, 'funciones'], [/^4\. equipo/, 'equipo'],
  [/^5\. fuente/, 'fuente'], [/^6\. actualizacion a realizar/, 'actualizacion'],
  [/^requisitos:?$/, 'requisitos'], [/^datos para facturacion/, 'facturacion']];

// Rótulos sin ":" (se reconocen por el inicio de la línea). Los más largos primero.
const SIN_DOS_PUNTOS = [
  'tipo de identificacion', 'documento de identificacion', 'nombres y apellidos', 'razon social (empresa)',
  'correo electronico del personal ocupacional que solicitaria el servicio',
  'telefono celular del personal ocupacional que solicitaria el servicio',
  'fecha de nacimiento', 'nacionalidad', 'numero de cedula', 'razon social', '¿trabaja en otra institucion?',
  'descripcion', 'correo electronico', 'telefono', 'identificacion'].sort((a, b) => b.length - a.length);

const CAMPOS = {
  'tramite|tramite': 'tramite', 'tramite|tipo de identificacion': 'tipo_identificacion',
  'tramite|documento de identificacion': 'documento_identificacion',
  'tramite|nombres y apellidos': 'nombres_y_apellidos', 'tramite|razon social (empresa)': 'razon_social_empresa',
  'tramite|correo electronico': 'correo_solicitante', 'tramite|telefono': 'telefono_solicitante',
  'tramite|reingreso de solicitud por cierre de tramite?': 'reingreso',
  'tramite|tipo de licencia': 'tipo_licencia', 'tramite|codigo n°': 'codigo',
  'tramite|n° de renovacion': 'renovacion', 'tramite|numero de renovacion': 'renovacion',
  'personal|genero': 'genero', 'personal|apellidos': 'apellidos', 'personal|nombres': 'nombres',
  'personal|fecha de nacimiento': 'fecha_nacimiento', 'personal|nacionalidad': 'nacionalidad',
  'personal|numero de cedula': 'cedula', 'personal|provincia': 'provincia', 'personal|ciudad': 'ciudad',
  'personal|direccion': 'direccion', 'personal|telefono convencional': 'telefono_convencional',
  'personal|codigo postal': 'codigo_postal',
  'personal|telefono celular del personal ocupacional que solicitaria el servicio': 'celular',
  'personal|correo electronico del personal ocupacional que solicitaria el servicio': 'correo',
  'personal|adjuntar fotografia actualizada': 'foto_archivo',
  'inst|numero de ruc': 'inst_ruc', 'inst|razon social': 'inst_razon_social', 'inst|tipo': 'inst_tipo',
  'inst|provincia': 'inst_provincia', 'inst|ciudad': 'inst_ciudad', 'inst|telefono': 'inst_telefono',
  'inst|direccion': 'inst_direccion', 'inst|correo electronico': 'inst_correo',
  'inst|practica (area donde trabaja)': 'inst_practica', 'inst|horas de trabajo por semana': 'inst_horas',
  'inst|¿trabaja en otra institucion?': 'trabaja_otra_institucion',
  'formacion|institucion educativa': 'institucion_educativa', 'formacion|titulo obtenido': 'titulo',
  'formacion|n° registro senescyt': 'registro_senescyt',
  'experiencia|area de trabajo': 'experiencia_area', 'experiencia|tiempo (meses)': 'experiencia_meses',
  'funciones|funciones': 'funciones', 'actualizacion|descripcion': 'descripcion_actualizacion',
  'facturacion|numero de ruc / cedula': 'fact_ruc_cedula',
  'facturacion|razon social / nombres completos': 'fact_razon_social', 'facturacion|direccion': 'fact_direccion',
  'facturacion|telefono': 'fact_telefono', 'facturacion|correo electronico': 'fact_correo',
};

const LISTAS = { // sección -> [nombre lista, rótulo que inicia un elemento nuevo, renombres]
  formacion: ['estudios', 'institucion educativa', { 'institucion educativa': 'institucion', 'titulo obtenido': 'titulo', 'n° registro senescyt': 'registro' }],
  otras: ['otras_instituciones', 'ruc', { 'nombre o razon social': 'razon_social', 'e-mail': 'correo',
    'practica (area donde trabaja)': 'practica', 'horas de trabajo por semana': 'horas' }],
  cursos: ['cursos', 'nombre evento', { 'nombre evento': 'nombre', 'fecha realizada': 'fecha', 'duracion (horas)': 'duracion_horas' }],
  equipo: ['equipos', 'practica', { 'energia maxima/potencial': 'energia', 'ma. maximo': 'ma_maximo', 'tecnica (equipo)': 'tecnica' }],
  fuente: ['fuentes', 'nombre de la fuente radiactiva', { 'nombre de la fuente radiactiva': 'nombre', 'actividad maxima (bq - ci)': 'actividad' }],
};
const MULTILINEA = new Set(['tramite', 'direccion', 'inst_direccion', 'inst_razon_social', 'razon_social', 'nombre', 'tecnica',
  'funciones', 'descripcion_actualizacion', 'correo', 'fact_direccion', 'fact_razon_social', 'titulo']);
const ARCHIVO = /^(.+?\.(?:jpe?g|png|pdf|bmp|gif))\s*([\d.,]+\s*[KMG]?B)?$/i;

// \W de Python 3 (Unicode): todo lo que no sea letra, número o "_"
const NO_PALABRA = /[^\p{L}\p{N}_]+/gu;
const aClave = s => s.replace(NO_PALABRA, '_').replace(/^_+|_+$/g, '');
const _clave = lbl => lbl.replace(/\s+/g, ' ').replace(/[\s:]+$/, '').trim();

/** Devuelve [rótulo_normalizado, valor] o null si la línea no tiene rótulo. */
function _dividir(linea) {
  const n = norm(linea);
  let m = linea.match(/^([^:@\d]{2,90}?)\s*::?\s*(.*)$/u);
  if (m) return [_clave(norm(m[1])), m[2].trim()];
  for (const p of SIN_DOS_PUNTOS) {
    if (n.startsWith(p) && (n.length === p.length || ' :'.includes(n[p.length]))) {
      return [p, linea.slice(p.length).replace(/^[ :]+/, '').trim()];
    }
  }
  m = linea.match(/^([^:]{2,90}?)\s*::?\s*(.*)$/u);
  if (m && !/^https?$/i.test(m[1].trim())) return [_clave(norm(m[1])), m[2].trim()];
  return null;
}

/** Interpreta el texto completo del PDF (igual que extraer_texto() en Python). */
export function extraerTexto(texto) {
  const d = { otras_instituciones: [], cursos: [], equipos: [], fuentes: [], estudios: [], requisitos_archivos: [], ajustes: [] };
  const ms = texto.match(/Solicitud No\.\s*(\S+)\s+(\d{4}-\d{2}-\d{2})/);
  if (ms) { d.solicitud_no = ms[1]; d.fecha_solicitud = ms[2]; }
  let seccion = 'tramite', ultimo = null; // ultimo = [objeto destino, clave]
  for (const bruta of texto.split(/\r\n|\r|\n/)) {
    const linea = bruta.trim();
    if (!linea) continue;
    const n = norm(linea);
    if (IGNORAR.some(p => p.test(n))) continue;
    const sec = (SECCIONES.find(([p]) => p.test(n)) || [])[1];
    if (sec) {
      seccion = sec; ultimo = null;
      if (sec === 'funciones') { d.funciones = ''; ultimo = [d, 'funciones']; }
      continue;
    }
    if (seccion === 'cursos' && /^(area de trabajo|tiempo \(meses\))/.test(n)) seccion = 'experiencia';
    if (seccion === 'requisitos') {
      const a = linea.match(ARCHIVO);
      if (a) d.requisitos_archivos.push(a[1].trim());
      continue;
    }
    if (ultimo && ultimo[1] === 'foto_archivo' && !ultimo[0][ultimo[1]]) {
      const a = linea.match(ARCHIVO);
      ultimo[0].foto_archivo = a ? a[1].trim() : linea;
      ultimo = null;
      continue;
    }
    const partes = (ultimo && ultimo[1] === 'funciones') ? null : _dividir(linea);
    if (partes === null) {
      if (ultimo && (MULTILINEA.has(ultimo[1]) || !ultimo[0][ultimo[1]])) {
        const [dest, k] = ultimo;
        dest[k] = ((dest[k] || '') + ' ' + linea).trim();
      }
      continue;
    }
    const lbl = partes[0];
    const val = partes[1].replace(/:+$/, '').trim();
    if (LISTAS[seccion]) {
      const [nombre, inicio, ren] = LISTAS[seccion];
      if (lbl === inicio || !d[nombre].length) d[nombre].push({});
      const k = ren[lbl] || aClave(lbl);
      d[nombre][d[nombre].length - 1][k] = val;
      ultimo = [d[nombre][d[nombre].length - 1], k];
      continue;
    }
    const k = CAMPOS[seccion + '|' + lbl] || seccion + '_' + aClave(lbl);
    d[k] = val;
    ultimo = [d, k];
  }
  if ('tipo_identificacion' in d) d.tipo_identificacion = d.tipo_identificacion.replace(/\s*\(\d+\)$/, '');
  if (d.foto_archivo) d.foto_archivo = limpiarNombreArchivo(d.foto_archivo);
  separarTitulos(d);
  completarNombres(d);
  return d;
}

/**
 * A veces en "1. Datos Personales" el solicitante escribe solo parte del nombre (p. ej. Nombres: "Hevelyn"), pero arriba,
 * en "Nombres y apellidos" del trámite, GOB.EC trae el nombre completo en orden APELLIDOS NOMBRES. Si la cédula es la misma
 * y las palabras coinciden, se agregan las que faltan (se conservan las ya escritas, con sus tildes y Ñ).
 * Lo hecho queda en d.ajustes para avisar al técnico.
 */
function completarNombres(d) {
  d.ajustes = d.ajustes || [];
  const completo = String(d.nombres_y_apellidos || '').trim();
  if (!completo || /^\{?vac[ií]o\}?$/i.test(completo)) return;
  if (d.documento_identificacion && d.cedula && String(d.documento_identificacion).trim() !== String(d.cedula).trim()) return;
  const palabras = t => String(t || '').trim().split(/\s+/).filter(Boolean);
  const clave = t => norm(t).replace(/[^a-z0-9]/g, '');
  const todo = palabras(completo), ap = palabras(d.apellidos), no = palabras(d.nombres);
  const empiezaCon = (lista, inicio) => inicio.every((w, i) => lista[i] !== undefined && clave(lista[i]) === clave(w));
  for (let j = 1; j < todo.length; j++) {
    const pre = todo.slice(0, j), post = todo.slice(j);
    if (!empiezaCon(pre, ap) || !empiezaCon(post, no)) continue;
    if (pre.length === ap.length && post.length === no.length) return; // ya estaba completo
    const antes = `${d.apellidos || ''} / ${d.nombres || ''}`.trim();
    if (pre.length > ap.length) d.apellidos = [...ap, ...pre.slice(ap.length)].join(' ');
    if (post.length > no.length) d.nombres = [...no, ...post.slice(no.length)].join(' ');
    d.ajustes.push(`Nombres completados con «Nombres y apellidos» de la solicitud (en Datos Personales decía: ${antes}). Verifíquelos.`);
    return;
  }
}

// Títulos de cuarto nivel (posgrado): van como especialidad, no como profesión.
const CUARTO_NIVEL = /^(magister|master|maestr|especialista|especializacion|diploma(do)? superior|doctorado|ph\.? ?d|doctora? en ciencias|doctora? \(?ph)/;
export const esCuartoNivel = titulo => CUARTO_NIVEL.test(norm(String(titulo || '')).trim());

/**
 * En "3.1 Estudios Profesionales" puede haber varios títulos. Profesión = primer título de tercer nivel;
 * especialidad = primer título de cuarto nivel (los demás quedan en d.titulos_cuarto_nivel para elegir).
 */
function separarTitulos(d) {
  const estudios = (d.estudios || []).filter(e => String(e.titulo || '').trim());
  const tercero = estudios.filter(e => !esCuartoNivel(e.titulo));
  const cuarto = estudios.filter(e => esCuartoNivel(e.titulo));
  const prof = tercero[0] || estudios[0];
  if (prof) {
    d.institucion_educativa = prof.institucion || '';
    d.titulo = prof.titulo;
    d.registro_senescyt = prof.registro || '';
  }
  d.titulos_tercer_nivel = tercero.map(e => e.titulo);
  d.titulos_cuarto_nivel = cuarto.map(e => e.titulo);
  d.especialidad = cuarto[0]?.titulo || '';
}

/** Quita el ícono de adjunto (carácter de uso privado) y el tamaño ("57.67 KB") que GOB.EC pone junto al nombre. */
export function limpiarNombreArchivo(s) {
  return String(s).replace(/[\uE000-\uF8FF]/g, '').replace(/\s*[\d.,]+\s*[KMG]?B$/i, '').trim();
}

/**
 * Rearma el texto de una página a partir de los fragmentos de pdf.js, por renglones
 * (como extract_text() de pdfplumber: agrupa por altura y separa palabras con un espacio).
 */
export function textoDePagina(items) {
  const frag = items.filter(it => it.str !== undefined && it.str !== '')
    .map(it => ({ s: it.str, x: it.transform[4], y: it.transform[5], w: it.width,
                  h: Math.abs(it.transform[3]) || it.height || 10 }));
  frag.sort((a, b) => b.y - a.y || a.x - b.x);
  const lineas = [];
  for (const f of frag) {
    const l = lineas.length ? lineas[lineas.length - 1] : null;
    if (l && Math.abs(l.y - f.y) <= 3) l.f.push(f); else lineas.push({ y: f.y, f: [f] });
  }
  return lineas.map(l => {
    l.f.sort((a, b) => a.x - b.x);
    let t = '', fin = null;
    for (const f of l.f) {
      if (fin !== null && f.x - fin > 3) t += ' '; // misma tolerancia que pdfplumber (x_tolerance=3)
      t += f.s;
      fin = f.x + f.w;
    }
    return t.replace(/\s+/g, ' ').trim();
  }).filter(Boolean).join('\n');
}

/** Lee un PDF (ArrayBuffer/Uint8Array) con pdf.js y devuelve su texto completo. */
export async function textoPdf(pdfjsLib, datos) {
  const tarea = pdfjsLib.getDocument({ data: datos, isEvalSupported: false, useSystemFonts: false, verbosity: 0 }); // sin avisos en la consola
  const doc = await tarea.promise;
  const paginas = [];
  for (let i = 1; i <= doc.numPages; i++) {
    const pag = await doc.getPage(i);
    paginas.push(textoDePagina((await pag.getTextContent()).items));
  }
  await tarea.destroy();
  return paginas.join('\n');
}

export async function extraer(pdfjsLib, datos) {
  return extraerTexto(await textoPdf(pdfjsLib, datos));
}

/** Cédula ecuatoriana válida (provincia 01-24 o 30, tercer dígito < 6, dígito verificador módulo 10). */
export function cedulaValida(c) {
  const s = String(c ?? '').replace(/\D/g, '');
  if (s.length !== 10) return false;
  const prov = +s.slice(0, 2);
  if (!((prov >= 1 && prov <= 24) || prov === 30) || +s[2] >= 6) return false;
  let suma = 0;
  for (let i = 0; i < 9; i++) { let x = +s[i] * (i % 2 ? 1 : 2); if (x > 9) x -= 9; suma += x; }
  return (10 - (suma % 10)) % 10 === +s[9];
}

/** La «@» de un correo leído con OCR suele salir como «Q», «d», «(O», «©»…: se repara cuando el dominio lo deja claro. */
export function repararCorreo(correo) {
  const c = String(correo ?? '').replace(/\s+/g, '');
  if (!c || c.includes('@')) return correo;
  const m = c.match(/^([\w.+-]+?)(?:\(O|\(0|\(@|@\)|©|®|Q|Y|O|d|0|a)((?:gmail|hotmail|yahoo|outlook|live|icloud|msn|protonmail)\.[a-z.]+)$/i)
    || c.match(/^([\w.+-]+?)(?:\(O|\(0|\(@|@\)|©|®)([a-z0-9-]+(?:\.[a-z]{2,})+)$/i);
  return m ? `${m[1]}@${m[2].toLowerCase()}` : correo;
}

/**
 * Solicitud escaneada (el PDF es solo imagen): el texto sale del OCR y puede no tener el formato de GOB.EC.
 * Se usa lo que extraerTexto reconozca y se completa con pistas: cédula válida, número de trámite, fecha y tipo.
 */
export function extraerDeOcr(texto, nombreArchivo = '') {
  const d = extraerTexto(texto);
  const t = String(texto || '');
  if (!cedulaValida(d.cedula)) {
    const c = [...t.replace(/(\d)[ .-](?=\d)/g, '$1').matchAll(/(?<!\d)(\d{10})(?!\d)/g)].map(m => m[1]).find(cedulaValida);
    if (c) d.cedula = c;
  }
  if (!d.solicitud_no) {
    // 017Y: primera vez; 017Z: renovación
    const m = `${t} ${nombreArchivo}`.match(/\b(017[A-Z])\s*-\s*([0-9A-Z]{6})\b/i);
    if (m) d.solicitud_no = `${m[1].toUpperCase()}-${m[2].toUpperCase()}`;
  }
  if (!d.fecha_solicitud) {
    const m = t.match(/\b(20\d{2})[-/](\d{2})[-/](\d{2})\b/) || t.match(/\b(\d{2})[-/](\d{2})[-/](20\d{2})\b/);
    if (m) d.fecha_solicitud = m[1].length === 4 ? `${m[1]}-${m[2]}-${m[3]}` : `${m[3]}-${m[2]}-${m[1]}`;
  }
  for (const k of ['correo', 'inst_correo', 'correo_solicitante', 'fact_correo']) if (d[k]) d[k] = repararCorreo(d[k]);
  if (!d.tipo_licencia) {
    const n = norm(t);
    if (/licencia\s+(ocupacional\s+)?(de\s+)?(seguridad\s+radiologica\s+)?(para\s+)?auxiliar|\bauxiliar\b/.test(n)) d.tipo_licencia = 'Auxiliar';
    else if (/licencia\s+(ocupacional\s+)?(de\s+)?(seguridad\s+radiologica\s+)?(para\s+)?profesional|\bprofesional\b/.test(n)) d.tipo_licencia = 'Profesional';
  }
  return d;
}

/** Campos vacíos o dudosos para que el funcionario los revise (igual que advertencias() en Python). */
export function advertencias(d) {
  const av = [];
  for (const [k, rot] of [['cedula', 'Cédula'], ['apellidos', 'Apellidos'], ['nombres', 'Nombres'],
    ['tipo_licencia', 'Tipo de Licencia'], ['titulo', 'Título obtenido'],
    ['fecha_nacimiento', 'Fecha de nacimiento'], ['correo', 'Correo personal']]) {
    if (!String(d[k] ?? '').trim()) av.push(`Campo vacío: ${rot}`);
  }
  const ced = String(d.cedula ?? '');
  if (ced && !/^\d{10}$/.test(ced)) av.push(`Cédula con formato dudoso: '${ced}'`);
  if (d.documento_identificacion && ced && d.documento_identificacion !== ced) {
    av.push('La cédula de Datos Personales no coincide con el documento del solicitante');
  }
  const f = String(d.fact_ruc_cedula ?? '');
  if (f && !/^(\d{10}|\d{13})$/.test(f)) av.push(`RUC/Cédula de facturación dudoso: '${f}'`);
  (d.otras_instituciones || []).forEach((o, i) => {
    const nom = o.razon_social || `institución ${i + 1}`;
    if (/^[\d\s()+-]{6,}$/.test(o.practica || '')) av.push(`Otra institución '${nom}': la Práctica parece un número de teléfono ('${o.practica}')`);
    if (o.telefono && !/\d/.test(o.telefono)) av.push(`Otra institución '${nom}': Teléfono sin números ('${o.telefono}')`);
    // la provincia de las otras instituciones no se pide en la solicitud, el formulario ni la licencia (2026-12-15)
    if (!o.tipo) av.push(`Otra institución '${nom}': falta 'tipo'`);
  });
  // un equipo declarado como «NA», «NINGUNO»… no es un equipo: no se pide su energía
  const relleno = t => !t || /^(n\.?\s?[ad]\.?|n\/[ad]|no aplica|no|ningun[oa]?|nada|nn|0+|x+|-+)$/i.test(norm(String(t)).trim());
  for (const e of d.equipos || []) if (!(relleno(e.practica) && relleno(e.tecnica)) && !/\d/.test(e.energia || '')) av.push('Equipo sin energía/potencial numérico');
  if (!d.foto_archivo) av.push('El PDF no indica el nombre del archivo de fotografía');
  return av;
}
