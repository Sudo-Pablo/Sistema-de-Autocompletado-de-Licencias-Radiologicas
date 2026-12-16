// Interfaz del navegador. Todo ocurre en este equipo: no hay servidor ni conexión a internet.
import * as pdfjsLib from 'pdfjs-dist/legacy/build/pdf.mjs';
import * as pdfjsWorker from 'pdfjs-dist/legacy/build/pdf.worker.mjs';
import ExcelJS from 'exceljs/dist/exceljs.min.js';
import JSZip from 'jszip';
import { abrirComprimido, EXT_COMPRIMIDO } from './comprimidos.js';
import { planOrdenado, carpetaExpediente } from './ordenado.js';
import { plantillas as PLANTILLAS_B64, mapeo as MAPEO, catalogo as CATALOGO } from 'recursos:datos';
import { extraer, extraerDeOcr, advertencias, norm, esCuartoNivel, textoPdf } from './extractor.js';
import { sugerirTipo, NOMBRES_TIPO } from './tipoLicencia.js';
import { llenar, planificar, variables, tipoDesdePdf, buscarPlantilla, nombreArchivo, planFirmantes } from './llenador.js';
import { sugerirPracticas, agrupar, valoresPorDefecto, requisitos, tecnicasDe, filaCatalogo, destinoPorDefecto,
  practicasDeFila, tecnicasDeFila, destinosDe, FILAS, DESTINOS, REQUISITOS, CAMPOS_FILA, esVacio, llevaTecnica, sugerirPorFormacion } from './practicas.js';
import { cabeEnCelda } from './capacidad.js';
import { leerImagen } from './ocr.js';
import { dibujarVistaPrevia } from './vistaPrevia.js';
import { textoDePagina, caracteresUtiles, titulosDeTabla } from './textoPdf.js';
import { TIPOS_DOC, VIGENCIA_MESES, analizarDocumento, listaDeControl, avisosDocumentos, vigencia, aDate, ddmmaaaa, titulosDatoSeguro,
  empleadorDeLaboral, institucionDeclarada, tituloTercerNivel } from './documentos.js';
import { REGLAS, PROVINCIAS, NOMBRES_PROVINCIAS, provinciaOficial, ciudadOficial, provinciaDeCiudad, conTildes, fechaDdMmAaaa, generoOficial, tituloSegunGenero } from './campos.js';

// pdf.js corre en la misma página (sin "worker" aparte): funciona igual con doble clic (file://) que en la web,
// en Edge, Chrome, Firefox y Safari. Los PDF de GOB.EC son pequeños, así que no se nota.
globalThis.pdfjsWorker = pdfjsWorker;

const libs = { ExcelJS, JSZip };
const $ = id => document.getElementById(id);
const NOMBRES_PLANTILLAS = Object.keys(PLANTILLAS_B64);
const EXT_IMAGEN = /\.(jpe?g|png)$/i;
const FOTO_LADO_MAX = 900; // px: de sobra para imprimir la foto de la licencia y el Excel queda liviano

const ETIQUETAS = {
  cedula: 'Cédula', nombres: 'Nombres', apellidos: 'Apellidos', titulo: 'Título obtenido (profesión)', especialidad: 'Especialidad',
  renovacion: 'N° de renovación', tipo_licencia: 'Tipo de licencia (según el PDF)', codigo: 'Código N°',
  tramite: 'Trámite', genero: 'Género', fecha_nacimiento: 'Fecha de nacimiento', nacionalidad: 'Nacionalidad',
  provincia: 'Provincia', ciudad: 'Ciudad', direccion: 'Dirección', telefono_convencional: 'Teléfono convencional',
  codigo_postal: 'Código postal', celular: 'Celular', correo: 'Correo electrónico personal', foto_archivo: 'Archivo de fotografía',
  inst_ruc: 'RUC de la institución', inst_razon_social: 'Institución de trabajo', inst_tipo: 'Tipo de institución',
  inst_provincia: 'Provincia (institución)', inst_ciudad: 'Ciudad (institución)', inst_telefono: 'Teléfono (institución)',
  inst_direccion: 'Dirección (institución)', inst_correo: 'Correo (institución)', inst_practica: 'Práctica (área donde trabaja)',
  inst_horas: 'Horas de trabajo por semana', trabaja_otra_institucion: '¿Trabaja en otra institución?',
  institucion_educativa: 'Institución educativa', registro_senescyt: 'N° registro SENESCYT',
  experiencia_area: 'Experiencia: área', experiencia_meses: 'Experiencia: meses', funciones: 'Funciones',
  descripcion_actualizacion: 'Descripción de la actualización', tipo_identificacion: 'Tipo de identificación (solicitante)',
  documento_identificacion: 'Documento del solicitante', nombres_y_apellidos: 'Nombres y apellidos (solicitante)',
  razon_social_empresa: 'Razón social (solicitante)', correo_solicitante: 'Correo (solicitante)',
  telefono_solicitante: 'Teléfono (solicitante)', reingreso: 'Reingreso por cierre de trámite',
  fact_ruc_cedula: 'Facturación: RUC / cédula', fact_razon_social: 'Facturación: razón social', fact_direccion: 'Facturación: dirección',
  fact_telefono: 'Facturación: teléfono', fact_correo: 'Facturación: correo',
};
// columnas: clave -> [encabezado, regla de campos.js ('-' = texto libre)]
const LISTAS = {
  equipos: { titulo: 'Equipos generadores de radiación', columnas: { practica: ['Práctica'], tecnica: ['Técnica (equipo)'], energia: ['Energía / potencial máx.'], ma_maximo: ['mA máximo'] } },
  fuentes: { titulo: 'Fuentes radiactivas', columnas: { nombre: ['Fuente (radioisótopo)'], practica: ['Práctica'], actividad: ['Actividad máxima'] } },
  otras_instituciones: { titulo: 'Otras instituciones de trabajo', columnas: { razon_social: ['Nombre o razón social'], ruc: ['RUC', 'ruc'], practica: ['Práctica', 'practica_inst'], horas: ['Horas/semana', 'horas'] } },
};
// Orden en pantalla. Solo se muestran los campos que usa la plantilla del tipo elegido.
const SECCIONES = [
  { titulo: 'Datos personales', campos: ['cedula', 'nombres', 'apellidos', 'genero', 'fecha_nacimiento', 'provincia', 'ciudad', 'direccion', 'celular', 'correo'] },
  { titulo: 'Datos profesionales', campos: ['titulo', 'especialidad'] },
  { titulo: 'Institución de trabajo', campos: ['inst_razon_social'], listas: ['otras_instituciones'] },
  { titulo: 'Prácticas solicitadas', campos: ['renovacion'], practicas: true },
];
const OCULTOS = new Set(['codigo']); // no va en la licencia
const ANCHOS = new Set(['titulo', 'especialidad', 'inst_razon_social', 'direccion', 'correo', 'inst_direccion', 'funciones', 'tramite', 'descripcion_actualizacion']);

const estado = { datos: null, original: null, tipo: '1', foto: null, pdf: '', imagenes: [] };
const cacheHojas = new Map(); // plantilla -> libro (solo lectura: plan de llenado y vista previa)

// ----------------------------------------------------------------------------- utilidades
const b64aBytes = b64 => { const s = atob(b64); const u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i); return u; };
const leerBytes = f => (f.arrayBuffer ? f.arrayBuffer() : new Response(f).arrayBuffer()).then(b => new Uint8Array(b));
const textoValor = v => (v == null ? '' : v instanceof Date ? `${String(v.getUTCDate()).padStart(2, '0')}/${String(v.getUTCMonth() + 1).padStart(2, '0')}/${v.getUTCFullYear()}` : String(v));
const sinExt = n => norm(String(n).replace(/^.*[\\/]/, '').replace(/\.[^.]+$/, '')).trim();
function el(etiqueta, attrs = {}, ...hijos) {
  const e = document.createElement(etiqueta);
  for (const [k, v] of Object.entries(attrs)) {
    if (k === 'class') e.className = v; else if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else if (v !== undefined) e.setAttribute(k, v);
  }
  for (const h of hijos) if (h != null) e.append(h);
  return e;
}
function mensaje(id, texto, clase = '') { const p = $(id); p.textContent = texto; p.className = `estado ${clase}`; }
let temporizador;
const despues = fn => { clearTimeout(temporizador); temporizador = setTimeout(fn, 350); };

function oficina() { return document.querySelector('input[name=oficina]:checked')?.value || ''; }
function guardarPreferencia(k, v) { try { localStorage.setItem(k, v); } catch { /* Safari en modo privado o file:// */ } }
function leerPreferencia(k) { try { return localStorage.getItem(k); } catch { return null; } }

// ----------------------------------------------------------------------------- archivos de entrada
/** Recorre carpetas arrastradas (Edge, Chrome, Firefox y Safari usan webkitGetAsEntry). */
async function archivosDeArrastre(dt) {
  const entradas = [...(dt.items || [])].map(i => i.webkitGetAsEntry?.()).filter(Boolean);
  if (!entradas.length) return [...dt.files];
  const res = [];
  const leerDir = dir => new Promise((ok, mal) => {
    const lector = dir.createReader(), todas = [];
    const lote = () => lector.readEntries(es => (es.length ? (todas.push(...es), lote()) : ok(todas)), mal);
    lote();
  });
  const visitar = async e => {
    if (e.isFile) res.push(await new Promise((ok, mal) => e.file(ok, mal)));
    else if (e.isDirectory) for (const h of await leerDir(e)) await visitar(h);
  };
  for (const e of entradas) await visitar(e);
  return res;
}

/** Nombre para mostrar: con la carpeta o el .zip de donde salió. */
const conRuta = (f, ruta) => { Object.defineProperty(f, 'ruta', { value: ruta }); return f; };
const rutaDe = f => f.ruta || (f.webkitRelativePath ? f.webkitRelativePath.split('/').slice(1).join(' › ') : '') || f.name;

/** Separa PDF e imágenes; las imágenes y los PDF dentro de un .zip o .rar (también anidados) también cuentan. */
async function clasificar(archivos) {
  const pdfs = [], imagenes = [], salida = { archivos: [], avisos: [], sinAbrir: [] }, otros = [];
  const esUtil = n => /\.pdf$/i.test(n) || EXT_IMAGEN.test(n);
  for (const f of archivos) {
    if (f.name.startsWith('.') || f.name.startsWith('~$')) continue;
    if (esUtil(f.name)) salida.archivos.push(f);
    else if (EXT_COMPRIMIDO.test(f.name)) await abrirComprimido(f, await leerBytes(f), salida, { esUtil, conRuta, ruta: rutaDe(f) });
    else {
      if (/\.(7z|tar|gz|tgz|bz2|xz)$/i.test(f.name)) salida.avisos.push(`«${rutaDe(f)}»: este tipo de comprimido no se puede abrir aquí (solo .zip y .rar). Descomprímalo y cargue los archivos.`);
      otros.push(f); // Excel, Word, etc.: no se leen, pero van tal cual al expediente ordenado
    }
  }
  for (const f of salida.archivos) (/\.pdf$/i.test(f.name) ? pdfs : imagenes).push(f);
  return { pdfs, imagenes, avisos: salida.avisos, sinAbrir: [...salida.sinAbrir, ...otros] };
}

/** Elige la foto: la que se llama como indica el PDF; si hay una sola, esa. */
function elegirFoto(imagenes, datos) {
  if (!imagenes.length) return null;
  if (imagenes.length === 1) return imagenes[0];
  const buscado = sinExt(datos.foto_archivo || '');
  return (buscado && imagenes.find(f => sinExt(f.name) === buscado))
    || (buscado && imagenes.find(f => sinExt(f.name).includes(buscado) || buscado.includes(sinExt(f.name))))
    || imagenes[0];
}

/** Aplica la orientación de la cámara (EXIF), reduce el tamaño y la deja en JPEG con fondo blanco. */
async function prepararFoto(archivo) {
  const url = URL.createObjectURL(archivo);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    const esc = Math.min(1, FOTO_LADO_MAX / Math.max(img.naturalWidth, img.naturalHeight));
    const ancho = Math.max(1, Math.round(img.naturalWidth * esc)), alto = Math.max(1, Math.round(img.naturalHeight * esc));
    const lienzo = document.createElement('canvas');
    lienzo.width = ancho; lienzo.height = alto;
    const ctx = lienzo.getContext('2d');
    ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, ancho, alto);
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, 0, 0, ancho, alto);
    const blob = await new Promise((ok, mal) => lienzo.toBlob(b => (b ? ok(b) : mal(new Error('No se pudo convertir la foto'))), 'image/jpeg', 0.9));
    return { datos: await leerBytes(blob), extension: 'jpeg', ancho, alto, url: URL.createObjectURL(blob), nombre: archivo.name };
  } finally {
    URL.revokeObjectURL(url);
  }
}

async function ponerFoto(archivo) {
  // la foto anterior se libera después: la vista previa todavía la muestra hasta redibujarse (si se libera ya,
  // Safari/Brave anotan «Failed to load resource» en la consola)
  const vieja = estado.foto?.url;
  if (vieja) setTimeout(() => URL.revokeObjectURL(vieja), 30_000);
  estado.foto = null;
  estado.archivoFoto = archivo || null; // el archivo original, para el expediente ordenado
  const marco = $('fotoMarco');
  marco.replaceChildren(el('span', {}, 'Sin fotografía'));
  $('quitarFoto').classList.add('oculto');
  if (!archivo) return;
  try {
    estado.foto = await prepararFoto(archivo);
    marco.replaceChildren(el('img', { src: estado.foto.url, alt: `Fotografía: ${archivo.name}` }));
    marco.title = archivo.name;
    $('quitarFoto').classList.remove('oculto');
  } catch {
    marco.replaceChildren(el('span', {}, 'No se pudo leer la foto'));
  }
}

// ----------------------------------------------------------------------------- carga del expediente
async function cargar(archivos) {
  mensaje('estado', 'Leyendo el expediente…');
  try {
    const { pdfs, imagenes, avisos: avisosComprimidos, sinAbrir } = await clasificar(archivos);
    if (!pdfs.length) {
      if (imagenes.length && estado.datos) { await ponerFoto(elegirFoto(imagenes, estado.datos)); actualizar(); mensaje('estado', 'Fotografía actualizada.', 'ok'); return; }
      throw new Error(avisosComprimidos.length ? avisosComprimidos.join(' ') : 'No se encontró ningún PDF. Arrastre el PDF de la solicitud de GOB.EC (y la foto).');
    }
    // Si hay varios PDF se usa el que tiene datos de una solicitud de licencia
    let datos = null, pdf = null;
    for (const f of pdfs) {
      let d;
      try { d = await extraer(pdfjsLib, await leerBytes(f)); } catch { continue; }
      if (d.cedula || d.tipo_licencia) { datos = d; pdf = f; break; }
    }
    // ninguno tiene texto de solicitud: puede ser una solicitud escaneada (solo imagen); se lee con OCR
    let textoOcr = '';
    if (!datos) ({ datos, pdf, textoOcr } = await solicitudEscaneada(pdfs));
    if (!datos) throw new Error('No se encontró la solicitud de licencia de GOB.EC: ningún PDF tiene cédula ni tipo de licencia (tampoco leyendo sus imágenes con OCR).');
    estado.datos = normalizar(datos);
    if (avisosComprimidos.length) estado.datos.ajustes = [...(estado.datos.ajustes || []), ...avisosComprimidos];
    estado.archivoSolicitud = pdf;
    estado.sinAbrir = sinAbrir; // comprimidos que no se pudieron abrir y archivos que no se leen (Excel, Word…): van tal cual al expediente ordenado
    estado.solicitudOcr = !!textoOcr;
    if (textoOcr) estado.textoSolicitud = textoOcr;
    else try { estado.textoSolicitud = await textoPdf(pdfjsLib, await leerBytes(pdf)); } catch { estado.textoSolicitud = ''; }
    estado.pdf = pdf.name + (pdfs.length > 1 ? `  (se usó este de ${pdfs.length} PDF)` : '');
    estado.imagenes = imagenes;
    // tipo de licencia: GOB.EC solo distingue Profesional/Auxiliar; el sistema sugiere el tipo con sus razones
    estado.tipoDetectado = tipoDesdePdf(datos);
    estado.tipoSugerido = sugerirTipo(estado.datos);
    estado.tipo = estado.tipoSugerido.tipo;
    estado.tipoManual = false;   // el técnico no ha cambiado el tipo a mano
    estado.tipoCambiado = null;  // cambio automático después de leer los documentos
    $('tipo').value = estado.tipo;
    // las prácticas después del tipo: en Mantenimiento la licencia las escribe en un solo bloque
    iniciarPracticas(estado.datos);
    estado.original = structuredClone(estado.datos);
    const foto = elegirFoto(imagenes, datos);
    await ponerFoto(foto);
    // los demás archivos (certificados, título, etc.) se leen en segundo plano; el mismo archivo repetido (p. ej. también en un .zip) una sola vez
    const vistos = new Set();
    const otros = [...pdfs.filter(f => f !== pdf), ...imagenes.filter(f => f !== foto)].filter(f => {
      const k = `${f.name}|${f.size}`;
      if (vistos.has(k)) return false;
      vistos.add(k);
      return true;
    });
    analizarDocumentos(otros);
    $('archivoPdf').textContent = `PDF: ${estado.pdf}`;
    $('paso3').classList.remove('oculto');
    $('paso4').classList.remove('oculto');
    $('columnaDerecha').classList.remove('oculto');
    $('disposicion').classList.add('activa'); // recién ahora la página deja lugar a la columna derecha
    mensaje('estado', `Listo: ${[estado.datos.apellidos, estado.datos.nombres].filter(Boolean).join(' ') || 'solicitud leída'}. Revise los datos abajo.`, 'ok');
    mensaje('estadoGenerar', '');
    dibujarCampos();
    actualizar();
    $('paso3').scrollIntoView({ behavior: 'smooth', block: 'start' });
  } catch (e) {
    mensaje('estado', mensajeError(e), 'error');
  }
}

/**
 * Solicitud escaneada: PDF sin texto (o con muy poco). Se prueban primero los que por el nombre parecen la solicitud
 * (017Y-…, «solicitud») y se leen sus páginas con OCR. Sirve aunque el formato no sea exactamente el de GOB.EC: se usa
 * lo que se reconozca y el técnico completa el resto (aviso para verificar todo contra el PDF).
 */
async function solicitudEscaneada(pdfs) {
  const prioridad = f => (/017y-/i.test(f.name) ? 0 : /solicitud|formulario|request/i.test(f.name) ? 1 : 2);
  const candidatos = [...pdfs].sort((a, b) => prioridad(a) - prioridad(b)).slice(0, 3);
  for (const f of candidatos) {
    let tarea;
    try {
      tarea = pdfjsLib.getDocument({ data: await leerBytes(f), verbosity: 0, disableFontFace: true });
      const doc = await tarea.promise;
      const partes = [];
      for (let n = 1; n <= Math.min(doc.numPages, 8); n++) {
        const pagina = await doc.getPage(n);
        const t = await textoDePagina(pagina);
        if (caracteresUtiles(t) >= MIN_CARACTERES) partes.push(t);
        else {
          mensaje('estado', `La solicitud «${f.name}» parece escaneada: leyendo la imagen de la página ${n} de ${doc.numPages}…`);
          partes.push(`${t}\n${await ocrDePagina(pagina)}`);
        }
        pagina.cleanup();
      }
      const texto = partes.join('\n');
      const d = extraerDeOcr(texto, f.name);
      if (d.cedula || d.tipo_licencia || d.solicitud_no) {
        d.ajustes = [...(d.ajustes || []), `La solicitud «${f.name}» es una imagen (escaneada): sus datos se leyeron con OCR y pueden tener errores o faltar. Verifique TODOS los campos contra el PDF («Revisar documento» en la sección Documentos).`];
        return { datos: d, pdf: f, textoOcr: texto };
      }
    } catch { /* se prueba el siguiente */ } finally { tarea?.destroy(); }
  }
  return { datos: null, pdf: null, textoOcr: '' };
}

/** Mensaje de error comprensible; el de archivo no encontrado suele deberse a una ruta demasiado larga en Windows. */
function mensajeError(e) {
  if (e?.name === 'NotFoundError' || e?.name === 'NotReadableError') {
    return 'El navegador no pudo abrir el archivo. Suele pasar cuando la ruta completa (carpetas + nombre del archivo) supera los 260 caracteres que admite Windows. Opciones: mueva la carpeta del expediente a una ubicación más corta (por ejemplo, el Escritorio o C:\\Expedientes), acorte los nombres de las carpetas, o comprímala en un .zip (clic derecho › Enviar a › Carpeta comprimida) y cargue el .zip.';
  }
  return e?.message || String(e);
}

// ----------------------------------------------------------------------------- campos editables
/** Arreglos al leer la solicitud: mayúsculas, tildes del título, fecha dd/mm/aaaa y nombres oficiales de provincia/ciudad. */
function normalizar(d) {
  for (const k of ['nombres', 'apellidos']) if (d[k]) d[k] = String(d[k]).toUpperCase().replace(/\s+/g, ' ').trim();
  if (d.genero) d.genero = generoOficial(d.genero);
  // títulos con tildes y en la forma del género del solicitante (LICENCIADO → LICENCIADA)
  const base = t => conTildes(String(t || '').replace(/\s+/g, ' ').trim());
  const titulo = t => tituloSegunGenero(base(t), d.genero);
  // forma leída del PDF (sin ajustar al género), para rehacerla si el técnico cambia el género
  estado.basesTitulo = { titulo: base(d.titulo), especialidad: base(d.especialidad),
    tercer: (d.titulos_tercer_nivel || []).map(base), cuarto: (d.titulos_cuarto_nivel || []).map(base) };
  estado.generoTitulos = d.genero;
  if (d.titulo) d.titulo = titulo(d.titulo);
  // la solicitud solo trae títulos de cuarto nivel: la profesión NO es la especialidad; se busca en los documentos
  estado.profesionPendiente = !(d.titulos_tercer_nivel || []).length && !!(d.titulos_cuarto_nivel || []).length;
  estado.fuenteProfesion = '';
  if (estado.profesionPendiente || (d.titulo && esCuartoNivel(d.titulo))) { d.titulo = ''; estado.basesTitulo.titulo = ''; estado.profesionPendiente = true; }
  d.especialidad = titulo(d.especialidad);
  d.titulos_tercer_nivel = (d.titulos_tercer_nivel || []).map(titulo);
  d.titulos_cuarto_nivel = (d.titulos_cuarto_nivel || []).map(titulo);
  if (d.fecha_nacimiento) d.fecha_nacimiento = fechaDdMmAaaa(d.fecha_nacimiento);
  // la solicitud de GOB.EC no trae el número de renovación: primera emisión = 0 (como en las licencias emitidas); editable
  if (!String(d.renovacion ?? '').trim()) d.renovacion = '0';
  const prov = provinciaOficial(d.provincia) || (!d.provincia && provinciaDeCiudad(d.ciudad));
  if (prov) {
    d.provincia = prov;
    d.ciudad = ciudadOficial(prov, d.ciudad) || d.ciudad || '';
  }
  return d;
}

/**
 * Al cambiar el género se rehacen profesión y especialidad desde lo leído del PDF, salvo que el técnico las haya escrito a mano.
 * Las sugerencias de títulos también cambian de forma.
 */
function ajustarTitulosAlGenero(d) {
  const antes = estado.generoTitulos, b = estado.basesTitulo || {};
  const todas = [b.titulo, b.especialidad, ...(b.tercer || []), ...(b.cuarto || [])].filter(Boolean);
  for (const k of ['titulo', 'especialidad']) {
    const base = todas.find(t => tituloSegunGenero(t, antes) === d[k]);
    if (base) d[k] = tituloSegunGenero(base, d.genero); // escrito a mano: no se toca
  }
  d.titulos_tercer_nivel = (b.tercer || []).map(t => tituloSegunGenero(t, d.genero));
  d.titulos_cuarto_nivel = (b.cuarto || []).map(t => tituloSegunGenero(t, d.genero));
  estado.generoTitulos = d.genero;
  dibujarCampos();
}

/** Campos del PDF que usa el mapeo del tipo elegido. */
function camposUsados(tipo) {
  const mt = MAPEO.tipos[tipo];
  const usados = new Set(), listas = new Set(), filas = new Set();
  for (const c of mt.columnas || []) {
    for (const [, campo] of String(c.valor).matchAll(/\{([^{}]+)\}/g)) {
      const m = campo.match(/^(equipo|fuente|curso|institucion)(\d+)(?:_(.+))?$/);
      const f = campo.match(/^(gen|sel|abi)_[a-z]+$/);
      if (f) filas.add(f[1]);
      else if (campo === 'practicas') filas.add('todas');
      else if (campo === 'instituciones') { usados.add('inst_razon_social'); listas.add('otras_instituciones'); }
      else if (!m) usados.add(campo);
      else if (m[1] === 'equipo') listas.add('equipos');
      else if (m[1] === 'fuente') listas.add('fuentes');
      else if (m[1] === 'institucion') { usados.add('inst_razon_social'); if (+m[2] > 1) listas.add('otras_instituciones'); }
    }
  }
  usados.delete('tipo_corto');
  for (const k of OCULTOS) usados.delete(k);
  return { usados, listas, filas };
}

let idCampo = 0;
const botonRestablecer = alPulsar => el('button', { type: 'button', class: 'restablecer', title: 'Volver al valor leído de la solicitud',
  'aria-label': 'Restablecer el valor leído de la solicitud', onclick: alPulsar }, '↻');

/**
 * Un campo: entrada (o menú) + botón amarillo para restablecer + aviso naranja.
 * cont/orig: objeto con el valor actual y con el leído de la solicitud (null = fila nueva, sin restablecer).
 */
function crearCampo(k, cont, orig, { etiqueta, regla, opciones, compacto = false, alCambiar, aviso: avisoPropio, error: fnError, nota, maximo, multilinea, vacia = '— Elija —' } = {}) {
  const r = REGLAS[regla ?? k] || {};
  const fnAviso = avisoPropio || r.aviso;
  const id = `campo${++idCampo}`;
  let entrada;
  if (opciones) {
    entrada = el('select', { id, 'data-campo': k });
    const poner = () => {
      const ops = opciones().map(o => (Array.isArray(o) ? o : [o, o])); // [valor, texto]
      const v = cont[k] ?? '';
      const lista = [['', vacia], ...ops];
      if (v && !ops.some(o => o[0] === v)) lista.push([v, `${v} (según la solicitud)`]);
      entrada.replaceChildren(...lista.map(([val, txt]) => el('option', { value: val }, txt)));
      entrada.value = v;
    };
    entrada.poner = poner;
    poner();
    entrada.addEventListener('change', () => { cont[k] = entrada.value; alCambiar?.(); refrescar(); despues(actualizar); });
  } else {
    entrada = multilinea
      ? el('textarea', { id, 'data-campo': k, rows: multilinea, spellcheck: 'false', autocomplete: 'off' })
      : el('input', { id, 'data-campo': k, type: 'text', spellcheck: 'false', autocomplete: 'off', inputmode: r.teclado, placeholder: r.marcador, maxlength: r.max });
    entrada.value = cont[k] ?? '';
    entrada.addEventListener('input', () => {
      if (r.filtro) {
        const pos = entrada.selectionStart ?? entrada.value.length;
        const nuevo = r.filtro(entrada.value);
        if (nuevo === null) entrada.value = cont[k] ?? '';                 // tecla rechazada (p. ej. más de 168 horas)
        else if (nuevo !== entrada.value) {
          const antes = r.filtro(entrada.value.slice(0, pos));
          entrada.value = nuevo;
          const c = Math.min(antes === null ? nuevo.length : antes.length, nuevo.length);
          try { entrada.setSelectionRange(c, c); } catch { /* sin cursor */ }
        }
      }
      cont[k] = entrada.value;
      alCambiar?.();
      refrescar();
      despues(actualizar);
    });
    // 'blur' y no 'change': Safari no avisa 'change' si el valor se reescribió mientras se tecleaba (mayúsculas)
    entrada.addEventListener('blur', () => {
      if (!r.alSalir) return;
      const final = r.alSalir(entrada.value);
      if (final === entrada.value) return;
      entrada.value = final;
      cont[k] = entrada.value;
      alCambiar?.();
      refrescar();
      despues(actualizar);
    });
  }
  const boton = botonRestablecer(() => {
    cont[k] = orig[k] ?? '';
    if (entrada.poner) entrada.poner(); else entrada.value = cont[k];
    alCambiar?.(true);
    refrescar();
    actualizar();
  });
  const aviso = el('small', { class: 'aviso-campo', 'aria-live': 'polite' });
  const error = el('small', { class: 'error-campo', 'aria-live': 'assertive' });
  const contador = maximo ? el('small', { class: 'contador' }) : null;
  const caja = el('div', { class: `campo${compacto ? ' compacto' : ''}` },
    nota ? el('p', { class: 'nota-campo', id: `${id}-nota` }, el('b', {}, 'Nota: '), nota) : null,
    compacto ? null : el('label', { for: id }, etiqueta),
    el('div', { class: 'control' }, entrada, boton),
    error, aviso, contador,
    !compacto && r.ayuda ? el('small', { class: 'ayuda-campo' }, r.ayuda) : null);
  if (nota) entrada.setAttribute('aria-describedby', `${id}-nota`); // los lectores de pantalla leen la nota con el campo
  if (compacto) entrada.setAttribute('aria-label', etiqueta);
  function refrescar() {
    const cambiado = !!orig && String(orig[k] ?? '') !== String(cont[k] ?? '');
    caja.classList.toggle('cambiado', cambiado);
    boton.hidden = !cambiado;
    const texto = fnAviso ? fnAviso(String(cont[k] ?? '')) : '';
    aviso.textContent = texto;
    caja.classList.toggle('con-aviso', !!texto);
    const err = fnError ? fnError(String(cont[k] ?? '')) : '';
    error.textContent = err;
    caja.classList.toggle('con-error', !!err);
    if (contador) {
      const n = String(cont[k] ?? '').length;
      contador.textContent = `${n} / ${maximo} caracteres`;
      contador.classList.toggle('excede', n > maximo);
    }
  }
  caja.refrescar = refrescar;
  caja.entrada = entrada;
  refrescar();
  return caja;
}

const etiquetaDe = k => ETIQUETAS[k] || k;

// Largo máximo por campo (mapeo.json → max_caracteres): por encima, el texto no se puede leer en la licencia impresa.
// Solo se controla en los campos que se imprimen (hoja FORMATO; lo calcula construir.js → en_formato).
const maximoDe = k => {
  const mt = MAPEO.tipos[estado.tipo];
  if (mt?.en_formato && !mt.en_formato.includes(k)) return undefined;
  return mt?.max_caracteres?.[k];
};
// Campos cuyo exceso de largo NO impide generar: la licencia se genera y el técnico ajusta el campo a mano en Excel.
const AJUSTE_MANUAL = new Set(['especialidad']);
const PARTES_NOMBRE = new Set(['apellidos', 'nombres']);
function errorLargo(k, v) {
  if (k === 'titulo' && !String(v ?? '').trim()) {
    return estado.docsListo === false && estado.profesionPendiente
      ? 'Falta la profesión (título de tercer nivel): la solicitud no la trae; se está buscando en los documentos…'
      : 'Falta la profesión (título de tercer nivel): no está en la solicitud ni en los documentos (título, SENESCYT, Dato Seguro). Es obligatorio registrarla.';
  }
  if (PARTES_NOMBRE.has(k)) { // el nombre de la licencia es «apellidos nombres»: el máximo es del conjunto
    const max = maximoDe('nombre_completo');
    const n = [estado.datos.apellidos, estado.datos.nombres].map(x => String(x ?? '').trim()).filter(Boolean).join(' ').length;
    return max && n > max ? `Nombre (apellidos y nombres): el texto es muy extenso para la licencia (${n} caracteres; máximo ${max}). Abrevie un segundo nombre o apellido si corresponde.` : '';
  }
  const max = maximoDe(k);
  if (!max || String(v).length <= max) return '';
  return k === 'especialidad'
    ? `La especialidad es muy extensa para la licencia (${String(v).length} caracteres; máximo ${max}). Se puede generar, pero luego hay que ajustar a mano en Excel las dimensiones de este campo (o abreviarla aquí).`
    : `${etiquetaDe(k)}: el texto es muy extenso para la licencia (${String(v).length} caracteres; máximo ${max}). Abrévielo.`;
}
/** Errores que impiden generar (en rojo). Los avisos naranjas no impiden nada. */
const bloqueos = () => [...new Set((estado.visibles || []).filter(k => !AJUSTE_MANUAL.has(k)).map(k => errorLargo(k, estado.datos[k] ?? '')).filter(Boolean))];
/** Campos que exceden el largo pero dejan generar: [{campo, error}]. */
const ajustesManuales = () => (estado.visibles || []).filter(k => AJUSTE_MANUAL.has(k))
  .map(k => ({ campo: k, error: errorLargo(k, estado.datos[k] ?? '') })).filter(x => x.error);

/** Botones con los títulos encontrados en la solicitud, para cambiar el elegido con un clic. */
function sugerencias(caja, titulos) {
  return el('div', { class: 'sugerencias' }, el('span', {}, 'En la solicitud:'), ...titulos.map(t => el('button', {
    type: 'button', class: 'sugerencia', title: 'Usar este título',
    onclick: () => { caja.entrada.value = t; caja.entrada.dispatchEvent(new Event('input', { bubbles: true })); },
  }, t)));
}

/** Provincia y ciudad: dos menús; la lista de ciudades depende de la provincia elegida. */
function camposProvinciaCiudad() {
  const d = estado.datos, o = estado.original;
  let cajaCiudad;
  const cajaProv = crearCampo('provincia', d, o, {
    etiqueta: etiquetaDe('provincia'), opciones: () => NOMBRES_PROVINCIAS, aviso: () => avisoProvincia(d),
    alCambiar: restablecido => {
      // al cambiar de provincia la ciudad se conserva solo si pertenece a la nueva provincia
      d.ciudad = restablecido ? (o.ciudad ?? '') : (ciudadOficial(d.provincia, d.ciudad) || '');
      cajaCiudad.entrada.poner();
      cajaCiudad.refrescar();
    },
  });
  cajaCiudad = crearCampo('ciudad', d, o, { etiqueta: etiquetaDe('ciudad'), opciones: () => PROVINCIAS[d.provincia] || [], aviso: () => avisoCiudad(d) });
  return [cajaProv, cajaCiudad];
}
const avisoProvincia = d => (!d.provincia ? 'Elija la provincia.' : !PROVINCIAS[d.provincia] ? 'No es una provincia del Ecuador: elíjala de la lista.' : '');
const avisoCiudad = d => (!d.ciudad ? 'Elija la ciudad.'
  : PROVINCIAS[d.provincia] && !PROVINCIAS[d.provincia].includes(d.ciudad) ? `No figura entre los cantones de ${d.provincia}: verifíquela.` : '');

function tablaLista(nombre) {
  const def = LISTAS[nombre];
  const d = estado.datos;
  d[nombre] = d[nombre] || [];
  const orig = estado.original?.[nombre] || [];
  const cols = Object.keys(def.columnas);
  const cuerpo = el('tbody');
  const dibujar = () => {
    cuerpo.replaceChildren(...d[nombre].map((fila, i) => el('tr', {},
      ...cols.map(c => el('td', {}, crearCampo(c, fila, fila._nueva ? null : orig[i] || null,
        { etiqueta: def.columnas[c][0], regla: def.columnas[c][1] || '-', compacto: true }))),
      el('td', {}, el('button', { type: 'button', class: 'enlace', title: 'Quitar esta fila', onclick: () => { d[nombre].splice(i, 1); dibujar(); actualizar(); } }, 'Quitar')))));
  };
  dibujar();
  return el('div', { class: 'lista', 'data-lista': nombre },
    el('h4', {}, def.titulo),
    el('table', {}, el('thead', {}, el('tr', {}, ...cols.map(c => el('th', {}, def.columnas[c][0])), el('th'))), cuerpo),
    d[nombre].length ? null : el('p', { class: 'vacia' }, 'La solicitud no declara ninguna.'),
    el('button', { type: 'button', class: 'enlace', onclick: () => {
      const nueva = Object.fromEntries(cols.map(c => [c, '']));
      Object.defineProperty(nueva, '_nueva', { value: true }); // no se exporta al Excel
      d[nombre].push(nueva); dibujar(); actualizar();
    } }, '+ Agregar fila'));
}

// ----------------------------------------------------------------------------- prácticas (catálogo oficial)
// Lo que escribe el solicitante en GOB.EC es libre: el sistema SUGIERE prácticas del catálogo y el técnico/revisor decide.
let idAsignada = 0;
function iniciarPracticas(d) {
  const { asignadas, sinReconocer } = sugerirPracticas(CATALOGO, d);
  estado.practicasPorFormacion = null;
  d.practicas_asignadas = conFila(asignadas.length ? asignadas : sugerenciaPorFormacion(d));
  d.practicas_sin_reconocer = sinReconocer;
  d.filas_licencia = {};
  recalcularFilas(d);
}
/** Fila de cada práctica sugerida (si el catálogo admite varias, la que corresponda a lo declarado). */
function conFila(asignadas) {
  return asignadas.flatMap(a => {
    let destino = a.destino;
    if (!destino && a.practica) { // práctica con técnicas de varias filas: la que corresponda a lo declarado
      const filas = new Set(tecnicasDe(CATALOGO, a.practica).flatMap(r => destinosDe(r.destino)));
      const pide = (a.origen || []).find(x => x.pide)?.pide || ((a.origen || []).some(x => x.lista === 'equipos') ? ['gen'] : ['sel', 'abi']);
      const ok = pide.filter(x => filas.has(x));
      destino = ok.includes('sel') && ok.includes('abi') && !ok.includes('gen') ? 'sel+abi' : ok[0] || '';
    }
    // «Fuentes selladas y abiertas»: una entrada en cada fila
    return (destino === 'sel+abi' ? ['sel', 'abi'] : [destino]).map(x => ({ ...a, destino: x, id: ++idAsignada }));
  });
}
/**
 * La solicitud no declara prácticas reconocibles: se sugieren por la formación del solicitante (especialidad, títulos y,
 * cuando ya se leyeron los documentos, la profesión de los documentos) y por las prácticas que nombran los correos.
 */
function sugerenciaPorFormacion(d) {
  const formacion = [
    ...(d.especialidad ? [{ texto: d.especialidad, etiqueta: `Especialidad: ${d.especialidad}` }] : []),
    ...(d.titulos_cuarto_nivel || []).filter(t => t !== d.especialidad).map(t => ({ texto: t, etiqueta: `Título: ${t}` })),
    ...[d.titulo, ...(d.titulos_tercer_nivel || [])].filter(Boolean).filter((t, i, l) => l.indexOf(t) === i).map(t => ({ texto: t, etiqueta: `Profesión: ${t}` })),
  ];
  const correos = (estado.documentos || []).filter(x => !['foto', 'solicitud'].includes(x.tipo) && x.texto)
    .map(c => ({ texto: c.texto, etiqueta: `${c.tipo === 'correo' ? 'Correo' : 'Documento'} «${c.nombre}»`, fuentes: /\b(Cs|Co|Am|Ir|Sr|Kr|Ra|Se|Tc|I|F|Ga|Lu|Y|Ni|Cf)\s*-\s*\d{1,3}\b/.test(c.texto || '') }));
  const res = sugerirPorFormacion(CATALOGO, formacion, correos);
  estado.practicasPorFormacion = res.length ? res.map(a => `${a.practica} (${a.origen.map(o => o.etiqueta).join('; ')})`) : null;
  return res;
}
/** Después de leer los documentos: si sigue sin prácticas y el técnico no agregó ninguna, se vuelve a sugerir con lo leído. */
function practicasConDocumentos() {
  const d = estado.datos;
  if ((d.practicas_asignadas || []).length || (estado.original?.practicas_asignadas || []).length) return;
  const nuevas = conFila(sugerenciaPorFormacion(d));
  if (!nuevas.length) return;
  d.practicas_asignadas = nuevas;
  recalcularFilas(d);
  estado.original.practicas_asignadas = structuredClone(d.practicas_asignadas);
  estado.original.filas_licencia = structuredClone(d.filas_licencia);
  redibujarPracticas?.();
  dibujarListaControl();
}

/** Valores de cada fila: los del catálogo, salvo lo que el técnico haya escrito a mano. */
/** Celda de la licencia impresa donde va un campo (tamaño y fuente; ver construir.js). */
const celdaDe = k => MAPEO.tipos[estado.tipo]?.celdas_formato?.[k];
function recalcularFilas(d) {
  const cabe = (f, texto) => { const r = cabeEnCelda(texto, celdaDe(`${f}_practica`)); return !r || r.cabe; };
  const def = valoresPorDefecto(agrupar(CATALOGO, d.practicas_asignadas), estado.tipo, { cabe });
  for (const [f, valores] of Object.entries(def)) {
    const cur = d.filas_licencia[f] = d.filas_licencia[f] || {};
    const ant = cur._def || {};
    for (const [c, v] of Object.entries(valores)) if (cur[c] === undefined || cur[c] === (ant[c] ?? '')) cur[c] = v;
    cur.practica = valores.practica; // la práctica sale siempre de los menús (no se escribe a mano)
    cur._def = valores;
  }
}

const reglaFila = (f, c) => (c === 'practica' ? 'lic_practica' : c === 'energia' ? 'lic_energia' : c === 'ma' ? 'lic_ma' : 'lic_texto');
const ROTULOS_FILA = { practica: 'Práctica (una por línea)', energia: 'Potencial / energía máxima', ma: 'mA máximo', radioisotopo: 'Radioisótopo', actividad: 'Actividad máxima' };
const nombreDestino = dest => (DESTINOS[dest] || 'sin fila elegida').replace(/ \(.*\)$/, '');
const lineasDe = v => Math.max(1, String(v ?? '').split('\n').length);

/** Avisos naranjas de la sección de prácticas (no impiden generar). */
function avisosPracticas(filasVis) {
  const d = estado.datos, res = [];
  const asignadas = d.practicas_asignadas || [];
  for (const e of d.practicas_sin_reconocer || []) res.push(`no se reconoció en el catálogo «${e}»: asígnelo a mano si corresponde.`);
  if (estado.practicasPorFormacion && asignadas.length) res.push(`la solicitud no declara prácticas reconocibles: se sugirió por la formación del solicitante o por lo que dicen sus documentos: ${estado.practicasPorFormacion.join(' · ')}. Verifique.`);
  if (!asignadas.length) res.push('no hay prácticas asignadas: las filas de prácticas quedarán como en la plantilla (XXXXXXXX). Agréguelas si corresponde.');
  for (const a of asignadas) {
    if (!a.practica) { res.push('hay una línea sin práctica elegida: elíjala en el menú o quítela.'); continue; }
    if (!a.destino) res.push(`${a.practica}: el catálogo no indica en qué fila va: agréguela con los menús de la fila que corresponda.`);
    for (const o of a.origen || []) {
      const declarado = o.lista === 'fuentes' ? 'fuente' : 'equipo generador';
      if ((o.lista === 'fuentes' && a.destino === 'gen') || (o.lista === 'equipos' && ['sel', 'abi', 'sel+abi'].includes(a.destino))) {
        res.push(`«${o.etiqueta}» se declaró como ${declarado}, pero en el catálogo corresponde a «${nombreDestino(a.destino)}».`);
      }
    }
  }
  for (const f of ['gen', 'sel', 'abi']) {
    const fila = d.filas_licencia?.[f];
    if (!filasVis.has(f) || !fila?.practica) continue;
    // radioisótopos/actividades: uno por práctica; kV y mA: un solo valor (el mayor), salvo en Mantenimiento (un bloque)
    const n = estado.tipo === '4' ? 1 : new Set(asignadas.filter(a => a.destino === f && a.practica).map(a => a.practica)).size;
    // ¿cabe el texto de la práctica en su celda del formato?
    const r = cabeEnCelda(fila.practica, celdaDe(`${f}_practica`));
    if (r && !r.cabe) {
      res.push(`${FILAS[f]}: el texto de la práctica ocupa unas ${r.lineas} líneas y en el formato caben unas ${r.caben}. `
        + (estado.tipo === '4' ? 'Ya se usan las abreviaturas de las prácticas: revise la vista previa y, si hace falta, ajuste la celda en Excel.'
          : 'Puede quitar la técnica de alguna práctica (casillas «Técnica en la licencia») o ajustar la celda en Excel.'));
    }
    for (const c of CAMPOS_FILA[f].slice(1)) {
      const v = String(fila[c] ?? '').trim();
      if (!v) res.push(`${FILAS[f]}: falta «${ROTULOS_FILA[c]}» (el catálogo aún no tiene el valor): escríbalo.`);
      else if (n > 1 && !['energia', 'ma'].includes(c) && lineasDe(v) !== n) res.push(`${FILAS[f]}: hay ${n} prácticas pero ${lineasDe(v)} línea(s) en «${ROTULOS_FILA[c]}»: escriba un valor por práctica, en el mismo orden.`);
    }
  }
  return res;
}

/** Radioisótopos y actividades que menciona un texto libre (p. ej. un correo de aclaración): «Cs-137, Am-241/Be · 8 mCi, 40 mCi». */
function pistasCorreo(texto) {
  const t = String(texto || '');
  const iso = [...new Set([...t.matchAll(/\b([A-Z][a-z]?)\s*[-–]\s*(\d{1,3})(\s*\/\s*Be)?\b(?!\s*[-/]\s*\d)/g)]
    .filter(m => /^(Cs|Co|Am|Ir|Sr|Kr|Ra|Se|Tc|I|F|Ga|Lu|Y|Ni|Fe|Cd|Ba|Na|Cf|Pu|Pm|Tl|Ge|Bi|Po|C|H|Sm|Ra|U|Th|Yb|Cr|Mo|In|Xe|Rb)$/.test(m[1]))
    .map(m => `${m[1]}-${m[2]}${m[3] ? '/Be' : ''}`))];
  const act = [...new Set([...t.matchAll(/\b(\d+(?:[.,]\d+)?)\s*(mCi|Ci|µCi|uCi|GBq|MBq|TBq|kBq)\b/g)].map(m => `${m[1]} ${m[2]}`))];
  return [iso.join(', '), act.join(', ')].filter(Boolean).join(' · ');
}

let redibujarPracticas = null;
function panelPracticas(filasVis) {
  const caja = el('div', { class: 'practicas' });
  const dibujar = redibujarPracticas = () => caja.replaceChildren(...contenidoPracticas(filasVis, () => { recalcularFilas(estado.datos); dibujar(); dibujarListaControl(); despues(actualizar); }));
  dibujar();
  return caja;
}

function contenidoPracticas(filasVis, cambio) {
  const d = estado.datos, o = estado.original || {};
  const asignadas = d.practicas_asignadas = d.practicas_asignadas || [];
  const grupos = agrupar(CATALOGO, asignadas);
  const res = [];

  // 1) Lo declarado (solo referencia)
  const decl = [
    ...(d.equipos || []).map((e, i) => ({ lista: 'equipos', i, como: 'Equipo generador', texto: [e.practica, e.tecnica], valores: [e.energia, e.ma_maximo && `${e.ma_maximo} mA`.replace(/mA mA$/i, 'mA')] })),
    ...(d.fuentes || []).map((f, i) => ({ lista: 'fuentes', i, como: `Fuente${f.tipo_de_fuente ? ` (${f.tipo_de_fuente.toLowerCase()})` : ''}`, texto: [f.nombre, f.practica], valores: [f.actividad] })),
  ].filter(x => x.texto.some(t => !esVacio(t))); // "NA", "N/A", "0"…: no declaró nada
  const limpio = v => String(v ?? '').trim();
  const asignadoA = (lista, i) => asignadas.filter(a => a.origen?.some(x => x.lista === lista && x.i === i))
    .map(a => `${a.practica}${a.tecnica ? ` – ${a.tecnica}` : ''} → ${nombreDestino(a.destino)}`);
  // licencias que no imprimen valores (p. ej. Especialista: solo el nombre de la práctica): no se muestran ni se piden
  const conValores = ['gen', 'sel', 'abi'].some(f => filasVis.has(f));
  res.push(el('h4', {}, 'Lo que declaró el solicitante'),
    el('p', { class: 'ayuda-campo' }, 'Texto libre de GOB.EC: solo sirve de referencia. Lo que va en la licencia se decide abajo.'),
    decl.length ? el('table', { class: 'declarado' },
      el('thead', {}, el('tr', {}, ...['Declarado como', 'Práctica / técnica / nombre', ...(conValores ? ['Valores'] : []), 'Sugerencia del sistema'].map(t => el('th', {}, t)))),
      el('tbody', {}, ...decl.map(x => {
        const sug = asignadoA(x.lista, x.i);
        return el('tr', {}, el('td', {}, `${x.como} ${x.i + 1}`), el('td', {}, x.texto.filter(t => !esVacio(t)).map(limpio).join(' · ') || '—'),
          conValores ? el('td', {}, x.valores.filter(t => !esVacio(t)).map(limpio).join(' / ') || '—') : null,
          el('td', { class: sug.length ? '' : 'sin-sugerencia' }, sug.length ? sug.join('; ') : 'Sin coincidencia en el catálogo'));
      }))) : el('p', { class: 'vacia' }, 'La solicitud no declara equipos ni fuentes.'));

  // 2) Así quedará en la licencia: por fila, menús de práctica y técnica del catálogo (no se escribe texto libre)
  const bloques = [];
  const nuevaEntrada = f => ({ practica: '', tecnica: '', destino: f === 'todas' ? '' : f, origen: [], id: ++idAsignada });
  for (const f of ['gen', 'sel', 'abi', 'todas']) {
    if (!filasVis.has(f)) continue;
    const cur = d.filas_licencia[f] = d.filas_licencia[f] || {};
    const campos = f === 'todas' ? [] : CAMPOS_FILA[f].slice(1);
    const entradas = asignadas.filter(a => (f === 'todas' ? destinosDe(a.destino).length || (!a.destino && !a.practica) : destinosDe(a.destino).includes(f)));
    const lineas = entradas.map(a => {
      const origA = (o.practicas_asignadas || []).find(x => x.id === a.id) || null;
      const tecnica = crearCampo('tecnica', a, origA, { etiqueta: 'Técnica', compacto: true, vacia: a.practica ? '— Todas / sin precisar —' : '— Elija primero la práctica —',
        opciones: () => (a.practica ? tecnicasDeFila(CATALOGO, a.practica, f) : []),
        alCambiar: () => { if (f === 'todas') a.destino = destinoPorDefecto(CATALOGO, a.practica, a.tecnica) || a.destino; cambio(); } });
      tecnica.entrada.disabled = !a.practica;
      const cat = filaCatalogo(CATALOGO, a.practica, a.tecnica);
      return el('tr', {},
        el('td', {}, crearCampo('practica', a, origA, { etiqueta: 'Práctica', compacto: true, vacia: '— Elija la práctica —',
          opciones: () => practicasDeFila(CATALOGO, f),
          alCambiar: () => {
            const ts = tecnicasDeFila(CATALOGO, a.practica, f);
            a.tecnica = ts.length === 1 ? ts[0] : '';
            if (f === 'todas') { const ds = tecnicasDe(CATALOGO, a.practica).map(r => r.destino).filter(x => destinosDe(x).length); a.destino = destinoPorDefecto(CATALOGO, a.practica, a.tecnica) || ds[0] || ''; }
            cambio();
          } })),
        el('td', {}, tecnica),
        el('td', { class: 'centro' }, cat?.categoria || '—'),
        el('td', { class: 'origen', title: (a.origen || []).map(x => x.etiqueta).join('\n') },
          a.origen?.length ? `Sugerida por: ${a.origen.map(x => x.etiqueta).join(' · ')}` : 'Agregada por el técnico'),
        el('td', {}, el('button', { type: 'button', class: 'enlace', title: 'Quitar esta práctica de la fila',
          onclick: () => { const k = asignadas.indexOf(a); if (k >= 0) asignadas.splice(k, 1); cambio(); } }, 'Quitar')));
    });
    const textoLicencia = String(cur.practica || '').trim();
    const ps = f === 'todas' ? [] : grupos[f];
    const refs = ps.map(p => {
      const vals = tecnicasDe(CATALOGO, p.practica).map(r => r.valores).filter(Boolean);
      const declarados = (p.origen || []).map(x => (x.lista === 'equipos' ? (dd => dd && [dd.energia, dd.ma_maximo].map(limpio).filter(Boolean).join(' / '))(d.equipos?.[x.i])
        : (dd => dd && [dd.nombre, dd.actividad].map(limpio).filter(Boolean).join(': '))(d.fuentes?.[x.i]))).filter(Boolean);
      return el('li', {}, el('b', {}, `${p.practica}: `), `catálogo ${[...new Set(vals)].join(' · ') || 'sin valores todavía'}`,
        declarados.length ? ` — declarado por el solicitante: ${[...new Set(declarados)].join(' · ')}` : '');
    });
    // técnica en la licencia: el técnico puede quitarla si el texto no alcanza en el formato (la técnica sigue asignada)
    const conTecnica = f === 'todas' || estado.tipo === '4' ? [] : ps.filter(p => llevaTecnica(p.practica) && p.tecnicas.some(t => norm(t) !== norm(p.practica)));
    const casillas = conTecnica.length ? el('div', { class: 'tecnica-licencia' }, el('span', { class: 'ayuda-campo' }, 'Técnica en la licencia:'),
      ...conTecnica.map(p => el('label', { class: 'casilla' },
        el('input', { type: 'checkbox', ...(p.ocultarTecnica ? {} : { checked: '' }), onchange: e => {
          for (const a of asignadas) if (a.practica === p.practica && destinosDe(a.destino).includes(f)) a.sinTecnica = !e.target.checked;
          cambio();
        } }), ` ${p.practica}`))) : null;
    bloques.push(el('div', { class: 'fila-licencia', 'data-fila': f },
      el('h5', {}, f === 'todas' ? 'Práctica(s) de la licencia' : FILAS[f]),
      entradas.length ? el('table', { class: 'asignadas' },
        el('thead', {}, el('tr', {}, ...['Práctica', 'Técnica', 'Cat.', 'Origen', ''].map(t => el('th', {}, t)))),
        el('tbody', {}, ...lineas)) : null,
      el('div', { class: 'botones-practicas' },
        el('button', { type: 'button', class: 'enlace', onclick: () => { asignadas.push(nuevaEntrada(f)); cambio(); } }, '+ Agregar práctica')),
      textoLicencia
        ? el('p', { class: 'texto-licencia' }, el('span', {}, 'En la licencia: '), el('b', {}, textoLicencia.split('\n').join(' · ')))
        : el('p', { class: 'ayuda-campo' }, 'Sin prácticas: esta fila queda como XXXXXXXX.'),
      textoLicencia ? casillas : null,
      campos.length && textoLicencia ? el('div', { class: 'grilla-campos' }, ...campos.map(c => {
        const caja = crearCampo(c, cur, cur._def || {}, { etiqueta: ROTULOS_FILA[c], regla: reglaFila(f, c), multilinea: Math.max(lineasDe(cur[c]), ps.length || 1),
          aviso: v => (!v.trim() ? 'Falta el valor máximo de la práctica: escríbalo.' : '') });
        caja.dataset.fila = f;
        return caja;
      })) : null,
      refs.length && textoLicencia ? el('ul', { class: 'referencias' }, ...refs) : null));
  }
  // prácticas sugeridas que no ocupan fila (servicios de apoyo) o cuya fila no se pudo decidir
  const apoyo = asignadas.filter(a => a.practica && a.destino === 'ninguna');
  const sinFila = asignadas.filter(a => a.practica && !a.destino);
  const otras = [...apoyo, ...sinFila].map(a => el('li', {}, `${a.practica}${a.tecnica ? ` – ${a.tecnica}` : ''}: `,
    a.destino === 'ninguna' ? 'servicio de apoyo, no ocupa ninguna fila (queda XXXXXXXX).' : 'el catálogo no indica en qué fila va: agréguela con los menús de la fila que corresponda.',
    ' ', el('button', { type: 'button', class: 'enlace', onclick: () => { asignadas.splice(asignadas.indexOf(a), 1); cambio(); } }, 'Quitar')));
  res.push(el('h4', {}, 'Así quedará en la licencia'),
    el('p', { class: 'nota-campo' }, el('b', {}, 'Nota: '), 'el sistema sugiere las prácticas según lo declarado. Verifique qué solicita realmente el usuario y elija en los menús la práctica y la técnica del catálogo oficial.'),
    el('p', { class: 'ayuda-campo' }, conValores
      ? 'Radiodiagnóstico y radiología intervencionista van sin técnica; las demás prácticas llevan debajo su técnica entre paréntesis (si no alcanza el espacio, puede quitarla con «Técnica en la licencia»). Con varias prácticas en una fila, kV y mA llevan el mayor valor. Los valores máximos salen del catálogo; puede corregirlos y «↻» vuelve al valor del catálogo.'
      : 'Esta licencia lleva solo el nombre de la práctica (sin técnica ni valores de energía, corriente o actividad).'),
    ...bloques,
    otras.length ? el('ul', { class: 'referencias' }, ...otras) : null,
    el('div', { class: 'botones-practicas' },
      el('button', { type: 'button', class: 'enlace', title: 'Descartar los cambios de esta sección y volver a lo que sugirió el sistema',
        onclick: () => { d.practicas_asignadas = structuredClone(o.practicas_asignadas || []); d.filas_licencia = structuredClone(o.filas_licencia || {}); cambio(); } }, '↻ Volver a la sugerencia')));

  // 3) Aclaraciones del solicitante (correos): ayudan a interpretar qué práctica y fuentes pide
  const correos = (estado.documentos || []).filter(x => x.tipo === 'correo');
  if (correos.length) {
    res.push(el('div', { class: 'aclaraciones' }, el('b', {}, 'Aclaraciones del solicitante en el expediente (correos):'),
      ...correos.map(c => {
        const pistas = pistasCorreo(c.texto);
        return el('details', {}, el('summary', {}, `«${c.nombre}»${pistas ? ` — menciona: ${pistas}` : ''}`), el('pre', { class: 'texto-doc' }, c.texto.slice(0, 6000)));
      })));
  }

  // 4) Requisitos
  const req = requisitos(CATALOGO, asignadas, estado.tipo);
  res.push(el('div', { class: 'requisitos' }, el('b', {}, 'Requisitos según el catálogo y los formatos de la Dirección (verifique que estén en el expediente):'),
    el('ul', {}, ...Object.entries(REQUISITOS).map(([k, nombre]) => el('li', {}, `${nombre}: `,
      el('b', { class: `req-${(req[k].valor || 'nada').replace(/\s+/g, '-').toLowerCase()}` }, req[k].valor || '—'),
      req[k].valor === 'Sin información' ? ' (el catálogo no lo indica o falta elegir la técnica)'
        : req[k].valor === 'Sí' && req[k].por?.length && !['medico', 'psicologico', 'generadores', 'fuentes'].includes(k) ? ` (${req[k].por.join(', ')})` : '')))));
  return res.filter(Boolean);
}

function dibujarCampos() {
  const d = estado.datos, o = estado.original;
  const { usados, listas, filas } = camposUsados(estado.tipo);
  const ubicados = new Set();
  const bloques = [];
  for (const s of SECCIONES) {
    const hijos = [];
    for (const k of s.campos || []) {
      if (!usados.has(k)) continue;
      ubicados.add(k);
      if (k === 'ciudad') continue;
      if (k === 'provincia') { ubicados.add('ciudad'); hijos.push(...camposProvinciaCiudad()); continue; }
      const extra = k === 'genero' ? { opciones: () => ['Masculino', 'Femenino'], alCambiar: () => ajustarTitulosAlGenero(d) }
        : k === 'especialidad' ? {
          aviso: v => (v || estado.tipo !== '2' ? '' : 'La solicitud no declara un título de cuarto nivel: verifique si corresponde.'),
          error: v => errorLargo(k, v), maximo: maximoDe(k),
          nota: 'solo se deben agregar especialidades relacionadas con la práctica que solicita el usuario.' }
        : k === 'titulo' ? { aviso: v => (estado.fuenteProfesion && v ? `La solicitud no trae el título de tercer nivel: se tomó de «${estado.fuenteProfesion}». Verifíquelo.` : ''),
          error: v => errorLargo(k, v) }
        : {};
      // largo máximo (mapeo.json → max_caracteres): en rojo, impide generar
      if (maximoDe(k) || (PARTES_NOMBRE.has(k) && maximoDe('nombre_completo'))) {
        extra.error = v => errorLargo(k, v);
        if (maximoDe(k)) extra.maximo = maximoDe(k);
      }
      const caja = crearCampo(k, d, o, { etiqueta: etiquetaDe(k), ...extra });
      if (ANCHOS.has(k)) caja.classList.add('ancho');
      const otros = k === 'titulo' ? d.titulos_tercer_nivel : k === 'especialidad' ? d.titulos_cuarto_nivel : null;
      if (otros?.length > 1 || (k === 'especialidad' && otros?.length && !d.especialidad)) caja.append(sugerencias(caja, otros));
      hijos.push(caja);
    }
    if (s.titulo === 'Datos personales') {   // campos del mapeo que no tienen sección propia
      for (const k of usados) if (!ubicados.has(k) && !SECCIONES.some(x => x.campos?.includes(k))) { ubicados.add(k); hijos.push(crearCampo(k, d, o, { etiqueta: etiquetaDe(k) })); }
    }
    const tablas = (s.listas || []).filter(n => listas.has(n)).map(tablaLista);
    if (s.practicas && filas.size) tablas.push(panelPracticas(filas));
    if (!hijos.length && !tablas.length) continue;
    bloques.push(el('section', { class: 'seccion' }, el('h3', {}, s.titulo),
      hijos.length ? el('div', { class: 'grilla-campos' }, ...hijos) : null, ...tablas));
  }
  $('camposPrincipales').replaceChildren(...bloques);
  $('notaRevisores').textContent = `fechas de emisión, actualización y expiración${usados.has('especialidad') ? '' : ', especialidad'} y firmas. La herramienta no los llena.`;
  estado.visibles = [...ubicados];
  estado.filasVisibles = filas;

  const otros = Object.keys(d).filter(k => (d[k] === null || typeof d[k] !== 'object') && !ubicados.has(k) && !OCULTOS.has(k));
  $('camposOtros').replaceChildren(...otros.map(k => {
    const caja = crearCampo(k, d, o, { etiqueta: etiquetaDe(k), regla: '-' });
    if (ANCHOS.has(k)) caja.classList.add('ancho');
    return caja;
  }));
}

/** Avisos de formato de los campos visibles (los mismos que se ven en naranja junto a cada campo). */
function avisosDeCampos() {
  const d = estado.datos, res = [];
  for (const k of estado.visibles || []) {
    const t = k === 'provincia' ? avisoProvincia(d) : k === 'ciudad' ? avisoCiudad(d)
      : k === 'especialidad' ? (d.especialidad || estado.tipo !== '2' ? '' : 'la solicitud no declara un título de cuarto nivel.')
      : k === 'titulo' && !d.titulos_tercer_nivel?.length && d.titulos_cuarto_nivel?.length ? 'la solicitud solo declara títulos de cuarto nivel.'
      : REGLAS[k]?.aviso?.(String(d[k] ?? ''));
    if (t) res.push(`${etiquetaDe(k)}: ${t}`);
  }
  (d.otras_instituciones || []).forEach((f, i) => { const t = REGLAS.ruc.aviso(String(f.ruc ?? '')); if (t) res.push(`Otra institución ${i + 1}: ${t}`); });
  if (estado.filasVisibles?.size) res.push(...avisosPracticas(estado.filasVisibles).map(a => `Prácticas: ${a}`));
  return res;
}

// ----------------------------------------------------------------------------- documentos del expediente
// Certificados, título, comprobantes…: se leen en segundo plano (texto del PDF; si es escaneo o foto, OCR) para
// decir de qué tipo es cada uno, su fecha y si está vigente a la fecha del trámite. El técnico puede corregir tipo y fecha.
const PAGINAS_TEXTO = 8, PAGINAS_OCR = 3, MIN_CARACTERES = 150, LADO_OCR = 2000;
let turnoDocs = 0;

async function aPng(lienzo) {
  const blob = await new Promise((ok, mal) => lienzo.toBlob(b => (b ? ok(b) : mal(new Error('No se pudo convertir la imagen'))), 'image/png'));
  return leerBytes(blob);
}

/**
 * Escala para el OCR: el lado largo a unos 2000 px (se AMPLÍAN las imágenes pequeñas, hasta 3 veces: el OCR lee mal las
 * letras pequeñas). Las tiras (p. ej. una franja con la fecha) se amplían más para que el texto tenga altura suficiente.
 */
function escalaOcr(ancho, alto) {
  const largo = Math.max(ancho, alto), corto = Math.max(1, Math.min(ancho, alto));
  const tira = largo / corto > 4;
  return Math.min(3, (tira ? 3200 : LADO_OCR) / largo, Math.sqrt(16e6 / (ancho * alto)));
}
/** Escala de grises y contraste (niveles automáticos): ayuda con escaneos claros, sellos y fondos de color. */
function prepararParaOcr(lienzo) {
  const ctx = lienzo.getContext('2d', { willReadFrequently: true });
  const im = ctx.getImageData(0, 0, lienzo.width, lienzo.height), d = im.data;
  const hist = new Uint32Array(256);
  for (let i = 0; i < d.length; i += 4) { const y = (d[i] * 299 + d[i + 1] * 587 + d[i + 2] * 114) / 1000 | 0; d[i] = y; hist[y]++; }
  const total = d.length / 4;
  let bajo = 0, alto = 255;
  for (let a = 0, v = 0; v < 256; v++) { a += hist[v]; if (a > total * 0.01) { bajo = v; break; } }
  for (let a = 0, v = 255; v >= 0; v--) { a += hist[v]; if (a > total * 0.05) { alto = v; break; } }
  const rango = Math.max(40, alto - bajo);
  for (let i = 0; i < d.length; i += 4) {
    const y = Math.max(0, Math.min(255, ((d[i] - bajo) * 255) / rango));
    d[i] = d[i + 1] = d[i + 2] = y;
  }
  ctx.putImageData(im, 0, 0);
}
async function ocrDeLienzo(c) {
  prepararParaOcr(c);
  return leerImagen(await aPng(c));
}
/** Dibuja una página del PDF y la lee con OCR. */
async function ocrDePagina(pagina) {
  const v1 = pagina.getViewport({ scale: 1 });
  const vp = pagina.getViewport({ scale: escalaOcr(v1.width, v1.height) });
  const c = document.createElement('canvas');
  c.width = Math.ceil(vp.width); c.height = Math.ceil(vp.height);
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, c.width, c.height);
  await pagina.render({ canvasContext: ctx, viewport: vp }).promise;
  return ocrDeLienzo(c);
}

/**
 * Texto de un archivo: {texto, lectura: 'texto'|'imagen'|'texto+imagen'|'foto'|'error'}.
 * forzarOcr: lee también con OCR las páginas que tienen texto (p. ej. la fecha está en una imagen dentro del PDF).
 */
async function leerDocumento(f, avance, forzarOcr = false) {
  if (EXT_IMAGEN.test(f.name)) {
    if (/foto/i.test(f.name)) return { texto: '', lectura: 'foto' };
    avance('leyendo la imagen');
    const url = URL.createObjectURL(f);
    try {
      const img = new Image();
      img.src = url;
      await img.decode();
      const esc = escalaOcr(img.naturalWidth, img.naturalHeight);
      const c = document.createElement('canvas');
      c.width = Math.round(img.naturalWidth * esc); c.height = Math.round(img.naturalHeight * esc);
      const ctx = c.getContext('2d');
      ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, c.width, c.height);
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(img, 0, 0, c.width, c.height);
      return { texto: await ocrDeLienzo(c), lectura: 'imagen' };
    } finally { URL.revokeObjectURL(url); }
  }
  const tarea = pdfjsLib.getDocument({ data: await leerBytes(f), verbosity: 0, disableFontFace: true });
  const doc = await tarea.promise;
  try {
    const partes = [];
    const titulosTabla = { tercer: [], cuarto: [] };
    let ocr = 0, conTexto = 0;
    for (let n = 1; n <= Math.min(doc.numPages, PAGINAS_TEXTO); n++) {
      const pagina = await doc.getPage(n);
      let t = await textoDePagina(pagina);
      if (/T[ií]tulos (de )?(Tercer|Cuarto) Nivel/i.test(t)) { // tabla de títulos del Dato Seguro: se lee por columnas
        const x = await titulosDeTabla(pagina);
        titulosTabla.tercer.push(...x.tercer); titulosTabla.cuarto.push(...x.cuarto);
      }
      const util = caracteresUtiles(t) >= MIN_CARACTERES;
      if (util) conTexto++;
      if ((!util || forzarOcr) && ocr < PAGINAS_OCR) {
        // página escaneada o con el contenido en una imagen: se dibuja y se lee con OCR
        ocr++;
        avance(`leyendo la imagen de la página ${n}`);
        t = `${t}\n${await ocrDePagina(pagina)}`;
      }
      partes.push(t);
      pagina.cleanup();
    }
    return { texto: partes.join('\n'), lectura: ocr && conTexto ? 'texto+imagen' : ocr ? 'imagen' : 'texto', titulosTabla };
  } finally { tarea.destroy(); }
}

async function analizarDocumentos(archivos) {
  const yo = ++turnoDocs;
  estado.documentos = [];
  estado.docsListo = false;
  $('bloqueOrdenado').classList.add('oculto');
  dibujarDocumentos();
  for (const [i, f] of archivos.entries()) {
    if (yo !== turnoDocs) return;
    const nombre = rutaDe(f);
    const avance = que => mensaje('estadoDocs', `Leyendo documentos (${i + 1} de ${archivos.length}): «${nombre}», ${que}…`);
    avance('texto');
    let leido;
    try { leido = await leerDocumento(f, avance); } catch (e) {
      leido = { texto: '', lectura: 'error', error: mensajeError(e) };
    }
    if (yo !== turnoDocs) return;
    let doc = analizarDocumento({ nombre, texto: leido.texto, lectura: leido.lectura }, estado.datos);
    // PDF con texto pero sin fecha reconocida: la fecha suele estar en una imagen (franja, sello, escaneo pegado): OCR
    if (leido.lectura === 'texto' && !doc.emision && /\.pdf$/i.test(f.name) && (doc.tipo in VIGENCIA_MESES || doc.tipo === 'capacitacion')) {
      avance('buscando la fecha en las imágenes');
      try {
        const otra = await leerDocumento(f, avance, true);
        if (yo !== turnoDocs) return;
        const doc2 = analizarDocumento({ nombre, texto: otra.texto, lectura: otra.lectura }, estado.datos);
        if (doc2.emision) { doc = doc2; leido = { ...leido, texto: otra.texto, lectura: otra.lectura }; }
      } catch { /* se queda con lo leído */ }
    }
    if (leido.lectura === 'foto') doc.tipo = 'foto';
    doc.id = i + 1;
    Object.defineProperty(doc, 'archivo', { value: f }); // para «Revisar documento» (no se copia con el resto)
    doc.error = leido.error;
    doc.titulosTabla = leido.titulosTabla;
    doc.original = { tipo: doc.tipo, emision: doc.emision };
    estado.documentos.push(doc);
    dibujarDocumentos();
  }
  estado.docsListo = true;
  $('bloqueOrdenado').classList.remove('oculto');
  profesionDeDocumentos();
  practicasConDocumentos();
  estado.tipoSugerido = sugerirTipo(estado.datos, estado.documentos);
  // con todo el expediente leído el tipo sugerido puede cambiar: se aplica si el técnico no eligió el tipo a mano
  // (decisión tentativa 2026-12-16: se puede revertir y dejar solo el aviso)
  if (!estado.tipoManual && estado.tipoSugerido.tipo !== estado.tipo) {
    estado.tipoCambiado = { de: estado.tipo, a: estado.tipoSugerido.tipo };
    estado.tipo = estado.tipoSugerido.tipo;
    $('tipo').value = estado.tipo;
    recalcularFilas(estado.datos);
    dibujarCampos();
  }
  if (estado.documentos.some(x => x.tipo === 'correo')) redibujarPracticas?.();
  const n = estado.documentos.length;
  mensaje('estadoDocs', n ? `Se revisaron ${n} documento(s). Verifique el tipo y la fecha de cada uno: puede corregirlos.` : 'El expediente no trae otros documentos además de la solicitud y la foto.', 'ok');
  dibujarDocumentos();
  actualizar();
}

const ESTADOS = {
  vigente: ['✔ Vigente', 'ok'], vencido: ['✖ Vencido', 'mal'], posterior: ['⚠ Fecha posterior al trámite', 'duda'],
  sin_fecha: ['⚠ Sin fecha: escríbala', 'duda'], sin_vigencia: ['Presentado', 'ok'],
};
const lecturaTexto = { texto: 'Texto del PDF', imagen: 'Leído de la imagen', 'texto+imagen': 'Texto del PDF + imagen', foto: 'Fotografía (no se lee)', error: 'No se pudo leer' };

function listaActual() {
  const d = estado.datos;
  const req = requisitos(CATALOGO, d.practicas_asignadas || [], estado.tipo);
  return listaDeControl(estado.documentos || [], req, d);
}

function dibujarListaControl() {
  const d = estado.datos;
  if (!d) return;
  const tramite = aDate(d.fecha_solicitud);
  $('fechaTramite').textContent = tramite
    ? `Fecha del trámite (según la solicitud): ${ddmmaaaa(tramite)}. La vigencia se calcula con esta fecha, aunque el documento se haya subido después (subsanación): médico y laboral ${VIGENCIA_MESES.medico} meses; psicológico, generadores, fuentes y examen adicional ${VIGENCIA_MESES.psicologico} meses.`
    : 'No se encontró la fecha del trámite en la solicitud.';
  // solo lo que se exige (decisión 2026-12-15); «Sin información»/«Depende del título» solo si se presentó el documento
  const lista = listaActual().filter(f => f.exige === 'Sí' || (f.exige !== 'No' && f.doc));
  const exigeTexto = e => (e === 'Sí' ? 'Sí' : e === 'No' ? 'No' : e === 'Sin información' ? 'Sin información' : e || '—');
  const filas = lista.map(f => {
    const dd = f.doc;
    let estadoTxt, clase;
    if (!dd) {
      [estadoTxt, clase] = f.exige === 'Sí' ? ['✖ Falta', 'mal'] : f.exige === 'Sin información' ? ['⚠ No encontrado: verifique si se exige', 'duda'] : f.requisito === 'capacitacion' ? ['No presentado', 'neutro'] : ['No se exige', 'neutro'];
      if (!estado.docsListo) [estadoTxt, clase] = ['…', 'neutro'];
    } else [estadoTxt, clase] = dd.posterior ? ['✔ Vigente (emitido después de la solicitud)', 'ok'] : ESTADOS[dd.estado] || ['—', 'neutro'];
    const nota = f.requisito === 'capacitacion' && f.exige !== 'Sí' ? 'Solo si el título de tercer nivel no cubre la práctica: lo decide el técnico.'
      : f.exige === 'Sí' && f.por?.length && ['examen_adicional', 'capacitacion', 'laboral'].includes(f.requisito) ? `Se exige por: ${f.por.join(', ')}.` : '';
    return el('tr', {},
      el('td', {}, TIPOS_DOC[f.tipo]), el('td', {}, exigeTexto(f.exige)),
      el('td', {}, dd ? dd.nombre : '—', f.otros.length ? el('small', { class: 'ayuda-campo' }, ` (+${f.otros.length} más)`) : null, nota ? el('div', { class: 'ayuda-campo' }, nota) : null),
      el('td', {}, dd?.emision || '—'), el('td', {}, dd?.vence || '—'),
      el('td', { class: `estado-doc ${clase}` }, estadoTxt));
  });
  $('listaControl').replaceChildren(!filas.length ? el('p', { class: 'vacia' }, 'Las prácticas asignadas no exigen certificados.') : el('table', { class: 'tabla-docs' },
    el('thead', {}, el('tr', {}, ...['Requisito', '¿Se exige?', 'Documento', 'Emisión', 'Válido hasta', 'Estado'].map(t => el('th', {}, t)))),
    el('tbody', {}, ...filas)));
}

/** «Revisar documento» y «Ver texto leído» de un archivo del expediente. */
function accionesDoc(nombre, archivo, texto) {
  return el('div', { class: 'acciones-doc' },
    archivo ? el('button', { type: 'button', class: 'enlace', onclick: () => abrirVisor(nombre, archivo) }, 'Revisar documento') : null,
    texto ? el('details', { class: 'texto-doc' }, el('summary', {}, 'Ver texto leído'), el('pre', {}, texto.trim().slice(0, 4000))) : null);
}

function dibujarDocumentos() {
  const docs = estado.documentos || [];
  const tramite = aDate(estado.datos?.fecha_solicitud);
  // la solicitud de GOB.EC también se puede revisar (su tipo y fecha no se editan: la fecha del trámite es la base de las vigencias)
  const sol = estado.archivoSolicitud;
  const filaSol = sol ? el('tr', { class: 'fila-solicitud', 'data-doc': rutaDe(sol) },
    el('td', { class: 'archivo' }, rutaDe(sol), accionesDoc(rutaDe(sol), sol, estado.textoSolicitud)),
    el('td', {}, 'Solicitud de licencia (GOB.EC)'),
    el('td', {}, tramite ? ddmmaaaa(tramite) : '—', el('div', { class: 'ayuda-campo' }, 'Fecha del trámite')),
    el('td', {}, '—'), el('td', {}, 'Texto del PDF')) : null;
  $('numDocs').textContent = docs.length + (sol ? 1 : 0);
  $('tablaDocs').replaceChildren(docs.length || sol ? el('table', { class: 'tabla-docs editable' },
    el('thead', {}, el('tr', {}, ...['Archivo', 'Tipo', 'Fecha de emisión', 'Válido hasta', 'Lectura'].map(t => el('th', {}, t)))),
    el('tbody', {}, filaSol, ...docs.map(doc => {
      const v = vigencia(doc.tipo, doc.emision, tramite);
      const titulos = doc.tipo === 'identidad' ? titulosDatoSeguro(doc.texto) : '';
      const empleo = doc.tipo === 'laboral' ? empleadorEnDoc(doc) : null;
      return el('tr', { 'data-doc': doc.nombre },
        el('td', { class: 'archivo' }, doc.nombre,
          empleo ? el('div', { class: `empleador ${empleo.declarada ? '' : 'no-declarada'}` }, 'Lugar de trabajo: ', el('b', {}, empleo.nombre),
            empleo.declarada ? ' ✔ declarado en la solicitud' : ' ⚠ no está entre las instituciones de la solicitud',
            !empleo.declarada && empleo.usaInstituciones ? el('button', { type: 'button', class: 'enlace', onclick: () => agregarInstitucion(empleo.nombre) }, ' Agregar como institución de trabajo') : null) : null,
          titulos ? el('details', { class: 'texto-doc', open: '' }, el('summary', {}, 'Títulos registrados (SENESCYT, según Dato Seguro)'), el('pre', {}, titulos)) : null,
          accionesDoc(doc.nombre, doc.archivo, doc.texto)),
        el('td', {}, crearCampo('tipo', doc, doc.original, { etiqueta: 'Tipo de documento', compacto: true, opciones: () => Object.entries(TIPOS_DOC),
          alCambiar: () => { dibujarDocumentos(); redibujarPracticas?.(); } })),
        el('td', {}, crearCampo('emision', doc, doc.original, { etiqueta: 'Fecha de emisión', regla: 'fecha_doc', compacto: true,
          alCambiar: () => { dibujarListaControl(); despues(actualizar); } })),
        el('td', {}, v.vence || '—'),
        el('td', {}, lecturaTexto[doc.lectura] || doc.lectura, doc.error ? el('div', { class: 'ayuda-campo' }, doc.error) : null));
    }))) : el('p', { class: 'vacia' }, estado.docsListo ? 'No hay otros documentos.' : 'Leyendo…'));
  dibujarListaControl();
}

/** Instituciones de trabajo declaradas (principal + otras). */
const institucionesDeclaradas = d => [d.inst_razon_social, ...(d.otras_instituciones || []).map(o => o.razon_social)].filter(x => String(x || '').trim());
/** ¿La licencia elegida imprime los lugares de trabajo? (Especialista, Mantenimiento, OSR) */
const usaInstituciones = () => camposUsados(estado.tipo).usados.has('inst_razon_social');
function empleadorEnDoc(doc) {
  const nombre = empleadorDeLaboral(doc.texto);
  if (!nombre) return null;
  return { nombre, declarada: institucionDeclarada(nombre, institucionesDeclaradas(estado.datos)), usaInstituciones: usaInstituciones() };
}
function agregarInstitucion(nombre) {
  const d = estado.datos;
  if (!String(d.inst_razon_social || '').trim()) d.inst_razon_social = nombre;
  else (d.otras_instituciones = d.otras_instituciones || []).push({ razon_social: nombre });
  dibujarCampos();
  dibujarDocumentos();
  actualizar();
}

/** Profesión (título de tercer nivel) desde el título SENESCYT o el Dato Seguro, si la solicitud no la trae. */
function profesionDeDocumentos() {
  const d = estado.datos;
  if (!estado.profesionPendiente || String(d.titulo || '').trim()) return; // ya la escribió el técnico
  const r = tituloTercerNivel(estado.documentos || [], [d.titulo, d.especialidad, ...(d.titulos_cuarto_nivel || [])].join(' '));
  if (!r) { dibujarCampos(); return; }
  const base = conTildes(r.titulo);
  estado.basesTitulo.titulo = base;
  estado.basesTitulo.tercer = [base];
  d.titulo = tituloSegunGenero(base, d.genero);
  d.titulos_tercer_nivel = [d.titulo];
  estado.original.titulo = d.titulo;
  estado.fuenteProfesion = r.fuente;
  estado.tipoSugerido = sugerirTipo(d, estado.documentos);
  dibujarCampos();
}

// ----------------------------------------------------------------------------- vista previa y avisos
async function libroPlantilla(nombre) {
  if (!cacheHojas.has(nombre)) {
    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load(b64aBytes(PLANTILLAS_B64[nombre]));
    cacheHojas.set(nombre, wb);
  }
  return cacheHojas.get(nombre);
}
async function hojaDatos(nombre, mt) {
  return (await libroPlantilla(nombre)).getWorksheet(mt.hoja_datos);
}

// ----------------------------------------------------------------------------- avisos que llevan al lugar del problema
const campoEn = k => (k ? document.querySelector(`#camposPrincipales [data-campo="${k}"]`) || document.querySelector(`#camposOtros [data-campo="${k}"]`) : null);
const filaDoc = nombre => [...document.querySelectorAll('#tablaDocs tr[data-doc]')].find(tr => tr.dataset.doc === nombre) || null;
/** «Título obtenido (profesión)» -> el campo con esa etiqueta. */
function campoPorEtiqueta(t) {
  const n = norm(t).trim();
  if (!n) return null;
  for (const [k, e] of Object.entries(ETIQUETAS)) if (norm(e) === n || norm(e).startsWith(`${n} (`)) { const c = campoEn(k); if (c) return c; }
  return campoEn(Object.keys(estado.datos || {}).find(k => norm(k) === n));
}
// Del texto del aviso al lugar de la página donde se corrige (se busca al hacer clic: la página pudo redibujarse)
const LUGAR_AVISO = [
  [/^Tipo de licencia|tipo de licencia en el PDF/i, () => $('tipo')],
  [/^Paso 1: faltan las siglas/, () => $('elabIniciales')],
  [/^Paso 1: no indicó quién/, () => $('elabNombre')],
  [/^Paso 1: .*responsable/, () => $('respNombre')],
  [/^Lugar de trabajo: el certificado laboral «([^»]+)»/, m => filaDoc(m[1])],
  [/^Documentos: todavía/, () => $('documentos')],
  [/^Documentos: .*?«([^»]+)»/, m => filaDoc(m[1]) || $('listaControl')],
  [/^Documentos: /, () => $('listaControl')],
  [/^La solicitud «/, () => document.querySelector('.fila-solicitud') || $('listaControl')],
  [/^Prácticas: ([^:]+): el texto de la práctica/, m => { // no cabe en la celda: las casillas de técnica de esa fila
    const f = Object.keys(FILAS).find(x => FILAS[x] === m[1]);
    return f ? document.querySelector(`.practicas .fila-licencia[data-fila="${f}"] .texto-licencia`) : null;
  }],
  [/^Prácticas: ([^:]+): .*?«([^»]+)»/, m => { // el valor de una fila: «Equipos generadores de radiación: falta «mA máximo»»
    const f = Object.keys(FILAS).find(x => FILAS[x] === m[1]), c = Object.keys(ROTULOS_FILA).find(x => ROTULOS_FILA[x] === m[2]);
    return f && c ? document.querySelector(`.practicas [data-fila="${f}"] [data-campo="${c}"]`) : null;
  }],
  [/^Prácticas: /, () => document.querySelector('.practicas')],
  [/^Equipo sin energía/, () => document.querySelector('[data-lista="equipos"]') || document.querySelector('.practicas')],
  [/^Otra institución/, () => document.querySelector('[data-lista="otras_instituciones"]') || campoEn('inst_razon_social')],
  [/^Nombres completados/, () => campoEn('nombres')],
  [/^Nombre \(apellidos y nombres\)/, () => campoEn('apellidos')],
  [/^Falta la profesión/, () => campoEn('titulo')],
  [/^La especialidad/, () => campoEn('especialidad')],
  [/cédula de Datos Personales/, () => campoEn('cedula')],
  [/fotograf|imágenes; se eligió/i, () => $('fotoMarco')],
  [/^Encabezado no encontrado|^La columna '/, () => $('vista')],
  [/^Campo vacío: (.+)$/, m => campoPorEtiqueta(m[1])],
  [/^([^:]{2,60}):/, m => campoPorEtiqueta(m[1])],
];
function destinoDeAviso(texto) {
  for (const [re, fn] of LUGAR_AVISO) { const m = String(texto).match(re); if (m) { const e = fn(m); if (e) return e; } }
  return null;
}
/** Lleva a un elemento: abre lo plegado, lo centra, lo resalta un momento y, si es un campo, lo deja listo para escribir. */
function irA(e) {
  if (!e) return;
  for (let p = e.parentElement; p; p = p.parentElement) if (p.tagName === 'DETAILS') p.open = true;
  const marco = e.matches('input, select, textarea') ? e.closest('.campo, td, label') || e : e;
  // lo alto (p. ej. todo el panel de prácticas) se muestra desde arriba; lo demás, centrado
  marco.scrollIntoView({ behavior: 'smooth', block: marco.getBoundingClientRect().height > innerHeight * 0.7 ? 'start' : 'center' });
  marco.classList.remove('resaltado');
  void marco.offsetWidth; // reinicia la animación
  marco.classList.add('resaltado');
  setTimeout(() => marco.classList.remove('resaltado'), 2300);
  if (e.matches('input, select, textarea')) e.focus({ preventScroll: true });
}
const itemAviso = a => {
  const destino = destinoDeAviso(a);
  return el('li', {}, destino
    ? el('button', { type: 'button', class: 'aviso-ir', title: 'Ir al lugar del aviso', onclick: () => irA(destinoDeAviso(a)) }, a)
    : a);
};

// ----------------------------------------------------------------------------- visor de documentos (solo para mirar)
const visor = { archivo: null, zoom: 1, giro: 0, turno: 0, volver: null };
const MAX_PIXELES = 16e6; // límite de los lienzos en Safari
function abrirVisor(nombre, archivo) {
  Object.assign(visor, { archivo, zoom: 1, giro: 0, volver: document.activeElement });
  $('visorTitulo').textContent = nombre;
  $('visor').classList.remove('oculto');
  document.body.classList.add('con-visor');
  $('visorCerrar').focus();
  dibujarVisor();
}
function cerrarVisor() {
  if ($('visor').classList.contains('oculto')) return;
  visor.turno++;
  $('visor').classList.add('oculto');
  document.body.classList.remove('con-visor');
  $('visorCuerpo').replaceChildren();
  visor.volver?.focus?.();
}
/** Lienzo de una página: ancho en pantalla «ancho» px, nítido en pantallas de alta densidad, sin pasar el límite de píxeles. */
function lienzo(anchoPx, altoPx, ancho) {
  let dpr = Math.min(2, window.devicePixelRatio || 1);
  const alto = ancho * altoPx / anchoPx;
  dpr = Math.min(dpr, Math.sqrt(MAX_PIXELES / (ancho * alto)));
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.floor(ancho * dpr)); c.height = Math.max(1, Math.floor(alto * dpr));
  c.style.width = `${Math.round(ancho)}px`;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, c.width, c.height);
  return { c, ctx, esc: c.width / anchoPx };
}
async function dibujarVisor() {
  const yo = ++visor.turno, cuerpo = $('visorCuerpo'), f = visor.archivo;
  $('visorZoom').textContent = `${Math.round(visor.zoom * 100)} %`;
  cuerpo.replaceChildren(el('p', { class: 'vacia' }, 'Cargando…'));
  const ancho = Math.min(1000, Math.max(240, cuerpo.clientWidth - 40)) * visor.zoom;
  let primera = true;
  const poner = c => { if (yo !== visor.turno) return; if (primera) { cuerpo.replaceChildren(); primera = false; } cuerpo.append(c); };
  try {
    if (EXT_IMAGEN.test(f.name)) {
      const url = URL.createObjectURL(f);
      try {
        const img = new Image(); img.src = url; await img.decode();
        const gira = visor.giro % 180 !== 0, w = img.naturalWidth, h = img.naturalHeight;
        const { c, ctx, esc } = lienzo(gira ? h : w, gira ? w : h, ancho);
        ctx.translate(c.width / 2, c.height / 2); ctx.rotate(visor.giro * Math.PI / 180);
        ctx.drawImage(img, -w * esc / 2, -h * esc / 2, w * esc, h * esc);
        poner(c);
      } finally { URL.revokeObjectURL(url); }
      return;
    }
    const tarea = pdfjsLib.getDocument({ data: await leerBytes(f), verbosity: 0, disableFontFace: true });
    try {
      const pdf = await tarea.promise;
      const n = Math.min(pdf.numPages, 30);
      for (let i = 1; i <= n; i++) {
        if (yo !== visor.turno) return;
        const pag = await pdf.getPage(i);
        const rotation = (pag.rotate + visor.giro) % 360;
        const v1 = pag.getViewport({ scale: 1, rotation });
        const { c, ctx, esc } = lienzo(v1.width, v1.height, ancho);
        await pag.render({ canvasContext: ctx, viewport: pag.getViewport({ scale: esc, rotation }) }).promise;
        pag.cleanup();
        poner(c);
      }
      if (pdf.numPages > n) poner(el('p', { class: 'vacia' }, `Se muestran las primeras ${n} de ${pdf.numPages} páginas.`));
    } finally { tarea.destroy(); }
  } catch (e) {
    if (yo === visor.turno) cuerpo.replaceChildren(el('p', { class: 'vacia' }, `No se pudo mostrar el documento: ${mensajeError(e)}`));
  }
}

// ----------------------------------------------------------------------------- vista previa de la licencia (solo para mirar)
const cacheBytes = new Map();
async function actualizarVistaPrevia(nombre, mt, escrituras, yo) {
  const caja = $('vistaPrevia');
  if (!nombre) { caja.replaceChildren(el('p', { class: 'vacia' }, 'Elija la oficina técnica en el paso 1 para ver la licencia.')); return; }
  try {
    if (!cacheBytes.has(nombre)) cacheBytes.set(nombre, b64aBytes(PLANTILLAS_B64[nombre]));
    const pagina = await dibujarVistaPrevia({ wb: await libroPlantilla(nombre), mt, escrituras, foto: estado.foto,
      logos: { JSZip, nombre, bytes: cacheBytes.get(nombre) } });
    if (yo !== turno) return;
    caja.replaceChildren(pagina);
    pagina._ajustar();
    ajustarEscalaPrevia.k = 0;
    ajustarEscalaPrevia();
  } catch (e) {
    caja.replaceChildren(el('p', { class: 'vacia' }, `No se pudo dibujar la vista previa: ${e.message}`));
  }
}
/** Ancho de una barra de desplazamiento clásica (0 si el sistema usa barras superpuestas, p. ej. macOS). */
let anchoBarra = null;
function barraDesplazamiento() {
  if (anchoBarra === null) {
    const d = el('div', { style: 'position:absolute;top:-999px;width:100px;height:100px;overflow:scroll' });
    document.body.append(d);
    anchoBarra = d.offsetWidth - d.clientWidth;
    d.remove();
  }
  return anchoBarra;
}
/**
 * La página (A4 en puntos) se reduce para caber a lo ancho de la columna. El ancho disponible se calcula como si la
 * columna tuviera SIEMPRE barra de desplazamiento: si no, al aparecer la barra la vista se achica, la barra desaparece,
 * la vista crece y vuelve a aparecer… (parpadeo).
 */
function ajustarEscalaPrevia() {
  const pagina = $('vistaPrevia').firstElementChild, marco = $('vpMarco'), col = $('columnaDerecha');
  // (con «Ampliar» la barra es la del recuadro ampliado)
  if (!pagina?.classList.contains('vp-pagina')) { $('vistaPrevia').style.transform = ''; marco.style.height = ''; return; }
  const caja = $('vistaPreviaCaja');
  const contenedor = caja.classList.contains('ampliada') ? caja : col; // el que tiene la barra de desplazamiento
  const desplaza = getComputedStyle(contenedor).overflowY !== 'visible';
  const estilo = getComputedStyle(contenedor);
  const barraActual = desplaza ? contenedor.offsetWidth - contenedor.clientWidth - parseFloat(estilo.borderLeftWidth) - parseFloat(estilo.borderRightWidth) : 0;
  const ancho = marco.clientWidth + (desplaza ? barraActual - barraDesplazamiento() : 0);
  const k = Math.max(0.1, Math.min(1.5, (ancho - 2) / pagina.offsetWidth));
  if (Math.abs(k - (ajustarEscalaPrevia.k || 0)) < 0.002 && marco.style.height) return; // sin cambios: no tocar (evita ciclos)
  ajustarEscalaPrevia.k = k;
  $('vistaPrevia').style.transform = `scale(${k})`;
  marco.style.height = `${pagina.offsetHeight * k + 2}px`;
}

let turno = 0;
async function actualizar() {
  if (!estado.datos) return;
  const yo = ++turno;
  const avisos = [];
  const tipo = estado.tipo, mt = MAPEO.tipos[tipo], ofi = oficina();
  const sug = estado.tipoSugerido;
  if (sug && sug.tipo !== tipo) avisos.push(`Tipo de licencia: el sistema sugiere «${NOMBRES_TIPO[sug.tipo]}» (${sug.razones.join('; ')}), pero se eligió «${NOMBRES_TIPO[tipo]}». Verifique.`);
  if (estado.tipoCambiado) avisos.push(`Tipo de licencia: después de leer los documentos se cambió de «${NOMBRES_TIPO[estado.tipoCambiado.de]}» a «${NOMBRES_TIPO[estado.tipoCambiado.a]}» (${sug.razones.join('; ')}). Verifique; puede cambiarlo en el menú.`);
  if (!estado.tipoDetectado) avisos.push('No se pudo reconocer el tipo de licencia en el PDF: verifique el tipo elegido.');
  if (usaInstituciones()) for (const doc of estado.documentos || []) {
    const e = doc.tipo === 'laboral' ? empleadorEnDoc(doc) : null;
    if (e && !e.declarada) avisos.push(`Lugar de trabajo: el certificado laboral «${doc.nombre}» es de «${e.nombre}», que no está entre las instituciones de la solicitud. Si corresponde, agréguelo (sección Documentos).`);
  }
  const fir = firmantesActuales();
  if (fir && !fir.elaborado.trim()) avisos.push('Paso 1: no indicó quién realiza la licencia: el nombre y sus siglas quedarán vacíos.');
  if (fir && fir.elaborado.trim() && !fir.elabIniciales.trim()) avisos.push('Paso 1: faltan las siglas de quien realiza la licencia.');
  if (fir && !fir.responsable.trim()) avisos.push(`Paso 1: no indicó el responsable de la oficina técnica; se usará el de ${fir.oficina}: ${MAPEO.oficinas?.[fir.oficina]?.responsable || '(ninguno)'}.`);
  avisos.push(...ajustesManuales().map(x => x.error));
  $('tipoAyuda').replaceChildren(...(sug ? [el('b', {}, `Sugerido: ${NOMBRES_TIPO[sug.tipo]}`), ` — ${sug.razones.join('; ')}.`,
    estado.datos.tipo_licencia ? ` En GOB.EC eligió: «${estado.datos.tipo_licencia}».` : ''] : []));
  const llevaValores = estado.filasVisibles?.has('gen'); // Especialista: la licencia no imprime kV ni mA
  avisos.push(...(estado.datos.ajustes || []), ...avisosDeCampos(), ...advertencias(estado.datos).filter(a => !a.startsWith('Cédula con formato dudoso') && !a.startsWith('RUC/Cédula de facturación') && a !== 'Campo vacío: Título obtenido'
    && !(a.startsWith('Equipo sin energía') && !llevaValores)));
  if (estado.docsListo) avisos.push(...avisosDocumentos(listaActual(), estado.datos).map(a => `Documentos: ${a}`));
  else if (estado.documentos) avisos.push('Documentos: todavía se están leyendo los certificados (ver «Documentos del expediente»).');
  if (!estado.foto) avisos.push(estado.imagenes.length ? 'No se pudo leer la fotografía.' : 'No se encontró la fotografía: la licencia saldrá sin foto (puede agregarla con «Cambiar foto…»).');
  else if (estado.imagenes.length > 1) avisos.push(`Había ${estado.imagenes.length} imágenes; se eligió «${estado.foto.nombre}». Verifique que sea la correcta.`);

  const v = variables(estado.datos, mt);
  $('nombreSalida').textContent = `Archivo: ${nombreArchivo(MAPEO, v)}`;
  let escrituras = [], habilitar = false, textoPlantilla;
  if (!ofi) {
    textoPlantilla = 'Elija la oficina técnica en el paso 1.';
  } else {
    try {
      const nombre = buscarPlantilla(NOMBRES_PLANTILLAS, mt, ofi);
      textoPlantilla = `Plantilla: ${nombre}`;
      const hoja = await hojaDatos(nombre, mt);
      const plan = planificar(hoja, mt, v);
      escrituras = [...plan.escrituras, ...planFirmantes(hoja, parseInt(mt.fila_datos, 10), firmantesActuales(), MAPEO)];
      avisos.push(...plan.avisos);
      habilitar = true;
    } catch (e) {
      textoPlantilla = e.message;
    }
  }
  if (yo !== turno) return; // llegó una edición más nueva: solo la última actualiza la pantalla
  actualizarVistaPrevia(ofi ? (() => { try { return buscarPlantilla(NOMBRES_PLANTILLAS, mt, ofi); } catch { return ''; } })() : '', mt, escrituras, yo);
  const errores = bloqueos();
  $('plantilla').textContent = textoPlantilla;
  $('generar').disabled = !habilitar || errores.length > 0;
  for (const id of ['bloqueos', 'bloqueos4']) {
    $(id).classList.toggle('oculto', !errores.length);
    $(id).replaceChildren(el('b', {}, 'No se puede generar la licencia hasta corregir:'), el('ul', {}, ...errores.map(itemAviso)));
  }

  const caja = $('avisos');
  caja.classList.toggle('oculto', !avisos.length);
  caja.replaceChildren(el('b', {}, 'Revise antes de generar:'), el('ul', {}, ...avisos.map(itemAviso)));
  $('panelPista').classList.toggle('oculto', !avisos.length && !errores.length);
  const panel = $('panelAvisos');
  panel.classList.toggle('oculto', !avisos.length && !errores.length);
  panel.classList.toggle('con-errores', errores.length > 0);
  $('panelTitulo').textContent = [errores.length ? `✖ ${errores.length} por corregir` : '', avisos.length ? `⚠ ${avisos.length} aviso${avisos.length > 1 ? 's' : ''}` : ''].filter(Boolean).join(' · ');
  const conDato = escrituras.filter(e => !/^X{4,}$/i.test(String(textoValor(e.valor)).trim())); // las que quedan XXXXXXXX no se listan
  $('numCeldas').textContent = conDato.length;
  $('tablaVista').replaceChildren(...conDato.map(e => el('tr', {}, el('td', {}, colLetra(e.col)), el('td', {}, e.encabezado), el('td', {}, textoValor(e.valor)))));
}
const colLetra = n => { let s = ''; for (; n > 0; n = Math.floor((n - 1) / 26)) s = String.fromCharCode(65 + ((n - 1) % 26)) + s; return s; };

// ----------------------------------------------------------------------------- firmantes (paso 1)
// Responsable de la OT (por oficina) y quien elabora: se proponen los de la plantilla, el técnico los cambia y el navegador los recuerda.
const TITULOS_NOMBRE = new Set(['ing', 'msc', 'mgs', 'mg', 'mgtr', 'dr', 'dra', 'lic', 'lcda', 'lcdo', 'abg', 'arq', 'tlgo', 'tlga', 'phd', 'bqf', 'econ', 'sr', 'sra']);
/** «ING. GABRIELA ALTAMIRANO M.» -> «GAM» (primera letra de cada palabra, sin títulos). */
function inicialesDe(nombre) {
  return String(nombre || '').split(/\s+/).map(w => w.replace(/[^A-Za-zÁÉÍÓÚÑáéíóúñ]/g, ''))
    .filter(w => w && !TITULOS_NOMBRE.has(w.toLowerCase())).map(w => w[0]).join('').toLocaleUpperCase('es');
}
const leerJson = k => { try { return JSON.parse(leerPreferencia(k) || 'null'); } catch { return null; } };
const datosOficina = ofi => MAPEO.oficinas?.[ofi] || {};
function firmantesActuales() {
  if (!oficina()) return null;
  return { oficina: oficina(), responsable: $('respNombre').value, respIniciales: $('respIniciales').value, elaborado: $('elabNombre').value, elabIniciales: $('elabIniciales').value };
}
async function mostrarFirmantes() {
  const ofi = oficina();
  $('firmantes').classList.toggle('oculto', !ofi);
  if (!ofi) return;
  const o = datosOficina(ofi);
  // responsable: el de la oficina (mapeo.json → oficinas), salvo que el técnico lo haya cambiado en este navegador
  const resp = leerJson(`responsable:${ofi}`) || { nombre: o.responsable || '', iniciales: o.iniciales || '' };
  const elab = leerJson('elaborado') || { nombre: '', iniciales: '' };
  $('respNombre').value = resp.nombre; $('respIniciales').value = resp.iniciales;
  $('elabNombre').value = elab.nombre; $('elabIniciales').value = elab.iniciales;
  for (const [nom, ini] of [['respNombre', 'respIniciales'], ['elabNombre', 'elabIniciales']]) $(ini).dataset.manual = $(ini).value && $(ini).value !== inicialesDe($(nom).value) ? '1' : '';
  $('respAyuda').textContent = o.responsable ? `Responsable de ${ofi}${o.ciudad ? ` (${o.ciudad})` : ''}: ${o.responsable} (${o.iniciales || 'sin siglas'}).` : '';
  refrescarFirmantes();
}
function refrescarFirmantes() {
  const f = firmantesActuales();
  if (!f) return;
  const ini = x => String(x || '').toLocaleUpperCase('es').replace(/[^A-ZÁÉÍÓÚÑ]/g, '');
  const o = datosOficina(f.oficina);
  const resp = f.responsable.trim() ? ini(f.respIniciales) : ini(o.iniciales);
  $('siglasVista').textContent = `${f.elaborado.trim() ? ini(f.elabIniciales) : ''}/${resp}/${MAPEO.siglas_direccion || '…'}`;
  $('elabAyuda').textContent = f.elaborado.trim() ? '' : 'Escriba su nombre y sus siglas: si lo deja vacío, el nombre y las siglas de quien elabora quedarán vacíos.';
}
function iniciarFirmantes() {
  const pares = [['respNombre', 'respIniciales'], ['elabNombre', 'elabIniciales']];
  for (const [nom, ini] of pares) {
    // las siglas se proponen a partir del nombre mientras el técnico no las escriba a mano
    $(nom).addEventListener('input', () => {
      if (!$(ini).dataset.manual) $(ini).value = inicialesDe($(nom).value);
      guardarFirmantes();
    });
    $(ini).addEventListener('input', () => { $(ini).dataset.manual = $(ini).value ? '1' : ''; guardarFirmantes(); });
  }
}
function guardarFirmantes() {
  const ofi = oficina();
  if (!ofi) return;
  guardarPreferencia(`responsable:${ofi}`, JSON.stringify({ nombre: $('respNombre').value, iniciales: $('respIniciales').value }));
  guardarPreferencia('elaborado', JSON.stringify({ nombre: $('elabNombre').value, iniciales: $('elabIniciales').value }));
  refrescarFirmantes();
  despues(actualizar);
}

// ----------------------------------------------------------------------------- generar y descargar
async function generar() {
  const boton = $('generar');
  const ofi = oficina();
  if (!ofi) { mensaje('estadoGenerar', 'Elija la oficina técnica en el paso 1.', 'error'); return; }
  if (bloqueos().length) { actualizar(); return; }
  const ajustes = ajustesManuales();
  if (ajustes.length && !(await confirmarAjustes(ajustes.map(x => etiquetaDe(x.campo))))) return;
  boton.disabled = true;
  mensaje('estadoGenerar', 'Generando la licencia…');
  try {
    const mt = MAPEO.tipos[estado.tipo];
    const nombre = buscarPlantilla(NOMBRES_PLANTILLAS, mt, ofi);
    // por si se generó sin salir del último campo editado: mismos arreglos que al salir de cada campo
    for (const k of estado.visibles || []) {
      const r = REGLAS[k];
      if (r?.alSalir && typeof estado.datos[k] === 'string') estado.datos[k] = r.alSalir(estado.datos[k]);
    }
    for (const [f, fila] of Object.entries(estado.datos.filas_licencia || {})) {
      for (const c of Object.keys(fila)) if (typeof fila[c] === 'string') fila[c] = REGLAS[reglaFila(f, c)].alSalir(fila[c]);
    }
    const res = await llenar(libs, { datos: estado.datos, tipo: estado.tipo, mapeo: MAPEO, plantilla: b64aBytes(PLANTILLAS_B64[nombre]), foto: estado.foto, firmantes: firmantesActuales() });
    descargar(res.archivo, res.nombre);
    // los demás avisos ya se muestran en el paso 3; aquí solo lo nuevo (p. ej. si la foto no se pudo insertar)
    const extra = res.avisos.filter(a => a.startsWith('No se pudo insertar') || a.startsWith('El mapeo no define'));
    mensaje('estadoGenerar', `Descargado: ${res.nombre}. Ábralo en Excel y complete lo que corresponde a los revisores.${extra.length ? ' Aviso: ' + extra.join(' · ') : ''}`, extra.length ? 'error' : 'ok');
  } catch (e) {
    mensaje('estadoGenerar', `No se pudo generar: ${e.message || e}`, 'error');
  } finally {
    actualizar(); // reactiva el botón solo si no hay errores en rojo
  }
}

/** Mensaje emergente antes de generar cuando un campo excede su largo pero se deja generar. */
function confirmarAjustes(campos) {
  return new Promise(resolver => {
    const caja = $('ajusteManual');
    $('ajusteCampos').textContent = campos.map(c => c.toLocaleUpperCase('es')).join(', ');
    $('ajusteEtiqueta').textContent = campos.length > 1 ? 'de los siguientes campos' : 'del siguiente campo';
    caja.classList.remove('oculto');
    document.body.classList.add('con-visor');
    const antes = document.activeElement;
    const cerrar = ok => {
      caja.classList.add('oculto');
      document.body.classList.remove('con-visor');
      $('ajusteAceptar').removeEventListener('click', aceptar);
      document.removeEventListener('keydown', tecla, true);
      antes?.focus?.();
      resolver(ok);
    };
    const aceptar = () => cerrar(true);
    const tecla = e => { if (e.key === 'Escape') { e.stopPropagation(); cerrar(false); } };
    $('ajusteAceptar').addEventListener('click', aceptar);
    document.addEventListener('keydown', tecla, true);
    $('ajusteAceptar').focus();
  });
}

function descargar(bytes, nombre, tipo = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet') {
  const blob = new Blob([bytes], { type: tipo });
  const url = URL.createObjectURL(blob);
  const a = el('a', { href: url, download: nombre });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

/** Archivos del expediente con el tipo de documento que quedó (el técnico lo puede corregir en la tabla). */
function archivosDelExpediente() {
  const lista = [];
  if (estado.archivoSolicitud) lista.push({ archivo: estado.archivoSolicitud, tipo: 'solicitud' });
  for (const doc of estado.documentos || []) if (doc.archivo) lista.push({ archivo: doc.archivo, tipo: doc.tipo || 'otro', texto: doc.texto });
  if (estado.archivoFoto && !lista.some(x => x.archivo === estado.archivoFoto)) lista.push({ archivo: estado.archivoFoto, tipo: 'foto' });
  for (const f of estado.sinAbrir || []) lista.push({ archivo: f, tipo: 'otro' });
  return lista.map(x => ({ ...x, nombre: x.archivo.name }));
}

/** Experimento: .zip con los archivos renombrados y numerados (ver ordenado.js). */
async function descargarOrdenado() {
  const boton = $('descargarOrdenado');
  boton.disabled = true;
  try {
    const d = estado.datos || {};
    const plan = planOrdenado(archivosDelExpediente(), d);
    const carpeta = carpetaExpediente(d);
    const zip = new JSZip();
    const faltan = []; // archivos que el navegador no pudo leer (p. ej. ruta de más de 260 caracteres)
    for (const e of plan) {
      let bytes;
      try { bytes = await leerBytes(e.archivo); } catch { faltan.push(rutaDe(e.archivo)); continue; }
      zip.file(`${carpeta}/${e.nuevo}`, bytes, { date: e.archivo.lastModified ? new Date(e.archivo.lastModified) : new Date() });
    }
    const bytes = await zip.generateAsync({ type: 'uint8array', compression: 'DEFLATE', compressionOptions: { level: 6 } });
    descargar(bytes, `${carpeta}.zip`, 'application/zip');
    const renombrados = plan.filter(e => !e.conserva && !faltan.includes(rutaDe(e.archivo))).length;
    const total = plan.length - faltan.length;
    if (faltan.length) mensaje('estadoDocs', `Expediente ordenado descargado con ${total} archivo(s) (${renombrados} renombrado(s)), pero FALTAN ${faltan.length} que el navegador no pudo leer: ${faltan.map(f => `«${f}»`).join(', ')}. Suele ser una ruta de más de 260 caracteres: acorte los nombres o mueva la carpeta y vuelva a cargarla.`, 'error');
    else mensaje('estadoDocs', `Expediente ordenado descargado: ${total} archivo(s), ${renombrados} renombrado(s).`, 'ok');
  } catch (e) {
    mensaje('estadoDocs', `No se pudo armar el expediente ordenado: ${mensajeError(e)}`, 'error');
  } finally {
    boton.disabled = false;
  }
}

// ----------------------------------------------------------------------------- eventos
function iniciar() {
  $('version').textContent = `Versión ${__VERSION__}`;
  const guardada = leerPreferencia('oficina');
  const radio = guardada && document.querySelector(`input[name=oficina][value="${guardada}"]`);
  if (radio) radio.checked = true;
  for (const r of document.querySelectorAll('input[name=oficina]')) {
    r.addEventListener('change', () => { guardarPreferencia('oficina', r.value); mostrarFirmantes().then(() => actualizar()); });
  }
  iniciarFirmantes();
  // panel de avisos: se puede plegar; el navegador recuerda cómo lo dejó
  const plegar = v => { $('panelAvisos').classList.toggle('minimizado', v); $('panelToggle').setAttribute('aria-expanded', String(!v)); };
  plegar(leerPreferencia('avisosPlegados') === '1');
  $('panelToggle').addEventListener('click', () => { const v = !$('panelAvisos').classList.contains('minimizado'); plegar(v); guardarPreferencia('avisosPlegados', v ? '1' : '0'); });
  mostrarFirmantes();
  // vista previa: se ajusta al ancho de la columna; «Ampliar» la muestra grande sobre la página
  // solo cuando cambia el ancho (cambiar la altura del marco también avisa al observador)
  let anchoMarco = 0;
  new ResizeObserver(() => {
    const w = $('vpMarco').clientWidth;
    if (w === anchoMarco) return;
    anchoMarco = w;
    requestAnimationFrame(ajustarEscalaPrevia);
  }).observe($('vpMarco'));
  const ampliar = v => {
    $('vistaPreviaCaja').classList.toggle('ampliada', v);
    $('vpAmpliar').textContent = v ? 'Cerrar' : 'Ampliar';
    $('vpAmpliar').setAttribute('aria-expanded', String(v));
    ajustarEscalaPrevia.k = 0;
    ajustarEscalaPrevia();
  };
  // visor de documentos
  const zoom = k => { visor.zoom = Math.min(3, Math.max(0.5, Math.round(visor.zoom * k * 100) / 100)); dibujarVisor(); };
  $('visorMas').addEventListener('click', () => zoom(1.25));
  $('visorMenos').addEventListener('click', () => zoom(0.8));
  $('visorGirar').addEventListener('click', () => { visor.giro = (visor.giro + 90) % 360; dibujarVisor(); });
  $('visorCerrar').addEventListener('click', cerrarVisor);
  $('visor').addEventListener('click', e => { if (e.target === $('visor')) cerrarVisor(); });
  window.addEventListener('keydown', e => { if (e.key === 'Escape') cerrarVisor(); });
  $('vpAmpliar').addEventListener('click', () => ampliar(!$('vistaPreviaCaja').classList.contains('ampliada')));
  window.addEventListener('keydown', e => { if (e.key === 'Escape' && $('vistaPreviaCaja').classList.contains('ampliada')) ampliar(false); });
  // clic (o Enter) en la licencia de la vista previa: se abre grande, sin buscar el botón «Ampliar»
  const marcoPrevia = $('vpMarco');
  marcoPrevia.setAttribute('tabindex', '0');
  marcoPrevia.setAttribute('role', 'button');
  marcoPrevia.setAttribute('aria-label', 'Ver la licencia en grande');
  marcoPrevia.title = 'Clic para ver la licencia en grande';
  const abrirPrevia = () => { if (!$('vistaPreviaCaja').classList.contains('ampliada') && $('vistaPrevia').querySelector('.vp-pagina')) ampliar(true); };
  marcoPrevia.addEventListener('click', abrirPrevia);
  marcoPrevia.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); abrirPrevia(); } });
  $('tipo').addEventListener('change', () => { estado.tipo = $('tipo').value; estado.tipoManual = true; estado.tipoCambiado = null; if (estado.datos) recalcularFilas(estado.datos); dibujarCampos(); actualizar(); });

  const zona = $('zona');
  // Evita que el navegador abra el archivo si se suelta fuera de la zona
  for (const ev of ['dragover', 'drop']) window.addEventListener(ev, e => e.preventDefault());
  zona.addEventListener('dragenter', e => { e.preventDefault(); zona.classList.add('encima'); });
  zona.addEventListener('dragover', e => { e.preventDefault(); zona.classList.add('encima'); });
  zona.addEventListener('dragleave', e => { if (!zona.contains(e.relatedTarget)) zona.classList.remove('encima'); });
  zona.addEventListener('drop', async e => {
    e.preventDefault();
    zona.classList.remove('encima');
    cargar(await archivosDeArrastre(e.dataTransfer));
  });
  for (const id of ['elegirArchivos', 'elegirCarpeta']) {
    $(id).addEventListener('change', e => { const fs = [...e.target.files]; e.target.value = ''; if (fs.length) cargar(fs); });
  }
  $('cambiarFoto').addEventListener('change', async e => {
    const fs = [...e.target.files]; e.target.value = '';
    const { imagenes } = await clasificar(fs);
    if (!imagenes.length) return;
    estado.imagenes = [imagenes[0]];
    await ponerFoto(imagenes[0]);
    actualizar();
  });
  $('quitarFoto').addEventListener('click', async () => { estado.imagenes = []; await ponerFoto(null); actualizar(); });
  $('generar').addEventListener('click', generar);
  $('descargarOrdenado').addEventListener('click', descargarOrdenado);
}

iniciar();
// para las pruebas automáticas: resumen de los documentos leídos
globalThis.__estadoPracticas = () => ({ asignadas: estado.datos?.practicas_asignadas, filas: estado.datos?.filas_licencia, sinReconocer: estado.datos?.practicas_sin_reconocer, equipos: estado.datos?.equipos, fuentes: estado.datos?.fuentes, titulo: estado.datos?.titulo, t3: estado.datos?.titulos_tercer_nivel, t4: estado.datos?.titulos_cuarto_nivel, fuenteProfesion: estado.fuenteProfesion });
globalThis.__documentos = () => ({ listo: estado.docsListo, docs: (estado.documentos || []).map(({ nombre, tipo, emision, lectura, texto, error }) => ({ nombre, tipo, emision, lectura, texto, error })) });
