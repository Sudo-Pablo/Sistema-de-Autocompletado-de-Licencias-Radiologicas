// Reglas de los campos editables: qué caracteres se permiten, avisos de formato y datos de apoyo (provincias, tildes).
import { norm } from './extractor.js';

// ----------------------------------------------------------------------------- provincias y cantones del Ecuador
// Cantones (221) y, entre los cantones, algunas cabeceras cantonales de nombre distinto que la gente suele escribir.
export const PROVINCIAS = {
  'Azuay': ['Cuenca', 'Camilo Ponce Enríquez', 'Chordeleg', 'El Pan', 'Girón', 'Guachapala', 'Gualaceo', 'Nabón', 'Oña', 'Paute', 'Pucará', 'San Fernando', 'Santa Isabel', 'Sevilla de Oro', 'Sígsig'],
  'Bolívar': ['Guaranda', 'Caluma', 'Chillanes', 'Chimbo', 'Echeandía', 'Las Naves', 'San Miguel', 'San José de Chimbo', 'San Miguel de Bolívar'],
  'Cañar': ['Azogues', 'Biblián', 'Cañar', 'Déleg', 'El Tambo', 'La Troncal', 'Suscal'],
  'Carchi': ['Tulcán', 'Bolívar', 'Espejo', 'Mira', 'Montúfar', 'San Pedro de Huaca', 'El Ángel', 'San Gabriel', 'Huaca'],
  'Chimborazo': ['Riobamba', 'Alausí', 'Chambo', 'Chunchi', 'Colta', 'Cumandá', 'Guamote', 'Guano', 'Pallatanga', 'Penipe', 'Villa La Unión'],
  'Cotopaxi': ['Latacunga', 'La Maná', 'Pangua', 'Pujilí', 'Salcedo', 'Saquisilí', 'Sigchos', 'El Corazón', 'San Miguel de Salcedo'],
  'El Oro': ['Machala', 'Arenillas', 'Atahualpa', 'Balsas', 'Chilla', 'El Guabo', 'Huaquillas', 'Las Lajas', 'Marcabelí', 'Pasaje', 'Piñas', 'Portovelo', 'Santa Rosa', 'Zaruma', 'Paccha', 'La Victoria'],
  'Esmeraldas': ['Esmeraldas', 'Atacames', 'Eloy Alfaro', 'Muisne', 'Quinindé', 'Rioverde', 'San Lorenzo', 'Rosa Zárate', 'Valdez', 'Limones'],
  'Galápagos': ['San Cristóbal', 'Isabela', 'Santa Cruz', 'Puerto Baquerizo Moreno', 'Puerto Ayora', 'Puerto Villamil'],
  'Guayas': ['Guayaquil', 'Alfredo Baquerizo Moreno', 'Balao', 'Balzar', 'Colimes', 'Coronel Marcelino Maridueña', 'Daule', 'Durán', 'El Empalme', 'El Triunfo', 'General Antonio Elizalde', 'Isidro Ayora', 'Lomas de Sargentillo', 'Milagro', 'Naranjal', 'Naranjito', 'Nobol', 'Palestina', 'Pedro Carbo', 'Playas', 'Salitre', 'Samborondón', 'Santa Lucía', 'Simón Bolívar', 'San Jacinto de Yaguachi', 'Jujan', 'Bucay', 'Velasco Ibarra', 'Narcisa de Jesús', 'General Villamil', 'Urbina Jado', 'Yaguachi', 'La Puntilla'],
  'Imbabura': ['Ibarra', 'Antonio Ante', 'Cotacachi', 'Otavalo', 'Pimampiro', 'San Miguel de Urcuquí', 'Atuntaqui', 'Urcuquí'],
  'Loja': ['Loja', 'Calvas', 'Catamayo', 'Celica', 'Chaguarpamba', 'Espíndola', 'Gonzanamá', 'Macará', 'Olmedo', 'Paltas', 'Pindal', 'Puyango', 'Quilanga', 'Saraguro', 'Sozoranga', 'Zapotillo', 'Cariamanga', 'Amaluza', 'Catacocha', 'Alamor'],
  'Los Ríos': ['Babahoyo', 'Baba', 'Buena Fe', 'Mocache', 'Montalvo', 'Palenque', 'Puebloviejo', 'Quevedo', 'Quinsaloma', 'Urdaneta', 'Valencia', 'Ventanas', 'Vinces', 'Catarama', 'San Jacinto de Buena Fe'],
  'Manabí': ['Portoviejo', '24 de Mayo', 'Bolívar', 'Chone', 'El Carmen', 'Flavio Alfaro', 'Jama', 'Jaramijó', 'Jipijapa', 'Junín', 'Manta', 'Montecristi', 'Olmedo', 'Paján', 'Pedernales', 'Pichincha', 'Puerto López', 'Rocafuerte', 'San Vicente', 'Santa Ana', 'Sucre', 'Tosagua', 'Calceta', 'Bahía de Caráquez'],
  'Morona Santiago': ['Morona', 'Gualaquiza', 'Huamboya', 'Limón Indanza', 'Logroño', 'Pablo Sexto', 'Palora', 'San Juan Bosco', 'Santiago', 'Sucúa', 'Taisha', 'Tiwintza', 'Macas', 'Méndez', 'General Leónidas Plaza Gutiérrez', 'Santiago de Méndez'],
  'Napo': ['Tena', 'Archidona', 'Carlos Julio Arosemena Tola', 'El Chaco', 'Quijos', 'Baeza'],
  'Orellana': ['Francisco de Orellana', 'Aguarico', 'La Joya de los Sachas', 'Loreto', 'Coca', 'Puerto Francisco de Orellana', 'Nuevo Rocafuerte'],
  'Pastaza': ['Pastaza', 'Arajuno', 'Mera', 'Santa Clara', 'Puyo', 'Shell'],
  'Pichincha': ['Quito', 'Cayambe', 'Mejía', 'Pedro Moncayo', 'Pedro Vicente Maldonado', 'Puerto Quito', 'Rumiñahui', 'San Miguel de los Bancos', 'Sangolquí', 'Machachi', 'Tabacundo'],
  'Santa Elena': ['Santa Elena', 'La Libertad', 'Salinas'],
  'Santo Domingo de los Tsáchilas': ['Santo Domingo', 'La Concordia'],
  'Sucumbíos': ['Lago Agrio', 'Cascales', 'Cuyabeno', 'Gonzalo Pizarro', 'Putumayo', 'Shushufindi', 'Sucumbíos', 'Nueva Loja', 'El Dorado de Cascales', 'Tarapoa', 'Lumbaquí', 'Puerto El Carmen de Putumayo', 'La Bonita'],
  'Tungurahua': ['Ambato', 'Baños de Agua Santa', 'Cevallos', 'Mocha', 'Patate', 'Pelileo', 'Santiago de Píllaro', 'Quero', 'Tisaleo', 'Baños', 'Píllaro', 'San Pedro de Pelileo'],
  'Zamora Chinchipe': ['Zamora', 'Centinela del Cóndor', 'Chinchipe', 'El Pangui', 'Nangaritza', 'Palanda', 'Paquisha', 'Yacuambi', 'Yantzaza', 'Zumbi', 'Zumba', 'Guayzimi', '28 de Mayo'],
};
const orden = (a, b) => a.localeCompare(b, 'es');
for (const k of Object.keys(PROVINCIAS)) PROVINCIAS[k] = [...new Set(PROVINCIAS[k])].sort(orden);
export const NOMBRES_PROVINCIAS = Object.keys(PROVINCIAS).sort(orden);

const clave = s => norm(String(s || '')).replace(/[^a-z0-9ñ]+/g, ' ').trim();
const ALIAS_PROVINCIA = { 'santo domingo': 'Santo Domingo de los Tsáchilas', 'santo domingo de los tsachilas': 'Santo Domingo de los Tsáchilas',
  'galapagos': 'Galápagos', 'morona': 'Morona Santiago', 'zamora': 'Zamora Chinchipe' };

/** Nombre oficial de la provincia (con tildes) o null si no se reconoce. */
export function provinciaOficial(texto) {
  const k = clave(texto).replace(/^provincia (de |del )?/, '');
  if (!k) return null;
  return NOMBRES_PROVINCIAS.find(p => clave(p) === k) || ALIAS_PROVINCIA[k] || null;
}
/** Nombre oficial de la ciudad dentro de la provincia, o null. */
export function ciudadOficial(provincia, texto) {
  const k = clave(texto);
  return (k && PROVINCIAS[provincia]?.find(c => clave(c) === k)) || null;
}
/** Provincia a la que pertenece una ciudad (si es única). */
export function provinciaDeCiudad(texto) {
  const k = clave(texto);
  const p = NOMBRES_PROVINCIAS.filter(pr => PROVINCIAS[pr].some(c => clave(c) === k));
  return p.length === 1 ? p[0] : null;
}

// ----------------------------------------------------------------------------- tildes en el título profesional
// Los PDF de GOB.EC llegan sin tildes. Se reponen con reglas seguras del español y un diccionario de palabras frecuentes.
const PALABRAS = {};
const SIN_TILDE = { Á: 'A', É: 'E', Í: 'I', Ó: 'O', Ú: 'U' };
const sinTilde = w => w.replace(/[ÁÉÍÓÚ]/g, c => SIN_TILDE[c]);
const agregar = (con, formas = ['']) => { for (const f of formas) PALABRAS[sinTilde(con + f)] = con + f; };
// adjetivos/sustantivos en -ICO/-ICA (se generan las 4 formas)
for (const r of ['MÉDIC', 'CLÍNIC', 'QUÍMIC', 'BIOQUÍMIC', 'PETROQUÍMIC', 'FÍSIC', 'RADIOFÍSIC', 'GEOFÍSIC', 'TÉCNIC', 'POLITÉCNIC',
  'ELECTROTÉCNIC', 'ELECTRÓNIC', 'ELÉCTRIC', 'MECÁNIC', 'ELECTROMECÁNIC', 'MECATRÓNIC', 'BIOMÉDIC', 'FARMACÉUTIC', 'INFORMÁTIC',
  'MATEMÁTIC', 'ESTADÍSTIC', 'AERONÁUTIC', 'NÁUTIC', 'METALÚRGIC', 'RADIOLÓGIC', 'TECNOLÓGIC', 'BIOLÓGIC', 'GEOLÓGIC', 'ECOLÓGIC',
  'ONCOLÓGIC', 'ODONTOLÓGIC', 'PSICOLÓGIC', 'PEDIÁTRIC', 'PSIQUIÁTRIC', 'ACADÉMIC', 'PÚBLIC', 'CIENTÍFIC', 'ECONÓMIC', 'QUIRÚRGIC',
  'DIAGNÓSTIC', 'TERAPÉUTIC', 'ANALÍTIC', 'HIDRÁULIC', 'ÓPTIC', 'ACÚSTIC', 'LOGÍSTIC', 'GRÁFIC', 'AUTOMÁTIC', 'DINÁMIC', 'ENERGÉTIC',
  'BÁSIC', 'PRÁCTIC', 'TEÓRIC', 'ARTÍSTIC', 'ATÓMIC', 'NUMÉRIC', 'MAGNÉTIC', 'ULTRASÓNIC', 'MÁXIM', 'MÍNIM', 'ÚNIC', 'CRÍTIC',
  'ESTÉTIC', 'GENÉTIC', 'BIOMÉTRIC', 'SÍSMIC', 'HISTÓRIC', 'ORGÁNIC', 'INORGÁNIC', 'TÓXIC', 'JURÍDIC', 'POLÍTIC', 'TELEMÁTIC',
  'GEOMÁTIC', 'ROBÓTIC', 'MARÍTIM', 'AÉRE']) {
  agregar(r, ['O', 'A', 'OS', 'AS']);
}
for (const w of ['INGENIERÍA', 'ENFERMERÍA', 'MAESTRÍA', 'PEDIATRÍA', 'PSIQUIATRÍA', 'GERIATRÍA', 'CIRUGÍA', 'ENERGÍA', 'MINERÍA',
  'AUDITORÍA', 'PEDAGOGÍA', 'OSTEOPATÍA', 'ANÁLISIS', 'MAGÍSTER', 'MÁSTER', 'PETRÓLEO', 'PETRÓLEOS', 'IMÁGENES', 'MÓVIL',
  'ÁREA', 'ÁREAS', 'AGRÍCOLA', 'CÁNCER', 'TÓRAX', 'DIÉSEL', 'PRÓTESIS', 'ÓRTESIS', 'GÉNERO', 'TRÁNSITO', 'MÉTODO', 'MÉTODOS',
  'ÉNFASIS', 'INGLÉS', 'SEGÚN']) agregar(w);

const VOCAL_TILDE = { A: 'Á', E: 'É', I: 'Í', O: 'Ó', U: 'Ú' };
function tildePalabra(p) {
  if (/[ÁÉÍÓÚ]/.test(p) || p.length < 4) return p;
  if (PALABRAS[p]) return PALABRAS[p];
  let m;
  if ((m = p.match(/^(.{2,})([CSX])ION(ES)?$/))) return m[3] ? p : `${m[1]}${m[2]}IÓN`;           // -CIÓN, -SIÓN, -XIÓN (singular)
  if ((m = p.match(/^(.{2,})(LOG|GRAF|METR|NOM|SOF)IA(S)?$/))) return `${m[1]}${m[2]}ÍA${m[3] || ''}`; // RADIOLOGÍA, TOPOGRAFÍA, OPTOMETRÍA
  if ((m = p.match(/^(.*[^AEIOU]?)([AEIOU])(LOG|GRAF)(O|A|OS|AS)$/)) && m[1].length >= 1) return `${m[1]}${VOCAL_TILDE[m[2]]}${m[3]}${m[4]}`; // TECNÓLOGO, BIÓLOGA, TOPÓGRAFO
  return p;
}
/** Pone en mayúsculas y repone las tildes que faltan en un título profesional. */
export function conTildes(texto) {
  return String(texto || '').toUpperCase().replace(/[\p{L}]+/gu, tildePalabra);
}

// ----------------------------------------------------------------------------- título según el género
// Palabras en -OR que no cambian (adjetivos comparativos: "TÉCNICO SUPERIOR", no "SUPERIORA")
const OR_INVARIABLES = new Set(['SUPERIOR', 'INFERIOR', 'MAYOR', 'MENOR', 'INTERIOR', 'EXTERIOR', 'ANTERIOR', 'POSTERIOR', 'MEJOR', 'PEOR']);
// Palabras en -O que nombran el grado, no a la persona: no cambian
const O_INVARIABLES = new Set(['BACHILLERATO', 'TÍTULO', 'TITULO', 'GRADO', 'POSGRADO', 'POSTGRADO', 'CURSO', 'TERCERO', 'CUARTO']);
// El título se ajusta hasta la primera preposición: "LICENCIADO EN RADIOLOGÍA", "MÉDICO CIRUJANO", "INGENIERO EN ELECTRÓNICA"
const CORTE_TITULO = /^(EN|DE|DEL|CON|PARA|POR|MENCI[OÓ]N|Y|E)$/;
function palabraSegunGenero(p, fem) {
  const doble = p.match(/^(\p{L}+?)(O|OR)?\s*(?:\/|\()\s*(A|ORA)\)?$/u); // TECNÓLOGO/A, LICENCIADO(A), DOCTOR/A
  if (doble) {
    const base = doble[1] + (doble[2] || '');
    return fem ? (base.endsWith('O') ? base.slice(0, -1) + 'A' : base + 'A') : base;
  }
  if (!fem) return p;
  if (O_INVARIABLES.has(p)) return p;                                              // BACHILLERATO no es «BACHILLERATA»
  if (/^\p{L}{3,}O$/u.test(p)) return p.slice(0, -1) + 'A';                    // LICENCIADO → LICENCIADA, MÉDICO → MÉDICA
  if (/^\p{L}{3,}OR$/u.test(p) && !OR_INVARIABLES.has(p)) return p + 'A';        // DOCTOR → DOCTORA, PROFESOR → PROFESORA
  return p;                                                                       // MAGÍSTER, OBSTETRIZ, CIVIL, GENERAL…
}
/**
 * Título profesional con la forma que corresponde al género ("LICENCIADO" → "LICENCIADA" si es Femenino).
 * Solo cambia las palabras antes de la primera preposición; las formas dobles ("TECNÓLOGO/A") se resuelven en ambos géneros.
 * Sin género conocido, el título queda como está.
 */
export function tituloSegunGenero(titulo, genero) {
  const g = clave(genero || '');
  const fem = /^(f|femenino|mujer)$/.test(g), masc = /^(m|masculino|hombre|varon)$/.test(g);
  if (!titulo || (!fem && !masc)) return titulo || '';
  const partes = String(titulo).replace(/\s*\/\s*(A|ORA)\b/g, '/$1').split(/(\s+)/);
  let cortar = false;
  return partes.map(p => {
    if (cortar || /^\s+$/.test(p) || !p) return p;
    if (CORTE_TITULO.test(p)) { cortar = true; return p; }
    const [, palabra, signo] = p.match(/^(.*?)([,;:.]?)$/); // "MÉDICO," también corta
    if (signo) cortar = true;
    return palabraSegunGenero(palabra, fem) + signo;
  }).join('');
}

// ----------------------------------------------------------------------------- validaciones
/** Cédula ecuatoriana: 10 dígitos, provincia 01-24 o 30 y dígito verificador (módulo 10). */
export function avisoCedula(v) {
  if (!v) return 'Falta la cédula.';
  if (!/^\d{10}$/.test(v)) return `La cédula debe tener 10 números (tiene ${v.replace(/\D/g, '').length}).`;
  const prov = +v.slice(0, 2);
  if (!((prov >= 1 && prov <= 24) || prov === 30) || +v[2] > 5) return 'Los primeros dígitos no corresponden a una cédula ecuatoriana.';
  let suma = 0;
  for (let i = 0; i < 9; i++) { let d = +v[i] * (i % 2 ? 1 : 2); if (d > 9) d -= 9; suma += d; }
  if ((10 - (suma % 10)) % 10 !== +v[9]) return 'El dígito verificador no es válido: revise que la cédula esté bien escrita.';
  return '';
}
export function avisoTelefono(v) {
  if (!v) return '';
  const letras = v.match(/[^\d+*#\s-]/g);
  if (letras) return `Contiene caracteres no válidos (${[...new Set(letras)].join(' ')}): solo números y + * #.`;
  const n = v.replace(/\D/g, '').length;
  if (n !== 10) return `El número debe tener 10 dígitos (tiene ${n}).`;
  return '';
}
export function avisoCorreo(v) {
  if (!v) return '';
  if (!/^[A-Za-z0-9._%+'-]+@[A-Za-z0-9-]+(\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}$/.test(v) || /\.\.|^\.|\.@|@-/.test(v)) {
    return 'El correo no tiene una forma válida (nombre@dominio.ec).';
  }
  return '';
}
export function avisoFecha(v) {
  if (!v) return '';
  const m = v.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  if (!m) return 'Complete la fecha como día/mes/año (dd/mm/aaaa).';
  const [d, me, a] = [+m[1], +m[2], +m[3]];
  const f = new Date(a, me - 1, d);
  if (f.getFullYear() !== a || f.getMonth() !== me - 1 || f.getDate() !== d) return 'Esa fecha no existe.';
  const hoy = new Date();
  const edad = (hoy - f) / (365.25 * 864e5);
  if (edad < 16 || edad > 100) return `Revise la fecha: daría una edad de ${Math.floor(edad)} años.`;
  return '';
}
export function avisoRuc(v) {
  if (!v) return '';
  return /^(\d{10}|\d{13})$/.test(v) ? '' : `El RUC debe tener 13 números (tiene ${v.length}).`;
}

/** Fecha del PDF (aaaa-mm-dd, dd/mm/aaaa, ...) a dd/mm/aaaa. Si no se reconoce, la deja igual. */
export function fechaDdMmAaaa(v) {
  const s = String(v || '').trim();
  let m;
  if ((m = s.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})$/))) return `${m[3].padStart(2, '0')}/${m[2].padStart(2, '0')}/${m[1]}`;
  if ((m = s.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})$/))) return `${m[1].padStart(2, '0')}/${m[2].padStart(2, '0')}/${m[3]}`;
  return s;
}
/** Máscara dd/mm/aaaa mientras se escribe: solo números, las barras se ponen solas. */
export function mascaraFecha(v) {
  const d = String(v).replace(/\D/g, '').slice(0, 8);
  return d.slice(0, 2) + (d.length > 2 ? '/' + d.slice(2, 4) : '') + (d.length > 4 ? '/' + d.slice(4) : '');
}
export function generoOficial(v) {
  const k = clave(v);
  if (/^(m|masculino|hombre|varon)$/.test(k)) return 'Masculino';
  if (/^(f|femenino|mujer)$/.test(k)) return 'Femenino';
  return v || '';
}

// ----------------------------------------------------------------------------- tipos de campo
const soloLetrasMayus = v => v.toUpperCase().replace(/[^\p{L} ]/gu, '').replace(/^ +/, '').replace(/ {2,}/g, ' ');
/**
 * filtro: limpia lo que se escribe (null = rechazar la tecla). alSalir: arreglo final al dejar el campo.
 * aviso: texto naranja junto al campo. teclado: teclado numérico en tabletas.
 */
export const REGLAS = {
  cedula: { filtro: v => v.replace(/\D/g, '').slice(0, 10), aviso: avisoCedula, teclado: 'numeric', max: 10 },
  renovacion: { filtro: v => v.replace(/\D/g, '').slice(0, 2), teclado: 'numeric', max: 2 },
  nombres: { filtro: soloLetrasMayus, alSalir: v => v.trim() },
  apellidos: { filtro: soloLetrasMayus, alSalir: v => v.trim() },
  titulo: { filtro: soloLetrasMayus, alSalir: v => conTildes(v.trim()), ayuda: 'Las tildes se agregan solas al salir del campo.' },
  especialidad: { filtro: soloLetrasMayus, alSalir: v => conTildes(v.trim()), ayuda: 'Título de cuarto nivel (maestría, especialidad). Las tildes se agregan solas.' },
  fecha_nacimiento: { filtro: mascaraFecha, aviso: avisoFecha, teclado: 'numeric', marcador: 'dd/mm/aaaa', max: 10 },
  celular: { filtro: v => v.replace(/[^0-9+*#]/g, ''), aviso: avisoTelefono, teclado: 'tel', max: 15 },
  correo: { filtro: v => v.replace(/[^A-Za-z0-9.!#$%&'*+/=?^_`{|}~@-]/g, ''), aviso: avisoCorreo, teclado: 'email' },
  // columnas de "Otras instituciones"
  ruc: { filtro: v => v.replace(/\D/g, '').slice(0, 13), aviso: avisoRuc, teclado: 'numeric', max: 13 },
  practica_inst: { filtro: v => v.toUpperCase().replace(/[^\p{L}\p{N} ]/gu, '').replace(/ {2,}/g, ' '), alSalir: v => v.trim() },
  horas: { filtro: v => { const d = v.replace(/\D/g, '').slice(0, 3); return +d > 168 ? null : d; }, teclado: 'numeric', max: 3,
    ayuda: 'Máximo 168 (horas de una semana).' },
  // filas de prácticas de la licencia (una línea por práctica)
  lic_practica: { filtro: v => v.toLocaleUpperCase('es'), alSalir: lineas(l => l.trim()) },
  lic_energia: { alSalir: lineas(l => (/^\d+(?:[.,]\d+)?$/.test(l.trim()) ? `${l.trim()} kV` : l.trim().replace(/^(\d+(?:[.,]\d+)?)\s*kv$/i, '$1 kV'))),
    ayuda: 'Un número solo se completa con «kV».' },
  // como kV: un número solo se completa con «mA» (decisión del usuario 2026-12-16: la licencia debe decir «1000 mA»)
  lic_ma: { alSalir: lineas(l => { const m = l.trim().match(/^(\d+(?:[.,]\d+)?)\s*(m\s*a(mp)?\.?)?$/i); return m ? `${m[1]} mA` : l.trim(); }),
    ayuda: 'Un número solo se completa con «mA».' },
  lic_texto: { alSalir: lineas(l => l.trim()) },
  fecha_doc: { filtro: mascaraFecha, teclado: 'numeric', marcador: 'dd/mm/aaaa', max: 10 },
};
/** Aplica un arreglo a cada línea y quita las líneas vacías del final. */
function lineas(fn) { return v => v.split('\n').map(fn).join('\n').replace(/\n+$/, ''); }
